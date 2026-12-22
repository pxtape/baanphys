"use client";
import {ChapterPhysicsArt,PhysicsIdentityStyles} from "./PhysicsIdentity";
import {PHYSICS_CHAPTERS,type PhysicsChapterKey} from "@/lib/physics-visuals";
import {ExplorerMark,ExplorerBadge} from "./ExplorerStudio";
import {QuietCurrentLesson,QuietStudioStyles} from "./QuietStudio";
import {CalendarDays,Newspaper,UserRound} from "lucide-react";
import {TorqueLesson} from "./TorqueLesson";
import {QuestionChecklist} from "./QuestionChecklist";
import {VisualLab} from "./VisualLab";
import {getVisual, parseVisualInstructions} from "@/lib/visual-lab";

import Link from "next/link";
import {StudentSupport} from "./StudentSupport";
import { StudyDashboard } from "./StudyDashboard";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, Check,
  CirclePlay, Clock3, FileText, Flag, GraduationCap, LayoutGrid, LockKeyhole,
  LogOut, Maximize, Minimize, Route,
} from "lucide-react";
import {
  COURSES, PRE_POSN_LEVELS, catalogLevels,displayLevelNumber,formatStudyTime,
  type CourseDefinition, type CourseId, type CourseLevel, type Enrollment, type LearningItem,
} from "@/lib/course-catalog";
import { setClassroomTask } from "@/app/courses/actions";
import { createClient } from "@/lib/supabase/client";

type StudentClassroomProps = {
  expiredCourseIds?:string[];
  demo?: boolean;
  user: { id: string; displayName: string; username: string };
  enrollments: Enrollment[];
  items: LearningItem[];
  completedItemIds: string[];
  setupRequired?: boolean;
  courseLevels?: Partial<Record<CourseId, CourseLevel[]>>;
  directDrive?: boolean;
};

function readDemoEnrollments(studentId: string, fallback: Enrollment[]): Enrollment[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(`baanphys:demo:enrollments:${studentId}`) ?? "null");
    if (!Array.isArray(stored)) return fallback;
    return stored.filter((item): item is Enrollment => Boolean(item && typeof item === "object"
      && item.studentId === studentId && COURSES.some((course) => course.id === item.courseId)
      && Number.isInteger(item.unlockedLevel) && item.unlockedLevel >= 1 && item.unlockedLevel <= (COURSES.find(c=>c.id===item.courseId)?.levelCount??200)));
  } catch { return fallback; }
}

function readDemoCompleted(studentId: string, fallback: string[]): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(`baanphys:demo:completed:${studentId}`) ?? "null");
    return Array.isArray(stored) ? stored.filter((item): item is string => typeof item === "string") : fallback;
  } catch { return fallback; }
}

function CourseCard({ course, enrollment, selected, onClick }: {
  course: CourseDefinition; enrollment?: Enrollment; selected: boolean; onClick: () => void;
}) {
  const locked = !enrollment;
  return <button type="button" onClick={onClick} aria-pressed={selected}
    aria-label={`${course.title}${locked ? " ดูโครงคอร์ส · ยังไม่ปลดล็อก" : " เปิดคอร์ส"}`}
    className={`lab-course group relative flex min-h-[158px] flex-col overflow-hidden rounded-2xl border p-5 text-left transition ${selected ? "border-[#568677] bg-[#528273] text-white" : locked ? "border-[#e4e8e4] bg-[#f3f4f0] text-[#87918d]" : "border-[#dce4de] bg-white text-[#172b3a] hover:border-[#167a72]"}`}>
    <span className={`flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.16em] ${selected ? "text-[#e2eee6]" : "text-[#8a9790]"}`}>
      <GraduationCap size={14}/>{course.subtitle}
    </span>
    <span className="mt-4 flex items-center justify-between gap-3">
      <span className="text-xl font-semibold tracking-tight">{course.title}</span>
      {locked ? <LockKeyhole size={19} strokeWidth={1.7}/> : <ArrowRight size={20} className="transition group-hover:translate-x-1"/>}
    </span>
    <span className={`mt-auto pt-3 text-[11px] ${selected ? "text-[#e2eee6]" : "text-[#87918d]"}`}>
      {locked ? "รอเปิดสิทธิ์เข้าเรียน" : course.levelCount ? `เปิดถึง Level ${displayLevelNumber(course.id,enrollment.unlockedLevel)}` : "ได้รับสิทธิ์เข้าเรียนแล้ว"}
    </span>
    {selected && <span className="absolute -bottom-10 -right-6 h-28 w-28 rounded-full border border-white/10"/>}
  </button>;
}

function getLevels(course: CourseDefinition): CourseLevel[] {
  if (catalogLevels(course.id).length) return catalogLevels(course.id);
  return Array.from({ length: course.levelCount ?? 0 }, (_, index) => ({
    number: index + 1, title: "รอข้อมูลบทเรียน", section: course.title,
    durationMinutes: null, isPlaceholder: true,
  }));
}

const EXPEDITIONS = [
  { start: 1, end: 3, title: "เริ่มออกเดินทาง", topic: "การเคลื่อนที่แนวตรง", note: "อ่านการเคลื่อนที่ให้เป็นภาษาเดียวกับธรรมชาติ", color: "#167a72", paper: "#eaf3ed", art: "motion" },
  { start: 4, end: 10, title: "ทำความรู้จักกับแรง", topic: "นิวตันและการเคลื่อนที่", note: "จากลูกบอลหนึ่งลูก สู่กฎที่อธิบายทั้งโลก", color: "#3e7095", paper: "#edf3f8", art: "force" },
  { start: 11, end: 17, title: "มองให้เห็นสิ่งที่ซ่อนอยู่", topic: "พลังงาน โมเมนตัม และการสั่น", note: "เชื่อมพลังงาน การชน การหมุน และการสั่น", color: "#89602e", paper: "#faf1df", art: "energy" },
  { start: 18, end: 21, title: "โลกที่ไหลและเปลี่ยนแปลง", topic: "ของไหลและความร้อน", note: "สำรวจสิ่งที่เกิดขึ้นในน้ำ อากาศ และอุณหภูมิ", color: "#387c91", paper: "#e9f4f5", art: "fluid" },
  { start: 22, end: 28, title: "จุดประกายความเข้าใจ", topic: "ประจุไฟฟ้าและวงจร", note: "ตามรอยประจุ จากสนามที่มองไม่เห็นสู่หลอดไฟ", color: "#7a6197", paper: "#f2edf7", art: "electric" },
  { start: 29, end: 30, title: "ตามลำแสงไป", topic: "แสง", note: "มองโลกอีกครั้ง ผ่านเลนส์และการหักเห", color: "#a55c53", paper: "#fcf0e9", art: "light" },
  { start: 31, end: 31, title: "สำรวจโลกของแก๊ส", topic: "แก๊สและความชื้น", note: "จากอนุภาคเล็ก ๆ สู่ปรากฏการณ์รอบตัว", color: "#527951", paper: "#edf4e7", art: "gas" },
  { start: 32, end: 32, title: "อีกหนึ่งแรงที่มองไม่เห็น", topic: "แม่เหล็ก", note: "จุดหมายสุดท้ายของ Pre-POSN และจุดเริ่มต้นถัดไป", color: "#536695", paper: "#edf0f9", art: "magnet" },
];

