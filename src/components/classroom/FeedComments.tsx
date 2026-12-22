"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { createFeedComment, moderateFeedComment, readFeedComments, type FeedComment } from "@/lib/baanphys-feed";
import { rememberClassroomPath } from "@/lib/classroom-navigation";

const commentDate = new Intl.DateTimeFormat("th-TH", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok",
});

export function FeedComments({ postId, signedIn, admin = false }: { postId: string; signedIn: boolean; admin?: boolean }) {
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [body, setBody] = useState("");
  const commentAttempt = useRef<{ id: string; body: string } | null>(null);

  useEffect(() => {
    let active = true;
    void readFeedComments(postId, page, admin).then((result) => {
      if (!active) return;
      setComments((existing) => page === 0 ? result.comments
        : [...new Map([...existing, ...result.comments].map((comment) => [comment.id, comment])).values()]);
      setMore(result.hasMore);
      setLoading(false);
    }).catch(() => {
      if (!active) return;
      setError("โหลดความคิดเห็นไม่ได้");
      setLoading(false);
    });
    return () => { active = false; };
  }, [postId, page, admin, revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = body.trim();
    if (busy || !value) return;
    const attempt = commentAttempt.current?.body === value
      ? commentAttempt.current : { id: crypto.randomUUID(), body: value };
    commentAttempt.current = attempt;
    setBusy(true);
    setError("");
    try {
      await createFeedComment(attempt.id, postId, value);
      commentAttempt.current = null;
      setBody("");
      setPage(0);
      setRevision((index) => index + 1);
    } catch {
      setError("ส่งความคิดเห็นไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  async function moderate(comment: FeedComment) {
    setBusy(true);
    setError("");
    try {
      await moderateFeedComment(comment.id, !comment.hidden);
      setComments((rows) => rows.map((row) => row.id === comment.id ? { ...row, hidden: !row.hidden } : row));
    } catch {
      setError("เปลี่ยนสถานะความคิดเห็นไม่ได้");
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label={admin ? "ดูแลความคิดเห็น" : "ความคิดเห็น"} className="mt-4 grid gap-3 border-t border-[var(--line)] pt-4">
    {signedIn && !admin && <form onSubmit={(event) => void submit(event)} className="grid gap-2">
      <label className="text-sm font-semibold">
        แสดงความคิดเห็น
        <textarea value={body} onChange={(event) => setBody(event.target.value)}
          className="mt-1 w-full rounded-md border px-3 py-2" maxLength={1000} required disabled={busy} />
      </label>
      <button type="submit" disabled={!body.trim() || busy} className="bp-primary justify-self-start">ส่งความคิดเห็น</button>
    </form>}
    {!signedIn && <Link href="/login" onClick={rememberClassroomPath} className="text-sm text-[#00566b] underline">เข้าสู่ระบบเพื่อแสดงความคิดเห็น</Link>}
    {loading && <p role="status" className="text-sm">กำลังโหลดความคิดเห็น…</p>}
    {error && <p role="alert">{error} <button type="button" className="underline" onClick={() => {
      setError("");
      setRevision((index) => index + 1);
    }}>โหลดอีกครั้ง</button></p>}
    {!loading && !error && comments.length === 0 && <p className="text-sm text-[var(--muted)]">ยังไม่มีความคิดเห็น</p>}
    {comments.length > 0 && <ul className="grid gap-2">
      {comments.map((comment) => <li key={comment.id} className="rounded-md bg-[var(--soft)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span>สมาชิกบ้านฟิสิกส์ · <time dateTime={comment.created_at}>{commentDate.format(new Date(comment.created_at))}</time></span>
          {admin && <button type="button" disabled={busy} className="text-[#00566b] underline" onClick={() => void moderate(comment)}>
            {comment.hidden ? "แสดงอีกครั้ง" : "ซ่อนความคิดเห็น"}
          </button>}
        </div>
        <p className="mt-1 whitespace-pre-line text-sm">{comment.body}</p>
        {admin && comment.hidden && <p className="text-xs font-semibold text-[#805315]">ซ่อนจากฟีดแล้ว</p>}
      </li>)}
    </ul>}
    {more && !loading && !error && <button type="button" className="bp-secondary justify-self-start" onClick={() => {
      setLoading(true);
      setPage((index) => index + 1);
    }}>ดูความคิดเห็นเพิ่มเติม</button>}
  </section>;
}
