import {panViewport,zoomViewport,viewportCenter,DEFAULT_VIEWPORT,cameraTrail,destinationDisplacement,velocityFromHead} from "./relative-motion";
import {describe,expect,it} from "vitest";
import {DEFAULT_MOTION,GROUND_CAMERA,cameraAt,switchCamera,groundVelocity,positionAt,rebaseMotion,relativeVelocity,frameVelocities,velocityArrow} from "./relative-motion";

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

describe("camera path history",()=>{
  it("coincides with the ground path in a stationary ground frame",()=>{
    const trace=cameraTrail(DEFAULT_MOTION,GROUND_CAMERA,[],4);
    expect(trace.A).toEqual([DEFAULT_MOTION.A.initial,positionAt(DEFAULT_MOTION.A,4)]);
    expect(trace.B).toEqual([DEFAULT_MOTION.B.initial,positionAt(DEFAULT_MOTION.B,4)]);
  });
  it("samples the real curved transition and keeps the final point in camera coordinates",()=>{
    const history=switchCamera(GROUND_CAMERA,[],DEFAULT_MOTION,1,.5,"A","velocity");
    const trace=cameraTrail(DEFAULT_MOTION,GROUND_CAMERA,history,3);
    const mid=1.25;
    const expected=relativeVelocity(positionAt(DEFAULT_MOTION.B,mid),cameraAt(GROUND_CAMERA,history,mid).position);
    expect(trace.B.some(p=>Math.abs(p.x-expected.x)<1e-9&&Math.abs(p.y-expected.y)<1e-9)).toBe(true);
    expect(trace.B[trace.B.length-1]).toEqual(relativeVelocity(positionAt(DEFAULT_MOTION.B,3),cameraAt(GROUND_CAMERA,history,3).position));
    expect(trace.B.length).toBeGreaterThan(10);
    const retro=trace.A[trace.A.length-2];
    expect(trace.A[trace.A.length-1]).toEqual(retro);
  });
  it("does not include future transitions after scrubbing backward",()=>{
    const history=switchCamera(GROUND_CAMERA,[],DEFAULT_MOTION,1,.5,"A","velocity");
    expect(cameraTrail(DEFAULT_MOTION,GROUND_CAMERA,history,.5)).toEqual(cameraTrail(DEFAULT_MOTION,GROUND_CAMERA,[],.5));
  });
});

