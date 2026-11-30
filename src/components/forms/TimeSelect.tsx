"use client";

import { cn } from "@/components/ui/cn";
import { inputClass } from "./Field";

// 24-timers klokke i kvarter, uavhengig av nettleserens språk (input type="time" kan vise AM/PM)
const TIMES = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);

export function TimeSelect(props: {
  name?: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  label: string;
  invalid?: boolean;
  className?: string;
}) {
  const options = TIMES.includes(props.value) ? TIMES : [...TIMES, props.value].sort();
  return (
    <select
      name={props.name}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      disabled={props.disabled}
      aria-label={props.label}
      aria-invalid={props.invalid}
      className={cn(inputClass, "w-24 tabular", props.className)}
    >
      {options.map((t) => (
        <option key={t} value={t}>
          {t}
        </option>
      ))}
    </select>
  );
}
