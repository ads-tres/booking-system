"use client";

import { useActionState, useState, useTransition } from "react";
import { addClosedDate, removeClosedDate, type ClosedDateFormState } from "./actions";
import { Field, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.closedDates;

type ClosedDate = { id: string; label: string };

export function ClosedDates({ dates, today }: { dates: ClosedDate[]; today: string }) {
  const [state, action, pending] = useActionState<ClosedDateFormState, FormData>(
    (prev, formData) => orElse(() => addClosedDate(prev, formData), { error: strings.common.offline }),
    {},
  );

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-neutral-900">{t.title}</h2>
        <p className="mt-1 text-sm text-neutral-600">{t.subtitle}</p>
      </div>

      <form action={action} className="space-y-4 rounded-2xl bg-white p-4 shadow-sm" noValidate>
        <Field
          type="date"
          label={t.date}
          name="date"
          id="closed-date"
          min={today}
          required
          error={state.error}
        />
        <SubmitButton pending={pending} pendingText={t.adding}>
          {t.add}
        </SubmitButton>
        {state.notice && (
          <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {state.notice}
          </p>
        )}
      </form>

      {dates.length === 0 ? (
        <p className="text-center text-sm text-neutral-500">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-neutral-100 rounded-2xl bg-white shadow-sm">
          {dates.map((d) => (
            <ClosedDateRow key={d.id} date={d} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ClosedDateRow({ date }: { date: ClosedDate }) {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const remove = () => {
    setError(undefined);
    startTransition(async () => {
      const r = await orElse(() => removeClosedDate(date.id), { error: strings.common.offline });
      if (r.error) setError(r.error);
    });
  };

  return (
    <li className={`px-4 py-2 ${busy ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between gap-3">
        <span className="text-neutral-900">{date.label}</span>
        <button
          type="button"
          disabled={busy}
          onClick={remove}
          aria-label={t.removeLabel(date.label)}
          className="rounded-lg px-3 py-2.5 text-sm text-red-600 hover:bg-red-50"
        >
          {t.remove}
        </button>
      </div>
      {error && (
        <p role="alert" className="pb-1 text-sm text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
