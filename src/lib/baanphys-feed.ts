import { classroomClient } from "./classroom-browser";

export const feedKinds = { news: "ข่าวสาร", quiz: "โจทย์", discussion: "พูดคุย" } as const;
export type FeedKind = keyof typeof feedKinds;
export type FeedFilter = FeedKind | "all" | "saved";

export type FeedPost = {
  id: string;
  kind: FeedKind;
  title: string;
  body: string;
  source_url: string | null;
  youtube_id: string | null;
  quiz_choices: string[];
  explanation: string | null;
  pinned: boolean;
  published_at: string | null;
  updated_at: string;
};

const feedFields = "id,kind,title,body,source_url,youtube_id,quiz_choices,explanation,pinned,published_at,updated_at";
export const feedPageSize = 20;

function httpsUrl(input: string) {
  try {
    const url = new URL(input);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function feedSourceUrl(input: string) {
  return input === "/visual-lab" ? input : httpsUrl(input)?.href ?? null;
}

export function validYouTubeId(input: string | null | undefined): input is string {
  return typeof input === "string" && input.length === 11 && /^[A-Za-z0-9_-]{11}$/.test(input);
}

export function youtubeIdFromUrl(input: string) {
  const url = httpsUrl(input);
  if (!url || url.port) return null;
  const [, first, second, rest] = url.pathname.split("/");
  let id: string | null | undefined;
  if (url.hostname === "youtu.be" && !second) id = first;
  if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
    if (first === "watch" && !second) id = url.searchParams.get("v");
    if (["shorts", "embed", "live"].includes(first) && !rest) id = second;
  }
  return validYouTubeId(id) ? id : null;
}

export function youtubeWatchUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

export async function readFeedPosts(kind: FeedFilter, page: number, admin = false) {
  const fields = kind === "saved" ? `${feedFields},baanphys_feed_saves!inner(post_id)` : feedFields;
  const posts = classroomClient().from("baanphys_feed_posts").select(fields);
  if (!admin) posts.not("published_at", "is", null).lte("published_at", new Date().toISOString());
  if (kind !== "all" && kind !== "saved") posts.eq("kind", kind);
  const query = admin
    ? posts.order("updated_at", { ascending: false })
    : posts.order("pinned", { ascending: false }).order("published_at", { ascending: false });
  const start = page * feedPageSize;
  const result = await query.order("id", { ascending: false }).range(start, start + feedPageSize)
    .overrideTypes<FeedPost[], { merge: false }>();
  if (result.error) throw result.error;
  const rows = result.data ?? [];
  return { posts: rows.slice(0, feedPageSize), hasMore: rows.length > feedPageSize };
}

type FeedPostInput = Pick<FeedPost, "kind" | "title" | "body" | "source_url" | "youtube_id" | "quiz_choices" | "explanation" | "pinned" | "published_at">;

export async function saveFeedPost(input: FeedPostInput, previous: FeedPost | null) {
  const table = classroomClient().from("baanphys_feed_posts");
  const query = previous
    ? table.update(input).eq("id", previous.id).eq("updated_at", previous.updated_at)
    : table.insert(input);
  const result = await query.select(feedFields).maybeSingle();
  if (result.error?.message.includes("FEED_QUIZ_OPTIONS_LOCKED")) {
    throw new Error("ตัวเลือกของโจทย์ที่เคยเผยแพร่แก้ไขไม่ได้ ให้สร้างโพสต์ใหม่หากต้องเปลี่ยนตัวเลือก");
  }
  if (result.error) throw new Error("บันทึกโพสต์ไม่ได้ กรุณาตรวจข้อมูลแล้วลองอีกครั้ง");
  if (!result.data) throw new Error("โพสต์ถูกแก้ไขแล้ว กรุณาเปิดฉบับล่าสุดก่อนบันทึกใหม่");
  return result.data as FeedPost;
}

export type FeedActivity = {
  post_id: string;
  liked: boolean;
  saved: boolean;
  vote: number | null;
  like_count: number;
  vote_counts: number[] | null;
};

export async function readFeedActivity(postIds: string[]) {
  if (postIds.length === 0) return [];
  const groups: string[][] = [];
  for (let index = 0; index < postIds.length; index += feedPageSize) {
    groups.push(postIds.slice(index, index + feedPageSize));
  }
  const results = await Promise.all(groups.map((ids) => classroomClient().rpc("baanphys_feed_activity", { post_ids: ids })));
  return results.flatMap((result) => {
    if (result.error) throw result.error;
    return (result.data ?? []) as FeedActivity[];
  });
}

export async function setFeedMark(kind: "likes" | "saves", postId: string, active: boolean) {
  const table = classroomClient().from(kind === "likes" ? "baanphys_feed_likes" : "baanphys_feed_saves");
  const result = active ? await table.insert({ post_id: postId }) : await table.delete().eq("post_id", postId);
  if (result.error && result.error.code !== "23505") throw result.error;
}

export async function voteOnFeedPost(postId: string, choice: number) {
  const result = await classroomClient().from("baanphys_feed_votes").insert({ post_id: postId, choice });
  if (result.error && result.error.code !== "23505") throw result.error;
}

const commentFields = "id,post_id,body,created_at,hidden";
export type FeedComment = { id: string; post_id: string; body: string; created_at: string; hidden: boolean };
const commentPageSize = 20;

export async function readFeedComments(postId: string, page: number, admin = false) {
  const comments = classroomClient().from("baanphys_feed_comments").select(commentFields).eq("post_id", postId);
  if (!admin) comments.eq("hidden", false);
  const start = page * commentPageSize;
  const result = await comments.order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(start, start + commentPageSize);
  if (result.error) throw result.error;
  return { comments: (result.data as FeedComment[]).slice(0, commentPageSize), hasMore: result.data.length > commentPageSize };
}

export async function createFeedComment(id: string, postId: string, body: string) {
  const result = await classroomClient().from("baanphys_feed_comments").insert({ id, post_id: postId, body });
  if (result.error && result.error.code !== "23505") throw result.error;
}

export async function moderateFeedComment(id: string, hidden: boolean) {
  const result = await classroomClient().from("baanphys_feed_comments")
    .update({ hidden }).eq("id", id).select("id").maybeSingle();
  if (result.error || !result.data) throw new Error("เปลี่ยนสถานะความคิดเห็นไม่ได้");
}
