"use client";

import {useId} from "react";
import {hasFlow,type ObjectIcon,type SceneKind,type Vector2} from "@/lib/relative-motion";

export const SCENES:{id:SceneKind;label:string}[]=[{id:"grid",label:"กริดพิกัด"},{id:"concrete",label:"พื้นคอนกรีต"},{id:"road",label:"ถนน"},{id:"river",label:"แม่น้ำ"},{id:"sky",label:"ท้องฟ้า"}];
export const OBJECT_ICONS:{id:ObjectIcon;label:string}[]=[{id:"point",label:"จุด"},{id:"car",label:"รถยนต์"},{id:"plane",label:"เครื่องบิน"},{id:"person",label:"คน"},{id:"boat",label:"เรือ"},{id:"train",label:"รถไฟ"}];

// Repeating artwork is located in world space, with uniform advection in fluid scenes.
// The texture is a visual tracer, not an additional force or numerical integrator.
export function sceneryOffset(camera:Vector2,medium:Vector2,time:number,pixelsPerMeter:number,width:number,height:number){
  return {x:width/2+(medium.x*time-camera.x)*pixelsPerMeter,y:height/2-(medium.y*time-camera.y)*pixelsPerMeter};
}

// One horizontal two-lane road, fixed at y=0 in ground coordinates.
// Its widths and dash period are in metres, rather than a repeated square tile.
export function roadGeometry(phase:Vector2,scale:number){
  const period=8*scale;
  return {center:phase.y,top:phase.y-8*scale,height:16*scale,edgeInset:.5*scale,dash:4*scale,dashOffset:-((phase.x%period+period)%period)};
}

export function SceneArtwork({scene,width,height,scale,camera,medium,time}:{scene:SceneKind;width:number;height:number;scale:number;camera:Vector2;medium:Vector2;time:number}){
  const id=`scene-${useId().replace(/[^a-zA-Z0-9_-]/g,"")}`;
  const moving=hasFlow(scene),phase=sceneryOffset(camera,moving?medium:{x:0,y:0},time,scale,width,height);
  const target=90/scale,decade=10**Math.floor(Math.log10(target)),period=([1,2,5,10].find(n=>n*decade>=target)??10)*decade;
  const tile=period*scale,mod=(n:number,d:number)=>(n%d+d)%d;
  const base={grid:"#f9fbfc",concrete:"#e9edef",road:"#e8ede4",river:"#d9edf4",sky:"#e1f1fa"}[scene];
  const road=roadGeometry(phase,scale);
  return <g pointerEvents="none" aria-label={`${scene} scene`}>
    <rect width={width} height={height} fill={base}/>
    {scene==="road"&&<g aria-label="Two lane road">
      <rect x={0} y={road.top-scale} width={width} height={road.height+2*scale} fill="#c6d0c6"/>
      <rect data-testid="road-surface" x={0} y={road.top} width={width} height={road.height} fill="#abb6c0"/>
      {scale>=.6&&<g stroke="#f7faf9" strokeWidth={Math.max(.7,Math.min(2.5,scale*.18))}>
        <path d={`M0 ${road.top+road.edgeInset} H${width} M0 ${road.top+road.height-road.edgeInset} H${width}`} fill="none"/>
        <line data-testid="road-centerline" x1={0} x2={width} y1={road.center} y2={road.center} stroke="#fff8df" strokeDasharray={`${road.dash} ${road.dash}`} strokeDashoffset={road.dashOffset}/>
      </g>}
    </g>}
    {scene!=="grid"&&scene!=="road"&&<><defs><pattern id={id} patternUnits="userSpaceOnUse" x={mod(phase.x,tile)} y={mod(phase.y,tile)} width={tile} height={tile}><g transform={`scale(${tile/100})`}>
      {scene==="concrete"&&<g><path d="M0 0H100V100" fill="none" stroke="#bccad0" strokeWidth={.85}/><path d="M3 3H97V97H3Z" stroke="#f7f9fa" strokeWidth={.7} fill="none"/><circle cx="22" cy="28" r=".7" fill="#c8d4d9"/><circle cx="70" cy="74" r=".8" fill="#c8d4d9"/></g>}
      {scene==="river"&&<g fill="none" strokeLinecap="round"><path d="M7 20 Q18 15 29 20 T51 20 M61 58 Q72 53 83 58 T105 58 M12 81 Q23 76 34 81" stroke="#f8fdff" strokeWidth={2.4}/><path d="M58 10 Q67 7 76 10 M27 46 Q36 43 45 46 M65 92 Q74 89 83 92" stroke="#b0d7e5" strokeWidth={1.2}/></g>}
      {scene==="sky"&&<g><path d="M8 31 Q4 20 16 17 Q22 5 34 14 Q48 8 54 20 Q67 22 61 32 Q34 41 8 31Z" fill="#fff" opacity={.76}/><path d="M61 81 Q55 71 66 68 Q72 58 82 65 Q94 61 98 72 Q107 81 94 85 Q78 90 61 81Z" fill="#fff" opacity={.58}/><path d="M10 62H28 M43 51H54 M78 39H94" stroke="#bddcea" strokeLinecap="round" strokeWidth={.9}/></g>}
    </g></pattern></defs><rect width={width} height={height} fill={`url(#${id})`}/></>}
  </g>;
}

