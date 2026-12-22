export type Vector2 = {x:number;y:number};
export type ObjectIcon="point"|"car"|"plane"|"person"|"boat"|"train";
export type SceneKind="grid"|"concrete"|"road"|"river"|"sky";
export type VelocityBasis="ground"|"medium";
export type MotionObject = {initial:Vector2;speed:number;direction:number;icon?:ObjectIcon;speedBasis?:VelocityBasis};
export type ObjectId = "A"|"B";
export type GroundMotion = Record<ObjectId,MotionObject>;

export const DEFAULT_MOTION:GroundMotion={
  A:{initial:{x:-16,y:5},speed:5,direction:0,icon:"car",speedBasis:"ground"},
  B:{initial:{x:12,y:-7},speed:3,direction:135,icon:"car",speedBasis:"ground"},
};

export const RELATIVE_PRESETS=[
  {id:"relative-motion",title:"Relative Motion",subtitle:"กำหนดสถานการณ์เอง",prompt:"ลองเปลี่ยนจากกรอบพื้นโลกไปยัง A หรือ B แล้วสังเกตทิศและขนาดของเวกเตอร์",scene:"concrete",motion:DEFAULT_MOTION,flow:{speed:0,direction:0}},
  {id:"relative-motion-overtake",title:"Relative Motion · รถแซง",subtitle:"ความเร็วสัมพัทธ์ในทิศเดียวกัน",prompt:"A วิ่ง 6 m/s และ B วิ่ง 3 m/s ในทิศเดียวกัน เมื่อมองจาก A รถ B จะเคลื่อนที่อย่างไร?",scene:"road",motion:{A:{initial:{x:-15,y:4},speed:6,direction:0,icon:"car"},B:{initial:{x:5,y:-4},speed:3,direction:0,icon:"car"}},flow:{speed:0,direction:0}},
  {id:"relative-motion-opposite",title:"Relative Motion · รถสวนทาง",subtitle:"ความเร็วสัมพัทธ์เมื่อสวนกัน",prompt:"รถ A และ B สวนทางกันด้วยอัตราเร็ว 5 และ 4 m/s ในกรอบ A รถ B จะมีอัตราเร็วเท่าใด?",scene:"road",motion:{A:{initial:{x:-18,y:4},speed:5,direction:0,icon:"car"},B:{initial:{x:18,y:-4},speed:4,direction:180,icon:"car"}},flow:{speed:0,direction:0}},
  {id:"relative-motion-river",title:"Relative Motion · เรือข้ามน้ำ",subtitle:"การบวกเวกเตอร์กระแสน้ำ",prompt:"เรือ A มุ่งขึ้นเหนือ 4 m/s เทียบกับน้ำ น้ำไหลไปทางขวา 3 m/s จงทำนายความเร็วเทียบพื้นโลกและเทียบเรือที่ลอยตามน้ำ B",scene:"river",motion:{A:{initial:{x:-8,y:-12},speed:4,direction:90,icon:"boat",speedBasis:"medium"},B:{initial:{x:8,y:5},speed:0,direction:0,icon:"boat",speedBasis:"medium"}},flow:{speed:3,direction:0}},
  {id:"relative-motion-wind",title:"Relative Motion · เครื่องบินเจอลมขวาง",subtitle:"ความเร็วเทียบอากาศและพื้นโลก",prompt:"เครื่องบิน A บินไปทางขวา 8 m/s เทียบอากาศ ลมพัดขึ้น 3 m/s เทียบพื้นโลก เส้นทางและเวกเตอร์ในกรอบ A จะเป็นอย่างไร?",scene:"sky",motion:{A:{initial:{x:-15,y:-8},speed:8,direction:0,icon:"plane",speedBasis:"medium"},B:{initial:{x:8,y:8},speed:5,direction:180,icon:"plane",speedBasis:"medium"}},flow:{speed:3,direction:90}},
] as const satisfies readonly {id:string;title:string;subtitle:string;prompt:string;scene:SceneKind;motion:GroundMotion;flow:{speed:number;direction:number}}[];
export type RelativePresetId=(typeof RELATIVE_PRESETS)[number]["id"];
export function getRelativePreset(id:string|undefined){return RELATIVE_PRESETS.find(p=>p.id===id);}
export function presetFlows(preset:(typeof RELATIVE_PRESETS)[number]){
  return {river:preset.scene==="river"?{...preset.flow}:{speed:2,direction:0},sky:preset.scene==="sky"?{...preset.flow}:{speed:3,direction:0}};
}

export const ZERO_VELOCITY:Vector2={x:0,y:0};
export const hasFlow=(scene:SceneKind)=>scene==="river"||scene==="sky";
export function polarVelocity(speed:number,direction:number):Vector2 {
  const a=direction*Math.PI/180;
  return {x:speed*Math.cos(a),y:speed*Math.sin(a)};
}

