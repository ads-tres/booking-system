"use client";

import { useId, useState, useTransition } from "react";
import { setBookingStatus } from "./actions";
import { buttonStyles } from "@/components/ui";
import type { BookingStatus } from "@/lib/agenda";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.bookings;

export type BookingView = {
  id: string;
  status: BookingStatus;
  time: string;
  localTime: string | null;
  customer: string;
  phone: string;
  service: string; // "Haircut, 30 min"
  price: string;
  canMark: boolean; // done or no-show: only on the day itself
};

type Props = {
  booking: BookingView;
  isNext: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onChanged: () => void;
};

const quiet = `${buttonStyles.choice} border-line bg-white hover:bg-mist`;

export function BookingRow({ booking, isNext, isOpen, onToggle, onChanged }: Props) {
  const { id, status, time, localTime, customer, phone, service, price, canMark } = booking;
  const [busy, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const panelId = useId();
  const isComing = status === "confirmed";

  const change = (next: BookingStatus) => {
    setError(undefined);
    startTransition(async () => {
      const r = await orElse(() => setBookingStatus(id, next), { error: strings.common.offline });
      if (r.error) return setError(r.error);
      setAsking(false);
      onChanged();
    });
  };

  return (
    <li className={`grid grid-cols-[3.75rem_minmax(0,1fr)] ${busy ? "opacity-60" : ""}`}>
      <p className={`pt-2.5 text-[0.9375rem] leading-5.5 font-semibold ${isComing ? "" : "text-slate"}`}>
        {time}
        {localTime && (
          <span className="block text-xs leading-4 font-normal text-slate">{strings.booking.localTime(localTime)}</span>
        )}
      </p>
      <div
        className={`rounded-xl border ${
          isNext ? "border-honey-line bg-honey-tint" : isComing ? "border-line bg-white" : "border-transparent bg-mist"
        }`}
      >
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => {
            setAsking(false);
            setError(undefined);
            onToggle();
          }}
          className={`flex min-h-14 w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-left ${isComing ? "" : "text-slate"}`}
        >
          <span className="min-w-0">
            <span className="block text-[1.0625rem] leading-5.5 font-semibold wrap-anywhere">{customer}</span>
            <span className="block text-sm wrap-anywhere text-slate">
              {service}
              {isOpen && `, ${price}`}
            </span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-slate">
            {isNext ? strings.dashboard.next : t.status[status]}
          </span>
        </button>

        <div id={panelId} hidden={!isOpen} className="px-3 pb-3">
          {!isComing ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => change("confirmed")}
              className={`${buttonStyles.choice} w-full border-transparent bg-white text-navy hover:bg-navy-tint`}
            >
              {t.undo}
            </button>
          ) : asking ? (
            <>
              <p className="mx-0.5 mb-2.5 text-[0.9375rem] leading-5.5 wrap-anywhere">{t.cancelAsk(customer.split(" ")[0])}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => change("cancelled")}
                  className={`${buttonStyles.choice} border-burgundy bg-burgundy text-white`}
                >
                  {t.cancelYes}
                </button>
                <button type="button" disabled={busy} onClick={() => setAsking(false)} className={quiet}>
                  {t.cancelNo}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="mx-0.5 mb-2 text-sm text-slate">{phone}</p>
              <div className="grid grid-cols-2 gap-2">
                {canMark && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => change("completed")}
                      className={`${buttonStyles.choice} border-navy bg-navy text-white hover:bg-navy-dark`}
                    >
                      {t.complete}
                    </button>
                    <button type="button" disabled={busy} onClick={() => change("no_show")} className={quiet}>
                      {t.noShow}
                    </button>
                  </>
                )}
                <a href={`tel:${phone.replaceAll(" ", "")}`} aria-label={t.callLabel(customer)} className={quiet}>
                  {t.call}
                </a>
                <button type="button" disabled={busy} onClick={() => setAsking(true)} className={`${quiet} text-burgundy`}>
                  {t.cancel}
                </button>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="mx-0.5 mt-2 text-sm text-burgundy">
              {error}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
