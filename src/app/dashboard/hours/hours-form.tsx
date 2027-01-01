"use client";

import { useActionState, useState, type ReactNode } from "react";
import { saveHours, type HoursFormState } from "./actions";
import { TimeSelect } from "./time-select";
import { Icon } from "@/components/icons";
import { buttonStyles, FormError, Switch } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.hours;
const FORM_ID = "hours-form";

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

// `children` comes between the days and the button. It has its own form (days off), and
// one form can't be inside another, so the button refers to this one by its id.
export function HoursForm({ initial, children }: { initial: DayHours[]; children: ReactNode }) {
  const [week, setWeek] = useState(initial);
  // The button says "Saved" until something changes again.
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
    <>
      <div className="px-5 pb-5">
        <form id={FORM_ID} action={action} className="mt-2" noValidate>
          {WEEK_ORDER.map((day) => (
            <DayRow
              key={day}
              day={day}
              value={week[day]}
              error={state.errors?.[day]}
              onChange={(patch) => change(day, patch)}
            />
          ))}
          <p className="mt-2 text-sm text-slate">{t.existingBookings}</p>
        </form>
        {children}
      </div>
      {/* Stays above the tabs at the bottom of the screen. */}
      <div className="sticky bottom-19 z-10 mt-auto space-y-2 bg-white px-5 py-2.5 md:bottom-0">
        <FormError message={state.errors?.form} />
        <button type="submit" form={FORM_ID} disabled={pending} className={buttonStyles.primary}>
          <span aria-live="polite">{pending ? t.saving : state.ok && !edited ? t.saved : t.save}</span>
        </button>
      </div>
    </>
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

  const times = (
    from: { field: "open" | "breakStart"; name: string; label: string },
    to: { field: "close" | "breakEnd"; name: string; label: string },
  ) => (
    <span className="flex items-center gap-1.5">
      <TimeSelect
        name={`${day}-${from.name}`}
        label={from.label}
        value={value[from.field]}
        onChange={(time) => onChange({ [from.field]: time })}
      />
      <span className="text-[0.9375rem] text-slate">{t.to}</span>
      <TimeSelect
        name={`${day}-${to.name}`}
        label={to.label}
        value={value[to.field]}
        onChange={(time) => onChange({ [to.field]: time })}
      />
    </span>
  );

  return (
    <fieldset className="min-w-0 pb-1">
      <legend className="sr-only">{name}</legend>
      <input type="hidden" name={`${day}-closed`} value={value.closed ? "1" : "0"} />
      <input type="hidden" name={`${day}-has-break`} value={value.hasBreak ? "1" : "0"} />

      <div className="flex min-h-13 items-center gap-2">
        <span aria-hidden className={`flex-1 font-semibold ${isOpen ? "" : "text-slate"}`}>
          {name}
        </span>
        {isOpen ? (
          times(
            { field: "open", name: "open", label: t.opens(name) },
            { field: "close", name: "close", label: t.closes(name) },
          )
        ) : (
          <span className="text-slate">{t.closed}</span>
        )}
        <Switch on={isOpen} label={t.openLabel(name)} onChange={(on) => onChange({ closed: !on })} />
      </div>

      {isOpen && value.hasBreak && (
        <div className="flex min-h-12 items-center gap-2">
          <span aria-hidden className="flex-1 text-[0.9375rem] text-slate">
            {t.break}
          </span>
          {times(
            { field: "breakStart", name: "break-start", label: t.breakStarts(name) },
            { field: "breakEnd", name: "break-end", label: t.breakEnds(name) },
          )}
          <button
            type="button"
            aria-label={t.onDay(name, t.removeBreak)}
            onClick={() => onChange({ hasBreak: false })}
            className="flex h-11 w-13 shrink-0 items-center justify-center rounded-xl text-slate hover:bg-mist"
          >
            <Icon name="close" />
          </button>
        </div>
      )}
      {isOpen && !value.hasBreak && (
        <button
          type="button"
          aria-label={t.onDay(name, t.addBreak)}
          onClick={() => onChange({ hasBreak: true })}
          className="-mt-1.5 flex min-h-9 items-center gap-1 pr-3 text-sm font-semibold text-navy hover:text-navy-dark"
        >
          <Icon name="plus" className="size-4" />
          {t.addBreak}
        </button>
      )}
      {error && (
        <p role="alert" className="mb-2 text-sm text-burgundy">
          {error}
        </p>
      )}
    </fieldset>
  );
}
