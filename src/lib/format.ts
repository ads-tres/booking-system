import { format, parseISO } from "date-fns";

// 1500 -> "1,500 ETB"
export function formatPrice(etb: number): string {
  return `${etb.toLocaleString("en-US")} ETB`;
}

// 30 -> "30 min", 60 -> "1 hour", 90 -> "1 h 30 min", 120 -> "2 hours"
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return h === 1 ? "1 hour" : `${h} hours`;
  return `${h} h ${m} min`;
}

// 630 -> "10:30". Minutes since midnight.
export function formatMinute(minute: number): string {
  return `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;
}

// "2027-01-07" -> "Thu, 7 Jan 2027". A calendar date, so no timezone is involved.
export function formatDate(date: string): string {
  return format(parseISO(date), "EEE, d MMM yyyy");
}

// "2027-01-07" -> "Thursday 7 January", for dates in the next few months.
export function formatDay(date: string): string {
  return format(parseISO(date), "EEEE d MMMM");
}

// "2027-01-07" -> "Thu 7 Jan"
export function formatShortDay(date: string): string {
  return format(parseISO(date), "EEE d MMM");
}
