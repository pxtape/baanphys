import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicFeed } from "./PublicFeed";
import { FeedAdmin } from "./FeedAdmin";
import { FeedComments } from "./FeedComments";
import { createFeedComment, moderateFeedComment, readFeedActivity, readFeedComments, readFeedPosts, saveFeedPost, setFeedMark, voteOnFeedPost, type FeedActivity, type FeedPost } from "@/lib/baanphys-feed";

const { auth, router } = vi.hoisted(() => ({
  auth: { member: false, role: "student" },
  router: { replace: vi.fn() },
}));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/admin/feed" }));
vi.mock("@/lib/classroom-browser", () => ({
  classroomClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({
      single: async () => ({ data: { role: auth.role, display_name: "บัญชีทดสอบ" }, error: null }),
    }) }) }),
    auth: {
      getUser: async () => ({ data: { user: auth.member ? { id: "member" } : null } }),
      onAuthStateChange: (callback: (event: string, session: { user: { id: string } } | null) => void) => {
        callback("INITIAL_SESSION", auth.member ? { user: { id: "student" } } : null);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
  }),
}));
vi.mock("@/lib/baanphys-feed", async (load) => ({
  ...await load<typeof import("@/lib/baanphys-feed")>(),
  readFeedPosts: vi.fn(), readFeedActivity: vi.fn(), setFeedMark: vi.fn(), voteOnFeedPost: vi.fn(),
  readFeedComments: vi.fn(), createFeedComment: vi.fn(), moderateFeedComment: vi.fn(),
  saveFeedPost: vi.fn(),
}));

const post: FeedPost = {
  id: "quiz", kind: "quiz", title: "ลูกบอลลูกไหนถึงพื้นก่อน?", body: "เริ่มจากความสูงเท่ากัน",
  source_url: null, youtube_id: "txJP95lBv98", quiz_choices: ["ลูกซ้าย", "ถึงพร้อมกัน"],
  explanation: "ความเร่งในแนวดิ่งเท่ากัน", pinned: false,
  published_at: "2026-12-22T11:00:00Z", updated_at: "2026-12-22T11:00:00Z",
};
const comment = { id: "comment", post_id: post.id, body: "เห็นภาพแล้ว", created_at: post.published_at!, hidden: false };
let activity: FeedActivity;

