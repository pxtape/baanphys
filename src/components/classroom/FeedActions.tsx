"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { Bookmark, MessageCircle, ThumbsUp } from "lucide-react";
import { readFeedActivity, setFeedMark, voteOnFeedPost, type FeedActivity, type FeedPost } from "@/lib/baanphys-feed";
import { rememberClassroomPath } from "@/lib/classroom-navigation";
import { FeedComments } from "./FeedComments";

export function FeedActions({ post, activity, signedIn, onChange }: {
  post: FeedPost; activity: FeedActivity | undefined; signedIn: boolean; onChange: (value: FeedActivity) => void;
}) {
  const id = useId();
  const [choice, setChoice] = useState<number | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const voted = activity?.vote != null;
  const total = activity?.vote_counts?.reduce((sum, count) => sum + count, 0) ?? 0;

  async function act(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await operation();
      const [next] = await readFeedActivity([post.id]);
      if (!next) throw new Error("Post unavailable");
      onChange(next);
    } catch {
      setError("บันทึกการโต้ตอบไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  function vote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (choice !== null) void act(() => voteOnFeedPost(post.id, choice));
  }

  return <>
    {post.kind === "quiz" && <form className="mt-4" onSubmit={vote}>
      <fieldset disabled={busy || voted || !signedIn || !activity} className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">เลือกคำตอบ</legend>
        {post.quiz_choices.map((option, index) => {
          const count = activity?.vote_counts?.[index] ?? 0;
          return <label key={index} className="flex items-center gap-3 rounded-md border border-[var(--line)] px-3 py-2 text-sm">
            <input type="radio" name={id} checked={(voted ? activity?.vote : choice) === index} onChange={() => setChoice(index)} />
            <span className="min-w-0 flex-1 break-words">{option}</span>
            {voted && total > 0 && <span>{Math.round(100 * count / total)}%</span>}
          </label>;
        })}
      </fieldset>
      {!voted && (signedIn
        ? <button type="submit" disabled={choice === null || !activity || busy} className="bp-primary mt-3">ส่งคำตอบ</button>
        : <Link href="/login" onClick={rememberClassroomPath} className="bp-secondary mt-3 inline-flex items-center">เข้าสู่ระบบเพื่อตอบ</Link>)}
      {voted && post.explanation && <details className="mt-3 rounded-lg border border-[var(--line)] px-3 py-1">
        <summary className="font-semibold text-[#00566b]">ดูเฉลย</summary>
        <p className="whitespace-pre-line pb-3 pt-1 text-sm">{post.explanation}</p>
      </details>}
    </form>}
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--line)] pt-3 text-sm">
      {signedIn ? <button type="button" aria-pressed={activity?.liked ?? false} disabled={!activity || busy}
        onClick={() => void act(() => setFeedMark("likes", post.id, !activity?.liked))} className="inline-flex items-center gap-1.5">
        <ThumbsUp size={17} />{activity?.liked ? "ถูกใจแล้ว" : "ถูกใจ"}{activity?.like_count ? ` · ${activity.like_count}` : ""}
      </button> : <Link href="/login" onClick={rememberClassroomPath} className="inline-flex items-center gap-1.5" aria-label="เข้าสู่ระบบเพื่อกดถูกใจ">
        <ThumbsUp size={17} />ถูกใจ
      </Link>}
      <button type="button" aria-expanded={commentsOpen} onClick={() => setCommentsOpen(!commentsOpen)} className="inline-flex items-center gap-1.5">
        <MessageCircle size={17} />ความคิดเห็น
      </button>
      {signedIn ? <button type="button" aria-pressed={activity?.saved ?? false} disabled={!activity || busy}
        onClick={() => void act(() => setFeedMark("saves", post.id, !activity?.saved))} className="inline-flex items-center gap-1.5">
        <Bookmark size={17} />{activity?.saved ? "บันทึกแล้ว" : "บันทึก"}
      </button> : <Link href="/login" onClick={rememberClassroomPath} className="inline-flex items-center gap-1.5" aria-label="เข้าสู่ระบบเพื่อบันทึก">
        <Bookmark size={17} />บันทึก
      </Link>}
    </div>
    {error && <p role="alert" className="mt-3">{error}</p>}
    {commentsOpen && <FeedComments postId={post.id} signedIn={signedIn} />}
  </>;
}
