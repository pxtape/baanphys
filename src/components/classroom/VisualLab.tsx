"use client";

import {useEffect, useRef, useState} from "react";
import {getVisual} from "@/lib/visual-lab";
import {getRelativePreset} from "@/lib/relative-motion";
import {RelativeMotionLab} from "./RelativeMotionLab";

type V = [number, number, number];
type P = [number, number, number];
const O:V = [0,0,0];
const add = (a:V,b:V):V => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul = (a:V,s:number):V => [a[0]*s,a[1]*s,a[2]*s];
const dot = (a:V,b:V) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a:V,b:V):V => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
type Pair = [number,number];
function bez(a:Pair,b:Pair,c:Pair,d:Pair,n:number):Pair[] {return Array.from({length:n+1},(_,i)=>{const t=i/n,s=1-t;return [0,1].map(k=>s*s*s*a[k]+3*s*s*t*b[k]+3*s*t*t*c[k]+t*t*t*d[k]) as Pair;});}
const body:Pair[]=[[0,0],[.1,.04],[.22,.1],...bez([.22,.1],[.44,.29],[.9,.82],[1.21,.92],18).slice(1),...bez([1.21,.92],[1.46,1],[1.64,.69],[1.66,.16],18).slice(1)];
const shaft:Pair[]=[[1.66,.16],[2.12,.16],[2.16,.15],[2.19,.11],[2.2,0]];
const controls=[{id:"L",label:"L",color:"#2563b7"},{id:"mg",label:"mg",color:"#d54a40"},{id:"tau",label:"τ",color:"#16836a"},{id:"omega",label:"ω",color:"#506f85"},{id:"Omega",label:"Ω",color:"#a87924"},{id:"theta",label:"θ",color:"#697d90"},{id:"cone",label:"กรวย",color:"#64748b"}] as const;
type Visibility=Record<(typeof controls)[number]["id"],boolean>;
const allVisible:Visibility={L:true,mg:true,tau:true,omega:true,Omega:true,theta:true,cone:true};
const cameraDefault={phi:2.3,az:.8,el:.53,zoom:1};

export function VisualLab({id}:{id:string}) {
  const visual=getVisual(id);
  if(!visual)return null;
  if(getRelativePreset(visual.id))return <RelativeMotionLab key={visual.id} initialPreset={visual.id}/>;
  return <SpinningTop/>;
}

