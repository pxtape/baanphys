export const VISUAL_LAB = [
  { id: "spinning-top", title: "Spinning Top", subtitle: "ข่างควง · การส่ายของแกน", chapter: "Rotational Mechanics" },
  { id: "relative-motion", title: "Relative Motion", subtitle: "การเคลื่อนที่สัมพัทธ์ · Milestone 4", chapter: "Kinematics" },
] as const;

export type VisualId = (typeof VISUAL_LAB)[number]["id"];
export function getVisual(id: string | null | undefined) {
  return VISUAL_LAB.find(visual => visual.id === id);
}

// Store optional visual metadata in the existing lesson instructions field so
// both the hosted classroom and static export work without a schema migration.
const marker = /(?:\r?\n)?\[baanphys-visual:([a-z0-9-]+)\]$/;
export function parseVisualInstructions(value: string) {
  const match = value.match(marker);
  return { instructions: match ? value.slice(0, match.index).trimEnd() : value, visualId: match?.[1] ?? "" };
}
export function formatVisualInstructions(instructions: string, visualId: string) {
  const clean = parseVisualInstructions(instructions.trim()).instructions;
  return visualId ? `${clean}${clean ? "\n" : ""}[baanphys-visual:${visualId}]` : clean;
}