// SI units: metres, seconds, m/s. Direction is measured CCW from world +x.
export function groundVelocity(object:MotionObject,medium:Vector2=ZERO_VELOCITY):Vector2 {
  const velocity=polarVelocity(object.speed,object.direction);
  return object.speedBasis==="medium"?{x:velocity.x+medium.x,y:velocity.y+medium.y}:velocity;
}
export function positionAt(object:MotionObject,time:number,medium:Vector2=ZERO_VELOCITY):Vector2 {
  const velocity=groundVelocity(object,medium);
  return {x:object.initial.x+velocity.x*time,y:object.initial.y+velocity.y*time};
}
export function relativeVelocity(velocity:Vector2,frameVelocity:Vector2):Vector2 {
  return {x:velocity.x-frameVelocity.x,y:velocity.y-frameVelocity.y};
}
export function rebaseMotion(motion:GroundMotion,time:number,medium:Vector2=ZERO_VELOCITY):GroundMotion {
  return {A:{...motion.A,initial:positionAt(motion.A,time,medium)},B:{...motion.B,initial:positionAt(motion.B,time,medium)}};
}
export const roundPosition=(v:number)=>Math.round(v*10)/10;

export type ReferenceFrame = "ground"|"medium"|ObjectId;
export type CameraMode = "velocity"|"center";
export type CameraState = {position:Vector2;velocity:Vector2;frame:ReferenceFrame;progress:number};
export type CameraTransition = {start:number;duration:number;from:CameraState;frame:ReferenceFrame;velocity:Vector2;correction:Vector2};
export const GROUND_CAMERA:CameraState={position:{x:0,y:0},velocity:{x:0,y:0},frame:"ground",progress:1};
const add=(a:Vector2,b:Vector2):Vector2=>({x:a.x+b.x,y:a.y+b.y});
const scale=(v:Vector2,n:number):Vector2=>({x:v.x*n,y:v.y*n});

// The smoothstep velocity ramp is integrated analytically, so camera position
// and velocity are continuous at both ends (and when a new transition interrupts).
// Center mode adds a quintic position correction with zero endpoint velocity.
export function cameraTransitionAt(transition:CameraTransition,time:number):CameraState {
  const {from,velocity,duration,correction,frame}=transition;
  const elapsed=Math.max(0,time-transition.start),u=Math.min(1,elapsed/duration);
  const dv=relativeVelocity(velocity,from.velocity);
  const smooth=u*u*(3-2*u),integral=u*u*u-.5*u*u*u*u;
  const quintic=u*u*u*(10-15*u+6*u*u),quinticRate=30*u*u*(1-u)*(1-u)/duration;
  const position=add(add(from.position,scale(from.velocity,u*duration)),add(scale(dv,duration*integral),scale(correction,quintic)));
  return {position:add(position,scale(velocity,Math.max(0,elapsed-duration))),velocity:add(add(from.velocity,scale(dv,smooth)),scale(correction,quinticRate)),frame,progress:u};
}

export function cameraAt(origin:CameraState,transitions:CameraTransition[],time:number):CameraState {
  let transition:CameraTransition|undefined;
  for(let i=transitions.length-1;i>=0;i--)if(transitions[i].start<=time){transition=transitions[i];break;}
  return transition?cameraTransitionAt(transition,time):{...origin,position:add(origin.position,scale(origin.velocity,time))};
}

export function switchCamera(origin:CameraState,transitions:CameraTransition[],motion:GroundMotion,start:number,duration:number,frame:ReferenceFrame,mode:CameraMode,medium:Vector2=ZERO_VELOCITY):CameraTransition[] {
  duration=Math.max(.1,duration);
  const from=cameraAt(origin,transitions,start);
  const velocity=frame==="ground"?ZERO_VELOCITY:frame==="medium"?medium:groundVelocity(motion[frame],medium);
  const target=frame==="ground"?{x:0,y:0}:frame==="medium"?scale(medium,start+duration):positionAt(motion[frame],start+duration,medium);
  const velocityOnlyEnd=add(from.position,scale(add(from.velocity,velocity),duration/2));
  const correction=mode==="center"?relativeVelocity(target,velocityOnlyEnd):{x:0,y:0};
  return [...transitions.filter(t=>t.start<start),{start,duration,from,frame,velocity,correction}];
}