function SpinningTop(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const camera=useRef({...cameraDefault});
  const drag=useRef<{x:number;y:number}|null>(null);
  const [playing,setPlaying]=useState(true),[angle,setAngle]=useState(25),[speed,setSpeed]=useState(12),[visible,setVisible]=useState<Visibility>(allVisible),[view,setView]=useState("iso");
  const state=useRef({playing,angle,speed,visible});
  useEffect(()=>{state.current={playing,angle,speed,visible};},[playing,angle,speed,visible]);
  useEffect(()=>{
    const cv=canvas.current;if(!cv)return;
    const c=cv.getContext("2d");if(!c)return;
    const layer=document.createElement("canvas"),g=layer.getContext("2d");if(!g)return;
    let handle=0,last=performance.now();
    const frame=(time:number)=>{
      const dt=Math.min(.04,(time-last)/1000);last=time;
      const {playing,angle,speed,visible}=state.current,cam=camera.current;
      if(playing)cam.phi=(cam.phi-9/speed*dt)%(Math.PI*2);
      const W=cv.clientWidth,H=cv.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
      if(!W||!H){handle=requestAnimationFrame(frame);return;}
      if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){cv.width=layer.width=Math.round(W*d);cv.height=layer.height=Math.round(H*d);}
      c.setTransform(d,0,0,d,0,0);g.setTransform(d,0,0,d,0,0);c.clearRect(0,0,W,H);g.clearRect(0,0,W,H);
      const S=Math.min(W/5.7,H/4.45)*cam.zoom, {phi,az,el}=cam,th=angle*Math.PI/180;
      const eye:V=[Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az)],right:V=[Math.cos(az),0,-Math.sin(az)],up=cross(eye,right);
      const p=(a:V):P=>[W*.49+S*dot(a,right),H*.82-S*dot(a,up),dot(a,eye)];
      const labels:{q:P;str:string;col:string;dx:number;dy:number}[]=[];
      function path(points:V[],col:string,w=1,dash:number[]=[]){c!.beginPath();c!.strokeStyle=col;c!.lineWidth=w;c!.lineJoin="round";c!.lineCap="round";c!.setLineDash(dash);points.forEach((a,i)=>{const q=p(a);if(i)c!.lineTo(q[0],q[1]);else c!.moveTo(q[0],q[1]);});c!.stroke();c!.setLineDash([]);}
      function label(a:V,str:string,col:string,dx=8,dy=-9){labels.push({q:p(a),str,col,dx,dy});}
      function head(a:V,b:V,col:string){const x=p(a),y=p(b);if(Math.hypot(x[0]-y[0],x[1]-y[1])<.1)return;const t=Math.atan2(y[1]-x[1],y[0]-x[0]);c!.beginPath();c!.moveTo(y[0],y[1]);c!.lineTo(y[0]-10*Math.cos(t-.46),y[1]-10*Math.sin(t-.46));c!.lineTo(y[0]-10*Math.cos(t+.46),y[1]-10*Math.sin(t+.46));c!.closePath();c!.fillStyle=col;c!.fill();}
      function point(a:V,col:string,r=3){const q=p(a);c!.beginPath();c!.arc(q[0],q[1],r,0,2*Math.PI);c!.fillStyle=col;c!.fill();}
      function arrow(a:V,b:V,col:string,str:string,dx=8,dy=-9){const x=p(a),y=p(b);if(Math.hypot(y[0]-x[0],y[1]-x[1])<5){c!.beginPath();c!.arc(y[0],y[1],5,0,2*Math.PI);c!.strokeStyle=col;c!.lineWidth=1.5;c!.stroke();if(dot(add(b,mul(a,-1)),eye)>0)point(b,col,1.7);else {c!.beginPath();c!.moveTo(y[0]-2,y[1]-2);c!.lineTo(y[0]+2,y[1]+2);c!.moveTo(y[0]+2,y[1]-2);c!.lineTo(y[0]-2,y[1]+2);c!.stroke();}}else{path([a,b],col,2.3);head(a,b,col);}label(b,str,col,dx,dy);}
      const n:V=[Math.sin(th)*Math.cos(phi),Math.cos(th),Math.sin(th)*Math.sin(phi)],u:V=[Math.cos(th)*Math.cos(phi),-Math.sin(th),Math.cos(th)*Math.sin(phi)],v=cross(n,u);
      const local=(h:number,r:number,a:number)=>add(mul(n,h),add(mul(u,r*Math.cos(a)),mul(v,r*Math.sin(a))));
      const L=3.15,tip=mul(n,L),h=L*Math.cos(th),r=L*Math.sin(th),circle=(a:number):V=>[r*Math.cos(a),h,r*Math.sin(a)];
      for(let k=-4;k<=4;k++){path([[k*.42,0,-1.68],[k*.42,0,1.68]],"#edf1f4",.65);path([[-1.68,0,k*.42],[1.68,0,k*.42]],"#edf1f4",.65);}
      path([O,[0,3.42,0]],"#a4b4c2",1.2,[5,5]);label([0,3.42,0],"z","#788b9d",8,0);
      if(visible.cone&&r>.02){path(Array.from({length:121},(_,i)=>circle(i*Math.PI/60)),"#a2b2c0",1.2,[5,5]);for(let i=0;i<4;i++)path([O,circle(i*Math.PI/2)],"#e0e7ed",.8,[4,6]);}
      if(visible.Omega&&r>.04){if(el<.18){arrow([0,2.55,0],[0,3.1,0],"#a87924","Ω",-23,-3);}else{const arc=Array.from({length:42},(_,i)=>circle(phi+1.5-.84*i/41));path(arc,"#ad8131",2.2);head(arc[38],arc[41],"#ad8131");label(arc[21],"Ω","#a87924",1,-14);}}
      const faces:{q:P[];z:number;col:string}[]=[],N=64;
      const surfaces:{profile:Pair[];base:V}[]=[{profile:body,base:[150,206,233]},{profile:shaft,base:[213,224,232]}];
      for(const {profile,base} of surfaces)for(let j=0;j<profile.length-1;j++)for(let i=0;i<N;i++){
        const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,m=(a+b)/2,q=[local(...profile[j],a),local(...profile[j],b),local(...profile[j+1],b),local(...profile[j+1],a)].map(p);
        let nr=add(mul(add(mul(u,Math.cos(m)),mul(v,Math.sin(m))),profile[j+1][0]-profile[j][0]),mul(n,profile[j][1]-profile[j+1][1]));nr=mul(nr,1/(Math.hypot(...nr)||1));
        const f=.96+.105*dot(nr,[-.45,.85,.35]);faces.push({q,z:q.reduce((s,a)=>s+a[2],0)/4,col:`rgb(${base.map(x=>Math.min(255,Math.round(x*f))).join(",")})`});
      }
      const polygon=(ctx:CanvasRenderingContext2D,pts:P[])=>{ctx.beginPath();pts.forEach((q,i)=>{if(i)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);});ctx.closePath();};
      g.strokeStyle=g.fillStyle="#385e74";g.lineJoin="round";g.lineWidth=2.4;for(const f of faces){polygon(g,f.q);g.stroke();g.fill();}
      faces.sort((a,b)=>a.z-b.z);for(const f of faces){polygon(g,f.q);g.fillStyle=g.strokeStyle=f.col;g.lineWidth=.65;g.fill();g.stroke();}c.drawImage(layer,0,0,W,H);
      for(let i=0;i<N;i++){const a=i*2*Math.PI/N,b=(i+1)*2*Math.PI/N,m=(a+b)/2;if(dot(add(mul(u,Math.cos(m)),mul(v,Math.sin(m))),eye)>.03)path([local(1.66,.16,a),local(1.66,.16,b)],"#557a8f",1);}
      if(visible.L)arrow(mul(n,2.2),tip,"#2563b7","L",11,-10);
      if(visible.theta&&th>.025){const R=2.55,arc=Array.from({length:42},(_,i)=>{const a=th*i/41;return [R*Math.sin(a)*Math.cos(phi),R*Math.cos(a),R*Math.sin(a)*Math.sin(phi)] as V;});path(arc,"#8493a0",1.4);label(arc[20],"θ","#697d90",-5,-12);}
      if(visible.omega){const arc=Array.from({length:50},(_,i)=>local(1.94,.29,.5+i*4.35/49));path(arc,"#607e92",1.6);head(arc[46],arc[49],"#607e92");label(arc[20],"ω","#526f85",-17,-8);}
      const cm=mul(n,1.13);point(cm,"#324a5c",3.3);label(cm,"CM","#324a5c",13,-13);
      if(visible.mg)arrow(cm,add(cm,[0,-.74,0]),"#d54a40","mg",10,-1);
      if(visible.tau&&th>.025)arrow(O,mul(cross(cm,[0,-1,0]),2.45),"#16836a","τ",8,10);
      point(O,"#344c5d",3.1);label(O,"O","#344a5d",9,16);
      const boxes:{x:number;y:number;w:number}[]=[];c.font="italic 16px Georgia";c.textBaseline="middle";
      for(const l of labels){const w=c.measureText(l.str).width,opts=[[l.dx,l.dy],[l.dx,l.dy-20],[l.dx,l.dy+20],[-w-10,l.dy],[l.dx+18,l.dy],[-w-12,l.dy-16]];const best=opts.find(([dx,dy])=>{const x=l.q[0]+dx,y=l.q[1]+dy;return x>=5&&x+w<W-5&&y>12&&y<H-12&&!boxes.some(b=>x<b.x+b.w+5&&x+w+5>b.x&&y-9<b.y+18&&y+9>b.y);})??opts[0];const x=Math.max(5,Math.min(W-w-5,l.q[0]+best[0])),y=Math.max(12,Math.min(H-12,l.q[1]+best[1]));boxes.push({x,y:y-9,w});c.lineWidth=4;c.strokeStyle="#fff";c.strokeText(l.str,x,y);c.fillStyle=l.col;c.fillText(l.str,x,y);}
      handle=requestAnimationFrame(frame);
    };
    const wheel=(e:WheelEvent)=>{e.preventDefault();camera.current.zoom=Math.max(.55,Math.min(1.35,camera.current.zoom*Math.exp(-e.deltaY*.001)));};
    cv.addEventListener("wheel",wheel,{passive:false});handle=requestAnimationFrame(frame);
    return()=>{cancelAnimationFrame(handle);cv.removeEventListener("wheel",wheel);};
  },[]);
  function reset(){camera.current={...cameraDefault};setAngle(25);setSpeed(12);setView("iso");setVisible(allVisible);}
  return <section className="min-w-0 rounded-xl border border-[#dce5e1] bg-white p-3 sm:p-5 text-[#27384a]" aria-label="Spinning Top interactive diagram">
    <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-semibold">Spinning Top</h2><span className="text-[10px] tracking-widest text-slate-500">BAANPHYS</span></div>
    <canvas ref={canvas} aria-label="ข่างควงสามมิติ" className="block h-[360px] w-full cursor-grab touch-none sm:h-[420px]" onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}} onPointerMove={e=>{if(drag.current){camera.current.az-=(e.clientX-drag.current.x)*.009;camera.current.el=Math.max(0,Math.min(1.48,camera.current.el+(e.clientY-drag.current.y)*.008));drag.current={x:e.clientX,y:e.clientY};}}} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}/>
    <div className="flex flex-wrap items-center gap-2 text-xs"><button type="button" className="rounded-lg bg-[#24364b] px-4 py-2 text-white" onClick={()=>setPlaying(p=>!p)}>{playing?"Ⅱ Pause":"▶ Play"}</button><button type="button" className="rounded-lg border px-3 py-2" onClick={reset}>↻ Reset</button><select aria-label="มุมกล้อง" className="rounded-lg border bg-white px-3 py-2" value={view} onChange={e=>{const val=e.target.value;setView(val);camera.current.el=val==="side"?0:val==="top"?1.48:.53;camera.current.az=val==="side"?-camera.current.phi:.8;camera.current.zoom=1;}}><option value="iso">มุมเฉียง 3D</option><option value="side">ด้านข้าง</option><option value="top">ด้านบน</option></select></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs"><label>มุมเอียง θ <b>{angle}°</b><input className="block w-full accent-[#4289b7]" type="range" min={0} max={48} value={angle} onChange={e=>setAngle(+e.target.value)}/></label><label>ความเร็วหมุน ω <b>{speed} rad/s</b><input className="block w-full accent-[#4289b7]" type="range" min={6} max={24} value={speed} onChange={e=>setSpeed(+e.target.value)}/></label></div>
    <div className="mt-4 flex flex-wrap gap-3 border-t pt-3 text-xs">{controls.map(a=><label key={a.id} style={{color:a.color}} className="inline-flex items-center gap-1"><input type="checkbox" checked={visible[a.id]} onChange={e=>setVisible(prev=>({...prev,[a.id]:e.target.checked}))}/>{a.label}</label>)}</div>
    <p className="mt-3 text-[11px] text-slate-500">ลากเพื่อหมุนกล้อง · เลื่อนล้อเมาส์เพื่อซูม · แบบจำลอง steady precession โดยประมาณ (ความยาวเวกเตอร์เป็นสเกลเพื่ออธิบาย)</p>
  </section>;
}
