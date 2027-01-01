"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useRef, useState, type ReactNode } from "react";
import { DayBar } from "@/components/day-bar";
import { Icon } from "@/components/icons";
import { BackLink, BottomBar, buttonStyles, Field, FormError, iconButton, ScreenHeader, SubmitButton } from "@/components/ui";
import type { BookingFormState } from "@/lib/create-booking";
import { formatMinute } from "@/lib/format";
import { orElse } from "@/lib/or-else";
import type { OpenHours, Span } from "@/lib/slots";
import { strings } from "@/lib/strings";

const t = strings.booking;
const NOON = 12 * 60;

export type Slot = {
  start: string; // the moment, as sent to the server
  minute: number; // since midnight
  time: string;
  end: string;
  localTime: string | null;
  localRange: string | null;
};

type Props = {
  action: (prev: BookingFormState, formData: FormData) => Promise<BookingFormState>;
  forOwner: boolean;
  businessName: string;
  service: { id: string; name: string; price: string; duration: string; minutes: number };
  backHref: string;
  strip: ReactNode; // the days to choose from
  day?: { date: string; label: string; hours: OpenHours; taken: Span[] };
  slots: Slot[];
  empty: ReactNode; // instead of the times, when there are none
};

// Pick a time, then fill in name and phone. The second step has its own address
// (?at=...), so the phone's back button returns to the times, but it needs no loading.
export function BookingForm(props: Props) {
  const { action: book, forOwner, businessName, service, backHref, strip, day, slots, empty } = props;
  const own = forOwner ? strings.addBooking : t;
  const at = useSearchParams().get("at");
  const [picked, setPicked] = useState<string>();
  const openedHere = useRef(false);
  // Kept here so they survive going back to choose another time.
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [state, action, pending] = useActionState<BookingFormState, FormData>(
    (prev, formData) =>
      // Trying again is safe: the database returns the same booking if the first try got through.
      orElse(() => book(prev, formData), { start: at ?? undefined, errors: { form: strings.common.offline } }),
    {},
  );

  const errors = at && state.start === at ? state.errors : undefined;
  // Undefined if the time was taken in the meantime: then the free times are shown again.
  const opened = slots.find((s) => s.start === at);
  const choice = slots.find((s) => s.start === (picked ?? at));

  const taken = (day?.taken ?? []).map((span) => ({ ...span, color: "bg-taken" }));
  const yours = (slot?: Slot) =>
    slot ? [{ start: slot.minute, end: slot.minute + service.minutes, color: "bg-navy" }] : [];
  const barLabel = day && t.barLabel(formatMinute(day.hours.open), formatMinute(day.hours.close));

  const openDetails = () => {
    if (!choice || !day) return;
    const params = new URLSearchParams(window.location.search);
    params.set("date", day.date);
    params.set("at", choice.start);
    if (at) return window.history.replaceState(null, "", `?${params}`);
    window.history.pushState(null, "", `?${params}`);
    openedHere.current = true;
  };
  const backToTimes = () => {
    if (openedHere.current) return window.history.back();
    // Opened from a link or reloaded: there is no earlier step to go back to.
    const params = new URLSearchParams(window.location.search);
    params.delete("at");
    window.history.replaceState(null, "", `?${params}`);
  };

  if (!opened || !day) {
    const groups = [
      { name: t.morning, slots: slots.filter((s) => s.minute < NOON) },
      { name: t.afternoon, slots: slots.filter((s) => s.minute >= NOON) },
    ].filter((g) => g.slots.length > 0);
    return (
      <div className="flex flex-1 flex-col">
        <ScreenHeader
          back={<BackLink href={backHref} label={t.backToServices} />}
          title={t.pickTime}
          sub={`${service.name}, ${service.duration}, ${service.price}`}
        />
        {strip}
        {errors?.form && (
          <div className="px-5 pt-3">
            <FormError message={errors.form} />
          </div>
        )}
        {day && (
          <section className="px-5 pt-4">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <h2 className="title-section">{day.label}</h2>
              <p aria-hidden className="flex shrink-0 items-center gap-1.5 text-[0.8125rem] text-slate">
                <span className="size-3 rounded-sm bg-taken" />
                {t.taken}
                <span className="ml-1.5 size-3 rounded-sm bg-navy" />
                {forOwner ? strings.addBooking.you : t.you}
              </p>
            </div>
            <DayBar hours={day.hours} blocks={[...taken, ...yours(choice)]} label={barLabel!} />
          </section>
        )}
        {groups.length === 0 ? (
          <div className="pb-5">{empty}</div>
        ) : (
          <>
            <div className="px-5 pb-5">
              {groups.map((group) => (
                <section key={group.name}>
                  <h3 className="mt-4 mb-2 text-[0.9375rem] leading-5 font-semibold">{group.name}</h3>
                  <ul className="grid grid-cols-4 gap-2">
                    {group.slots.map((s) => {
                      const on = s === choice;
                      return (
                        <li key={s.start}>
                          <button
                            type="button"
                            aria-pressed={on}
                            onClick={() => setPicked(s.start)}
                            className={`min-h-11 w-full rounded-[10px] py-1.5 ${on ? "bg-navy text-white" : "bg-mist hover:bg-navy-tint"}`}
                          >
                            <span className="block leading-5 font-semibold">{s.time}</span>
                            {s.localTime && (
                              <span className={`block text-xs ${on ? "" : "text-slate"}`}>{t.localTime(s.localTime)}</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
            <BottomBar>
              {choice ? (
                <button type="button" onClick={openDetails} className={buttonStyles.primary}>
                  {t.continueWith(choice.time)}
                </button>
              ) : (
                <button type="button" disabled className="min-h-13.5 w-full rounded-xl bg-mist text-[1.0625rem] font-semibold text-slate">
                  {t.tapTime}
                </button>
              )}
            </BottomBar>
          </>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-1 flex-col" noValidate>
      <ScreenHeader
        back={
          <button type="button" onClick={backToTimes} disabled={pending} aria-label={t.backToTimes} className={iconButton}>
            <Icon name="back" className="size-5.5" />
          </button>
        }
        title={own.details}
        sub={forOwner ? undefined : businessName}
      />
      <input type="hidden" name="service_id" value={service.id} />
      <input type="hidden" name="start_at" value={opened.start} />

      <div className="space-y-4.5 px-5 py-4.5">
        <div ref={showTop} tabIndex={-1} className="rounded-[14px] bg-mist p-4 outline-none">
          <p className="title-page">{t.range(opened.time, opened.end)}</p>
          {opened.localRange && <p className="text-sm text-slate">{opened.localRange}</p>}
          <p className="mt-0.5 font-medium">{day.label}</p>
          <div className="mt-3.5">
            <DayBar hours={day.hours} blocks={[...taken, ...yours(opened)]} label={barLabel!} plain />
          </div>
          <p className="mt-3.5 flex justify-between gap-3">
            <span className="min-w-0 wrap-anywhere">{service.name}</span>
            <span className="font-semibold whitespace-nowrap">{service.price}</span>
          </p>
          {!forOwner && <p className="text-sm text-slate">{t.payAtShop}</p>}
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
          hint={forOwner ? undefined : t.phoneHint(businessName)}
        />
        <FormError message={errors?.form} />
      </div>
      <BottomBar>
        <SubmitButton pending={pending} pendingText={own.pending}>
          {forOwner ? strings.addBooking.submit : t.submit(opened.time)}
        </SubmitButton>
      </BottomBar>
    </form>
  );
}

// The button that was tapped is gone, so move focus (and the view) to the new step.
// Defined once: an inline function would run again on every key press.
const showTop = (element: HTMLElement | null) => {
  element?.focus({ preventScroll: true });
  if (element) window.scrollTo(0, 0);
};
