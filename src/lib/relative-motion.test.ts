import {describe,expect,it} from "vitest";
import {DEFAULT_MOTION,groundVelocity,positionAt,rebaseMotion,relativeVelocity} from "./relative-motion";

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
