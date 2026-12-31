"use client";

import { useState, useTransition } from "react";
import { setBookingStatus } from "./actions";
import type { BookingStatus } from "@/lib/agenda";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.bookings;

type Props = {
  id: string;
  status: BookingStatus;
  time: string;
  localTime: string | null;
  customer: string;
  phone: string;
  service: string;
  isToday: boolean;
};

const BADGE: Record<BookingStatus, string> = {
  confirmed: "",
  completed: "bg-brand-100 text-brand-900",
  no_show: "bg-amber-100 text-amber-900",
  cancelled: "bg-neutral-200 text-neutral-700",
};

export function BookingRow({ id, status, time, localTime, customer, phone, service, isToday }: Props) {
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const isOpen = status === "confirmed";

  const change = (next: BookingStatus) => {
    setError(undefined);
    startTransition(async () => {
      const r = await orElse(() => setBookingStatus(id, next), { error: strings.common.offline });
      if (r.error) setError(r.error);
    });
  };

  const button = "rounded-lg px-3 py-2.5 text-sm font-medium disabled:opacity-60";

  return (
    <li className={`rounded-2xl bg-white p-4 shadow-sm ${busy ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <p className={`font-semibold ${status === "cancelled" ? "text-neutral-500 line-through" : "text-neutral-900"}`}>
          {time}
          {localTime && (
            <span className="font-normal text-neutral-600"> ({strings.booking.localTime(localTime)})</span>
          )}
        </p>
        {!isOpen && (
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${BADGE[status]}`}>
            {t.status[status]}
          </span>
        )}
      </div>
      <p className="mt-1 break-words text-neutral-900">{customer}</p>
      <p className="text-sm break-words text-neutral-600">{service}</p>
      <a
        href={`tel:${phone.replaceAll(" ", "")}`}
        aria-label={t.call(customer, phone)}
        className="inline-block py-2.5 text-sm font-medium text-brand-700"
      >
        {phone}
      </a>

      <div className="mt-1 flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
        {isOpen && isToday && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => change("completed")}
              className={`${button} bg-brand-700 text-white hover:bg-brand-900`}
            >
              {t.complete}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => change("no_show")}
              className={`${button} border border-neutral-300 text-neutral-700 hover:bg-neutral-50`}
            >
              {t.noShow}
            </button>
          </>
        )}
        {isOpen ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm(t.cancelConfirm(customer, time))) change("cancelled");
            }}
            className={`${button} text-red-600 hover:bg-red-50`}
          >
            {t.cancel}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => change("confirmed")}
            className={`${button} border border-neutral-300 text-neutral-700 hover:bg-neutral-50`}
          >
            {t.undo}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </li>
  );
}