function LevelPathway({ levels, unlockedLevel, selectedLevel, completedItemIds, items, demo, onSelect, themed,courseId,torqueUnlockedSteps=1 }: {
  levels: CourseLevel[]; unlockedLevel: number; selectedLevel: number | null;
  torqueUnlockedSteps?:number;courseId:CourseId;completedItemIds: string[]; items: LearningItem[]; demo: boolean; onSelect: (level: number) => void; themed: boolean;
}) {
  const sectionArt:Record<string,PhysicsChapterKey>={"Maths for Physics":"motion",Mechanics:"force","Mechanics of Rotation":"force",Electrostatics:"electric","Direct Current":"electric",Heat:"fluid",Thermodynamics:"gas",Wave:"light",Electromagnetic:"magnet","AC circuit":"electric","Quantum Mechanics":"light",Relativity:"motion"};
  const grouped=Array.from(new Set(levels.map(l=>l.section))).filter(Boolean).map(section=>{const rows=levels.filter(l=>l.section===section),art=sectionArt[section]??"motion",identity=PHYSICS_CHAPTERS[art];return {start:rows[0].number,end:rows.at(-1)!.number,title:section,topic:section,note:"",color:identity.color,paper:identity.paper,art};});
  const chapters = courseId==="pre-posn" ? EXPEDITIONS : grouped.length?grouped : [{ start: 1, end: Infinity, title: "เส้นทางการเรียนรู้", topic: "ทีละก้าว สู่ความเข้าใจ", note: "เลือกด่านที่เปิดแล้วเพื่อเริ่มเรียน", color: "#167a72", paper: "#eaf3ed", art: "motion" }];
  return <div>
    <nav aria-label="เลือกหมวดบทเรียน" className="quiet-chapter-links"><label className="flex items-center gap-3 text-sm text-[#586b70]">หมวดบทเรียน<select aria-label="ไปยังหมวดบทเรียน" defaultValue="" onChange={e=>{if(e.target.value)document.getElementById(`expedition-${e.target.value}`)?.scrollIntoView({behavior:"smooth",block:"start"});}} className="min-h-10 max-w-full rounded-md border border-[#ddd7ca] bg-[#fffdf8] px-3 py-2 text-sm"><option value="">เลือกหมวดที่ต้องการดู</option>{chapters.filter(ch=>levels.some(l=>l.number>=ch.start&&l.number<=ch.end)).map(ch=><option key={ch.start} value={ch.start}>{ch.topic}</option>)}</select></label></nav>
    <div className="space-y-7">{chapters.map((chapter, chapterIndex) => {
      const chapterLevels = levels.filter(l => l.number >= chapter.start && l.number <= chapter.end);
      if (!chapterLevels.length) return null;
      const identity=PHYSICS_CHAPTERS[chapter.art as PhysicsChapterKey];
      const active = chapterLevels.some(l => l.number === unlockedLevel);
      const passed = chapterLevels.filter(l => l.number < unlockedLevel).length;
      return <section key={chapter.start} id={`expedition-${chapter.start}`} aria-label={chapter.topic} style={{"--chapter-color":chapter.color,"--identity-color":identity.color,"--identity-paper":identity.paper} as React.CSSProperties} className={`expedition ${themed?"physics-chapter":""} scroll-mt-6 overflow-hidden rounded-[24px] border ${active ? "border-[#a2bdab] shadow-[0_8px_32px_#183e2310]" : "border-[#dfe5db]"}`}>
        <div className="quiet-chapter-head relative flex min-h-40 items-center justify-between gap-3 overflow-hidden px-5 py-6 sm:px-7" style={{backgroundColor:chapter.paper}}>
          <ExplorerBadge metal={courseId==="camp-1"?"silver":courseId==="camp-2"?"gold":"copper"}/><div className="explorer-chapter-copy relative z-10 max-w-[65%]"><p className="text-[10px] font-bold uppercase tracking-[.18em]" style={{color:chapter.color}}>EXPEDITION {String(chapterIndex+1).padStart(2,"0")} · LEVEL {displayLevelNumber(courseId,chapterLevels[0].number)}–{displayLevelNumber(courseId,chapterLevels.at(-1)!.number)}</p><h3 className="mt-2 text-xl font-semibold leading-8 tracking-tight text-[#203b3b] sm:text-2xl">{courseId==="pre-posn"?identity.name:chapter.title}</h3><p className="mt-2 text-sm font-medium" style={{color:chapter.color}}>{courseId==="pre-posn"?chapter.topic:`${chapterLevels.length} บทเรียน`}</p><p className="mt-2 hidden text-xs leading-6 text-[#5f7065] sm:block">{chapter.note}</p></div>
          {themed&&<ChapterPhysicsArt identity={chapter.art as PhysicsChapterKey} campArt={courseId!=="pre-posn"?`${courseId.replace("camp-","camp")}-${chapter.start}`:undefined}/>}
        </div>
        <div className="quiet-chapter-body bg-white px-4 pb-6 pt-4 sm:px-7"><div className="mb-5 flex items-center justify-between gap-3 text-xs text-[#657568]"><span>{active ? "คุณกำลังสำรวจหมวดนี้" : passed === chapterLevels.length ? "ผ่านหมวดนี้แล้ว" : "เส้นทางข้างหน้า"}</span><span>{passed} / {chapterLevels.length} ด่านที่ผ่าน</span></div>
          <div className="expedition-trail relative grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{chapterLevels.map(level => {
            const locked = level.number > unlockedLevel;
            const tasks = items.filter(item => item.levelNumber === level.number);
            const done = tasks.filter(item => completedItemIds.includes(item.id)).length;
            const allStepsOpen = courseId !== "camp-2" || level.number !== 2 || torqueUnlockedSteps === 3;
            const waiting = allStepsOpen && level.number === unlockedLevel && tasks.length > 0 && done === tasks.length;
            const current = level.number === unlockedLevel;
            const passedLevel = level.number < unlockedLevel;
            return <button id={`level-${level.number}`} key={level.number} type="button" disabled={locked} onClick={() => onSelect(level.number)} aria-pressed={selectedLevel===level.number} aria-label={`Level ${displayLevelNumber(courseId,level.number)} ${level.title}${locked ? " ยังไม่ปลดล็อก" : current ? " เลเวลปัจจุบัน" : " เปิดบทเรียน"}`} className={`quiet-level ${current?"is-current":""} relative flex min-h-28 items-center gap-3 rounded-2xl border p-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#167a72] ${current ? waiting ? "border-[#c5a56c] bg-[#fff7e4]" : "border-[#167a72] bg-[#edf7f1] shadow-[0_4px_0_#167a7220]" : locked ? "border-[#e4e8e0] bg-[#f7f8f4]" : "border-[#cbdccc] bg-white hover:-translate-y-0.5 hover:border-[#167a72]"}`}>
              <span className={`quiet-level-number relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-bold ${current ? waiting ? "bg-[#a77d39] text-white" : "bg-[#167a72] text-white" : passedLevel ? "bg-[#deeddf] text-[#377549]" : "bg-[#e9ede5] text-[#637365]"}`}>{displayLevelNumber(courseId,level.number)}{current&&<span className="quiet-current-label">เลเวลปัจจุบัน</span>}{passedLevel && <Check size={14} className="absolute -bottom-1 -right-1 rounded-full bg-[#387f51] p-0.5 text-white"/>}{locked && <LockKeyhole size={12} className="absolute -right-1 -top-1 rounded-full bg-[#e1e7da] p-0.5"/>}</span>
              <span className="quiet-level-copy min-w-0 flex-1"><span className="quiet-level-title block text-sm font-semibold leading-6 text-[#30483e]">{level.title}</span>{(level.durationMinutes != null || level.questionCount != null) && <span className="quiet-level-meta mt-1 flex items-center gap-1 text-[11px] text-[#627465]">{level.durationMinutes != null && <><Clock3 size={11}/>{formatStudyTime(level.durationMinutes)}</>}{level.questionCount != null ? `${level.durationMinutes != null ? " · " : ""}${level.questionCount} ข้อ` : ""}{demo && level.durationMinutes != null ? " · ตัวอย่าง" : ""}</span>}{current && <span className={`quiet-level-state mt-2 block text-[11px] font-semibold ${waiting ? "text-[#8a652c]" : "text-[#167a72]"}`}>{waiting ? "ทำครบแล้ว · ติดต่อ LINE" : "เรียนต่อจากตรงนี้ →"}</span>}{!locked && tasks.length>0 && <span className="mt-2 block h-1 rounded-full bg-[#dfe8dd]"><span className="block h-1 rounded-full bg-[#438c66]" style={{width:`${done/tasks.length*100}%`}}/></span>}</span>
            </button>;
          })}</div>
        </div>
      </section>;
    })}</div>
    <style>{`.expedition-trail::before {content:"";position:absolute;left:38px;top:30px;bottom:30px;border-left:2px dashed #c6d6c3;} @media(min-width:640px){.expedition-trail::before{left:25px;right:25px;top:55px;bottom:auto;border-left:0;border-top:2px dashed #c6d6c3;}}`}</style>
    <div className="quiet-bottom-note mt-8 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[#cdd9c8] px-5 py-6 text-sm text-[#657a60]"><Flag size={18}/><span>ทุกด่านคืออีกก้าวของความเข้าใจ · แล้วเจอกันที่ค่าย สอวน.</span></div>
  </div>;
}

