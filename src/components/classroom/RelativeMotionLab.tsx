"use client";

import {useEffect,useRef,useState} from "react";
import {RELATIVE_PRESETS,getRelativePreset,presetFlows,GROUND_CAMERA,ZERO_VELOCITY,DEFAULT_VIEWPORT,panViewport,zoomViewport,viewportCenter,cameraAt,switchCamera,cameraTrail,destinationDisplacement,velocityFromHead,relativeVelocity,groundVelocity,positionAt,rebaseMotion,roundPosition,frameVelocities,velocityArrow,polarVelocity,type GroundMotion,type MotionObject,type ObjectId,type Vector2,type ReferenceFrame,type MotionViewport,type CameraState,type CameraTransition,type VectorId,type ObjectIcon,type SceneKind,type VelocityBasis} from "@/lib/relative-motion";
import {SceneArtwork,ObjectArtwork,SCENES,OBJECT_ICONS} from "./RelativeMotionScene";

const ids = ["A","B"] as const;
const colors = {A:"#2778b7",B:"#b86c2b",ground:"#64748b",medium:"#16877e"};
const vectorIds=["A","B","ground","medium"] as const;
const destinationColor="#8554a1";
const rates=[.25,.5,1,2,4];
const baseFrames=["ground","A","B"] as const;
const frameLabel=(frame:VectorId)=>frame==="ground"?"Ground":frame==="medium"?"Medium":frame;
const format=(n:number)=>Math.abs(n)<.005?"0.00":n.toFixed(2);
const numberClass="min-w-0 w-full rounded-md border border-[#dbe3e9] bg-white px-2 py-2 text-sm tabular-nums";

function NumberField({label,value,min,max,step,onCommit}:{label:string;value:number;min:number;max:number;step:number;onCommit:(n:number)=>void}){
  const [draft,setDraft]=useState<string|null>(null);
  return <input aria-label={label} type="number" min={min} max={max} step={step} value={draft??value} className={numberClass} onChange={e=>setDraft(e.target.value)} onBlur={()=>{if(draft!==null&&draft.trim()!==""&&Number.isFinite(Number(draft)))onCommit(Math.min(max,Math.max(min,Number(draft))));setDraft(null);}} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape")setDraft(null);}}/>;
}

function VelocityVector({id,origin,velocity,scale,components}:{id:VectorId;origin:Vector2;velocity:Vector2;scale:number;components:boolean}){
  const arrow=velocityArrow(origin,velocity,scale),color=colors[id];
  if(!arrow)return null;
  const {tip,elbow,head,length}=arrow;
  return <g pointerEvents="none" aria-label={`${frameLabel(id)} velocity vector`} data-testid={`velocity-vector-${id}`}>
    {components&&Math.abs(tip.x-origin.x)>1&&Math.abs(tip.y-origin.y)>1&&<g opacity={.7} stroke={color} strokeDasharray="4 3" fill="none" strokeWidth={1.25}><path d={`M ${origin.x} ${origin.y} H ${elbow.x} V ${tip.y}`}/>{Math.abs(elbow.x-origin.x)>30&&<text x={(origin.x+elbow.x)/2} y={origin.y+13} stroke="none" fill={color} fontSize={10} textAnchor="middle">vₓ</text>}{Math.abs(tip.y-elbow.y)>30&&<text x={elbow.x+6} y={(tip.y+elbow.y)/2} stroke="none" fill={color} fontSize={10}>vᵧ</text>}</g>}
    {length>=10&&<line x1={origin.x} y1={origin.y} x2={tip.x} y2={tip.y} stroke="white" strokeWidth={5.3} strokeLinecap="round"/>}
    <line x1={origin.x} y1={origin.y} x2={tip.x} y2={tip.y} stroke={color} strokeWidth={Math.min(2.5,length*.4)} strokeLinecap="round"/>
    <polygon points={head.map(p=>`${p.x},${p.y}`).join(" ")} fill={color}/>
  </g>;
}

