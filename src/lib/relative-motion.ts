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

export type ReferenceFrame = "ground"|ObjectId;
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
  const velocity=frame==="ground"?ZERO_VELOCITY:groundVelocity(motion[frame],medium);
  const target=frame==="ground"?{x:0,y:0}:positionAt(motion[frame],start+duration,medium);
  const velocityOnlyEnd=add(from.position,scale(add(from.velocity,velocity),duration/2));
  const correction=mode==="center"?relativeVelocity(target,velocityOnlyEnd):{x:0,y:0};
  return [...transitions.filter(t=>t.start<start),{start,duration,from,frame,velocity,correction}];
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
