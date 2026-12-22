import {describe,expect,it} from "vitest";
import {formatVisualInstructions,getVisual,parseVisualInstructions,VISUAL_LAB} from "./visual-lab";

describe("Visual Lab lesson attachment",()=>{
  it("round trips an attached diagram without changing lesson notes",()=>{
    const notes="Read the chapter.\nTry the questions.";
    const stored=formatVisualInstructions(notes,"spinning-top");
    expect(parseVisualInstructions(stored)).toEqual({instructions:notes,visualId:"spinning-top"});
    expect(getVisual(parseVisualInstructions(stored).visualId)?.title).toBe("Spinning Top");
    expect(formatVisualInstructions(stored,"")).toBe(notes);
  });
  it("leaves old lesson notes and empty attachments intact",()=>{
    expect(parseVisualInstructions("Plain instructions")).toEqual({instructions:"Plain instructions",visualId:""});
    expect(parseVisualInstructions(formatVisualInstructions("","spinning-top"))).toEqual({instructions:"",visualId:"spinning-top"});
    expect(getVisual("unknown")).toBeUndefined();
  });
  it("stores a particular relative-motion start scenario using the existing lesson metadata",()=>{
    const id="relative-motion-river";
    const stored=formatVisualInstructions("Try the exercise",id);
    expect(parseVisualInstructions(stored)).toEqual({instructions:"Try the exercise",visualId:id});
    expect(getVisual(id)?.chapter).toBe("Kinematics");
    expect(getVisual("relative-motion")?.title).toBe("Relative Motion");
  });
  it("retires the train preset without breaking existing lesson links",()=>{
    expect(VISUAL_LAB.some(v=>String(v.id)==="relative-motion-train")).toBe(false);
    expect(getVisual("relative-motion-train")?.id).toBe("relative-motion");
    expect(parseVisualInstructions("Existing note\n[baanphys-visual:relative-motion-train]")).toEqual({instructions:"Existing note",visualId:"relative-motion"});
  });
});
