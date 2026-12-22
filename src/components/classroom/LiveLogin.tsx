"use client";
import Link from "next/link";
import {ExplorerMark,studioAssets} from "./ExplorerStudio";
import {takeClassroomPath} from "@/lib/classroom-navigation";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { classroomClient } from "@/lib/classroom-browser";
import { classroomEmail } from "@/lib/classroom-auth";

export function LiveLogin() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [emailMode, setEmailMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const redirected = useRef(false);

  const openClassroom = useCallback(async (userId: string, isActive: () => boolean = () => true) => {
    if (redirected.current || !isActive()) return;
    const { data: profile } = await classroomClient().from("profiles").select("role").eq("id", userId).single();
    if (redirected.current || !isActive()) return;
    redirected.current = true;
    router.replace(takeClassroomPath(profile?.role === "admin" ? "/admin/students" : "/courses"));
  }, [router]);

  useEffect(() => {
    const client = classroomClient();
    let active = true;
    async function redirectUser() {
      const { data: { user } } = await client.auth.getUser();
      if (user && active) await openClassroom(user.id, () => active);
    }
    void redirectUser();
    const { data: { subscription } } = client.auth.onAuthStateChange((event) => { if (event === "SIGNED_IN") setTimeout(() => void redirectUser(), 0); });
    return () => { active = false; subscription.unsubscribe(); };
  }, [openClassroom]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const email = identifier.trim().toLowerCase() === "admin" ? "sippaphol2@gmail.com" : identifier.includes("@") ? identifier.trim() : classroomEmail(identifier);
      if (!email || (emailMode && !identifier.includes("@"))) { setMessage("กรอก Username ให้ถูกต้อง หรือใช้อีเมลบัญชีแอดมินเดิม"); return; }
      if (emailMode) {
        const callback = new URL(window.location.href); callback.hash = ""; callback.search = "";
        const { error } = await classroomClient().auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: callback.toString() } });
        setMessage(error ? "ส่งอีเมลไม่ได้ กรุณาตรวจอีเมลและรอสักครู่ก่อนลองใหม่" : "ส่งลิงก์แล้ว กรุณาเปิดอีเมลและกดลิงก์บนเบราว์เซอร์นี้");
      } else {
        const { data, error } = await classroomClient().auth.signInWithPassword({ email, password });
        if (error || !data.user) setMessage("Username หรือรหัสผ่านไม่ถูกต้อง");
        else {
          setPassword("");
          await openClassroom(data.user.id);
        }
      }
    } catch { setMessage("เชื่อมต่อไม่ได้ กรุณาลองใหม่"); }
    finally { setBusy(false); }
  }
  return <main className="bp-login min-h-screen"><aside className="bp-login-art" style={{backgroundImage:`linear-gradient(#031c27a6,#031c2700 55%,#031c2799),url("${studioAssets}/explorer-observatory.jpg")`}}><Link href="/" className="bp-nav-brand"><ExplorerMark/>BAANPHYS</Link><div><h2>สำรวจฟิสิกส์<br/>ในจังหวะของคุณ</h2><p className="mt-3">เรียนรู้หลักการ ลงมือฝึกคิด<br/>และค่อย ๆ ต่อภาพให้เข้าใจ</p></div></aside><section className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-white p-7"><Link href="/" className="text-xs text-[var(--muted)]">← บ้านฟิสิกส์</Link><p className="eyebrow mt-8">BAANPHYS CLASSROOM · BETA</p><h1 className="mt-3 text-2xl font-semibold">เข้าสู่ห้องเรียน</h1><p className="mt-3 text-sm leading-7 text-[var(--muted)]">{emailMode ? "สำหรับบัญชีแอดมินเดิมที่เคยใช้อีเมลเข้าเรียน" : "ใช้ Username และรหัสผ่านที่ได้รับจากติวเตอร์"}</p><form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-xs font-medium">{emailMode ? "อีเมลแอดมินเดิม" : "Username หรืออีเมลแอดมิน"}<input required type={emailMode ? "email" : "text"} autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="mt-2 w-full rounded-lg border border-[var(--line)] p-3 text-sm"/></label>{!emailMode && <label className="block text-xs font-medium">รหัสผ่าน<input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-lg border border-[var(--line)] p-3 text-sm"/></label>}<button disabled={busy} className="button-primary w-full disabled:opacity-50">{busy ? "กำลังดำเนินการ…" : emailMode ? "ส่งลิงก์เข้าอีเมล" : "เข้าสู่ระบบ"}</button></form>{message && <p role="status" data-tone={message.startsWith("ส่งลิงก์แล้ว")?"success":"error"} className="bp-notice mt-4 rounded-lg bg-[var(--soft)] p-3 text-xs leading-7">{message}</p>}<button type="button" onClick={() => { setEmailMode(!emailMode); setMessage(""); setPassword(""); }} className="mt-5 text-xs text-[var(--accent)] underline underline-offset-4">{emailMode ? "กลับไปใช้ Username / รหัสผ่าน" : "แอดมินเดิม: เข้าด้วยลิงก์อีเมล"}</button><p className="mt-6 text-[11px] leading-6 text-[var(--muted)]">ไม่มีการสมัครบัญชีเอง ติดต่อผู้ดูแลเพื่อรับสิทธิ์เรียน</p></section></main>;
}