beforeEach(() => {
  auth.member = false;
  auth.role = "student";
  activity = { post_id: post.id, liked: false, saved: false, vote: null, like_count: 0, vote_counts: null };
  vi.mocked(readFeedPosts).mockImplementation(async (kind) => ({
    posts: kind === "all" || kind === "quiz" || (kind === "saved" && activity.saved) ? [post] : [],
    hasMore: false,
  }));
  vi.mocked(readFeedActivity).mockImplementation(async () => [{ ...activity }]);
  vi.mocked(voteOnFeedPost).mockImplementation(async (_id, choice) => {
    activity.vote = choice;
    activity.vote_counts = [0, 1];
  });
  vi.mocked(setFeedMark).mockImplementation(async (kind, _id, active) => {
    if (kind === "saves") activity.saved = active;
    else {
      activity.liked = active;
      activity.like_count = active ? 1 : 0;
    }
  });
  vi.mocked(readFeedComments).mockResolvedValue({ comments: [comment], hasMore: false });
  vi.mocked(saveFeedPost).mockImplementation(async (input) => ({ ...post, ...input }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("public homepage feed", () => {
  it("lets a visitor read, filter, play a clip, and browse comments", async () => {
    render(<PublicFeed />);
    const card = (await screen.findByRole("heading", { name: post.title })).closest("article")!;
    expect(within(card).getByRole("link", { name: "เข้าสู่ระบบเพื่อตอบ" })).toHaveAttribute("href", "/login");
    expect(within(card).queryByRole("button", { name: "ส่งคำตอบ" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "ที่บันทึกไว้" })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: `เล่นวิดีโอ ${post.title}` }));
    expect(within(card).getByTitle(`วิดีโอ YouTube: ${post.title}`)).toHaveAttribute("src",
      "https://www.youtube-nocookie.com/embed/txJP95lBv98?autoplay=1");
    fireEvent.click(within(card).getByRole("button", { name: "ความคิดเห็น" }));
    expect(await within(card).findByText(comment.body)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "เข้าสู่ระบบเพื่อแสดงความคิดเห็น" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ข่าวสาร" }));
    expect(await screen.findByText("ยังไม่มีโพสต์ในหมวดนี้")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: post.title })).not.toBeInTheDocument();
  });

  it("lets a member vote and reveal the answer, then like, save and comment", async () => {
    auth.member = true;
    render(<PublicFeed />);
    expect(await screen.findByRole("heading", { name: post.title })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("radio", { name: "ถึงพร้อมกัน" })).toBeEnabled());
    fireEvent.click(screen.getByRole("radio", { name: "ถึงพร้อมกัน" }));
    fireEvent.click(screen.getByRole("button", { name: "ส่งคำตอบ" }));
    expect(voteOnFeedPost).toHaveBeenCalledWith(post.id, 1);
    expect(await screen.findByText("100%")).toBeInTheDocument();
    expect(screen.getByText("ดูเฉลย")).toBeInTheDocument();
    expect(screen.getByText(post.explanation!)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ถูกใจ" }));
    expect(await screen.findByRole("button", { name: "ถูกใจแล้ว · 1" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "บันทึก" }));
    expect(await screen.findByRole("button", { name: "บันทึกแล้ว" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "ที่บันทึกไว้" }));
    expect(await screen.findByRole("heading", { name: post.title })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "ความคิดเห็น" }));
    fireEvent.change(screen.getByRole("textbox", { name: "แสดงความคิดเห็น" }), { target: { value: "ได้ลองทำแล้ว" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "ส่งความคิดเห็น" })); });
    expect(createFeedComment).toHaveBeenCalledWith(expect.any(String), post.id, "ได้ลองทำแล้ว");
    fireEvent.click(screen.getByRole("button", { name: "บันทึกแล้ว" }));
    expect(await screen.findByText("ยังไม่มีโพสต์ในหมวดนี้")).toBeInTheDocument();
  });

  it("lets an administrator hide and restore an existing comment", async () => {
    render(<FeedComments postId={post.id} signedIn admin />);
    fireEvent.click(await screen.findByRole("button", { name: "ซ่อนความคิดเห็น" }));
    expect(moderateFeedComment).toHaveBeenCalledWith(comment.id, true);
    expect(await screen.findByText("ซ่อนจากฟีดแล้ว")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "แสดงอีกครั้ง" }));
    expect(moderateFeedComment).toHaveBeenCalledWith(comment.id, false);
    expect(await screen.findByRole("button", { name: "ซ่อนความคิดเห็น" })).toBeInTheDocument();
  });
});

describe("feed administration", () => {
  it("redirects a student and skips the editor", async () => {
    auth.member = true;
    render(<FeedAdmin />);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/"));
    expect(screen.queryByLabelText("ชื่อโพสต์")).not.toBeInTheDocument();
    expect(readFeedPosts).not.toHaveBeenCalled();
  });

  it("saves a draft then publishes the same post with a source, video, and pin", async () => {
    auth.member = true;
    auth.role = "admin";
    render(<FeedAdmin />);
    fireEvent.change(await screen.findByLabelText("ชื่อโพสต์"), { target: { value: "ข่าวใหม่" } });
    fireEvent.change(screen.getByLabelText("เนื้อหา"), { target: { value: "เนื้อหาจากประกาศต้นทาง" } });
    fireEvent.change(screen.getByLabelText("ลิงก์แหล่งข่าว"), { target: { value: "https://www.posn.or.th/news/31530/" } });
    fireEvent.change(screen.getByLabelText("ลิงก์วิดีโอ YouTube"), { target: { value: "https://youtu.be/txJP95lBv98" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "ปักหมุดในฟีด" }));
    fireEvent.click(screen.getByRole("button", { name: "บันทึกร่าง" }));
    expect(await screen.findByText("บันทึกร่างแล้ว")).toBeInTheDocument();
    expect(saveFeedPost).toHaveBeenCalledWith(expect.objectContaining({
      title: "ข่าวใหม่", pinned: true, published_at: null,
      source_url: "https://www.posn.or.th/news/31530/", youtube_id: "txJP95lBv98",
    }), null);
    fireEvent.click(screen.getByRole("button", { name: "เผยแพร่" }));
    expect(await screen.findByText("เผยแพร่โพสต์แล้ว")).toBeInTheDocument();
    expect(saveFeedPost).toHaveBeenLastCalledWith(expect.objectContaining({ published_at: expect.any(String) }),
      expect.objectContaining({ id: post.id, published_at: null }));
  });
});