export function RelativeMotionLab({initialPreset="relative-motion"}:{initialPreset?:string}){
  const initial=getRelativePreset(initialPreset)??RELATIVE_PRESETS[0];
  const [presetId,setPresetId]=useState<string>(initial.id),[teaching,setTeaching]=useState(false);
  const [motion,setMotion]=useState<GroundMotion>(initial.motion);
  const [scene,setScene]=useState<SceneKind>(initial.scene),[showGrid,setShowGrid]=useState<boolean>(initial.scene!=="road"),[flows,setFlows]=useState(()=>presetFlows(initial));
  const [time,setTime]=useState(0),[playing,setPlaying]=useState(false),[rate,setRate]=useState(1),[view,setView]=useState<MotionViewport>(DEFAULT_VIEWPORT);
  const [maxTime,setMaxTime]=useState(30),[cameraOrigin,setCameraOrigin]=useState<CameraState>(GROUND_CAMERA),[transitions,setTransitions]=useState<CameraTransition[]>([]),[transitionDuration,setTransitionDuration]=useState(.5);
  const [destination,setDestination]=useState<Vector2|null>(null),[placingDestination,setPlacingDestination]=useState(false),[destinationGuides,setDestinationGuides]=useState(false);
  const [showGroundPath,setShowGroundPath]=useState(true),[showCameraPath,setShowCameraPath]=useState(true);
  const [vectorScale,setVectorScale]=useState(12),[visibleVectors,setVisibleVectors]=useState<Record<VectorId,boolean>>({A:true,B:true,ground:true,medium:true}),[components,setComponents]=useState(false);
  const [size,setSize]=useState({width:640,height:340});
  const svg=useRef<SVGSVGElement>(null),wrapper=useRef<HTMLDivElement>(null);
  const timeRef=useRef(0),drag=useRef<{id:ObjectId|"destination";pointerId:number;offset:Vector2}|null>(null);
  const pointers=useRef(new Map<number,Vector2>());
  const vectorDrag=useRef<{id:ObjectId;pointerId:number;origin:Vector2;offset:Vector2;start:Vector2;object:MotionObject;motion:GroundMotion;camera:CameraState;medium:Vector2;scale:number;started:boolean}|null>(null);
  const [activeVector,setActiveVector]=useState<ObjectId|null>(null);
  const {width,height}=size,baseScale=Math.min(width,height)/2-18,scale=baseScale/view.radius,cx=width/2,cy=height/2;
  const camera=cameraAt(cameraOrigin,transitions,time),center=viewportCenter(camera.position,view);
  const preset=getRelativePreset(presetId)??RELATIVE_PRESETS[0];
  const activeFlow=scene==="river"||scene==="sky"?flows[scene]:null;
  const medium=activeFlow?polarVelocity(activeFlow.speed,activeFlow.direction):ZERO_VELOCITY;
  const mediumLabel=scene==="river"?"Water":"Wind";
  const frames:readonly ReferenceFrame[]=activeFlow?[...baseFrames,"medium"]:baseFrames;
  const referenceLabel=(frame:ReferenceFrame)=>frame==="medium"?mediumLabel:frameLabel(frame);
  const velocities=frameVelocities(motion,camera.velocity,medium);
  const availableVectors=vectorIds.filter(id=>id!=="medium"||activeFlow!==null);
  const speedOf=(id:VectorId)=>Math.hypot(velocities[id].x,velocities[id].y);
  const pairVelocity=relativeVelocity(groundVelocity(motion.B,medium),groundVelocity(motion.A,medium));
  const largestSpeed=Math.max(...availableVectors.filter(id=>visibleVectors[id]).map(speedOf),0);
  const maxLegend=55/vectorScale,legendDecade=10**Math.floor(Math.log10(maxLegend)),legendSpeed=([5,2,1].find(n=>n*legendDecade<=maxLegend)??1)*legendDecade;

  useEffect(()=>{const element=wrapper.current;if(!element||typeof ResizeObserver==="undefined")return;const observer=new ResizeObserver(([entry])=>{const width=Math.max(220,Math.round(entry.contentRect.width));const height=Math.max(320,Math.min(500,Math.round(width*.57)));setSize(previous=>previous.width===width&&previous.height===height?previous:{width,height});});observer.observe(element);return()=>observer.disconnect();},[]);
  useEffect(()=>{
    if(!playing)return;
    let previous:number|null=null,req=0;
    const tick=(now:number)=>{if(previous!==null){const dt=Math.max(0,(now-previous)/1000);timeRef.current=Math.min(maxTime,timeRef.current+dt*rate);setTime(timeRef.current);}previous=now;if(timeRef.current>=maxTime){setPlaying(false);return;}req=requestAnimationFrame(tick);};
    req=requestAnimationFrame(tick);return()=>cancelAnimationFrame(req);
  },[playing,rate,maxTime]);

  // Wheel zoom is local to the diagram; the page remains scrollable elsewhere.
  useEffect(()=>{
    const element=svg.current;if(!element)return;
    const wheel=(event:WheelEvent)=>{
      event.preventDefault();
      if(vectorDrag.current)return;
      const rect=element.getBoundingClientRect();
      const anchor={x:rect.width?(event.clientX-rect.left)*width/rect.width-cx:0,y:rect.height?(event.clientY-rect.top)*height/rect.height-cy:0};
      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?height:1);
      setView(v=>zoomViewport(v,Math.exp(Math.max(-.5,Math.min(.5,delta*.002))),anchor,baseScale));
    };
    element.addEventListener("wheel",wheel,{passive:false});
    return()=>element.removeEventListener("wheel",wheel);
  },[width,height,cx,cy,baseScale]);

  function seek(value:number){timeRef.current=Math.max(0,Math.min(maxTime,value));setTime(timeRef.current);}
  function reset(){vectorDrag.current=null;setActiveVector(null);setPlaying(false);seek(0);setCameraOrigin(GROUND_CAMERA);setTransitions([]);setMaxTime(30);}
  function chooseFrame(frame:ReferenceFrame){const at=timeRef.current;setTransitions(previous=>switchCamera(cameraOrigin,previous,motion,at,transitionDuration,frame,"velocity",medium));setMaxTime(previous=>Math.max(previous,Math.ceil(at+transitionDuration+5)));setPlaying(true);}
  function loadPreset(id:string){
    const next=getRelativePreset(id);if(!next)return;
    reset();setPresetId(next.id);setMotion(next.motion);setScene(next.scene);setFlows(presetFlows(next));setShowGrid(next.scene!=="road");setShowGroundPath(true);setShowCameraPath(true);setView(DEFAULT_VIEWPORT);setVectorScale(12);setVisibleVectors({A:true,B:true,ground:true,medium:true});setComponents(false);setTransitionDuration(.5);setRate(1);setDestination(null);setPlacingDestination(false);setDestinationGuides(false);
  }
  function chooseScene(next:SceneKind){reset();setScene(next);setShowGrid(next!=="road");}
  function editFlow(key:"speed"|"direction",value:number){if(scene!=="river"&&scene!=="sky")return;reset();setFlows(prev=>({...prev,[scene]:{...prev[scene],[key]:value}}));}
  function chooseIcon(id:ObjectId,icon:ObjectIcon){setMotion(prev=>({...prev,[id]:{...prev[id],icon}}));}
  function edit(id:ObjectId,change:Partial<MotionObject>){reset();setMotion(prev=>({...prev,[id]:{...prev[id],...change}}));}
  function editCoordinate(id:ObjectId,key:keyof Vector2,value:number){reset();setMotion(prev=>({...prev,[id]:{...prev[id],initial:{...prev[id].initial,[key]:value}}}));}
  function fit(){
    const points=ids.map(id=>positionAt(motion[id],time,medium));
    if(destination)points.push(destination);
    const target={x:(Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2,y:(Math.min(...points.map(p=>p.y))+Math.max(...points.map(p=>p.y)))/2};
    const radius=Math.max(12,...points.flatMap(p=>[Math.abs(p.x-target.x)+7,Math.abs(p.y-target.y)+7]));
    setView({offset:relativeVelocity(target,camera.position),radius});
  }
  function localPoint(clientX:number,clientY:number){
    const rect=svg.current?.getBoundingClientRect();
    return {x:rect?.width?(clientX-rect.left)*width/rect.width:clientX,y:rect?.height?(clientY-rect.top)*height/rect.height:clientY};
  }
  function toWorld(clientX:number,clientY:number){
    const point=localPoint(clientX,clientY);
    return {x:(point.x-cx)/scale+center.x,y:(cy-point.y)/scale+center.y};
  }
  function toggleDestination(){
    setPlacingDestination(false);
    setDestination(d=>d?null:{x:roundPosition(center.x+width*.23/scale),y:roundPosition(center.y+height*.23/scale)});
  }
  function setFlagAt(point:Vector2){setDestination({x:roundPosition(point.x),y:roundPosition(point.y)});}
  function startPan(event:React.PointerEvent<SVGSVGElement>){
    if(event.button!==0||drag.current||vectorDrag.current)return;
    if(placingDestination){setFlagAt(toWorld(event.clientX,event.clientY));setPlacingDestination(false);return;}
    pointers.current.set(event.pointerId,localPoint(event.clientX,event.clientY));
    svg.current?.setPointerCapture?.(event.pointerId);
  }
  function startDrag(id:ObjectId,event:React.PointerEvent<SVGGElement>){
    if(placingDestination||event.button!==0||drag.current||vectorDrag.current||pointers.current.size)return;
    event.stopPropagation();
    const point=positionAt(motion[id],time,medium),cursor=toWorld(event.clientX,event.clientY);
    const next=rebaseMotion(motion,time,medium);setPlaying(false);seek(0);setMotion(next);setCameraOrigin({...GROUND_CAMERA,position:camera.position});setTransitions([]);setMaxTime(30);
    drag.current={id,pointerId:event.pointerId,offset:{x:point.x-cursor.x,y:point.y-cursor.y}};
    svg.current?.setPointerCapture?.(event.pointerId);
  }
  function startFlagDrag(event:React.PointerEvent<SVGGElement>){
    if(placingDestination||event.button!==0||drag.current||vectorDrag.current||pointers.current.size||!destination)return;
    event.stopPropagation();
    const cursor=toWorld(event.clientX,event.clientY);
    drag.current={id:"destination",pointerId:event.pointerId,offset:relativeVelocity(destination,cursor)};
    svg.current?.setPointerCapture?.(event.pointerId);
  }
  function startVectorDrag(id:ObjectId,event:React.PointerEvent<SVGGElement>,origin:Vector2,tip:Vector2){
    if(placingDestination||event.button!==0||drag.current||vectorDrag.current||pointers.current.size||camera.progress<1||camera.frame===id)return;
    event.stopPropagation();event.preventDefault();
    const cursor=localPoint(event.clientX,event.clientY);
    setPlaying(false);
    vectorDrag.current={id,pointerId:event.pointerId,origin,offset:relativeVelocity(tip,cursor),start:cursor,object:motion[id],motion:rebaseMotion(motion,time,medium),camera:{...camera,progress:1},medium,scale:vectorScale,started:false};
    setActiveVector(id);
    svg.current?.setPointerCapture?.(event.pointerId);
  }
  function movePointer(event:React.PointerEvent<SVGSVGElement>){
    const editing=vectorDrag.current;
    if(editing){
      if(event.pointerId!==editing.pointerId)return;
      const point=localPoint(event.clientX,event.clientY);
      if(!editing.started&&Math.hypot(point.x-editing.start.x,point.y-editing.start.y)<2)return;
      const tip={x:point.x+editing.offset.x,y:point.y+editing.offset.y};
      const change=velocityFromHead(editing.object,editing.origin,tip,editing.scale,editing.camera.velocity,editing.medium);
      if(!editing.started){
        // Start a fresh constant-velocity segment at the current physical positions;
        // retain the observer's origin/velocity and the display viewport.
        editing.started=true;seek(0);setCameraOrigin(editing.camera);setTransitions([]);setMaxTime(30);
        setMotion({...editing.motion,[editing.id]:{...editing.motion[editing.id],...change}});
      }else setMotion(previous=>({...previous,[editing.id]:{...previous[editing.id],...change}}));
      return;
    }
    const objectDrag=drag.current;
    if(objectDrag){
      if(event.pointerId!==objectDrag.pointerId)return;
      const {id,offset}=objectDrag,pos=toWorld(event.clientX,event.clientY);
      if(id==="destination"){setFlagAt({x:pos.x+offset.x,y:pos.y+offset.y});return;}
      setMotion(prev=>({...prev,[id]:{...prev[id],initial:{x:roundPosition(pos.x+offset.x),y:roundPosition(pos.y+offset.y)}}}));
      return;
    }
    const old=pointers.current.get(event.pointerId);if(!old)return;
    const before=[...pointers.current.values()],point=localPoint(event.clientX,event.clientY);
    pointers.current.set(event.pointerId,point);
    const after=[...pointers.current.values()];
    if(before.length===1){
      setView(v=>panViewport(v,{x:point.x-old.x,y:point.y-old.y},baseScale));
    }else{
      const middle=(p:Vector2[])=>({x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2});
      const distance=(p:Vector2[])=>Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);
      const from=middle(before),to=middle(after),previousDistance=distance(before),nextDistance=distance(after);
      if(previousDistance>2&&nextDistance>2)setView(v=>panViewport(zoomViewport(v,previousDistance/nextDistance,{x:from.x-cx,y:from.y-cy},baseScale),{x:to.x-from.x,y:to.y-from.y},baseScale));
    }
  }
  function endPointer(event:React.PointerEvent<SVGSVGElement>){
    if(vectorDrag.current&&vectorDrag.current.pointerId===event.pointerId){vectorDrag.current=null;setActiveVector(null);}
    if(drag.current?.pointerId===event.pointerId)drag.current=null;
    pointers.current.delete(event.pointerId);
  }
  const screen=(point:Vector2)=>({x:cx+(point.x-center.x)*scale,y:cy-(point.y-center.y)*scale});
  const cameraMarker=screen(camera.position),flagPoint=destination?screen(destination):null;
  const trails=showCameraPath?cameraTrail(motion,cameraOrigin,transitions,time,medium):null;
  // Historical camera-space points use the current observer origin for display,
  // so their latest point meets the icon. Display-only pan/zoom affects both paths.
  const trailPoint=(p:Vector2)=>screen({x:p.x+camera.position.x,y:p.y+camera.position.y});
  const targetStep=22/scale,decade=10**Math.floor(Math.log10(targetStep));
  const step=([1,2,5,10].find(n=>n*decade>=targetStep)??10)*decade;
  const gridStartX=Math.ceil((center.x-cx/scale)/step),gridEndX=Math.floor((center.x+cx/scale)/step);
  const gridStartY=Math.ceil((center.y-cy/scale)/step),gridEndY=Math.floor((center.y+cy/scale)/step);
  const gridX=Array.from({length:Math.max(0,gridEndX-gridStartX+1)},(_,i)=>(gridStartX+i)*step);
  const gridY=Array.from({length:Math.max(0,gridEndY-gridStartY+1)},(_,i)=>(gridStartY+i)*step);
  const worldOrigin=screen({x:0,y:0});
  const transitioning=camera.progress<1;
  const outside=(p:Vector2)=>p.x<16||p.x>width-16||p.y<16||p.y>height-16;
  const outOfView=ids.some(id=>outside(screen(positionAt(motion[id],time,medium))))||Boolean(flagPoint&&outside(flagPoint));
  // Ground has a uniform apparent velocity at every point. This is a representative
  // arrow, not a tracked ground particle; the moving grid supplies the world motion.
  const clamp=(value:number,min:number,max:number)=>min<=max?Math.max(min,Math.min(max,value)):value;
  const groundDx=velocities.ground.x*vectorScale,groundDy=-velocities.ground.y*vectorScale;
  const groundAnchor={x:clamp(width*.24,20+Math.max(0,-groundDx),width-20-Math.max(0,groundDx)),y:clamp(58,38+Math.max(0,-groundDy),height-26-Math.max(0,groundDy))};
  const mediumDx=velocities.medium.x*vectorScale,mediumDy=-velocities.medium.y*vectorScale;
  const mediumAnchor={x:clamp(width*.27,20+Math.max(0,-mediumDx),width-20-Math.max(0,mediumDx)),y:clamp(height-52,38+Math.max(0,-mediumDy),height-26-Math.max(0,mediumDy))};

  return <section className="min-w-0 rounded-2xl border border-[#dce5e1] bg-white p-3 text-[#27384a] sm:p-5" aria-label="Relative Motion interactive diagram">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold tracking-tight">Relative Motion</h2>
      <button type="button" aria-pressed={teaching} onClick={()=>setTeaching(v=>!v)} className={`rounded-lg border px-3 py-2.5 text-xs font-semibold ${teaching?"bg-[#26394f] text-white":"border-[#a8c4bd] bg-[#f0f7f4] text-teal-900"}`}>{teaching?"Edit settings":"Teaching view"}</button>
    </header>
    <div className="mt-3 flex flex-wrap items-end gap-2 text-xs">
      <label className="min-w-0 flex-1">Scenario<select aria-label="Scenario" className={numberClass} value={presetId} onChange={e=>loadPreset(e.target.value)}>{RELATIVE_PRESETS.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <button type="button" onClick={()=>loadPreset(presetId)} className="rounded-lg border bg-white px-3 py-2.5 font-medium">Reload preset</button>
    </div>
    {presetId!=="relative-motion"&&<details className="mt-2 rounded-lg bg-[#eff6f4] px-3 py-2 text-xs leading-5 text-teal-900"><summary className="cursor-pointer font-semibold">Original exercise</summary><p className="mt-1">{preset.prompt}</p></details>}

    <div className="mt-4 overflow-hidden rounded-xl border border-[#d9e4e4] bg-[#f7faf9]">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <span className="text-xs font-semibold">Reference frame</span>
        <div role="group" aria-label="Reference frame" className="flex flex-wrap gap-1 rounded-lg bg-[#e6eeeb] p-1">{frames.map(frame=><button key={frame} type="button" aria-pressed={camera.frame===frame} onClick={()=>chooseFrame(frame)} className={`min-w-12 rounded-md px-3 py-2.5 text-xs font-semibold ${camera.frame===frame?"bg-[#26394f] text-white shadow-sm":"text-slate-600 hover:bg-white"}`}>{referenceLabel(frame)}</button>)}</div>
        <div className="flex w-full flex-wrap justify-between gap-2 text-[11px] tabular-nums"><span className="font-semibold text-teal-800">{transitioning?`Switching to ${referenceLabel(camera.frame)} · ${Math.round(camera.progress*100)}%`:`Frame: ${referenceLabel(camera.frame)}`}</span><span className="font-mono text-slate-600">v camera = ({format(camera.velocity.x)}, {format(camera.velocity.y)}) m/s</span></div>
        {transitioning&&<div role="progressbar" aria-label="Camera transition" aria-valuenow={Math.round(camera.progress*100)} aria-valuemin={0} aria-valuemax={100} className="h-1 w-full rounded-full bg-[#e0e8e4]"><div className="h-full rounded-full bg-teal-600" style={{width:`${camera.progress*100}%`}}/></div>}
      </div>
    <div ref={wrapper} className="relative overflow-hidden rounded-xl border border-[#dfe7eb] bg-[#f9fbfc] shadow-inner">
      <svg ref={svg} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{width:"100%",height,touchAction:"none",display:"block",cursor:placingDestination?"crosshair":"grab"}} role="img" aria-label="ระนาบ XY แสดงตำแหน่งวัตถุ A และ B เทียบพื้นโลก" onPointerDown={startPan} onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer}>
        <SceneArtwork scene={scene} width={width} height={height} scale={scale} camera={center} medium={medium} time={time}/>
        {showGrid&&<g opacity={scene==="road"?.8:1}>
        {gridX.map(x=>{const lineX=screen({x,y:0}).x;return <g key={`x${x}`}><line x1={lineX} x2={lineX} y1={0} y2={height} stroke={x===0?"#9aaebd":"#e3eaef"} strokeWidth={x===0?1.5:1}/>{x!==0&&Math.round(x/step)%2===0&&<text x={lineX+3} y={Math.max(16,Math.min(height-25,worldOrigin.y+14))} fontSize={10} fill="#708396">{Number(x.toFixed(4))}</text>}</g>;})}
        {gridY.map(y=>{const lineY=screen({x:0,y}).y;return <g key={`y${y}`}><line x1={0} x2={width} y1={lineY} y2={lineY} stroke={y===0?"#9aaebd":"#e3eaef"} strokeWidth={y===0?1.5:1}/>{y!==0&&Math.round(y/step)%2===0&&<text x={Math.max(4,Math.min(width-28,worldOrigin.x+4))} y={lineY-4} fontSize={10} fill="#708396">{Number(y.toFixed(4))}</text>}</g>;})}
        <text x={width-38} y={Math.max(14,Math.min(height-8,worldOrigin.y-8))} fill="#536b7c" fontSize={12}>xG (m)</text><text x={Math.max(5,Math.min(width-36,worldOrigin.x+8))} y={15} fill="#536b7c" fontSize={12}>yG (m)</text>{worldOrigin.x>=0&&worldOrigin.x<=width&&worldOrigin.y>=0&&worldOrigin.y<=height&&<text x={worldOrigin.x+5} y={worldOrigin.y+13} fill="#708396" fontSize={10}>O</text>}</g>}
        {camera.frame!=="ground"&&<g aria-label="Camera origin" opacity={.75} transform={`translate(${cameraMarker.x} ${cameraMarker.y})`} pointerEvents="none"><circle r={8} stroke="#8195a5" strokeDasharray="2 3" fill="none"/><path d="M -13 0 h5 M 8 0 h5 M 0 -13 v5 M 0 8 v5" stroke="#8195a5" strokeWidth={1.1}/></g>}
        {showGroundPath&&ids.map(id=>{const start=screen(motion[id].initial),end=screen(positionAt(motion[id],time,medium));return <g key={id} pointerEvents="none" data-testid={`ground-path-${id}`}><circle cx={start.x} cy={start.y} r={4} fill="none" stroke={colors[id]} strokeOpacity={.55}/><line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={colors[id]} strokeWidth={4} strokeOpacity={.42} strokeDasharray="6 5" strokeLinecap="round"/></g>;})}
        {trails&&ids.map(id=>{const points=trails[id].map(trailPoint),start=points[0];return <g key={id} pointerEvents="none" data-testid={`camera-path-${id}`}><polyline points={points.map(p=>`${p.x},${p.y}`).join(" ")} stroke={colors[id]} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round"/><circle cx={start.x} cy={start.y} r={3} fill="white" stroke={colors[id]} strokeWidth={1.5}/></g>;})}
        {destination&&flagPoint&&destinationGuides&&ids.map(id=>{const from=screen(positionAt(motion[id],time,medium));return <line key={id} data-testid={`destination-guide-${id}`} x1={from.x} y1={from.y} x2={flagPoint.x} y2={flagPoint.y} stroke={destinationColor} strokeWidth={1.6} strokeDasharray="3 4" pointerEvents="none"/>;})}
        {visibleVectors.ground&&<g pointerEvents="none"><circle cx={groundAnchor.x} cy={groundAnchor.y} r={3.5} fill={colors.ground}/><VelocityVector id="ground" origin={groundAnchor} velocity={velocities.ground} scale={vectorScale} components={components}/><text x={Math.max(8,Math.min(width-115,groundAnchor.x-12))} y={groundAnchor.y-13} fill={colors.ground} fontSize={12} fontWeight={500} stroke="#f9fbfc" strokeWidth={4} paintOrder="stroke">Ground · {format(speedOf("ground"))} m/s</text></g>}
        {activeFlow&&visibleVectors.medium&&<g pointerEvents="none"><circle cx={mediumAnchor.x} cy={mediumAnchor.y} r={3.5} fill={colors.medium}/><VelocityVector id="medium" origin={mediumAnchor} velocity={velocities.medium} scale={vectorScale} components={components}/><text x={Math.max(8,Math.min(width-115,mediumAnchor.x-12))} y={mediumAnchor.y-13} fill={colors.medium} fontSize={12} fontWeight={500} stroke="#f9fbfc" strokeWidth={4} paintOrder="stroke">{mediumLabel} · {format(speedOf("medium"))} m/s</text></g>}
        {ids.map(id=>{const object=motion[id],point=screen(positionAt(object,time,medium));return <g key={id} transform={`translate(${point.x} ${point.y})`} onPointerDown={event=>startDrag(id,event)} style={{cursor:"grab"}} aria-label={`Object ${id}`}><circle r={27} fill="transparent"/><ObjectArtwork icon={object.icon??"point"} color={colors[id]} direction={object.direction}/></g>;})}
        {ids.map(id=>visibleVectors[id]&&<VelocityVector key={id} id={id} origin={screen(positionAt(motion[id],time,medium))} velocity={velocities[id]} scale={vectorScale} components={components}/>)}
        {ids.map(id=>{const point=screen(positionAt(motion[id],time,medium)),label=`${id} · ${format(speedOf(id))} m/s`;if(point.x<0||point.x>width||point.y<0||point.y>height)return null;return <text key={id} x={Math.max(49,Math.min(width-49,point.x))} y={Math.max(16,Math.min(height-20,id==="A"?point.y-26:point.y+30))} textAnchor="middle" fontSize={12} fontWeight={600} fill={colors[id]} stroke="#f9fbfc" strokeWidth={4} paintOrder="stroke" pointerEvents="none">{label}</text>;})}
        {destination&&flagPoint&&<g data-testid="destination-flag" aria-label="Destination flag" transform={`translate(${flagPoint.x} ${flagPoint.y})`} onPointerDown={startFlagDrag} style={{cursor:"grab"}}><rect x={-8} y={-34} width={35} height={42} rx={5} fill="transparent"/><circle r={4} fill="white" stroke={destinationColor} strokeWidth={2}/><path d="M0 0 V-27" stroke="#453951" strokeWidth={2.2} strokeLinecap="round"/><path d="M1 -27 L21 -22 L1 -15 Z" fill={destinationColor} stroke="#654079" strokeWidth={1}/><text x={13} y={4} fill={destinationColor} fontSize={12} stroke="white" strokeWidth={3} paintOrder="stroke" fontWeight={600}>D</text></g>}
        {!placingDestination&&!transitioning&&ids.map(id=>{
          if(!visibleVectors[id]||camera.frame===id)return null;
          const origin=screen(positionAt(motion[id],time,medium)),arrow=velocityArrow(origin,velocities[id],vectorScale),tip=arrow?.tip??origin;
          if(tip.x<0||tip.x>width||tip.y<0||tip.y>height)return null;
          return <g key={id} data-testid={`velocity-handle-${id}`} aria-label={`Drag ${id} velocity`} transform={`translate(${tip.x} ${tip.y})`} onPointerDown={event=>startVectorDrag(id,event,origin,tip)} style={{cursor:activeVector===id?"grabbing":"grab"}}>
            <title>Drag {id} velocity magnitude and direction</title><circle r={14} fill="transparent"/>
            <circle r={activeVector===id?8:6} fill={arrow?"none":"#fff"} stroke="white" strokeWidth={3}/>
            <circle r={activeVector===id?8:6} fill="none" stroke={colors[id]} strokeWidth={1.5}/>
          </g>;
        })}
      </svg>
      {placingDestination&&<div role="status" className="pointer-events-none absolute inset-x-3 top-2 rounded-lg bg-[#f9f3fc]/95 p-2 text-center text-xs font-medium text-[#654079]">Tap or click to place D</div>}
      {showGrid&&<div className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-slate-500">Grid: {step} m</div>}
      {outOfView&&<div role="status" className="pointer-events-none absolute bottom-2 right-2 rounded bg-white/95 px-2 py-1 text-[11px] text-amber-800">วัตถุออกนอกจอ · กด Fit objects</div>}
    </div>

      <div className="space-y-3 p-3">
    <div className="flex flex-wrap items-center gap-2 text-xs"><button type="button" onClick={()=>{if(timeRef.current>=maxTime)seek(0);setPlaying(p=>!p);}} className="min-w-24 rounded-lg bg-[#26394f] px-4 py-2.5 font-semibold text-white">{playing?"Ⅱ Pause":"▶ Play"}</button><button type="button" onClick={reset} className="rounded-lg border bg-white px-3 py-2.5">↻ Reset</button><button type="button" onClick={()=>{setPlaying(false);seek(timeRef.current+.5);}} className="rounded-lg border bg-white px-3 py-2.5" aria-label="Step forward 0.5 seconds">+0.5 s</button><label className="flex items-center gap-1">Speed <select aria-label="Playback speed" value={rate} onChange={e=>setRate(Number(e.target.value))} className="rounded-lg border px-2 py-2">{rates.map(r=><option key={r} value={r}>{r}×</option>)}</select></label><span className="ml-auto rounded-md bg-[#e9eff2] px-2.5 py-2 font-mono font-semibold tabular-nums">t = {time.toFixed(2)} s</span></div>
    <label className="mt-2 block text-xs text-slate-600">เวลา <input aria-label="Simulation time" type="range" min={0} max={maxTime} step={.05} value={time} className="block w-full accent-teal-700" onChange={e=>{setPlaying(false);seek(Number(e.target.value));}}/></label>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="max-w-sm text-[11px] leading-5 text-slate-500">Pan: drag background · Zoom: scroll / pinch. Drag a vector tip to edit speed and direction.</p>
      <div className="flex flex-wrap justify-end gap-1 text-xs text-slate-600">
        <button type="button" aria-label="Zoom out" onClick={()=>setView(v=>zoomViewport(v,1.25,{x:0,y:0},baseScale))} className="rounded-md border bg-white px-3 py-1.5 shadow-sm">−</button>
        <button type="button" aria-label="Zoom in" onClick={()=>setView(v=>zoomViewport(v,.8,{x:0,y:0},baseScale))} className="rounded-md border bg-white px-3 py-1.5 shadow-sm">+</button>
        <button type="button" onClick={()=>setView(DEFAULT_VIEWPORT)} aria-label="Reset view" className="rounded-md border bg-white px-2 py-1.5 shadow-sm">Reset view</button>
        <button type="button" onClick={fit} className="rounded-md border bg-white px-2 py-1.5 shadow-sm">Fit objects</button>
      </div>
    </div>

      </div>
    </div>

    <div className="mt-3 space-y-3 rounded-xl border border-[#dfe7eb] p-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <strong>Paths</strong>
        <label className="inline-flex items-center gap-1.5"><input type="checkbox" aria-label="Show ground path" checked={showGroundPath} onChange={e=>setShowGroundPath(e.target.checked)}/><span className="w-6 border-t-2 border-dashed border-slate-500"/>Ground</label>
        <label className="inline-flex items-center gap-1.5"><input type="checkbox" aria-label="Show camera path" checked={showCameraPath} onChange={e=>setShowCameraPath(e.target.checked)}/><span className="w-6 border-t-2 border-teal-700"/>Camera</label>
        <label className="inline-flex items-center gap-1.5 font-medium"><input type="checkbox" aria-label="Show destination" checked={Boolean(destination)} onChange={toggleDestination}/><span style={{color:destinationColor}}>⚑ Destination</span></label>
      </div>
    <div className="border-t border-[#e4eaed] pt-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong>Velocity vectors</strong><div className="flex flex-wrap gap-x-3 gap-y-2">{availableVectors.map(id=><label key={id} className="inline-flex items-center gap-1" style={{color:colors[id]}}><input type="checkbox" aria-label={`Show ${frameLabel(id)} vector`} checked={visibleVectors[id]} onChange={e=>setVisibleVectors(prev=>({...prev,[id]:e.target.checked}))}/>{id==="medium"?mediumLabel:frameLabel(id)}</label>)}<label className="inline-flex items-center gap-1"><input type="checkbox" aria-label="Show vector components" checked={components} onChange={e=>setComponents(e.target.checked)}/>องค์ประกอบ x, y</label></div></div>
      <p className="mt-2 text-[11px] leading-5 text-slate-600">{activeVector?`Editing ${activeVector} velocity · motion paused`:"Drag A/B arrow tips to set velocity. Editing starts a new motion segment at the current positions. The observed object's own velocity is fixed at zero."}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-2"><svg width={Math.max(18,legendSpeed*vectorScale+3)} height={12} aria-hidden="true"><line x1={1} y1={6} x2={1+legendSpeed*vectorScale} y2={6} stroke="#64748b" strokeWidth={1.5}/><path d={`M ${1+legendSpeed*vectorScale} 6 l-5 -3 v6 Z`} fill="#64748b"/></svg>{Number(legendSpeed.toPrecision(4))} m/s</span>
        <button type="button" className="rounded-lg border bg-white px-3 py-2" onClick={()=>setVectorScale(largestSpeed>0?Math.max(2**-6,Math.min(32,Math.min(width,height)*.24/largestSpeed)):12)}>Fit vectors</button>
      </div>
      {!teaching&&<details className="mt-2"><summary className="cursor-pointer text-xs font-medium text-slate-600">Vector scale and numerical values</summary><label className="mt-3 block">Scale <span className="font-mono tabular-nums">{format(vectorScale)} px/(m/s)</span><input aria-label="Vector scale" className="block w-full accent-teal-700" type="range" min={-6} max={5} step={.125} value={Math.log2(vectorScale)} onChange={e=>setVectorScale(2**Number(e.target.value))}/></label><div className="mt-2 font-mono text-[11px] text-slate-600">v Ground/C = ({format(velocities.ground.x)}, {format(velocities.ground.y)}) m/s</div>{activeFlow&&<p className="mt-1 font-mono text-[11px] text-teal-800">v {mediumLabel}/C = ({format(velocities.medium.x)}, {format(velocities.medium.y)}) m/s</p>}</details>}
    </div>

    </div>

    {destination&&<div className="mt-3 rounded-xl border border-[#d9cde6] bg-[#faf7fc] p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong style={{color:destinationColor}}>Destination D</strong><button type="button" aria-pressed={placingDestination} onClick={()=>{setPlacingDestination(v=>!v);if(!placingDestination)wrapper.current?.scrollIntoView?.({block:"nearest",behavior:"smooth"});}} className={`rounded-lg border px-3 py-2 font-medium ${placingDestination?"bg-[#8554a1] text-white":"bg-white"}`}>{placingDestination?"Cancel placement":"Place on scene"}</button></div>
      <p className="mt-1 leading-5 text-slate-600">{placingDestination?"Click or tap the diagram to place D.":"D is fixed to the ground. Drag the flag or set its world coordinates."}</p>
      {!teaching&&<div className="mt-2 grid max-w-sm grid-cols-2 gap-2"><label>xD (m)<NumberField label="Destination x" min={-100000} max={100000} step={.1} value={destination.x} onCommit={x=>setDestination(p=>p?{...p,x}:p)}/></label><label>yD (m)<NumberField label="Destination y" min={-100000} max={100000} step={.1} value={destination.y} onCommit={y=>setDestination(p=>p?{...p,y}:p)}/></label></div>}
      <label className="mt-2 inline-flex items-center gap-2"><input type="checkbox" aria-label="Show destination displacement" checked={destinationGuides} onChange={e=>setDestinationGuides(e.target.checked)}/>Displacement guides</label>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">{ids.map(id=>{const {vector,distance}=destinationDisplacement(destination,motion[id],time,medium);return <div key={id} className="rounded-lg border border-[#e5ddec] bg-white p-2.5" aria-label={`Destination from ${id}`}><div className="flex items-center justify-between gap-2"><strong style={{color:colors[id]}}>{id} → D</strong><span className="font-mono font-semibold tabular-nums">{format(distance)} m</span></div><div className="mt-1 font-mono text-[11px] tabular-nums text-slate-600">Δr = ({format(vector.x)}, {format(vector.y)}) m</div></div>;})}</div>
    </div>}
    {!teaching&&<div className="mt-5 space-y-3 rounded-xl bg-[#f5f8f7] p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-1"><h3 className="text-sm font-semibold">Scenario settings</h3><span className="text-[11px] text-slate-500">Changes to motion or flow restart time.</span></div>
    <div className="rounded-xl border border-[#dfe7eb] bg-[#f7faf9] p-3 text-xs">
      <div className="flex flex-wrap items-end justify-between gap-3"><label className="min-w-36 flex-1">ฉาก Top View<select aria-label="Scene" className={numberClass} value={scene} onChange={e=>chooseScene(e.target.value as SceneKind)}>{SCENES.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label><label className="mb-2 inline-flex items-center gap-2"><input type="checkbox" checked={showGrid} onChange={e=>setShowGrid(e.target.checked)}/>กริดพิกัด</label></div>
      <label className="mt-3 block max-w-48">Transition duration (s)<select aria-label="Transition duration" className={numberClass} value={transitionDuration} onChange={e=>setTransitionDuration(Number(e.target.value))}>{[.5,1,2,3,4,5,8].map(n=><option key={n} value={n}>{n} s</option>)}</select></label>
      {activeFlow&&<div className="mt-3 border-t pt-3"><p className="font-semibold text-teal-800">{scene==="river"?"กระแสน้ำ":"ลม"} เทียบพื้นโลก</p><div className="mt-2 grid grid-cols-2 gap-2"><label>ความเร็ว (m/s)<NumberField label="Flow speed" min={0} max={100} step={.5} value={activeFlow.speed} onCommit={n=>editFlow("speed",n)}/></label><label>ทิศทาง (°)<NumberField label="Flow direction" min={0} max={360} step={1} value={activeFlow.direction} onCommit={n=>editFlow("direction",n)}/></label></div><p className="mt-2 font-mono text-[11px] text-teal-800">v {mediumLabel}/G = ({format(medium.x)}, {format(medium.y)}) m/s</p><p className="mt-1 text-[11px] text-slate-500">เลือกความเร็วของวัตถุเทียบตัวกลางเพื่อให้กระแสน้ำหรือลมมีผลต่อการเคลื่อนที่</p></div>}
    </div>
    <div className="grid gap-3 sm:grid-cols-2">{ids.map(id=>{const object=motion[id],velocity=groundVelocity(object,medium),pos=positionAt(object,time,medium),relativePos=relativeVelocity(pos,camera.position),relativeVel=relativeVelocity(velocity,camera.velocity);return <fieldset key={id} className="min-w-0 rounded-xl border border-[#dfe7eb] bg-white p-3" aria-label={`Object ${id} settings`}><legend className="px-1 text-sm font-semibold" style={{color:colors[id]}}> วัตถุ {id} </legend><div className="mb-3 grid gap-2 text-xs"><label>Object icon<select aria-label={`${id} icon`} className={numberClass} value={object.icon??"point"} onChange={e=>chooseIcon(id,e.target.value as ObjectIcon)}>{OBJECT_ICONS.map(icon=><option key={icon.id} value={icon.id}>{icon.label}</option>)}</select></label>{activeFlow&&<label>Velocity relative to<select aria-label={`${id} velocity basis`} className={numberClass} value={object.speedBasis??"ground"} onChange={e=>edit(id,{speedBasis:e.target.value as VelocityBasis})}><option value="ground">Ground</option><option value="medium">{mediumLabel}</option></select></label>}</div><div className="grid grid-cols-2 gap-2 text-xs"><label>ตำแหน่ง x₀ (m)<NumberField label={`${id} initial x`} step={.1} min={-1000} max={1000} value={object.initial.x} onCommit={n=>editCoordinate(id,"x",n)}/></label><label>ตำแหน่ง y₀ (m)<NumberField label={`${id} initial y`} step={.1} min={-1000} max={1000} value={object.initial.y} onCommit={n=>editCoordinate(id,"y",n)}/></label><label>ความเร็ว (m/s)<NumberField label={`${id} speed`} min={0} max={200} step={.5} value={object.speed} onCommit={n=>edit(id,{speed:n})}/></label><label>ทิศทาง (°)<NumberField label={`${id} direction`} min={0} max={360} step={1} value={object.direction} onCommit={n=>edit(id,{direction:n})}/></label></div><input aria-label={`${id} heading slider`} type="range" min={0} max={360} step={1} value={object.direction} onChange={e=>edit(id,{direction:Number(e.target.value)})} className="mt-2 block w-full" style={{accentColor:colors[id]}}/><div className="mt-3 border-t pt-2 font-mono text-[11px] leading-6 text-slate-600 tabular-nums"><div>r = ({format(pos.x)}, {format(pos.y)}) m</div><div>v = ({format(velocity.x)}, {format(velocity.y)}) m/s</div><div className="mt-1 border-t pt-1 text-teal-800">r/C = ({format(relativePos.x)}, {format(relativePos.y)}) m</div><div className="text-teal-800">v/C = ({format(relativeVel.x)}, {format(relativeVel.y)}) m/s</div></div></fieldset>;})}</div>

    </div>}
    <div className="mt-3">
    <details className="rounded-lg border border-[#dfe7eb] p-3 text-xs">
      <summary className="cursor-pointer font-semibold">Relative velocity · B/A</summary>
      <div className="mt-2 font-mono leading-6 tabular-nums text-teal-800"><div>v B/A = v B/G − v A/G</div><div>v B/A = ({format(pairVelocity.x)}, {format(pairVelocity.y)}) m/s</div><div>|v B/A| = {format(Math.hypot(pairVelocity.x,pairVelocity.y))} m/s</div></div>
    </details>

    </div>
    <p className="mt-3 text-[11px] leading-5 text-slate-500">0° = +x, 90° = +y · Vectors share one scale relative to the camera. Dashed paths: Ground; solid paths: Camera. Fluid flow is uniform.</p>
  </section>;
}