// All top-view silhouettes face +x at zero heading; only the vehicle glyph is
// rotated, while labels and vectors retain their own reference-frame direction.
export function ObjectArtwork({icon,color,direction}:{icon:ObjectIcon;color:string;direction:number}){
  const stroke="#294b60",window="#d5edf6";
  return <g transform={`rotate(${-direction})`} pointerEvents="none" aria-label={`${icon} top view`} data-testid={`object-icon-${icon}`} strokeLinejoin="round" strokeLinecap="round">
    {icon==="point"&&<><circle r={12} fill={color} fillOpacity={.12}/><circle r={5.5} fill={color} stroke="white" strokeWidth={1.4}/></>}
    {icon==="car"&&<g stroke={stroke} strokeWidth={1.05}><path d="M-11 -9h6v3h-6z M7 -9h6v3H7z M-11 6h6v3h-6z M7 6h6v3H7z" fill="#364b59"/><rect x={-18} y={-7.5} width={36} height={15} rx={4.5} fill={color}/><path d="M-8 -5.5H7L11 -4V4L7 5.5H-8L-11 3.5V-3.5Z" fill={window}/><path d="M-6 -5.5V5.5 M6 -5.5V5.5" stroke={stroke} strokeWidth={.7}/><path d="M15 -4V-2 M15 2V4" stroke="#fff5c8" strokeWidth={2}/></g>}
    {icon==="plane"&&<g fill={color} stroke={stroke} strokeWidth={1}><path d="M-17 -2 L-11 -5 L-14 -10 L-10 -10 L-3 -4 L2 -4 L-3 -19 L2 -19 L13 -4 L19 -2 Q24 0 19 2 L13 4 L2 19 L-3 19 L2 4 L-3 4 L-10 10 L-14 10 L-11 5 L-17 2Z"/><path d="M13 -2 L17 0 L13 2Z" fill={window}/><path d="M-7 0H10" stroke="#e8f1f5" strokeWidth={1.2}/></g>}
    {icon==="boat"&&<g stroke={stroke} strokeWidth={1.1}><path d="M-17 -9 L7 -9 Q17 -8 23 0 Q17 8 7 9 L-17 9Z" fill={color}/><path d="M-13 -6H4Q12 -6 17 0Q12 6 4 6H-13Z" fill="#e8eff0"/><rect x={-4} y={-5} width={10} height={10} rx={2.2} fill={color}/><path d="M5 -4V4" stroke={window} strokeWidth={2.5}/><path d="M-13 0H-7" stroke="#82949b" strokeWidth={1}/></g>}
    {icon==="person"&&<g stroke={stroke} strokeWidth={1}><path d="M-11 -1 Q-15 -6 -11 -7 L-3 -4 L1 -7 Q6 -7 6 -3V3Q6 7 1 7L-3 4L-11 7Q-15 6 -11 1Z" fill={color}/><path d="M-4 -6L-9 -10L-11 -8L-7 -3 M-4 6L-9 10L-11 8L-7 3" fill={color}/><ellipse cx={7} cy={0} rx={4.8} ry={5.5} fill="#e6c9a8"/><path d="M9 -4Q12 0 9 4" stroke="#795e46" strokeWidth={1.2}/></g>}
    {icon==="train"&&<g stroke={stroke} strokeWidth={1}><rect x={-22} y={-9} width={44} height={18} rx={4} fill={color}/><rect x={-18} y={-6} width={28} height={12} rx={1.5} fill="#e3eef3"/><path d="M-13 -6V6 M-5 -6V6 M3 -6V6" stroke={stroke} strokeWidth={.8}/><path d="M14 -6 Q20 0 14 6Z" fill={window}/><path d="M-22 -2H-25V2H-22" fill="#455865"/></g>}
  </g>;
}
