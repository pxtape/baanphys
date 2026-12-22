"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { feedKinds, feedSourceUrl, readFeedPosts, saveFeedPost, youtubeIdFromUrl, youtubeWatchUrl, type FeedKind, type FeedPost } from "@/lib/baanphys-feed";
import { classroomClient } from "@/lib/classroom-browser";
import { rememberClassroomPath } from "@/lib/classroom-navigation";
import { StudioNavigation } from "./StudioNavigation";
import { FeedComments } from "./FeedComments";

function PostEditor({ post, onSaved }: { post: FeedPost | null; onSaved: (post: FeedPost) => void }) {
  const [kind, setKind] = useState<FeedKind>(post?.kind ?? "news");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputClass = "mt-1 w-full rounded-md border px-3 py-2";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();
    const publish = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish";
    const source = feedSourceUrl(value("source"));
    const youtube = youtubeIdFromUrl(value("youtube"));
    const choices = kind === "quiz" ? value("choices").split(/\r?\n/).map((line) => line.trim()).filter(Boolean) : [];
    const explanation = kind === "quiz" ? value("explanation") : null;

    if (value("source") && !source) return setError("กรอกลิงก์แหล่งข่าวแบบ https:// หรือ /visual-lab");
    if (value("youtube") && !youtube) return setError("กรุณากรอกลิงก์วิดีโอ YouTube ที่เปิดได้โดยตรง");
    if (!value("title") || !value("body")) return setError("กรอกชื่อโพสต์และเนื้อหา");
    if (kind === "quiz" && (choices.length < 2 || choices.length > 5 || new Set(choices).size !== choices.length || !explanation)) {
      return setError("ใส่ตัวเลือกที่ต่างกัน 2–5 ข้อ ตัวเลือกละบรรทัด และใส่เฉลย");
    }

    setBusy(true);
    setError("");
    try {
      onSaved(await saveFeedPost({
        kind, title: value("title"), body: value("body"), source_url: source, youtube_id: youtube,
        quiz_choices: choices, explanation, pinned: form.has("pinned"),
        published_at: publish ? post?.published_at ?? new Date().toISOString() : null,
      }, post));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "บันทึกโพสต์ไม่ได้");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={(event) => void submit(event)} className="rounded-lg border bg-[var(--surface)] p-5">
    <h2 className="mb-4 font-bold">{post ? "แก้ไขโพสต์" : "สร้างโพสต์"}</h2>
    <fieldset disabled={busy} className="grid gap-3">
      <label>ประเภทโพสต์
        <select className={inputClass} value={kind} onChange={(event) => setKind(event.target.value as FeedKind)}>
          {Object.entries(feedKinds).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label>ชื่อโพสต์<input className={inputClass} name="title" defaultValue={post?.title} maxLength={180} required /></label>
      <label>เนื้อหา<textarea className={inputClass} name="body" defaultValue={post?.body} maxLength={8000} required /></label>
      <label>ลิงก์แหล่งข่าว<input className={inputClass} name="source" defaultValue={post?.source_url ?? ""} maxLength={2000} /></label>
      <label>ลิงก์วิดีโอ YouTube<input className={inputClass} name="youtube" defaultValue={post?.youtube_id ? youtubeWatchUrl(post.youtube_id) : ""} maxLength={500} /></label>
      {kind === "quiz" && <>
        <label>ตัวเลือก (หนึ่งข้อต่อบรรทัด)
          <textarea className={inputClass} name="choices" defaultValue={post?.quiz_choices.join("\n")} maxLength={800} required />
        </label>
        <label>เฉลย<textarea className={inputClass} name="explanation" defaultValue={post?.explanation ?? ""} maxLength={4000} required /></label>
      </>}
      <label className="flex items-center gap-2"><input type="checkbox" name="pinned" defaultChecked={post?.pinned} />ปักหมุดในฟีด</label>
      <div className="flex flex-wrap gap-2">
        {!post?.published_at && <button type="submit" name="action" value="draft" className="bp-secondary">บันทึกร่าง</button>}
        <button type="submit" name="action" value="publish" className="bp-primary">{post?.published_at ? "บันทึกบนฟีด" : "เผยแพร่"}</button>
        {post?.published_at && <button type="submit" name="action" value="draft" className="bp-secondary">นำออกจากฟีดและเก็บเป็นร่าง</button>}
      </div>
    </fieldset>
    {error && <p role="alert" className="mt-3">{error}</p>}
  </form>;
}

export function FeedAdmin() {
  const router = useRouter();
  const [user, setUser] = useState("");
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [post, setPost] = useState<FeedPost | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    setError("");
    try {
      const client = classroomClient();
      const { data: auth } = await client.auth.getUser();
      if (!auth.user || auth.user.is_anonymous) {
        setUser("");
        rememberClassroomPath();
        router.replace("/login");
        return;
      }
      const { data: profile, error: profileError } = await client.from("profiles")
        .select("role,display_name").eq("id", auth.user.id).single();
      if (profileError) throw profileError;
      if (profile.role !== "admin") {
        setUser("");
        router.replace("/");
        return;
      }
      setUser(profile.display_name || "ผู้ดูแล");
      const result = await readFeedPosts("all", page, true);
      setPosts(result.posts);
      setHasMore(result.hasMore);
    } catch {
      setError("โหลดข้อมูลหลังบ้านฟีดไม่ได้");
    }
  }, [page, router]);

  useEffect(() => { void refresh(); }, [refresh]);

  function edit(next: FeedPost | null) {
    setPost(next);
    setEditorKey((key) => key + 1);
    setMessage("");
  }

  async function signOut() {
    await classroomClient().auth.signOut();
    router.replace("/");
  }

  return <div className="bp-app bp-admin">
    {user && <StudioNavigation admin workspace displayName={user} onRefresh={() => void refresh()} onSignOut={() => void signOut()} />}
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">จัดการฟีด</h1>
        <Link href="/" className="underline">ดูฟีดสาธารณะ</Link>
      </header>
      {error && <p role="alert">{error} <button type="button" className="underline" onClick={() => void refresh()}>ลองใหม่</button></p>}
      {!user && !error && <p role="status">กำลังตรวจสิทธิ์…</p>}
      {user && <div className="grid items-start gap-5 md:grid-cols-[minmax(240px,1fr)_2fr]">
        <section aria-label="รายการโพสต์" className="rounded-lg border bg-[var(--surface)] p-4">
          <button type="button" className="bp-primary" onClick={() => edit(null)}>สร้างโพสต์ใหม่</button>
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {posts.map((item) => <li key={item.id}>
              <button type="button" aria-pressed={post?.id === item.id} onClick={() => edit(item)} className="block w-full py-3 text-left">
                <strong className="block break-words">{item.title}</strong>
                <small>{feedKinds[item.kind]} · {item.published_at ? "เผยแพร่แล้ว" : "ร่าง"}{item.pinned ? " · ปักหมุด" : ""}</small>
              </button>
            </li>)}
          </ul>
          <div className="mt-3 flex gap-3">
            {page > 0 && <button type="button" className="bp-secondary" onClick={() => setPage(page - 1)}>หน้าก่อน</button>}
            {hasMore && <button type="button" className="bp-secondary" onClick={() => setPage(page + 1)}>หน้าถัดไป</button>}
          </div>
        </section>
        <div>
          <PostEditor key={editorKey} post={post} onSaved={(saved) => {
            setPost(saved);
            setMessage(saved.published_at ? "เผยแพร่โพสต์แล้ว" : "บันทึกร่างแล้ว");
            if (page === 0) void refresh();
            else setPage(0);
          }} />
          {message && <p role="status" className="bp-notice mt-3" data-tone="success">{message}</p>}
          {post && <section className="mt-5 rounded-lg border bg-[var(--surface)] p-5">
            <h2 className="font-bold">ดูแลความคิดเห็น</h2>
            <FeedComments key={post.id} postId={post.id} signedIn admin />
          </section>}
        </div>
      </div>}
    </main>
  </div>;
}
