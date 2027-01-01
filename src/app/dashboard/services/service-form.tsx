"use client";

import { useActionState, useState, type ReactNode } from "react";
import type { ServiceFormState } from "./actions";
import { BackLink, BottomBar, Field, FormError, ScreenHeader, SubmitButton } from "@/components/ui";
import { formatDuration, formatPrice } from "@/lib/format";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.services;
const QUICK = t.durationQuick.map(String);

type Props = {
  action: (prev: ServiceFormState, formData: FormData) => Promise<ServiceFormState>;
  title: string;
  submit: string;
  pendingText: string;
  service?: { id: string; name: string; price: string; duration_minutes: string };
  children?: ReactNode; // below the form's fields, for example "Delete"
};

// "Add a service" and "Edit service". After saving, the action opens the list again.
export function ServiceForm({ action: save, title, submit, pendingText, service, children }: Props) {
  // Everything is kept here, so nothing is lost when saving fails.
  const [name, setName] = useState(service?.name ?? "");
  const [price, setPrice] = useState(service?.price ?? "");
  const [duration, setDuration] = useState(service?.duration_minutes ?? "30");
  const [isOther, setIsOther] = useState(!QUICK.includes(duration));
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(
    (prev, formData) => orElse(() => save(prev, formData), { errors: { form: strings.common.offline } }),
    {},
  );

  const chip = (on: boolean) =>
    `min-h-12.5 rounded-[10px] px-2 font-semibold ${on ? "bg-navy text-white" : "bg-mist hover:bg-navy-tint"}`;

  return (
    <form action={action} className="flex flex-1 flex-col" noValidate>
      <ScreenHeader back={<BackLink href="/dashboard/services" label={t.back} />} title={title} />
      {service && <input type="hidden" name="id" value={service.id} />}
      <div className="space-y-5 px-5 py-5.5">
        <Field
          label={t.name}
          name="name"
          placeholder={t.namePlaceholder}
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={state.errors?.name}
        />
        <Field
          label={t.price}
          name="price"
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder={t.pricePlaceholder}
          required
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          error={state.errors?.price}
        />
        <fieldset className="min-w-0">
          <legend className="text-[0.9375rem] leading-5 font-semibold">{t.duration}</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {QUICK.map((minutes) => {
              const on = !isOther && duration === minutes;
              return (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setIsOther(false);
                    setDuration(minutes);
                  }}
                  className={chip(on)}
                >
                  {formatDuration(Number(minutes))}
                </button>
              );
            })}
            <button type="button" aria-pressed={isOther} onClick={() => setIsOther(true)} className={`col-span-3 ${chip(isOther)}`}>
              {t.durationOther}
            </button>
          </div>
          {isOther ? (
            <Field
              className="mt-3"
              label={t.durationMinutes}
              name="duration_minutes"
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder={t.durationPlaceholder}
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              error={state.errors?.duration_minutes}
            />
          ) : (
            <input type="hidden" name="duration_minutes" value={duration} />
          )}
        </fieldset>
        <div className="rounded-xl bg-mist px-4 py-3.5">
          <p className="text-sm text-slate">{t.preview}</p>
          <p className="mt-1 flex justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-[1.0625rem] leading-5.5 font-semibold wrap-anywhere">{name.trim() || t.name}</span>
              <span className="block text-sm text-slate">{Number(duration) > 0 && formatDuration(Number(duration))}</span>
            </span>
            <span className="leading-5.5 font-semibold whitespace-nowrap">{/^\s*\d+\s*$/.test(price) && formatPrice(Number(price))}</span>
          </p>
        </div>
        {children}
      </div>
      <BottomBar>
        {/* Next to the button: on a phone the top of the form may be off screen. */}
        <div className="mb-3 empty:hidden">
          <FormError message={state.errors?.form} />
        </div>
        <SubmitButton pending={pending} pendingText={pendingText}>
          {submit}
        </SubmitButton>
      </BottomBar>
    </form>
  );
}
