import type { BusyTime, OpenHours, Span } from "@/lib/slots";
import { minuteOfDay, todayIn } from "@/lib/time";

// What one day looks like: the day bar, and the owner's list with the free gaps.
// Everything here is in minutes since midnight. Pure, like slots.ts.

// A booking as a span on its own day. It may end after midnight (more than 1440).
export function toSpan(booking: BusyTime, timezone: string): Span {
  const start = new Date(booking.start_at);
  const length = (new Date(booking.end_at).getTime() - start.getTime()) / 60_000;
  const minute = minuteOfDay(start, timezone);
  return { start: minute, end: minute + length };
}

// The parts of the day customers can't book: bookings, the break, and what is already past.
export function takenSpans(
  hours: OpenHours,
  { date, busyTimes, timezone, now }: { date: string; busyTimes: BusyTime[]; timezone: string; now: Date },
): Span[] {
  const taken = busyTimes
    .filter((b) => todayIn(timezone, new Date(b.start_at)) === date)
    .map((b) => toSpan(b, timezone));
  if (hours.pause) taken.push(hours.pause);
  if (todayIn(timezone, now) === date) taken.push({ start: hours.open, end: minuteOfDay(now, timezone) });
  return taken.sort((a, b) => a.start - b.start);
}

// The times written under the day bar: opening, closing, and a few whole hours between.
export function barTicks({ open, close }: Pick<OpenHours, "open" | "close">): number[] {
  const length = close - open;
  const step = [60, 120, 180, 240].find((minutes) => length / minutes <= 4) ?? 360;
  const ticks = [open];
  for (let minute = Math.ceil(open / 60) * 60; minute < close; minute += step) {
    // Closer than this, the numbers would touch.
    if (minute - open >= length / 6 && close - minute >= length / 6) ticks.push(minute);
  }
  return [...ticks, close];
}

const SHORTEST_GAP = 30;

export type DayRow<T> =
  | { kind: "booking"; start: number; booking: T }
  | { kind: "free" | "break"; start: number; length: number };

// The owner's day from top to bottom: bookings, the break, and free time of half an hour
// or more. Cancelled bookings stay in the list, but their time is free.
export function dayRows<T extends Span & { cancelled: boolean }>(bookings: T[], hours: OpenHours | null): DayRow<T>[] {
  const rows: DayRow<T>[] = bookings.map((booking) => ({ kind: "booking", start: booking.start, booking }));
  if (hours) {
    const filled: Span[] = bookings.filter((b) => !b.cancelled);
    if (hours.pause) {
      const { start, end } = hours.pause;
      filled.push(hours.pause);
      rows.push({ kind: "break", start, length: end - start });
    }
    filled.sort((a, b) => a.start - b.start);
    let free = hours.open;
    for (const { start, end } of [...filled, { start: hours.close, end: hours.close }]) {
      const length = Math.min(start, hours.close) - free;
      if (length >= SHORTEST_GAP) rows.push({ kind: "free", start: free, length });
      free = Math.max(free, end);
    }
  }
  return rows.sort((a, b) => a.start - b.start);
}
