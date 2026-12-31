import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

// Today's calendar date ("yyyy-MM-dd") in the business timezone.
export function todayIn(timezone: string, now: Date = new Date()): string {
  return formatInTimeZone(now, timezone, "yyyy-MM-dd");
}

// The UTC moments when a calendar date starts and ends in the business timezone.
export function dayRange(date: string, timezone: string): { start: Date; end: Date } {
  const next = format(addDays(parseISO(date), 1), "yyyy-MM-dd");
  return {
    start: fromZonedTime(`${date}T00:00:00`, timezone),
    end: fromZonedTime(`${next}T00:00:00`, timezone),
  };
}
