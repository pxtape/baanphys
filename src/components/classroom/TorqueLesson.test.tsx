import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { TorqueLesson } from "./TorqueLesson";
import { DEMO_ITEMS, CAMP_2_LEVELS } from "@/lib/course-catalog";

vi.mock("./StudentClassroom", () => ({
  LessonPanel: ({ items }: { items: { id: string; title: string }[] }) => <div>{items.map(item => <p key={item.id}>{item.title}</p>)}</div>,
}));

it("locks later steps and shows only materials for the selected unlocked step", () => {
  const props = {
    userId: "student", level: CAMP_2_LEVELS[1],
    items: [1, 2, 3].map(step => ({ ...DEMO_ITEMS[0], id: `torque-${step}`, title: `Material ${step}`, sublevel: step })),
    completedIds: [], pendingItem: null, error: "", demo: true,
    onToggle: vi.fn(), onClose: vi.fn(), onQuestionCompletion: vi.fn(),
  };
  const { rerender } = render(<TorqueLesson {...props} unlockedSteps={1}/>);
  expect(screen.getByRole("button", { name: "Torque 2" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Torque 3" })).toBeDisabled();
  expect(screen.getByText("Material 1")).toBeInTheDocument();
  expect(screen.queryByText("Material 2")).not.toBeInTheDocument();
  rerender(<TorqueLesson {...props} unlockedSteps={2}/>);
  fireEvent.click(screen.getByRole("button", { name: "Torque 2" }));
  expect(screen.getByText("Material 2")).toBeInTheDocument();
  expect(screen.queryByText("Material 1")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Torque 3" })).toBeDisabled();
});
