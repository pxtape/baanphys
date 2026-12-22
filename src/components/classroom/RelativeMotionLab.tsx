"use client";

import {useEffect,useRef,useState} from "react";
import {DEFAULT_MOTION,GROUND_CAMERA,cameraAt,switchCamera,relativeVelocity,groundVelocity,positionAt,rebaseMotion,roundPosition,type GroundMotion,type MotionObject,type ObjectId,type Vector2,type ReferenceFrame,type CameraMode,type CameraState,type CameraTransition} from "@/lib/relative-motion";

const ids = ["A","B"] as const;
const colors = {A:"#2778b7",B:"#b86c2b"};
const rates=[.25,.5,1,2,4];
const frames=["ground","A","B"] as const;
const frameLabel=(frame:ReferenceFrame)=>frame==="ground"?"Ground":frame;
const format=(n:number)=>Math.abs(n)<.005?"0.00":n.toFixed(2);
const numberClass="min-w-0 w-full rounded-md border border-[#dbe3e9] bg-white px-2 py-2 text-sm tabular-nums";

function NumberField({label,value,min,max,step,onCommit}:{label:string;value:number;min:number;max:number;step:number;onCommit:(n:number)=>void}){
  const [draft,setDraft]=useState<string|null>(null);
  return <input aria-label={label} type="number" min={min} max={max} step={step} value={draft??value} className={numberClass} onChange={e=>setDraft(e.target.value)} onBlur={()=>{if(draft!==null&&draft.trim()!==""&&Number.isFinite(Number(draft)))onCommit(Math.min(max,Math.max(min,Number(draft))));setDraft(null);}} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")setDraft(null);}}/>;
}