describe("velocity arrows",()=>{
  it("uses one common relative frame for objects and ground",()=>{
    const velocities=frameVelocities(DEFAULT_MOTION,{x:5,y:0});
    expect(velocities.A).toEqual({x:0,y:0});expect(velocities.ground).toEqual({x:-5,y:0});
    expect(velocities.B.x).toBeCloseTo(-5-3/Math.sqrt(2));expect(velocities.B.y).toBeCloseTo(3/Math.sqrt(2));
  });
  it("scales the arrow tip exactly and correctly projects +y upwards",()=>{
    const arrow=velocityArrow({x:100,y:100},{x:3,y:4},10)!;
    expect(arrow.tip).toEqual({x:130,y:60});expect(arrow.length).toBe(50);expect(arrow.elbow).toEqual({x:130,y:100});
    expect(velocityArrow({x:100,y:100},{x:-3,y:-4},20)?.tip).toEqual({x:40,y:180});
    expect(velocityArrow({x:100,y:100},{x:0,y:0},10)).toBeNull();
  });
  it("shrinks A's arrow and grows ground's arrow continuously at the same scale",()=>{
    const history=switchCamera(GROUND_CAMERA,[],DEFAULT_MOTION,0,4,"A","velocity");
    const start=frameVelocities(DEFAULT_MOTION,cameraAt(GROUND_CAMERA,history,0).velocity);
    const mid=frameVelocities(DEFAULT_MOTION,cameraAt(GROUND_CAMERA,history,2).velocity);
    const end=frameVelocities(DEFAULT_MOTION,cameraAt(GROUND_CAMERA,history,4).velocity);
    expect(velocityArrow({x:0,y:0},start.A,12)?.length).toBe(60);
    expect(velocityArrow({x:0,y:0},mid.A,12)?.length).toBe(30);
    expect(velocityArrow({x:0,y:0},mid.ground,12)?.tip).toEqual({x:-30,y:0});
    expect(velocityArrow({x:0,y:0},end.A,12)).toBeNull();
    expect(velocityArrow({x:0,y:0},end.ground,12)?.length).toBe(60);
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

describe("uniform fluid motion",()=>{
  it("adds medium velocity only for a medium-referenced object",()=>{
    const medium={x:2,y:1};
    const motion={...DEFAULT_MOTION,A:{...DEFAULT_MOTION.A,speedBasis:"medium" as const}};
    expect(groundVelocity(DEFAULT_MOTION.A,medium)).toEqual({x:5,y:0});
    expect(groundVelocity(motion.A,medium)).toEqual({x:7,y:1});
    expect(positionAt(motion.A,2,medium)).toEqual({x:-2,y:7});
    const history=switchCamera(GROUND_CAMERA,[],motion,0,4,"A","center",medium);
    const camera=cameraAt(GROUND_CAMERA,history,4);
    expect(camera.position).toEqual(positionAt(motion.A,4,medium));
    expect(camera.velocity).toEqual({x:7,y:1});
    expect(frameVelocities(motion,camera.velocity,medium).medium).toEqual({x:-5,y:0});
  });
});

it("uses medium ground velocity without moving the observer to an arbitrary location",()=>{
  const medium={x:3,y:4};
  const history=switchCamera(GROUND_CAMERA,[],DEFAULT_MOTION,0,.5,"medium","velocity",medium);
  const mid=cameraAt(GROUND_CAMERA,history,.25),end=cameraAt(GROUND_CAMERA,history,.5);
  expect(mid.velocity).toEqual({x:1.5,y:2});
  expect(end.velocity).toEqual(medium);
  expect(end.position).toEqual({x:.75,y:1});
  expect(frameVelocities(DEFAULT_MOTION,end.velocity,medium).medium).toEqual({x:0,y:0});
});
it("keeps the world point beneath the zoom anchor and translates the display without changing physical camera",()=>{
  const pan=panViewport(DEFAULT_VIEWPORT,{x:30,y:15},150);
  expect(pan.offset).toEqual({x:-6,y:3});
  const zoom=zoomViewport(pan,.5,{x:20,y:-10},150);
  expect(zoom.radius).toBe(15);
  expect(zoom.offset).toEqual({x:-4,y:4});
  const camera={x:2,y:1};
  expect(viewportCenter(camera,zoom)).toEqual({x:-2,y:5});
  expect(camera).toEqual({x:2,y:1});
});

it("calculates displacement to a fixed ground destination with current and independent camera motion",()=>{
  const destination={x:10,y:12};
  const object={...DEFAULT_MOTION.A,speedBasis:"medium" as const};
  const medium={x:2,y:1};
  const result=destinationDisplacement(destination,object,2,medium);
  expect(result.vector).toEqual({x:12,y:5});
  expect(result.distance).toBe(13);
  const camera={x:11,y:-3};
  const delta=relativeVelocity(relativeVelocity(destination,camera),relativeVelocity(positionAt(object,2,medium),camera));
  expect(delta).toEqual(result.vector);
});

it("converts the dragged relative arrow into the object's selected velocity basis",()=>{
  const origin={x:100,y:100};
  expect(velocityFromHead(DEFAULT_MOTION.A,origin,{x:100,y:52},12,{x:0,y:0})).toEqual({speed:4,direction:90});
  expect(velocityFromHead(DEFAULT_MOTION.A,origin,{x:124,y:100},12,{x:5,y:0})).toEqual({speed:7,direction:0});
  const medium={x:3,y:0},object={...DEFAULT_MOTION.A,speedBasis:"medium" as const};
  expect(velocityFromHead(object,origin,{x:148,y:64},12,medium,medium)).toEqual({speed:5,direction:36.87});
});
