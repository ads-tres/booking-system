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

// "9:00" or "15:30" in the business timezone.
export function formatTime(date: Date, timezone: string): string {
  return formatInTimeZone(date, timezone, "H:mm");
}

// Minutes since midnight in the business timezone: 9:00 is 540.
export function minuteOfDay(date: Date, timezone: string): number {
  const [hour, minute] = formatTime(date, timezone).split(":");
  return Number(hour) * 60 + Number(minute);
}

// The same moment on the Ethiopian clock, which starts counting at 6:00 in the
// morning: 9:00 is 3:00. Null for businesses outside Ethiopia.
export function formatEthiopianTime(date: Date, timezone: string): string | null {
  if (timezone !== "Africa/Addis_Ababa") return null;
  const [hour, minute] = formatInTimeZone(date, timezone, "H:mm").split(":");
  return `${(Number(hour) + 6) % 12 || 12}:${minute}`;
}
