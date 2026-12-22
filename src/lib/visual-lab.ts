import {RELATIVE_PRESETS} from "./relative-motion";

export const VISUAL_LAB = [
  { id: "spinning-top", title: "Spinning Top", subtitle: "ข่างควง · การส่ายของแกน", chapter: "Rotational Mechanics" },
  ...RELATIVE_PRESETS.map(p=>({id:p.id,title:p.title,subtitle:p.subtitle,chapter:"Kinematics" as const})),
] as const;

export type VisualId = (typeof VISUAL_LAB)[number]["id"];
// Keep existing lesson attachments usable after retiring the train exercise.
const currentVisualId=(id:string|null|undefined)=>id==="relative-motion-train"?"relative-motion":id;
export function getVisual(id: string | null | undefined) {
  return VISUAL_LAB.find(visual => visual.id === currentVisualId(id));
}

// Store optional visual metadata in the existing lesson instructions field so
// both the hosted classroom and static export work without a schema migration.
const marker = /(?:\r?\n)?\[baanphys-visual:([a-z0-9-]+)\]$/;
export function parseVisualInstructions(value: string) {
  const match = value.match(marker);
  return { instructions: match ? value.slice(0, match.index).trimEnd() : value, visualId: currentVisualId(match?.[1]) ?? "" };
}
export function formatVisualInstructions(instructions: string, visualId: string) {
  const clean = parseVisualInstructions(instructions.trim()).instructions;
  return visualId ? `${clean}${clean ? "\n" : ""}[baanphys-visual:${currentVisualId(visualId)}]` : clean;
}
