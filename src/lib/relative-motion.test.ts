import {describe,expect,it} from "vitest";
import {DEFAULT_MOTION,GROUND_CAMERA,cameraAt,switchCamera,groundVelocity,positionAt,rebaseMotion,relativeVelocity} from "./relative-motion";

describe("ground motion",()=>{
  it("interprets positive angles counterclockwise from +x",()=>{
    const velocity=groundVelocity({initial:{x:0,y:0},speed:6,direction:90});
    expect(velocity.x).toBeCloseTo(0);expect(velocity.y).toBeCloseTo(6);
  });
  it("computes both positions analytically without integration drift",()=>{
    expect(positionAt(DEFAULT_MOTION.A,4)).toEqual({x:4,y:5});
    const b=positionAt(DEFAULT_MOTION.B,4);
    expect(b.x).toBeCloseTo(12-6*Math.sqrt(2));expect(b.y).toBeCloseTo(-7+6*Math.sqrt(2));
  });
  it("rebases a dragged scene without jumping the other object",()=>{
    const next=rebaseMotion(DEFAULT_MOTION,3);
    expect(positionAt(next.A,0)).toEqual(positionAt(DEFAULT_MOTION.A,3));
    const actual=positionAt(next.B,2),expected=positionAt(DEFAULT_MOTION.B,5);
    expect(actual.x).toBeCloseTo(expected.x,10);expect(actual.y).toBeCloseTo(expected.y,10);
  });
  it("supports a future frame using vector subtraction",()=>{
    expect(relativeVelocity({x:6,y:2},{x:10,y:0})).toEqual({x:-4,y:2});
  });
});

describe("dynamic camera",()=>{
  const close=(a:{x:number;y:number},b:{x:number;y:number})=>{expect(a.x).toBeCloseTo(b.x,8);expect(a.y).toBeCloseTo(b.y,8);};
  it("integrates the velocity-only ramp and preserves offset",()=>{
    const history=switchCamera(GROUND_CAMERA,[],DEFAULT_MOTION,0,4,"A","velocity");
    const start=cameraAt(GROUND_CAMERA,history,0),mid=cameraAt(GROUND_CAMERA,history,2),end=cameraAt(GROUND_CAMERA,history,4);
    close(start.position,{x:0,y:0});close(start.velocity,{x:0,y:0});
    close(mid.velocity,{x:2.5,y:0});close(mid.position,{x:1.875,y:0});
    close(end.velocity,{x:5,y:0});close(end.position,{x:10,y:0});
    close(cameraAt(GROUND_CAMERA,history,6).position,{x:20,y:0});
    close(relativeVelocity(groundVelocity(DEFAULT_MOTION.A),end.velocity),{x:0,y:0});
  });
  it("centers on the moving object and follows it after the transition",()=>{
    const history=switchCamera(GROUND_CAMERA,[],DEFAULT_MOTION,1,3,"B","center");
    const end=cameraAt(GROUND_CAMERA,history,4);
    close(end.position,positionAt(DEFAULT_MOTION.B,4));close(end.velocity,groundVelocity(DEFAULT_MOTION.B));
    close(cameraAt(GROUND_CAMERA,history,9).position,positionAt(DEFAULT_MOTION.B,9));
    const back=switchCamera(GROUND_CAMERA,history,DEFAULT_MOTION,9,4,"ground","center");
    close(cameraAt(GROUND_CAMERA,back,13).position,{x:0,y:0});close(cameraAt(GROUND_CAMERA,back,13).velocity,{x:0,y:0});
  });
  it("interrupts a transition without jumps and replays its history when scrubbing",()=>{
    const first=switchCamera(GROUND_CAMERA,[],DEFAULT_MOTION,0,5,"A","center");
    const before=cameraAt(GROUND_CAMERA,first,1.5);
    const next=switchCamera(GROUND_CAMERA,first,DEFAULT_MOTION,1.5,4,"B","velocity");
    const after=cameraAt(GROUND_CAMERA,next,1.5);
    close(before.position,after.position);close(before.velocity,after.velocity);
    close(cameraAt(GROUND_CAMERA,next,1).position,cameraAt(GROUND_CAMERA,first,1).position);
    close(cameraAt(GROUND_CAMERA,next,6).velocity,groundVelocity(DEFAULT_MOTION.B));
    const replaced=switchCamera(GROUND_CAMERA,next,DEFAULT_MOTION,1,2,"ground","center");expect(replaced).toHaveLength(2);expect(replaced[1].start).toBe(1);
  });
});
