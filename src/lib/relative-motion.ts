export type Vector2 = {x:number;y:number};
export type MotionObject = {initial:Vector2;speed:number;direction:number};
export type ObjectId = "A"|"B";
export type GroundMotion = Record<ObjectId,MotionObject>;

export const DEFAULT_MOTION:GroundMotion={
  A:{initial:{x:-16,y:5},speed:5,direction:0},
  B:{initial:{x:12,y:-7},speed:3,direction:135},
};

// SI units: metres, seconds, m/s. Direction is measured CCW from world +x.
export function groundVelocity(object:MotionObject):Vector2 {
  const a=object.direction*Math.PI/180;
  return {x:object.speed*Math.cos(a),y:object.speed*Math.sin(a)};
}
export function positionAt(object:MotionObject,time:number):Vector2 {
  const velocity=groundVelocity(object);
  return {x:object.initial.x+velocity.x*time,y:object.initial.y+velocity.y*time};
}
export function relativeVelocity(velocity:Vector2,frameVelocity:Vector2):Vector2 {
  return {x:velocity.x-frameVelocity.x,y:velocity.y-frameVelocity.y};
}
export function rebaseMotion(motion:GroundMotion,time:number):GroundMotion {
  return {A:{...motion.A,initial:positionAt(motion.A,time)},B:{...motion.B,initial:positionAt(motion.B,time)}};
}
export const roundPosition=(v:number)=>Math.round(v*10)/10;
