"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CirclePlay, LayoutGrid, Newspaper, Pin, UserRound } from "lucide-react";
import { feedKinds, feedSourceUrl, readFeedActivity, readFeedPosts, validYouTubeId, youtubeWatchUrl, type FeedActivity, type FeedFilter, type FeedPost } from "@/lib/baanphys-feed";
import { classroomClient } from "@/lib/classroom-browser";
import { FeedActions } from "./FeedActions";
import { ExplorerMark } from "./ExplorerStudio";
import { QuietStudioStyles } from "./QuietStudio";

const tabs: { id: FeedFilter; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "news", label: "ข่าวสาร" },
  { id: "quiz", label: "โจทย์" },
  { id: "discussion", label: "พูดคุย" },
  { id: "saved", label: "ที่บันทึกไว้" },
];

function FeedVideo({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  return <div className="mt-4">
    {playing ? (
      <iframe
        className="aspect-video min-h-[200px] w-full rounded-lg border-0 bg-[#102d3c]"
        title={`วิดีโอ YouTube: ${title}`}
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    ) : (
      <button
        type="button"
        aria-label={`เล่นวิดีโอ ${title}`}
        className="grid aspect-video min-h-[160px] w-full place-items-center rounded-lg bg-[#102d3c] bg-cover bg-center text-white"
        style={{ backgroundImage: `url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)` }}
        onClick={() => setPlaying(true)}
      ><span className="rounded-full bg-[#102d3c] p-3"><CirclePlay size={32} /></span></button>
    )}
    <a href={youtubeWatchUrl(id)} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-[#00566b] underline">ดูบน YouTube</a>
  </div>;
}

function FeedNavigation() {
  return <>
    <Link href="/" aria-current="page"><Newspaper size={18} />ฟีด</Link>
    <Link href="/courses"><LayoutGrid size={18} />ห้องเรียน</Link>
    <Link href="/calendar"><CalendarDays size={18} />ปฏิทิน</Link>
    <Link href="/profile"><UserRound size={18} />โปรไฟล์</Link>
  </>;
}

export function PublicFeed() {
  const [kind, setKind] = useState<FeedFilter>("all");
  const [page, setPage] = useState(0);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [news, setNews] = useState<FeedPost[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [memberActivity, setMemberActivity] = useState<{ owner: string; items: Record<string, FeedActivity> } | null>(null);
  const [activityError, setActivityError] = useState(false);
  const signedIn = Boolean(memberId);
  const activity = memberActivity?.owner === memberId ? memberActivity.items : {};

  useEffect(() => {
    const { data } = classroomClient().auth.onAuthStateChange((_event, session) => {
      const next = session?.user && !session.user.is_anonymous ? session.user.id : null;
      setMemberId(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    if (memberId && posts.length > 0) {
      void readFeedActivity(posts.map((post) => post.id)).then((items) => {
        if (!active) return;
        setMemberActivity({ owner: memberId, items: Object.fromEntries(items.map((item) => [item.post_id, item])) });
        setActivityError(false);
      }).catch(() => {
        if (active) setActivityError(true);
      });
    }
    return () => { active = false; };
  }, [posts, memberId, retry]);

  useEffect(() => {
    let active = true;
    void readFeedPosts(kind, page).then((result) => {
      if (!active) return;
      setPosts((current) => page === 0 ? result.posts : [...new Map([...current, ...result.posts].map((item) => [item.id, item])).values()]);
      setHasMore(result.hasMore);
      setLoading(false);
    }).catch(() => {
      if (!active) return;
      setError(true);
      setLoading(false);
    });
    return () => { active = false; };
  }, [kind, page, retry]);

  useEffect(() => {
    let active = true;
    void readFeedPosts("news", 0).then((result) => {
      if (active) setNews(result.posts.slice(0, 3));
    }).catch(() => {
      if (active) setNews([]);
    });
    return () => { active = false; };
  }, [retry]);

  function filter(next: FeedFilter) {
    if (next === kind) return;
    setPosts([]);
    setKind(next);
    setPage(0);
    setHasMore(false);
    setError(false);
    setLoading(true);
  }

  return <div className="bp-app quiet-studio">
    <QuietStudioStyles />
    <div className="quiet-layout">
      <aside className="quiet-rail">
        <Link href="/" className="quiet-brand" aria-label="บ้านฟิสิกส์ หน้าแรก"><ExplorerMark />BAANPHYS</Link>
        <nav aria-label="เมนูหลัก"><FeedNavigation /></nav>
        <div className="quiet-rail-foot">
          <Link href="/learn" className="underline underline-offset-4">รู้จักบ้านฟิสิกส์</Link>
        </div>
      </aside>
      <main className="quiet-main">
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[clamp(1.35rem,3vw,1.85rem)] font-bold">ฟีดบ้านฟิสิกส์</h1>
          <Link href={signedIn ? "/courses" : "/login"} className="bp-secondary inline-flex items-center">เข้าสู่ห้องเรียน</Link>
        </header>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(230px,290px)]">
          <section aria-label="โพสต์ในฟีด" className="min-w-0">
            <div role="group" aria-label="กรองโพสต์" className="mb-4 flex flex-wrap gap-2">
              {tabs.filter((tab) => tab.id !== "saved" || signedIn).map((tab) => <button
                key={tab.id}
                type="button"
                aria-pressed={kind === tab.id}
                onClick={() => filter(tab.id)}
                className={kind === tab.id ? "bp-primary" : "bp-secondary"}
              >{tab.label}</button>)}
            </div>
            {signedIn && activityError && <p role="alert" className="mb-4">
              โหลดสถานะการโต้ตอบไม่ได้ <button className="underline" type="button" onClick={() => setRetry(retry + 1)}>ลองอีกครั้ง</button>
            </p>}
            <div className="grid gap-4">
              {posts.filter((post) => kind !== "saved" || (signedIn && activity[post.id]?.saved !== false)).map((post) => {
                const source = post.source_url ? feedSourceUrl(post.source_url) : null;
                return <article key={post.id} id={post.id} className={
                post.pinned
                  ? "rounded-[9px] border border-[#e1cda4] bg-[#fbf4e5] p-4 sm:p-5"
                  : "rounded-[9px] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6"
              }>
                {post.pinned ? (
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#805315]">
                    <Pin size={16} aria-hidden="true" />ปักหมุด
                  </div>
                ) : (
                  <div className="mb-4 flex items-center gap-3">
                    <span aria-hidden="true" className="grid size-10 place-items-center rounded-full bg-[#00566b] font-semibold text-white">ท</span>
                    <span className="text-sm font-semibold">พี่เทป</span>
                    <span className="rounded-md bg-[var(--soft)] px-2 py-0.5 text-xs text-[#00566b]">{feedKinds[post.kind]}</span>
                  </div>
                )}
                <h2 className="text-xl font-bold">{post.title}</h2>
                <p className="mt-2 whitespace-pre-line text-sm text-[var(--muted)]">{post.body}</p>
                {validYouTubeId(post.youtube_id) && <FeedVideo key={post.youtube_id} id={post.youtube_id} title={post.title} />}
                {source === "/visual-lab" && <Link href={source} className="mt-3 inline-flex items-center gap-2 font-semibold text-[#00566b] underline underline-offset-4">
                  เปิด Visual Lab<ArrowRight size={16} aria-hidden="true" />
                </Link>}
                {source && source !== "/visual-lab" && <a href={source} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 font-semibold text-[#00566b] underline underline-offset-4">
                  อ่านจากต้นทาง<ArrowRight size={16} aria-hidden="true" />
                </a>}
                <FeedActions key={memberId ?? "visitor"} post={post} activity={signedIn ? activity[post.id] : undefined}
                  signedIn={signedIn} onChange={(next) => {
                    if (memberId) setMemberActivity((current) => ({
                      owner: memberId,
                      items: { ...(current?.owner === memberId ? current.items : {}), [post.id]: next },
                    }));
                  }} />
              </article>;
              })}
            </div>
            {loading && <p role="status" className="pt-4 text-sm">กำลังโหลดฟีด…</p>}
            {error && <p role="alert" className="mt-4">โหลดฟีดไม่ได้ <button type="button" className="underline" onClick={() => {
              setLoading(true);
              setError(false);
              setRetry(retry + 1);
            }}>ลองอีกครั้ง</button></p>}
            {!loading && !error && (posts.length === 0 || (kind === "saved" && posts.every((post) => activity[post.id]?.saved === false)))
              && <p className="text-sm text-[var(--muted)]">ยังไม่มีโพสต์ในหมวดนี้</p>}
            {!loading && !error && hasMore && <button type="button" className="bp-secondary mt-4" onClick={() => {
              setLoading(true);
              setPage(page + 1);
            }}>ดูโพสต์เพิ่มเติม</button>}
          </section>
          <aside aria-label="ลิงก์ข่าวและคอร์ส" className="rounded-[9px] border border-[var(--line)] bg-[var(--surface)] p-5">
            {news.length > 0 && <>
              <h2 className="text-base font-bold">ข่าวล่าสุด</h2>
              <ul className="mt-2 divide-y divide-[var(--line)]">
                {news.map((item) => <li key={item.id}>
                  <button type="button" onClick={() => {
                    if (posts.some((post) => post.id === item.id)) document.getElementById(item.id)?.scrollIntoView();
                    else filter("news");
                  }} className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm font-semibold text-[#00566b]">
                    {item.title}<ArrowRight size={16} aria-hidden="true" />
                  </button>
                </li>)}
              </ul>
            </>}
            <Link href="/learn" className="mt-3 flex items-center justify-between gap-3 text-sm font-semibold text-[#00566b]">
              รู้จักบ้านฟิสิกส์<ArrowRight size={16} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </main>
    </div>
    <nav aria-label="เมนูมือถือ" className="quiet-mobile-nav"><FeedNavigation /></nav>
  </div>;
}
