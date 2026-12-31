"use client";

import { useActionState, useState } from "react";
import { saveHours, type HoursFormState } from "./actions";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.hours;

// Show the week starting on Monday; 0 = Sunday in the database.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export type DayHours = {
  closed: boolean;
  open: string;
  close: string;
  hasBreak: boolean;
  breakStart: string;
  breakEnd: string;
};

export function HoursForm({ initial }: { initial: DayHours[] }) {
  const [week, setWeek] = useState(initial);
  // Hides the "saved" message as soon as something changes again.
  const [edited, setEdited] = useState(false);
  const [state, action, pending] = useActionState<HoursFormState, FormData>((prev, formData) => {
    setEdited(false);
    return orElse(() => saveHours(prev, formData), { errors: { form: strings.common.offline } });
  }, {});

  const change = (day: number, patch: Partial<DayHours>) => {
    setEdited(true);
    setWeek((w) => w.map((d, i) => (i === day ? { ...d, ...patch } : d)));
  };

  return (
    <form action={action} className="space-y-4" noValidate>
      <p className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-neutral-700">{t.clockHint}</p>
      <div className="divide-y divide-neutral-100 rounded-2xl bg-white shadow-sm">
        {WEEK_ORDER.map((day) => (
          <DayRow
            key={day}
            day={day}
            value={week[day]}
            error={state.errors?.[day]}
            onChange={(patch) => change(day, patch)}
          />
        ))}
      </div>
      <p className="text-xs text-neutral-500">{t.existingBookings}</p>
      {/* Next to the button: on a phone the top of the form is off screen. */}
      <FormError message={state.errors?.form} />
      <SubmitButton pending={pending} pendingText={t.saving}>
        {t.save}
      </SubmitButton>
      <p role="status" className="text-center text-sm font-medium text-brand-700">
        {state.ok && !edited && !pending ? t.saved : ""}
      </p>
    </form>
  );
}

type DayRowProps = {
  day: number;
  value: DayHours;
  error?: string;
  onChange: (patch: Partial<DayHours>) => void;
};

function DayRow({ day, value, error, onChange }: DayRowProps) {
  const name = t.days[day];
  const isOpen = !value.closed;

  const time = (field: "open" | "close" | "breakStart" | "breakEnd", inputName: string, label: string) => (
    <Field
      type="time"
      label={label}
      aria-label={`${name}: ${label}`}
      name={`${day}-${inputName}`}
      value={value[field]}
      onChange={(e) => onChange({ [field]: e.target.value })}
      required
    />
  );

  return (
    <fieldset className="p-4">
      <legend className="sr-only">{name}</legend>
      <input type="hidden" name={`${day}-closed`} value={value.closed ? "1" : "0"} />
      <input type="hidden" name={`${day}-has-break`} value={value.hasBreak ? "1" : "0"} />

      <div className="flex items-center justify-between gap-3">
        <span className={`font-semibold ${isOpen ? "text-neutral-900" : "text-neutral-500"}`}>{name}</span>
        <button
          type="button"
          role="switch"
          aria-checked={isOpen}
          aria-label={`${name}: ${t.open}`}
          onClick={() => onChange({ closed: isOpen })}
          className="flex items-center gap-2 rounded-lg py-2 pl-2 text-sm text-neutral-700"
        >
          {isOpen ? t.open : t.closed}
          <span
            aria-hidden
            className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
              isOpen ? "bg-brand-700" : "bg-neutral-300"
            }`}
          >
            <span
              className={`size-5 rounded-full bg-white shadow transition-transform ${isOpen ? "translate-x-5" : ""}`}
            />
          </span>
        </button>
      </div>

      {isOpen && (
        <div className="mt-2 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {time("open", "open", t.opens)}
            {time("close", "close", t.closes)}
          </div>
          {value.hasBreak && (
            <div className="grid grid-cols-2 gap-3">
              {time("breakStart", "break-start", t.breakStarts)}
              {time("breakEnd", "break-end", t.breakEnds)}
            </div>
          )}
          <button
            type="button"
            aria-label={`${name}: ${value.hasBreak ? t.removeBreak : t.addBreak}`}
            onClick={() => onChange({ hasBreak: !value.hasBreak })}
            className="-ml-2 rounded-lg px-2 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50"
          >
            {value.hasBreak ? t.removeBreak : t.addBreak}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  );
}
