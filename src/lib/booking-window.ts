import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { MAX_DAYS_AHEAD } from "@/lib/slots";
import { dateSchema } from "@/lib/validation";

// The booking page shows two weeks at a time, starting today.
export const WINDOW_DAYS = 14;

export type BookingWindow = {
  days: string[]; // "yyyy-MM-dd"
  date?: string; // the day the customer chose, if any
  earlier?: string; // first day of the previous window
  later?: string; // first day of the next window
};

const plusDays = (date: string, days: number) => format(addDays(parseISO(date), days), "yyyy-MM-dd");

// `date` selects a day; `from` only opens the window that contains it.
// Anything invalid, past or too far ahead falls back to the first window.
export function bookingWindow(today: string, query: { date?: unknown; from?: unknown }): BookingWindow {
  const inRange = (value: unknown) => {
    const parsed = dateSchema.safeParse(value);
    if (!parsed.success) return undefined;
    const offset = differenceInCalendarDays(parseISO(parsed.data), parseISO(today));
    return offset >= 0 && offset <= MAX_DAYS_AHEAD ? { date: parsed.data, offset } : undefined;
  };

  const chosen = inRange(query.date);
  const offset = (chosen ?? inRange(query.from))?.offset ?? 0;
  const start = Math.floor(offset / WINDOW_DAYS) * WINDOW_DAYS;
  const next = start + WINDOW_DAYS;
  const length = Math.min(WINDOW_DAYS, MAX_DAYS_AHEAD - start + 1);

  return {
    days: Array.from({ length }, (_, i) => plusDays(today, start + i)),
    date: chosen?.date,
    earlier: start > 0 ? plusDays(today, start - WINDOW_DAYS) : undefined,
    later: next <= MAX_DAYS_AHEAD ? plusDays(today, next) : undefined,
  };
}
