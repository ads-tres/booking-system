import { addDays, addMinutes, parseISO } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

// The free start times customers can choose. Pure: no database, no clock of its own.
//
// create_booking() in supabase/migrations checks the same rules when the booking is
// made, and supabase/tests/schema.test.ts checks that both agree. Change them together.

export const SLOT_STEP_MINUTES = 15;
// create_booking() refuses anything later (SLOT_TOO_FAR).
export const MAX_DAYS_AHEAD = 90;

// Same shapes as the database returns. Times are "HH:MM" or "HH:MM:SS".
export type WorkingHours = {
  day_of_week: number; // 0 = Sunday
  is_closed: boolean;
  open_time: string | null;
  close_time: string | null;
  break_start: string | null;
  break_end: string | null;
};

export type BusyTime = { start_at: string; end_at: string };

export type SlotInput = {
  date: string; // "yyyy-MM-dd" in the business timezone
  timezone: string;
  workingHours: WorkingHours[];
  closedDates: string[]; // "yyyy-MM-dd"
  durationMinutes: number;
  busyTimes: BusyTime[]; // non-cancelled bookings, from get_busy_times()
  now: Date;
};

// Local date and time as text, so earlier/later is a plain string comparison.
const LOCAL_FORMAT = "yyyy-MM-dd'T'HH:mm";

const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// From one minute of the day to another: 9:00 is 540.
export type Span = { start: number; end: number };
export type OpenHours = { open: number; close: number; pause: Span | null };

// The opening hours on one date, or null when the business is closed that day.
export function openingHours(date: string, workingHours: WorkingHours[], closedDates: string[]): OpenHours | null {
  const weekday = parseISO(date).getDay();
  const hours = workingHours.find((h) => h.day_of_week === weekday);
  if (!hours || hours.is_closed || !hours.open_time || !hours.close_time) return null;
  if (closedDates.includes(date)) return null;
  return {
    open: toMinutes(hours.open_time),
    close: toMinutes(hours.close_time),
    pause:
      hours.break_start && hours.break_end
        ? { start: toMinutes(hours.break_start), end: toMinutes(hours.break_end) }
        : null,
  };
}

export function getAvailableSlots(input: SlotInput): Date[] {
  const { date, timezone, durationMinutes, now } = input;

  const hours = openingHours(date, input.workingHours, input.closedDates);
  if (!hours) return [];

  const local = (minute: number) => `${date}T${toClock(minute)}`;
  const closes = local(hours.close);
  const pause = hours.pause && { start: local(hours.pause.start), end: local(hours.pause.end) };
  const busy = input.busyTimes.map((b) => ({ start: new Date(b.start_at), end: new Date(b.end_at) }));
  const latest = addDays(now, MAX_DAYS_AHEAD);

  const slots: Date[] = [];
  for (let minute = hours.open; minute < hours.close; minute += SLOT_STEP_MINUTES) {
    const localStart = local(minute);
    const start = fromZonedTime(localStart, timezone);
    const end = addMinutes(start, durationMinutes);
    const localEnd = formatInTimeZone(end, timezone, LOCAL_FORMAT);

    // Times skipped when clocks go forward don't exist (not a case in Ethiopia).
    if (formatInTimeZone(start, timezone, LOCAL_FORMAT) !== localStart) continue;
    // Includes services that would run past midnight.
    if (localEnd > closes) continue;
    // Touching the break or another booking is fine; overlapping is not.
    if (pause && localStart < pause.end && localEnd > pause.start) continue;
    if (busy.some((b) => start < b.end && end > b.start)) continue;
    if (start <= now || start > latest) continue;

    slots.push(start);
  }
  return slots;
}
