import {describe,expect,it} from "vitest";
import {formatVisualInstructions,getVisual,parseVisualInstructions} from "./visual-lab";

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
});