// A display-only viewport offset (metres) and radius are independent of physical
// camera history. Pan or zoom never changes the observer's velocity.
export type MotionViewport={offset:Vector2;radius:number};
export const DEFAULT_VIEWPORT:MotionViewport={offset:{x:0,y:0},radius:30};
export function panViewport(view:MotionViewport,pixels:Vector2,baseScale:number):MotionViewport{
  const k=view.radius/baseScale;
  return {...view,offset:{x:view.offset.x-pixels.x*k,y:view.offset.y+pixels.y*k}};
}
export function zoomViewport(view:MotionViewport,factor:number,anchor:Vector2,baseScale:number):MotionViewport{
  const radius=Math.max(2,Math.min(20000,view.radius*factor));
  const change=(view.radius-radius)/baseScale;
  return {radius,offset:{x:view.offset.x+anchor.x*change,y:view.offset.y-anchor.y*change}};
}
export function viewportCenter(camera:Vector2,view:MotionViewport):Vector2{
  return add(camera,view.offset);
}

// A destination is a point fixed in the ground frame. Subtracting the
// object's ground position gives the same displacement in any translating frame.
export function destinationDisplacement(destination:Vector2,object:MotionObject,time:number,medium:Vector2=ZERO_VELOCITY){
  const vector=relativeVelocity(destination,positionAt(object,time,medium));
  return {vector,distance:Math.hypot(vector.x,vector.y)};
}

// A dragged arrow is measured in camera coordinates (SVG +y points down).
// Convert it to ground velocity, then into the object's selected velocity basis.
export function velocityFromHead(object:MotionObject,origin:Vector2,tip:Vector2,pixelsPerSpeed:number,cameraVelocity:Vector2,medium:Vector2=ZERO_VELOCITY){
  const apparent={x:(tip.x-origin.x)/pixelsPerSpeed,y:(origin.y-tip.y)/pixelsPerSpeed};
  const ground=add(apparent,cameraVelocity);
  const basis=object.speedBasis==="medium"?relativeVelocity(ground,medium):ground;
  const magnitude=Math.hypot(basis.x,basis.y);
  const speed=Math.round(Math.min(200,magnitude)*100)/100;
  const direction=speed===0?object.direction:Math.round(((Math.atan2(basis.y,basis.x)*180/Math.PI+360)%360)*100)/100%360;
  return {speed,direction};
}

// Sample the observer's actual time history, not the final velocity retroactively.
// Constant-velocity portions are straight; resolve each (possibly interrupted)
// transition separately so short ramps remain visible even on long timelines.
export function cameraTrail(motion:GroundMotion,origin:CameraState,transitions:CameraTransition[],time:number,medium:Vector2=ZERO_VELOCITY):Record<ObjectId,Vector2[]>{
  const end=Math.max(0,time),times=new Set<number>([0,end]);
  transitions.forEach((transition,index)=>{
    const start=transition.start;
    if(start>=end)return;
    const finish=Math.min(end,start+transition.duration,transitions[index+1]?.start??end);
    if(start>=0)times.add(start);
    if(finish>start)for(let i=1;i<=16;i++)times.add(start+(finish-start)*i/16);
  });
  const result:Record<ObjectId,Vector2[]>={A:[],B:[]};
  for(const t of [...times].sort((a,b)=>a-b)){
    const camera=cameraAt(origin,transitions,t);
    for(const id of ["A","B"] as const)result[id].push(relativeVelocity(positionAt(motion[id],t,medium),camera.position));
  }
  return result;
}

export type VectorId=ObjectId|"ground"|"medium";
export function frameVelocities(motion:GroundMotion,cameraVelocity:Vector2,medium:Vector2=ZERO_VELOCITY):Record<VectorId,Vector2> {
  return {A:relativeVelocity(groundVelocity(motion.A,medium),cameraVelocity),B:relativeVelocity(groundVelocity(motion.B,medium),cameraVelocity),ground:relativeVelocity(ZERO_VELOCITY,cameraVelocity),medium:relativeVelocity(medium,cameraVelocity)};
}

// All arrows share one pixels-per-(m/s) scale, independent of scene zoom.
// In SVG screen coordinates +y points down, hence the sign inversion.
export function velocityArrow(origin:Vector2,velocity:Vector2,pixelsPerSpeed:number){
  const magnitude=Math.hypot(velocity.x,velocity.y);
  if(magnitude<1e-8)return null;
  const delta={x:velocity.x*pixelsPerSpeed,y:-velocity.y*pixelsPerSpeed};
  const tip=add(origin,delta),length=Math.hypot(delta.x,delta.y);
  const direction=scale(delta,1/length),normal={x:-direction.y,y:direction.x};
  const headLength=Math.min(11,length*.37),halfWidth=headLength*.47;
  const base=add(tip,scale(direction,-headLength));
  return {origin,tip,length,magnitude,elbow:{x:tip.x,y:origin.y},head:[tip,add(base,scale(normal,halfWidth)),add(base,scale(normal,-halfWidth))]};
}