export function RelativeMotionLab(){
  const [motion,setMotion]=useState<GroundMotion>(DEFAULT_MOTION);
  const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[rate,setRate]=useState(1),[radius,setRadius]=useState(30);
  const [maxTime,setMaxTime]=useState(30),[cameraOrigin,setCameraOrigin]=useState<CameraState>(GROUND_CAMERA),[transitions,setTransitions]=useState<CameraTransition[]>([]),[mode,setMode]=useState<CameraMode>("velocity"),[transitionDuration,setTransitionDuration]=useState(3);
  const [size,setSize]=useState({width:640,height:340});
  const svg=useRef<SVGSVGElement>(null),wrapper=useRef<HTMLDivElement>(null);
  const timeRef=useRef(0),drag=useRef<{id:ObjectId;offset:Vector2}|null>(null);
  const {width,height}=size,scale=Math.max(.001,(Math.min(width,height)/2-18)/radius),cx=width/2,cy=height/2;
  const camera=cameraAt(cameraOrigin,transitions,time);

  useEffect(()=>{const element=wrapper.current;if(!element||typeof ResizeObserver==="undefined")return;const observer=new ResizeObserver(([entry])=>{setSize({width:Math.max(220,entry.contentRect.width),height:340});});observer.observe(element);return()=>observer.disconnect();},[]);
  useEffect(()=>{
    if(!playing)return;
    let previous:number|null=null,req=0;
    const tick=(now:number)=>{if(previous!==null){const dt=Math.max(0,(now-previous)/1000);timeRef.current=Math.min(maxTime,timeRef.current+dt*rate);setTime(timeRef.current);}previous=now;if(timeRef.current>=maxTime){setPlaying(false);return;}req=requestAnimationFrame(tick);};
    req=requestAnimationFrame(tick);return()=>cancelAnimationFrame(req);
  },[playing,rate,maxTime]);

  function seek(value:number){timeRef.current=Math.max(0,Math.min(maxTime,value));setTime(timeRef.current);}
  function reset(){setPlaying(false);seek(0);setCameraOrigin(GROUND_CAMERA);setTransitions([]);setMaxTime(30);}
  function chooseFrame(frame:ReferenceFrame){const at=timeRef.current;setTransitions(previous=>switchCamera(cameraOrigin,previous,motion,at,transitionDuration,frame,mode));setMaxTime(previous=>Math.max(previous,Math.ceil(at+transitionDuration+5)));setPlaying(true);}
  function edit(id:ObjectId,change:Partial<MotionObject>){reset();setMotion(prev=>({...prev,[id]:{...prev[id],...change}}));}
  function editCoordinate(id:ObjectId,key:keyof Vector2,value:number){reset();setMotion(prev=>({...prev,[id]:{...prev[id],initial:{...prev[id].initial,[key]:value}}}));}
  function fit(){const points=ids.map(id=>positionAt(motion[id],time));const radius=Math.max(12,...points.flatMap(p=>[Math.abs(p.x-camera.position.x)+7,Math.abs(p.y-camera.position.y)+7]));setRadius(radius);}
  function toWorld(clientX:number,clientY:number){const element=svg.current;if(!element)return{x:0,y:0};const rect=element.getBoundingClientRect();return{x:(clientX-rect.left-cx)/scale+camera.position.x,y:(cy-(clientY-rect.top))/scale+camera.position.y};}
  function startDrag(id:ObjectId,event:React.PointerEvent<SVGGElement>){
    const point=positionAt(motion[id],time),cursor=toWorld(event.clientX,event.clientY);
    const next=rebaseMotion(motion,time);setPlaying(false);seek(0);setMotion(next);setCameraOrigin({...GROUND_CAMERA,position:camera.position});setTransitions([]);setMaxTime(30);
    drag.current={id,offset:{x:point.x-cursor.x,y:point.y-cursor.y}};svg.current?.setPointerCapture(event.pointerId);
  }
  function moveDrag(event:React.PointerEvent<SVGSVGElement>){if(!drag.current)return;const {id,offset}=drag.current,pos=toWorld(event.clientX,event.clientY);setMotion(prev=>({...prev,[id]:{...prev[id],initial:{x:roundPosition(pos.x+offset.x),y:roundPosition(pos.y+offset.y)}}}));}
  const screen=(point:Vector2)=>({x:cx+(point.x-camera.position.x)*scale,y:cy-(point.y-camera.position.y)*scale});
  const targetStep=22/scale,decade=10**Math.floor(Math.log10(targetStep));
  const step=([1,2,5,10].find(n=>n*decade>=targetStep)??10)*decade;
  const gridStartX=Math.ceil((camera.position.x-cx/scale)/step),gridEndX=Math.floor((camera.position.x+cx/scale)/step);
  const gridStartY=Math.ceil((camera.position.y-cy/scale)/step),gridEndY=Math.floor((camera.position.y+cy/scale)/step);
  const gridX=Array.from({length:Math.max(0,gridEndX-gridStartX+1)},(_,i)=>(gridStartX+i)*step);
  const gridY=Array.from({length:Math.max(0,gridEndY-gridStartY+1)},(_,i)=>(gridStartY+i)*step);
  const worldOrigin=screen({x:0,y:0});
  const transitioning=camera.progress<1;
  const outOfView=ids.some(id=>{const {x,y}=screen(positionAt(motion[id],time));return x<16||x>width-16||y<16||y>height-16;});

  return <section className="min-w-0 rounded-xl border border-[#dce5e1] bg-white p-3 text-[#27384a] sm:p-5" aria-label="Relative Motion interactive diagram">
    <header className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-lg font-semibold">Relative Motion</h2><p className="mt-1 text-xs text-slate-500">Dynamic Reference Frame</p></div><span className="rounded-md bg-[#edf4ef] px-2.5 py-1 text-[11px] font-semibold text-teal-800">Milestone 2</span></header>
    <div className="mt-4 space-y-3 rounded-xl border border-[#dfe7eb] bg-[#f7faf9] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold">กรอบอ้างอิง</span><div role="group" aria-label="Reference frame" className="grid grid-cols-3 gap-1 rounded-lg bg-[#e8eeec] p-1">{frames.map(frame=><button key={frame} type="button" aria-pressed={camera.frame===frame} onClick={()=>chooseFrame(frame)} className={`min-w-14 rounded-md px-3 py-2 text-xs font-semibold ${camera.frame===frame?"bg-[#26394f] text-white":"text-slate-600 hover:bg-white"}`}>{frameLabel(frame)}</button>)}</div></div>
      <div className="grid gap-2 text-xs sm:grid-cols-[1fr_150px]"><label>โหมดกล้อง<select aria-label="Camera mode" className={numberClass} value={mode} onChange={e=>setMode(e.target.value as CameraMode)}><option value="velocity">เปลี่ยนเฉพาะความเร็ว</option><option value="center">เปลี่ยนความเร็วและจัดให้อยู่กลางจอ</option></select></label><label>เวลาเปลี่ยนกรอบ (s)<select aria-label="Transition duration" className={numberClass} value={transitionDuration} onChange={e=>setTransitionDuration(Number(e.target.value))}>{[1,2,3,4,5,8].map(n=><option key={n} value={n}>{n} s</option>)}</select></label></div>
      <div className="flex flex-wrap justify-between gap-2 text-xs" aria-live="off"><span className="font-semibold text-teal-800">{transitioning?`กำลังเปลี่ยนไปยัง ${frameLabel(camera.frame)} · ${Math.round(camera.progress*100)}%`:`กรอบ ${frameLabel(camera.frame)}`}</span><span className="font-mono tabular-nums text-slate-600">v camera = ({format(camera.velocity.x)}, {format(camera.velocity.y)}) m/s</span></div>
      {mode==="center"&&<p className="text-[11px] leading-5 text-slate-500">กล้องอาจเร่งหรือเคลื่อนย้อนชั่วคราวเพื่อจัดตำแหน่ง ก่อนเข้าสู่ความเร็วของกรอบที่เลือก</p>}
      {transitioning&&<div role="progressbar" aria-label="Camera transition" aria-valuenow={Math.round(camera.progress*100)} aria-valuemin={0} aria-valuemax={100} className="h-1 rounded-full bg-[#e0e8e4]"><div className="h-full rounded-full bg-teal-600" style={{width:`${camera.progress*100}%`}}/></div>}
    </div>
    <div ref={wrapper} className="relative mt-4 overflow-hidden rounded-xl border border-[#dfe7eb] bg-[#f9fbfc]">
      <svg ref={svg} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{width:"100%",height:340,touchAction:"none",display:"block"}} role="img" aria-label="ระนาบ XY แสดงตำแหน่งวัตถุ A และ B เทียบพื้นโลก" onPointerMove={moveDrag} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
        {gridX.map(x=>{const lineX=screen({x,y:0}).x;return <g key={`x${x}`}><line x1={lineX} x2={lineX} y1={0} y2={height} stroke={x===0?"#9aaebd":"#e3eaef"} strokeWidth={x===0?1.5:1}/>{x!==0&&Math.round(x/step)%2===0&&<text x={lineX+3} y={Math.max(16,Math.min(height-25,worldOrigin.y+14))} fontSize={10} fill="#708396">{Number(x.toFixed(4))}</text>}</g>;})}
        {gridY.map(y=>{const lineY=screen({x:0,y}).y;return <g key={`y${y}`}><line x1={0} x2={width} y1={lineY} y2={lineY} stroke={y===0?"#9aaebd":"#e3eaef"} strokeWidth={y===0?1.5:1}/>{y!==0&&Math.round(y/step)%2===0&&<text x={Math.max(4,Math.min(width-28,worldOrigin.x+4))} y={lineY-4} fontSize={10} fill="#708396">{Number(y.toFixed(4))}</text>}</g>;})}
        <text x={width-38} y={Math.max(14,Math.min(height-8,worldOrigin.y-8))} fill="#536b7c" fontSize={12}>xG (m)</text><text x={Math.max(5,Math.min(width-36,worldOrigin.x+8))} y={15} fill="#536b7c" fontSize={12}>yG (m)</text>{worldOrigin.x>=0&&worldOrigin.x<=width&&worldOrigin.y>=0&&worldOrigin.y<=height&&<text x={worldOrigin.x+5} y={worldOrigin.y+13} fill="#708396" fontSize={10}>O</text>}
        {camera.frame!=="ground"&&<g aria-label="Camera origin" opacity={.75}><circle cx={cx} cy={cy} r={8} stroke="#8195a5" strokeDasharray="2 3" fill="none"/><path d={`M ${cx-13} ${cy} h5 M ${cx+8} ${cy} h5 M ${cx} ${cy-13} v5 M ${cx} ${cy+8} v5`} stroke="#8195a5" strokeWidth={1.1}/></g>}
        {ids.map(id=>{const start=screen(motion[id].initial),end=screen(positionAt(motion[id],time));return <g key={id}><circle cx={start.x} cy={start.y} r={4} fill="none" stroke={colors[id]} strokeOpacity={.65}/><line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={colors[id]} strokeWidth={1.5} strokeOpacity={.65} strokeDasharray="4 5"/></g>;})}
        {ids.map(id=>{const obj=motion[id],point=screen(positionAt(obj,time)),velocity=relativeVelocity(groundVelocity(obj),camera.velocity);return <g key={id} transform={`translate(${point.x} ${point.y})`} onPointerDown={event=>startDrag(id,event)} style={{cursor:"grab"}} aria-label={`Object ${id}`}><circle r={18} fill={colors[id]} fillOpacity={.10}/><circle r={12} fill={colors[id]} stroke="white" strokeWidth={1.7}/>{obj.speed>0&&<path transform={`rotate(${-obj.direction})`} d="M 16 -4 L 23 0 L 16 4 Z" fill={colors[id]}/>}<text textAnchor="middle" dominantBaseline="central" fill="white" fontSize={13} fontWeight={600}>{id}</text><text x={0} y={-23} textAnchor="middle" fontSize={12} fill={colors[id]} stroke="#f9fbfc" strokeWidth={3} paintOrder="stroke">{format(Math.hypot(velocity.x,velocity.y))} m/s</text></g>;})}
      </svg>
      <div className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-slate-500">Grid: {step} m</div>
      <button type="button" onClick={fit} className="absolute right-2 top-2 rounded-md border bg-white px-2.5 py-1.5 text-xs text-slate-600 shadow-sm">Fit objects</button>
      {outOfView&&<div role="status" className="absolute bottom-2 right-2 rounded bg-white/95 px-2 py-1 text-[11px] text-amber-800">วัตถุออกนอกจอ · กด Fit objects</div>}
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><button type="button" onClick={()=>{if(timeRef.current>=maxTime)seek(0);setPlaying(p=>!p);}} className="rounded-lg bg-[#26394f] px-4 py-2 text-white">{playing?"Ⅱ Pause":"▶ Play"}</button><button type="button" onClick={reset} className="rounded-lg border px-3 py-2">↻ Reset</button><label className="flex items-center gap-1">Speed <select aria-label="Playback speed" value={rate} onChange={e=>setRate(Number(e.target.value))} className="rounded-lg border px-2 py-2">{rates.map(r=><option key={r} value={r}>{r}×</option>)}</select></label><span className="ml-auto font-mono tabular-nums">t = {time.toFixed(2)} s</span></div>
    <label className="mt-3 block text-xs text-slate-600">เวลา <input aria-label="Simulation time" type="range" min={0} max={maxTime} step={.05} value={time} className="block w-full accent-teal-700" onChange={e=>{setPlaying(false);seek(Number(e.target.value));}}/></label>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">{ids.map(id=>{const object=motion[id],velocity=groundVelocity(object),pos=positionAt(object,time),relativePos=relativeVelocity(pos,camera.position),relativeVel=relativeVelocity(velocity,camera.velocity);return <fieldset key={id} className="min-w-0 rounded-xl border border-[#dfe7eb] p-3" aria-label={`Object ${id} settings`}><legend className="px-1 text-sm font-semibold" style={{color:colors[id]}}> วัตถุ {id} </legend><div className="grid grid-cols-2 gap-2 text-xs"><label>ตำแหน่ง x₀ (m)<NumberField label={`${id} initial x`} step={.1} min={-1000} max={1000} value={object.initial.x} onCommit={n=>editCoordinate(id,"x",n)}/></label><label>ตำแหน่ง y₀ (m)<NumberField label={`${id} initial y`} step={.1} min={-1000} max={1000} value={object.initial.y} onCommit={n=>editCoordinate(id,"y",n)}/></label><label>ความเร็ว (m/s)<NumberField label={`${id} speed`} min={0} max={200} step={.5} value={object.speed} onCommit={n=>edit(id,{speed:n})}/></label><label>ทิศทาง (°)<NumberField label={`${id} direction`} min={0} max={360} step={1} value={object.direction} onCommit={n=>edit(id,{direction:n})}/></label></div><input aria-label={`${id} heading slider`} type="range" min={0} max={360} step={1} value={object.direction} onChange={e=>edit(id,{direction:Number(e.target.value)})} className="mt-2 block w-full" style={{accentColor:colors[id]}}/><div className="mt-3 border-t pt-2 font-mono text-[11px] leading-6 text-slate-600 tabular-nums"><div>r = ({format(pos.x)}, {format(pos.y)}) m</div><div>v = ({format(velocity.x)}, {format(velocity.y)}) m/s</div><div className="mt-1 border-t pt-1 text-teal-800">r/C = ({format(relativePos.x)}, {format(relativePos.y)}) m</div><div className="text-teal-800">v/C = ({format(relativeVel.x)}, {format(relativeVel.y)}) m/s</div></div></fieldset>;})}</div>
    <p className="mt-3 text-[11px] leading-5 text-slate-500">0° = +x, 90° = +y · r, v เทียบพื้นโลก; r/C, v/C เทียบกล้อง · เส้นประคือเส้นทางบนพื้นโลก · เลือกกรอบเพื่อเริ่มเปลี่ยนกล้อง โดยเวลาเปลี่ยนกรอบนับตามเวลาจำลอง · การแก้ค่าจะเริ่มต้นใหม่</p>
  </section>;
}
