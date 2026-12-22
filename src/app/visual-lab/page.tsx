"use client";

import Link from "next/link";
import {useState} from "react";
import {VISUAL_LAB} from "@/lib/visual-lab";
import {VisualLab} from "@/components/classroom/VisualLab";

export default function VisualLabPage(){
  const [selected,setSelected]=useState<string>(VISUAL_LAB[0].id);
  const chapters=[...new Set(VISUAL_LAB.map(v=>v.chapter))];
  return <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"><Link href="/" className="font-bold tracking-widest">BAANPHYS</Link><Link href="/courses" className="rounded-lg border px-3 py-2 text-sm">ห้องเรียน</Link></header>
    <h1 className="mt-7 text-2xl font-semibold">Visual Lab</h1><p className="mt-2 text-sm text-[var(--muted)]">คลังภาพประกอบฟิสิกส์แบบ Interactive</p>
    <div className="mt-5 grid gap-4 md:grid-cols-[230px_minmax(0,1fr)]"><aside className="space-y-2">{chapters.map(chapter=><section key={chapter} className="space-y-2"><h2 className="text-sm font-semibold">{chapter}</h2>{VISUAL_LAB.filter(v=>v.chapter===chapter).map(v=><button key={v.id} type="button" onClick={()=>setSelected(v.id)} aria-pressed={v.id===selected} className={`block w-full rounded-xl border p-3 text-left ${v.id===selected?"border-teal-600 bg-[#eaf4ef]":"bg-white"}`}><b className="block text-sm">{v.title}</b><span className="mt-1 block text-xs text-slate-600">{v.subtitle}</span></button>)}</section>)}<Link href="/admin/content" className="inline-block text-sm text-teal-800 underline">จัดการสื่อในบทเรียน</Link></aside><VisualLab key={selected} id={selected}/></div>
  </main>;
}