export function LessonPanel({ preview=false, userId,onQuestionCompletion, level, items, completedIds, pendingItem, error, demo, directDrive, watermarkLabel, onToggle, onClose }: {
  preview?:boolean; userId:string; onQuestionCompletion:(itemId:string,done:boolean)=>void; level: CourseLevel; items: LearningItem[]; completedIds: string[]; pendingItem: string | null;
  error: string; demo: boolean;
  directDrive?: boolean; watermarkLabel?: string;
  onToggle: (itemId: string, done: boolean) => void; onClose: () => void;
}) {
  const [questionCounts,setQuestionCounts]=useState<Record<string,number>>({});
  const questionItems=items.filter(i=>i.kind!=="video"&&i.questionCount!=null&&i.questionCount>0);
  const questionTotal=questionItems.reduce((sum,i)=>sum+i.questionCount!,0);
  const questionDone=questionItems.reduce((sum,i)=>sum+(questionCounts[i.id]??0),0);
  const [openMedia, setOpenMedia] = useState<string | null>(items.find(item => (preview || item.kind === "video") && (item.hasMedia ?? Boolean(item.driveFileId)))?.id ?? null);
  const [openVisual,setOpenVisual]=useState<string|null>(null);
  const selectedVisual=getVisual(parseVisualInstructions(items.find(i=>i.id===openVisual)?.instructions??"").visualId);
  const [kindFilter,setKindFilter]=useState<"all"|LearningItem["kind"]>("all");
  const mediaItem=items.find(item=>openMedia===item.id||openMedia===`${item.id}:answer`||openMedia===`${item.id}:solution`);
  const answerOpen=Boolean(mediaItem&&openMedia===`${mediaItem.id}:answer`),solutionOpen=Boolean(mediaItem&&openMedia===`${mediaItem.id}:solution`);
  const mediaFileId=mediaItem?(answerOpen?mediaItem.answerFileId:solutionOpen?mediaItem.solutionFileId:mediaItem.driveFileId):null;
  const mediaTitle=mediaItem?`${mediaItem.title}${answerOpen?" — Answer only":solutionOpen?" — Full solution":""}`:"";
  const validMediaFile=Boolean(mediaFileId&&/^[a-zA-Z0-9_-]{10,200}$/.test(mediaFileId));
  const isVideo=mediaItem?.kind==="video";
  const [mediaError, setMediaError] = useState("");
  const [mediaFullscreen, setMediaFullscreen] = useState(false);
  const mediaWrapperRef = useRef<HTMLDivElement>(null);
  const doneCount = items.filter((item) => completedIds.includes(item.id)).length;
  useEffect(() => {
    const handleFullscreenChange = () => setMediaFullscreen(Boolean(mediaWrapperRef.current && document.fullscreenElement === mediaWrapperRef.current));
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  async function toggleMediaFullscreen() {
    setMediaError("");
    try {
      if (document.fullscreenElement === mediaWrapperRef.current) await document.exitFullscreen();
      else if (mediaWrapperRef.current?.requestFullscreen) await mediaWrapperRef.current.requestFullscreen();
      else setMediaError("เบราว์เซอร์นี้ยังไม่รองรับการขยายเต็มจอ กรุณาดูในหน้าต่างนี้");
    } catch {
      setMediaError("ขยายเต็มจอไม่สำเร็จ กรุณาลองอีกครั้ง หรือดูในหน้าต่างนี้");
    }
  }
  return <section aria-label={`รายการเรียน Level ${level.displayNumber??level.number}`} className="explorer-lesson overflow-hidden rounded-2xl border border-[#dce5dd] bg-white shadow-[0_8px_24px_#172b3a04]">
    <div className="bp-reader-head explorer-lesson-head border-b border-[#e5eae2] bg-[#f3f6ef] p-5">
      <div className="flex items-center justify-between"><p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#6d8875]">ห้องเรียนของคุณ</p><button type="button" onClick={onClose} aria-label={preview?"กลับไปแก้ไข":"กลับไปเส้นทางเรียน"} className="inline-flex items-center gap-2 rounded-md border border-[#ccd8ca] bg-white px-3 py-2 text-sm text-[#34483d]"><ArrowLeft size={16}/> {preview?"กลับไปแก้ไข":"กลับไปเส้นทางเรียน"}</button></div>
      <p className="mt-4 text-xs font-semibold text-[#167a72]">LEVEL {String(level.displayNumber??level.number).padStart(2, "0")}</p>
      <h3 className="mt-1 text-xl font-semibold leading-8 tracking-tight text-[#172b3a]">{level.title}</h3>
      {(level.durationMinutes != null || level.questionCount != null) && <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#7c8d7e]">{level.durationMinutes != null && <><Clock3 size={13}/>{formatStudyTime(level.durationMinutes)}</>}{level.questionCount != null ? `${level.durationMinutes != null ? " · " : ""}${level.questionCount} ข้อ` : ""}{demo && level.durationMinutes != null ? " · ตัวอย่าง" : ""}</div>}
    </div>
    <div className="bp-reader-layout"><div className="bp-reader-viewer">            {selectedVisual ? <VisualLab key={selectedVisual.id} id={selectedVisual.id}/> : mediaItem && !demo ? <><div ref={mediaWrapperRef} className="classroom-media-shell relative mt-4 overflow-hidden rounded-lg bg-[#172b3a]">
              <iframe title={mediaTitle} src={directDrive && validMediaFile ? `https://drive.google.com/file/d/${mediaFileId}/preview` : `/courses/media/${encodeURIComponent(mediaItem.id)}${answerOpen ? "?variant=answer" : solutionOpen ? "?variant=solution" : ""}`} className={`classroom-media-frame ${!isVideo?"bp-pdf-frame":""} aspect-video w-full border-0`} allow={directDrive ? "fullscreen 'none'" : "fullscreen"} allowFullScreen={!directDrive} referrerPolicy="no-referrer" sandbox={isVideo ? "allow-scripts allow-same-origin allow-presentation" : "allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-downloads"}/>
              {isVideo && <div aria-hidden="true" className="absolute right-0 top-0 z-20 h-16 w-16 bg-transparent" onContextMenu={event => event.preventDefault()}/> }
              {directDrive && isVideo && <span className="classroom-account-mark pointer-events-none absolute z-10 max-w-[75%] rounded bg-black/25 px-3 py-2 text-[10px] text-white/70">{watermarkLabel}<br/>{new Date().toLocaleDateString("th-TH")}</span>}
              <div className="flex shrink-0 items-center justify-end bg-[#172b3a] px-3 py-2"><button type="button" onClick={() => void toggleMediaFullscreen()} className="inline-flex items-center gap-1.5 rounded border border-white/20 px-2.5 py-1.5 text-[10px] text-white hover:bg-white/10">{mediaFullscreen ? <Minimize size={12}/> : <Maximize size={12}/>} {mediaFullscreen ? "ออกจากเต็มจอ" : "ขยายเต็มจอ"}</button></div>
            </div>{!isVideo && directDrive && validMediaFile && <a href={`https://drive.google.com/file/d/${mediaFileId}/view`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex text-xs font-semibold text-[#167a72] underline">เปิด / ดาวน์โหลด {mediaTitle} ที่ Google Drive ↗</a>}{mediaError && <p role="alert" className="mt-2 text-[11px] leading-6 text-[#ad6246]">{mediaError}</p>}</> : <div className="bp-reader-placeholder"><BookOpen size={34}/><p>{demo?"พื้นที่เปิดวิดีโอและเอกสาร":"เลือกวิดีโอ ชีท หรือเฉลยเพื่อเปิดที่นี่"}</p><small>{demo?"ตัวอย่างนี้ยังไม่มีไฟล์จริง":"ดูไฟล์ไปพร้อมกับอัปเดตข้อที่ทำได้"}</small></div>}{!selectedVisual&&mediaItem&&!demo&&<p className="bp-reader-title">{mediaTitle}</p>}</div><div className="bp-reader-content">
      <div className="bp-reader-tabs" role="group" aria-label="แสดงรายการตามประเภท">{([{kind:"all",label:"ทั้งหมด"},{kind:"video",label:"วิดีโอ"},{kind:"sheet",label:"ชีท"},{kind:"homework",label:"HW"}] as const).map(({kind,label})=><button key={kind} type="button" aria-pressed={kindFilter===kind} onClick={()=>setKindFilter(kind)}>{label} <span className="opacity-75">{kind==="all"?items.length:items.filter(i=>i.kind===kind).length}</span></button>)}</div>
      <div className="flex items-center justify-between"><h4 className="text-sm font-semibold">สิ่งที่ต้องทำในเลเวลนี้</h4><span className="rounded-full bg-[#edf3ec] px-2.5 py-1 text-[10px] text-[#6f8b72]">{doneCount} / {items.length}</span></div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-[#eef1eb]"><div className="h-full rounded-full bg-[#167a72] transition-all" style={{ width: `${items.length ? doneCount / items.length * 100 : 0}%` }}/></div>
      {demo && <p className="mt-3 text-[10px] leading-5 text-[#92784f]">รายการและเวลาในหน้านี้เป็นตัวอย่างสำหรับลองระบบ</p>}
      {items.length === 0 && <div className="my-5 rounded-xl border border-dashed border-[#dce5d6] px-4 py-6 text-center"><BookOpen size={24} className="mx-auto text-[#9aaa95]"/><p className="mt-3 text-xs font-medium text-[#60705f]">กำลังจัดเตรียมเนื้อหาเลเวลนี้</p><p className="mt-1.5 text-[11px] leading-5 text-[#91998a]">จะมีรายการวิดีโอ การบ้าน และเวลาแนะนำที่นี่</p></div>}
      {questionTotal>0&&<p className="mt-3 text-xs font-semibold text-teal-800">ข้อที่ทำใน Level นี้: {questionDone} / {questionTotal} ข้อ{questionItems.some(i=>questionCounts[i.id]===undefined)?" · กำลังโหลด…":""}</p>}
      <div className="bp-reader-list mt-2 divide-y divide-[#edf0e9]">
        {items.filter(item=>kindFilter==="all"||item.kind===kindFilter).map((item) => {
          const checked = completedIds.includes(item.id);
          const isVideo = item.kind === "video";
          const hasQuestions = !isVideo && item.questionCount != null && item.questionCount > 0;
          const hasMedia = item.hasMedia ?? Boolean(item.driveFileId);
          const {instructions,visualId}=parseVisualInstructions(item.instructions);
          const visual=getVisual(visualId);
          return <article key={item.id} className="py-4">
            <div className="flex items-start gap-3">{!hasQuestions && <input type="checkbox" id={`task-${item.id}`} checked={checked} disabled={pendingItem !== null}
              onChange={(event) => onToggle(item.id, event.target.checked)} aria-label={`เรียนครบ ${item.title}`}
              className="mt-1 h-4 w-4 shrink-0 accent-[#167a72] disabled:opacity-50"/>}
              <div className="min-w-0 flex-1"><label htmlFor={`task-${item.id}`} className={`cursor-pointer text-xs font-semibold leading-6 ${checked ? "text-[#829080] line-through decoration-[#b4c2ae]" : "text-[#34483d]"}`}>{isVideo ? "ดูคลิป: " : item.kind === "sheet" ? "ชีทประกอบ: " : "ทำ HW: "}{item.title}</label>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[#586954]"><span className="inline-flex items-center gap-1">{isVideo ? <CirclePlay size={11}/> : <FileText size={11}/>} {isVideo ? "วิดีโอ" : item.kind === "sheet" ? "ชีท / เอกสาร" : "การบ้าน"}</span><span>·</span><span>{item.durationMinutes === null ? isVideo ? "ดูเวลาจากเครื่องเล่น" : "ยังไม่ระบุเวลาทำ" : `${isVideo ? "เวลาดู " : "เวลาประมาณ "}${formatStudyTime(item.durationMinutes)}`}</span></div>
                {item.recommendedMinutes !== null && <p className="mt-1 text-[10px] leading-5 text-[#586954]">เวลาแนะนำ {formatStudyTime(item.recommendedMinutes)}</p>}
                {!isVideo && item.questionCount == null && <p className="mt-2 text-[11px] text-[#71806a]">รอแอดมินกำหนดจำนวนข้อในไฟล์นี้ จึงจะแสดงปุ่มติ๊กทีละข้อ</p>}
                {hasQuestions && <QuestionChecklist userId={userId} itemId={item.id} total={item.questionCount!} title={item.title} demo={demo} preview={preview} onCompletion={(done,count)=>{setQuestionCounts(previous=>({...previous,[item.id]:count}));onQuestionCompletion(item.id,done);}}/>}
                {instructions && <p className="mt-2 whitespace-pre-line text-[11px] leading-6 text-[#71806a]">{instructions}</p>}
                {visual&&<button type="button" aria-pressed={openVisual===item.id} onClick={()=>{setOpenVisual(openVisual===item.id?null:item.id);setOpenMedia(null);}} className="mt-2 block rounded-md border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">Visual Lab: {visual.title}</button>}
                <button type="button" disabled={!hasMedia || demo} onClick={() => { setOpenVisual(null); setOpenMedia(openMedia === item.id ? null : item.id); setMediaError(""); }}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-[#dfe7d8] px-2.5 py-1.5 text-[10px] font-medium text-[#167a72] transition hover:bg-[#f3f7ee] disabled:cursor-default disabled:border-[#edf0e8] disabled:text-[#a0a895]">
                  {isVideo ? <CirclePlay size={12}/> : <FileText size={12}/>} {hasMedia && !demo ? openMedia === item.id ? isVideo ? "ซ่อนวิดีโอ" : "ซ่อนเอกสาร" : isVideo ? "เริ่มดูวิดีโอ" : item.kind === "sheet" ? "เปิดชีท" : "เปิดการบ้าน" : "รอเพิ่มไฟล์จริง"}
                </button>
                {!isVideo && directDrive && !demo && item.driveFileId && /^[a-zA-Z0-9_-]{10,200}$/.test(item.driveFileId) && <a href={`https://drive.google.com/file/d/${item.driveFileId}/view`} target="_blank" rel="noopener noreferrer" className="ml-3 inline-flex text-xs font-semibold text-[#167a72] underline">เปิด / ดาวน์โหลด PDF ที่ Google Drive ↗</a>}
                {!isVideo && <div className="mt-3 rounded-lg bg-[#f1f5ef] p-3"><p className="mb-2 text-xs font-semibold text-[#34483d]">ดูเฉลย · เปิดได้ทันที</p><div className="flex flex-wrap gap-2">{([{key: "answer", label: "Answer only", file: item.answerFileId}, {key: "solution", label: "Full solution", file: item.solutionFileId}] as const).map(option => <button key={option.key} type="button" disabled={!option.file || demo} aria-pressed={openMedia === `${item.id}:${option.key}`} onClick={() => { setOpenVisual(null); setOpenMedia(openMedia === `${item.id}:${option.key}` ? null : `${item.id}:${option.key}`); setMediaError(""); }} className="rounded-lg border border-[#bbcebb] bg-white px-3 py-2 text-xs font-semibold text-[#167a72] disabled:opacity-50">{option.label}{!option.file ? " · รอเพิ่มไฟล์" : ""}</button>)}</div></div>}
              </div>
            </div>

          </article>;
        })}
      </div>
      {kindFilter!=="all"&&!items.some(i=>i.kind===kindFilter)&&<p className="bp-reader-empty">ยังไม่มีรายการประเภทนี้ในเลเวลนี้</p>}
      {error && <p role="alert" className="mt-3 rounded-lg bg-[#fff2ed] px-3 py-2 text-xs leading-6 text-[#b15d43]">{error}</p>}
      {demo && <p className="mt-3 text-center text-[10px] leading-5 text-[#9ba391]">ลองติ๊กได้ ข้อมูลตัวอย่างเก็บเฉพาะเบราว์เซอร์นี้</p>}
    </div></div>
    <style>{`
      .classroom-media-shell:fullscreen { display: flex; flex-direction: column; width: 100%; height: 100%; margin: 0; border-radius: 0; background: #172b3a; }
      .classroom-media-shell:fullscreen .classroom-media-frame { flex: 1; min-height: 0; height: auto; aspect-ratio: auto; }
      .classroom-account-mark { left: 5%; top: 13%; animation: classroom-mark 29s steps(1,end) infinite; }
      @keyframes classroom-mark { 25% {left:40%;top:25%} 50% {left:10%;top:65%} 75% {left:40%;top:70%} }
      @media(prefers-reduced-motion:reduce) { .classroom-account-mark {animation:none} }
    `}</style>
  </section>;
}

function StudentLesson({torque,unlockedSteps,...props}:React.ComponentProps<typeof LessonPanel>&{torque:boolean;unlockedSteps:number}){
  return torque?<TorqueLesson {...props} unlockedSteps={unlockedSteps}/>:<LessonPanel {...props}/>;
}

export function StudentClassroom({ expiredCourseIds=[],demo = false, user, enrollments: initialEnrollments, items, completedItemIds, setupRequired = false, courseLevels, directDrive = false }: StudentClassroomProps) {
  const [enrollments, setEnrollments] = useState(initialEnrollments);
  const [completedIds, setCompletedIds] = useState(completedItemIds);
  const [selectedCourseId, setSelectedCourseId] = useState<CourseId | null>(initialEnrollments[0]?.courseId ?? "pre-posn");
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [error, setError] = useState("");

  const detailRef = useRef<HTMLDivElement>(null);
  const pathwayRef = useRef<HTMLElement>(null);
  const selectedCourse = COURSES.find((course) => course.id === selectedCourseId);
  const enrollment = enrollments.find((record) => record.courseId === selectedCourseId);
  const expired=Boolean(selectedCourseId&&expiredCourseIds.includes(selectedCourseId));
  const courseItems = items.filter((item) => item.courseId === selectedCourseId);
  const baseLevels = selectedCourse ? courseLevels?.[selectedCourse.id] ?? getLevels(selectedCourse) : [];
  const levels = demo ? baseLevels.map((record) => {
    const levelItems = courseItems.filter((item) => item.levelNumber === record.number);
    const durationMinutes = levelItems.length > 0 && levelItems.every((item) => item.durationMinutes !== null)
      ? levelItems.reduce((total, item) => total + (item.durationMinutes ?? 0), 0) : record.durationMinutes;
    return { ...record, durationMinutes };
  }) : baseLevels;
  const level = enrollment&&!expired?levels.find((record) => record.number === selectedLevel):undefined;
  const selectedLevelCount = levels.length || selectedCourse?.levelCount;
  const currentLevel = enrollment?.unlockedLevel ?? 1;
  const courseIsEnrolled = Boolean(enrollment);
  useEffect(() => { if (!demo) { setEnrollments(initialEnrollments); setCompletedIds(completedItemIds); } }, [demo, initialEnrollments, completedItemIds]);

  useEffect(() => {
    if (!demo) return;
    const sync = () => {
      setEnrollments(readDemoEnrollments(user.id, initialEnrollments));
      setCompletedIds(readDemoCompleted(user.id, completedItemIds));
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("baanphys:demo:update", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("baanphys:demo:update", sync);
    };
  }, [demo, user.id, initialEnrollments, completedItemIds]);



  useEffect(() => {
    if (selectedLevel !== null && (expired||selectedLevel > currentLevel)) setSelectedLevel(null);
  }, [currentLevel, selectedLevel,expired]);

  const linkedLevelHandled=useRef(false);
  useEffect(()=>{if(demo||linkedLevelHandled.current)return;const params=new URLSearchParams(window.location.search);const course=params.get("course"),number=Number(params.get("level"));if(course&&!expiredCourseIds.includes(course)&&Number.isInteger(number)&&number>0&&initialEnrollments.some(e=>e.courseId===course&&number<=e.unlockedLevel)){setSelectedCourseId(course as CourseId);setSelectedLevel(number);}linkedLevelHandled.current=true;},[demo,initialEnrollments,expiredCourseIds]);

  async function toggleTask(itemId: string, completed: boolean) {
    if (pendingItem !== null) return;
    setError("");
    const previous = completedIds;
    const next = completed ? Array.from(new Set([...previous, itemId])) : previous.filter((id) => id !== itemId);
    setCompletedIds(next);
    if (demo) {
      try {
        localStorage.setItem(`baanphys:demo:completed:${user.id}`, JSON.stringify(next));
        window.dispatchEvent(new Event("baanphys:demo:update"));
      }
      catch { setError("เบราว์เซอร์นี้ไม่อนุญาตให้บันทึกตัวอย่าง เมื่อรีเฟรชข้อมูลอาจกลับไปเริ่มต้น"); }
      return;
    }
    setPendingItem(itemId);
    try {
      const result = await setClassroomTask(itemId, completed);
      if (result.error) { setCompletedIds(previous); setError(result.error); }
    } catch { setCompletedIds(previous); setError("บันทึกความคืบหน้าไม่สำเร็จ กรุณาลองอีกครั้ง"); }
    finally { setPendingItem(null); }
  }

  function openLevel(number: number) {
    if (expired||!enrollment || number > enrollment.unlockedLevel) return;
    setSelectedLevel(number);
    setError("");
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  async function signOut() {
    try {
      const { error: signOutError } = await createClient().auth.signOut();
      if (signOutError) { setError("ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง"); return; }
      window.location.assign("/login");
    } catch { setError("ออกจากระบบไม่สำเร็จ กรุณาลองอีกครั้ง"); }
  }

  return <div className="quiet-studio physics-world min-h-screen bg-[#f4f6fb] text-[#172b3a]">
    {demo && <div className="border-b border-[#e6dfcb] bg-[#f6f0df] px-4 py-2 text-center text-[11px] leading-5 text-[#877346]">โครงร่างทดลอง · ใช้ข้อมูลตัวอย่าง · ยังไม่มีวิดีโอหรือบัญชีนักเรียนจริง <Link href="/preview/admin" className="ml-2 font-semibold underline underline-offset-2">ลองฝั่งแอดมิน ↗</Link></div>}
    <QuietStudioStyles/><PhysicsIdentityStyles/>
    <header className="lab-header border-b border-[#e3e7e0] bg-[#fafaf7]/95">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-5 py-4 sm:px-9 lg:px-12">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="บ้านฟิสิกส์ หน้าแรก"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#172b3a] text-white"><ExplorerMark strokeWidth={1.6}/></span><span><b className="block text-sm font-semibold">BAANPHYS</b><small className="block text-[9px] tracking-[.13em] text-[#839084]">PHYSICS LEARNING STUDIO</small></span></Link>
        <nav aria-label="เมนูห้องเรียน" className="hidden items-center gap-6 sm:flex"><span aria-current="page" className="inline-flex items-center gap-2 text-xs font-semibold text-[#167a72]"><LayoutGrid size={15}/>ห้องเรียนของฉัน</span>{demo ? <Link href="/preview/admin" className="text-xs text-[#8b9586]">ตัวอย่างหลังบ้าน</Link> : <Link href="/dashboard" className="text-xs text-[#8b9586]">แดชบอร์ด</Link>}</nav>
        <div className="flex items-center gap-3">{!demo&&<Link href="/profile" className="text-xs font-semibold text-[#527966]">โปรไฟล์ของฉัน</Link>}<span className="hidden text-right sm:block"><span className="block text-[11px] font-semibold text-[#55624e]">{user.displayName}</span><span className="mt-0.5 block text-[9px] text-[#9aa28d]">{demo ? "นักเรียนตัวอย่าง" : user.username}</span></span><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8ecdf] text-xs font-semibold text-[#6a7956]">{user.displayName.slice(0, 1)}</span>{demo ? <Link href="/login" className="ml-1 hidden rounded-lg border border-[#dce2d3] px-3 py-2 text-[10px] text-[#68785c] md:block">เข้าสู่ระบบจริง</Link> : <button type="button" onClick={() => void signOut()} className="rounded-lg p-2 text-[#8c9780] hover:bg-[#eef1e7]" aria-label="ออกจากระบบ"><LogOut size={16}/></button>}</div>
      </div>
    </header>
    <div className="quiet-layout"><aside className="quiet-rail" aria-label="เมนูหลัก"><Link href="/" className="quiet-brand"><ExplorerMark/>BAANPHYS</Link><nav><Link href="/"><Newspaper size={18}/>ฟีด</Link><Link href={demo?"/preview/classroom":"/courses"} aria-current="page"><LayoutGrid size={18}/>ห้องเรียน</Link><Link href={demo?"/login":"/calendar"}><CalendarDays size={18}/>ปฏิทิน</Link><Link href={demo?"/login":"/profile"}><UserRound size={18}/>โปรไฟล์</Link></nav><div className="quiet-rail-foot"><p>{user.displayName}</p><p>{demo?"บัญชีตัวอย่าง":"พื้นที่เรียนรู้ของคุณ"}</p>{!demo&&<button type="button" onClick={()=>void signOut()}><LogOut size={15}/>ออกจากระบบ</button>}</div></aside>
    <main className={`quiet-main ${level?"is-reading":""}`}><div className="quiet-topline"><div><h1>ห้องเรียนของฉัน</h1><p>{selectedCourse?.title??"เลือกคอร์สเพื่อเริ่มเรียน"}</p></div><span className="quiet-identity">{user.displayName}</span></div>
      <div className={`quiet-workspace ${level?"is-lesson":!enrollment?"is-browsing":""}`}><div className="quiet-content">
      {setupRequired && <div role="status" className="mb-7 rounded-xl border border-[#eedfc4] bg-[#fff9ed] p-4 text-xs leading-6 text-[#977646]">ห้องเรียนยังอยู่ระหว่างตั้งค่าระบบ บัญชีและสิทธิ์จริงจะพร้อมเมื่อแอดมินตั้งค่าฐานข้อมูลเรียบร้อยแล้ว <Link href="/preview/classroom" className="font-semibold underline">ดูหน้าตัวอย่าง</Link></div>}

      <section className="quiet-courses" aria-labelledby="my-courses-heading">
        <div className="sr-only"><h2 id="my-courses-heading" className="text-sm font-semibold">คอร์สเรียนของคุณ</h2><span className="text-[10px] text-[#939e87]">{enrollments.length} คอร์สที่มีสิทธิ์เข้าเรียน</span></div>
        <div className="quiet-course-grid">{COURSES.map((course) => <CourseCard key={course.id} course={{ ...course, levelCount: courseLevels?.[course.id]?.length || course.levelCount }} enrollment={enrollments.find((record) => record.courseId === course.id)} selected={selectedCourseId === course.id} onClick={() => { setSelectedCourseId(course.id); setSelectedLevel(null); setError(""); requestAnimationFrame(() => pathwayRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }}/>)}</div>
      </section>

      {!level&&selectedCourse&&enrollment&&!expired&&levels.find(l=>l.number===currentLevel)&&<QuietCurrentLesson courseTitle={selectedCourse.title} level={levels.find(l=>l.number===currentLevel)!} onOpen={()=>openLevel(currentLevel)}/>}
      {selectedCourse ? <section ref={pathwayRef} className="quiet-pathway mt-5 scroll-mt-5 border-t border-[#e3e8dc] pt-5" aria-labelledby="pathway-heading">
        <div className="quiet-path-head mb-4 flex flex-wrap items-start justify-between gap-3"><div><p className="text-[9px] font-semibold uppercase tracking-[.17em] text-[#8c9a7b]">เส้นทางการเรียน</p><h2 id="pathway-heading" className="mt-1.5 text-xl font-semibold tracking-tight">{selectedCourse.title}<span className="ml-3 text-xs font-normal text-[#9aa38c]">{selectedLevelCount ? `${selectedLevelCount} levels` : "รอรายละเอียดคอร์ส"}</span></h2></div><div className="flex flex-wrap items-center gap-4 pt-2 text-[10px] text-[#909b82]"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#b8d1b8]"/>เรียนผ่านมาแล้ว</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#167a72]"/>เลเวลปัจจุบัน</span><span className="inline-flex items-center gap-1.5"><LockKeyhole size={10}/>ยังไม่ปลดล็อก</span></div></div>
        <div className={`grid items-start gap-7 ${level ? "mx-auto max-w-[1120px]" : ""}`}>
          <div hidden={Boolean(level)} className="quiet-path-box min-w-0 rounded-2xl border border-[#e3e8dc] bg-[#fbfcfa] p-3 sm:p-5">
            <div className="quiet-map-caption mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ecdf] pb-5"><div className="flex items-center gap-2 text-[11px] text-[#7e8f70]"><Route size={15}/><span>แผนที่การเรียนของคุณ</span>{!level&&enrollment&&!expired && <a href={`#level-${currentLevel}`} className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#167a72]">ไปด่านปัจจุบัน ↓</a>}</div><span className="font-mono text-[10px] text-[#9aa68b]">{enrollment?`${displayLevelNumber(selectedCourse.id,currentLevel)} / ${displayLevelNumber(selectedCourse.id,levels.at(-1)?.number??currentLevel)}`:"ดูโครงคอร์ส"}</span></div>
            {(!enrollment||expired)&&<p role="status" className="mb-4 rounded-xl border border-[#e1d9c6] bg-[#fbf4e6] p-4 text-sm leading-7">{expired?"คอร์สถึงกำหนดต่ออายุแล้ว":"ดูโครงคอร์สได้ · ยังไม่มีสิทธิ์เข้าเรียน"} · วิดีโอ ชีท และ HW ยังล็อกอยู่ ติดต่อพี่เทปเพื่อเปิดสิทธิ์เรียน</p>}{levels.length > 0 ? <LevelPathway torqueUnlockedSteps={enrollment?.torqueUnlockedSteps??1} courseId={selectedCourse.id} themed={selectedCourse.id!=="tpho"} levels={levels} unlockedLevel={enrollment&&!expired?enrollment.unlockedLevel:0} selectedLevel={selectedLevel} items={courseItems} completedItemIds={completedIds} demo={demo} onSelect={openLevel}/> : <div className="py-16 text-center"><BookOpen size={30} className="mx-auto text-[#a5b192]"/><p className="mt-4 text-sm text-[#738463]">รอรายละเอียดเส้นทางคอร์สนี้</p><p className="mt-2 text-xs text-[#9ba68d]">ติวเตอร์กำลังจัดเตรียมเลเวลและเนื้อหา</p></div>}
          </div>
          <div ref={detailRef} className="min-w-0 scroll-mt-5">
            {level ? <StudentLesson torque={selectedCourseId==="camp-2" && level.number===2} unlockedSteps={enrollment?.torqueUnlockedSteps??1} userId={user.id} onQuestionCompletion={(itemId,done)=>setCompletedIds(previous=>done?Array.from(new Set([...previous,itemId])):previous.filter(id=>id!==itemId))} key={`${selectedCourseId}-${level.number}`} level={level} items={courseItems.filter((item) => item.levelNumber === level.number)} completedIds={completedIds} pendingItem={pendingItem} error={error} demo={demo} directDrive={directDrive} watermarkLabel={`${user.displayName} · ${user.username}`} onToggle={(itemId, completed) => void toggleTask(itemId, completed)} onClose={() => setSelectedLevel(null)}/> : null}
          </div>
        </div>
      </section> : <section className="mt-9 rounded-2xl border border-dashed border-[#dbe3d1] p-8 text-center"><LockKeyhole size={28} className="mx-auto text-[#99a785]"/><h2 className="mt-4 text-base font-semibold text-[#657d50]">ยังไม่มีคอร์สที่ปลดล็อก</h2><p className="mt-2 text-xs leading-6 text-[#95a086]">ติดต่อแอดมินเพื่อเปิดสิทธิ์คอร์สในบัญชีของคุณ</p></section>}
      {error && !level && <p role="alert" className="mt-5 rounded-lg bg-[#fff2ed] p-3 text-xs text-[#b15d43]">{error}</p>}
      </div>{!level&&enrollment&&<aside className={`study-sidebar order-first lg:order-last `}>{selectedCourse && enrollment && <StudyDashboard compact key={`${user.id}-${selectedCourse.id}`} userId={user.id} courseId={selectedCourse.id} courseTitle={selectedCourse.title} passedLevels={Math.min(levels.length, Math.max(0,currentLevel-1)+(currentLevel===levels.length && courseItems.some(item=>item.levelNumber===currentLevel) && courseItems.filter(item=>item.levelNumber===currentLevel).every(item=>completedIds.includes(item.id)) ? 1 : 0))} levelCount={levels.length} demo={demo}/ >}{!demo&&selectedCourse&&enrollment&&<StudentSupport key={`support-${user.id}-${selectedCourse.id}`} userId={user.id} courseId={selectedCourse.id}/>}</aside>}</div>
    </main></div>
    <nav className="quiet-mobile-nav" aria-label="เมนูมือถือ"><Link href="/"><Newspaper size={19}/>ฟีด</Link><Link href={demo?"/preview/classroom":"/courses"} aria-current="page"><LayoutGrid size={19}/>ห้องเรียน</Link><Link href={demo?"/login":"/calendar"}><CalendarDays size={19}/>ปฏิทิน</Link><Link href={demo?"/login":"/profile"}><UserRound size={19}/>โปรไฟล์</Link></nav>
    <footer className="lab-footer border-t border-[#e3e8dc]"><div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-[10px] text-[#a1aa92] sm:px-9 lg:px-12"><span>© 2026 บ้านฟิสิกส์ by P&apos;Tape</span>{demo ? <Link href="/" className="inline-flex items-center gap-1.5 hover:text-[#167a72]"><ArrowLeft size={11}/>กลับหน้าหลัก</Link> : <span>เรียนรู้ด้วยความเข้าใจ เติบโตทีละก้าว</span>}</div></footer>
  </div>;
}
