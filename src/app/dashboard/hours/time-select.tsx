"use client";

import { useLayoutEffect, useRef } from "react";
import { formatMinute } from "@/lib/format";
import { SLOT_STEP_MINUTES } from "@/lib/slots";

// "00:00", "00:15" ... "23:45", and the last minute of the day for closing at midnight.
const TIMES = [
  ...Array.from({ length: (24 * 60) / SLOT_STEP_MINUTES }, (_, i) => toValue(i * SLOT_STEP_MINUTES)),
  "23:59",
];

function toValue(minute: number): string {
  return formatMinute(minute).padStart(5, "0");
}

type Props = { name: string; label: string; value: string; onChange: (value: string) => void };

export function TimeSelect({ name, label, value, onChange }: Props) {
  // A time saved earlier may not be in steps of 15 minutes. Never change it by itself.
  const times = TIMES.includes(value) ? TIMES : [...TIMES, value].sort();
  // React resets a form after its action, and that puts a <select> back on its default
  // option, here 0:00. Make the chosen time the default, so a reset changes nothing.
  const select = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    for (const option of select.current!.options) option.defaultSelected = option.value === value;
  }, [value]);

  return (
    <select
      ref={select}
      name={name}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 w-15.5 appearance-none rounded-xl bg-mist text-center font-semibold [text-align-last:center] hover:bg-navy-tint"
    >
      {times.map((time) => (
        <option key={time} value={time}>
          {time.replace(/^0/, "")}
        </option>
      ))}
    </select>
  );
}
