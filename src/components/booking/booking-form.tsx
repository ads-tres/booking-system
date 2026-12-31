"use client";

import { useActionState, useState } from "react";
import { Field, FormError, SubmitButton } from "@/components/ui";
import type { BookingFormState } from "@/lib/create-booking";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.booking;

export type Slot = { start: string; time: string; localTime: string | null };

type Props = {
  action: (prev: BookingFormState, formData: FormData) => Promise<BookingFormState>;
  forOwner: boolean;
  serviceId: string;
  dateLabel: string;
  slots: Slot[];
};

// Pick a time, then fill in name and phone. The times give way to the form so
// nobody has to scroll past them.
export function BookingForm({ action: book, forOwner, serviceId, dateLabel, slots }: Props) {
  const own = forOwner ? strings.addBooking : t;
  const [start, setStart] = useState<string>();
  // Kept here so they survive going back to choose another time.
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [state, action, pending] = useActionState<BookingFormState, FormData>(
    (prev, formData) =>
      // Trying again is safe: the database returns the same booking if the first try got through.
      orElse(() => book(prev, formData), { start, errors: { form: strings.common.offline } }),
    {},
  );

  // Undefined again if the time was taken or another day was chosen.
  const slot = slots.find((s) => s.start === start);
  const errors = state.start === start ? state.errors : undefined;

  if (!slot) {
    return (
      <section className="space-y-3">
        {start && <FormError message={errors?.form} />}
        <h2 className="font-semibold text-neutral-900">{t.chooseTime(dateLabel)}</h2>
        <ul className="grid grid-cols-3 gap-2">
          {slots.map((s) => (
            <li key={s.start}>
              <button
                type="button"
                onClick={() => setStart(s.start)}
                className="w-full rounded-xl border border-neutral-300 bg-white py-2 text-center hover:border-brand-600 hover:bg-brand-50"
              >
                <span className="block font-semibold text-neutral-900">{s.time}</span>
                {s.localTime && (
                  <span className="block text-xs text-neutral-600">{t.localTime(s.localTime)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="service_id" value={serviceId} />
      <input type="hidden" name="start_at" value={slot.start} />

      <div
        ref={focusOnMount}
        tabIndex={-1}
        className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50 p-4 outline-none"
      >
        <div>
          <p className="text-sm text-neutral-600">{own.yourTime}</p>
          <p className="font-semibold text-neutral-900">{dateLabel}</p>
          <p className="font-semibold text-neutral-900">
            {slot.time}
            {slot.localTime && (
              <span className="font-normal text-neutral-600"> ({t.localTime(slot.localTime)})</span>
            )}
          </p>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => setStart(undefined)}
          className="shrink-0 rounded-lg px-2 py-2 text-sm font-semibold text-brand-700"
        >
          {t.changeTime}
        </button>
      </div>

      <Field
        label={own.name}
        name="customer_name"
        autoComplete={forOwner ? "off" : "name"}
        placeholder={t.namePlaceholder}
        maxLength={80}
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={errors?.customer_name}
      />
      <Field
        label={own.phone}
        name="customer_phone"
        type="tel"
        autoComplete={forOwner ? "off" : "tel"}
        placeholder={t.phonePlaceholder}
        required
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        error={errors?.customer_phone}
        hint={forOwner ? undefined : t.phoneHint}
      />
      <FormError message={errors?.form} />
      <SubmitButton pending={pending} pendingText={own.pending}>
        {own.submit}
      </SubmitButton>
    </form>
  );
}

// The button that was tapped is gone, so move focus (and the view) to the form.
// Defined once: an inline function would run again on every key press.
const focusOnMount = (element: HTMLElement | null) => element?.focus();
