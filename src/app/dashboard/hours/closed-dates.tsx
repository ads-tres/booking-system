"use client";

import { useActionState, useState, useTransition } from "react";
import { addClosedDate, removeClosedDate, type ClosedDateFormState } from "./actions";
import { Icon } from "@/components/icons";
import { buttonStyles, Field } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.closedDates;

type ClosedDate = { id: string; label: string };

// Saved at once, unlike the hours above it.
export function ClosedDates({ dates, today }: { dates: ClosedDate[]; today: string }) {
  const [adding, setAdding] = useState(false);
  const [state, action, pending] = useActionState<ClosedDateFormState, FormData>(async (prev, formData) => {
    const result = await orElse(() => addClosedDate(prev, formData), { error: strings.common.offline });
    if (!result.error) setAdding(false);
    return result;
  }, {});

  const [busy, startTransition] = useTransition();
  const [removeError, setRemoveError] = useState<string>();
  const remove = (id: string) => {
    setRemoveError(undefined);
    startTransition(async () => {
      const r = await orElse(() => removeClosedDate(id), { error: strings.common.offline });
      setRemoveError(r.error);
    });
  };

  const chip = "flex min-h-11 items-center gap-2 rounded-[14px] text-[0.9375rem] font-semibold disabled:opacity-60";

  return (
    <section className="mt-5">
      <h2 className="title-section">{t.title}</h2>
      <p className="mt-0.5 text-[0.9375rem] leading-5.5 text-slate">{t.subtitle}</p>
      <ul className="mt-2.5 flex flex-wrap gap-2">
        {dates.map((date) => (
          <li key={date.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => remove(date.id)}
              aria-label={t.removeLabel(date.label)}
              className={`${chip} bg-mist pr-3 pl-4 hover:bg-navy-tint`}
            >
              {date.label}
              <Icon name="close" className="size-4 text-slate" />
            </button>
          </li>
        ))}
        {!adding && (
          <li>
            <button type="button" onClick={() => setAdding(true)} className={`${chip} border border-field bg-white pr-4 pl-3 hover:bg-mist`}>
              <Icon name="plus" className="size-4.5" />
              {t.open}
            </button>
          </li>
        )}
      </ul>

      {adding && (
        <form action={action} className="mt-3 space-y-3" noValidate>
          <Field type="date" label={t.date} name="date" min={today} required error={state.error} />
          <button type="submit" disabled={pending} className={buttonStyles.secondary}>
            {pending ? t.adding : t.add}
          </button>
        </form>
      )}
      {state.notice && !adding && (
        <p role="status" className="mt-3 rounded-xl border border-honey-line bg-honey-tint px-4 py-3 text-[0.9375rem] leading-5.5">
          {state.notice}
        </p>
      )}
      {removeError && (
        <p role="alert" className="mt-3 text-sm text-burgundy">
          {removeError}
        </p>
      )}
    </section>
  );
}
