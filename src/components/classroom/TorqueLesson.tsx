"use client";

import { useState, type ComponentProps } from "react";
import { LockKeyhole } from "lucide-react";
import { LessonPanel } from "./StudentClassroom";

export function TorqueLesson({ unlockedSteps, initialStep = 1, ...props }: ComponentProps<typeof LessonPanel> & { unlockedSteps: number; initialStep?: number }) {
  const [selected, setSelected] = useState(initialStep);
  const activeStep = Math.min(selected, unlockedSteps);
  const stepItems = props.items.filter(item => (item.sublevel ?? 1) === activeStep);

  return <div className="space-y-4">
    <nav aria-label="ขั้นย่อยของ Torque" className="grid grid-cols-3 gap-2">
      {[1, 2, 3].map(step => <button
        key={step}
        type="button"
        disabled={step > unlockedSteps}
        aria-pressed={activeStep === step}
        onClick={() => setSelected(step)}
        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-4 text-sm font-semibold disabled:text-[#78847d] ${activeStep === step ? "border-teal-700 bg-teal-700 text-white" : "border-[#dfded2] bg-[#faf8f0]"}`}
      >{step > unlockedSteps && <LockKeyhole size={14}/>}Torque {step}</button>)}
    </nav>
    <LessonPanel
      {...props}
      key={activeStep}
      level={{ ...props.level, title: `${props.level.title} · ขั้นที่ ${activeStep} / 3`, durationMinutes: null, questionCount: null }}
      items={stepItems}
    />
  </div>;
}
