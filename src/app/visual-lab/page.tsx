"use client";

import Link from "next/link";
import {useEffect,useState} from "react";
import {VISUAL_LAB,getVisual} from "@/lib/visual-lab";
import {VisualLab} from "@/components/classroom/VisualLab";

export default function VisualLabPage(){
  const [selected,setSelected]=useState<string>(VISUAL_LAB[0].id);
  const modules=VISUAL_LAB.filter(v=>v.id==="spinning-top"||v.id==="relative-motion");
  useEffect(()=>{
    const visual=getVisual(new URLSearchParams(window.location.search).get("visual"));
    if(visual)setSelected(visual.id);
  },[]);
  return <main className="mx-auto max-w-6xl px-4 py-6 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-4"><Link href="/" className="font-bold tracking-widest">BAANPHYS</Link><div className="flex flex-wrap items-center gap-2"><Link href="/admin/content" className="rounded-lg border px-3 py-2 text-xs">จัดการสื่อในบทเรียน</Link><Link href="/courses" className="rounded-lg border px-3 py-2 text-xs">ห้องเรียน</Link></div></header>
    <h1 className="mt-5 text-2xl font-semibold">Visual Lab</h1>
    <nav aria-label="Visual Lab modules" className="my-4 flex flex-wrap gap-2">{modules.map(v=>{const active=v.id==="relative-motion"?selected.startsWith("relative-motion"):selected===v.id;return <button key={v.id} type="button" onClick={()=>setSelected(v.id)} aria-pressed={active} className={`rounded-xl border px-4 py-3 text-left transition-colors ${active?"border-teal-700 bg-[#eaf4ef] text-teal-900":"bg-white text-slate-600 hover:border-teal-500"}`}><span className="block text-xs text-slate-500">{v.chapter}</span><b className="block text-sm">{v.title}</b></button>;})}</nav>
    <VisualLab key={selected} id={selected}/>
  </main>;
}
