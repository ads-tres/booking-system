import { formatInTimeZone } from "date-fns-tz";
import { describe, expect, it } from "vitest";
import { getAvailableSlots, openingHours, type SlotInput, type WorkingHours } from "@/lib/slots";

const ADDIS = "Africa/Addis_Ababa"; // UTC+3 all year
const DATE = "2027-01-07"; // a Thursday
const THURSDAY = 4;

const day = (patch: Partial<WorkingHours> = {}): WorkingHours => ({
  day_of_week: THURSDAY,
  is_closed: false,
  open_time: "09:00:00",
  close_time: "12:00:00",
  break_start: null,
  break_end: null,
  ...patch,
});

// A booking on DATE from one Addis Ababa clock time to another.
const booked = (from: string, to: string) => ({
  start_at: new Date(`${DATE}T${from}:00+03:00`).toISOString(),
  end_at: new Date(`${DATE}T${to}:00+03:00`).toISOString(),
});

// Slots as local clock times, which is easier to read than UTC.
function slots(patch: Partial<SlotInput> = {}): string[] {
  const input: SlotInput = {
    date: DATE,
    timezone: ADDIS,
    workingHours: [day()],
    closedDates: [],
    durationMinutes: 60,
    busyTimes: [],
    now: new Date("2027-01-01T00:00:00Z"),
    ...patch,
  };
  return getAvailableSlots(input).map((s) => formatInTimeZone(s, input.timezone, "HH:mm"));
}

const ALL = ["09:00", "09:15", "09:30", "09:45", "10:00", "10:15", "10:30", "10:45", "11:00"];

describe("getAvailableSlots", () => {
  it("offers 15-minute steps, and the last one ends exactly at closing time", () => {
    expect(slots()).toEqual(ALL);
  });

  it("returns UTC moments", () => {
    const [first] = getAvailableSlots({
      date: DATE,
      timezone: ADDIS,
      workingHours: [day()],
      closedDates: [],
      durationMinutes: 60,
      busyTimes: [],
      now: new Date("2027-01-01T00:00:00Z"),
    });
    expect(first.toISOString()).toBe("2027-01-07T06:00:00.000Z");
  });

  it("offers nothing on a closed weekday", () => {
    const closed = day({ is_closed: true, open_time: null, close_time: null });
    expect(slots({ workingHours: [closed] })).toEqual([]);
  });

  it("offers nothing when the weekday has no hours", () => {
    expect(slots({ workingHours: [day({ day_of_week: 5 })] })).toEqual([]);
    expect(slots({ workingHours: [] })).toEqual([]);
  });

  it("uses the hours of the right weekday", () => {
    const friday = day({ day_of_week: 5, open_time: "14:00", close_time: "15:00" });
    expect(slots({ workingHours: [friday, day()] })).toEqual(ALL);
    expect(slots({ workingHours: [friday, day()], date: "2027-01-08" })).toEqual(["14:00"]);
  });

  it("offers nothing on a closed date, but keeps the dates around it", () => {
    expect(slots({ closedDates: [DATE] })).toEqual([]);
    expect(slots({ closedDates: ["2027-01-06", "2027-01-08"] })).toEqual(ALL);
  });

  it("offers nothing on a fully booked day", () => {
    expect(slots({ busyTimes: [booked("09:00", "10:30"), booked("10:30", "12:00")] })).toEqual([]);
  });

  it("leaves no slot in a gap that is too short", () => {
    expect(slots({ busyTimes: [booked("09:00", "10:00"), booked("10:45", "12:00")] })).toEqual([]);
  });

  it("removes only the slots that overlap a booking in the middle of the day", () => {
    // 09:00 may end when the booking starts, 10:30 may start when it ends.
    expect(slots({ busyTimes: [booked("10:00", "10:30")] })).toEqual([
      "09:00",
      "10:30",
      "10:45",
      "11:00",
    ]);
  });

  it("handles a booking that does not start on a 15-minute step", () => {
    expect(slots({ durationMinutes: 30, busyTimes: [booked("09:20", "10:50")] })).toEqual([
      "11:00",
      "11:15",
      "11:30",
    ]);
  });

  it("keeps the service out of the break", () => {
    const withBreak = day({ close_time: "14:00", break_start: "11:00", break_end: "12:30" });
    expect(slots({ workingHours: [withBreak] })).toEqual([
      "09:00",
      "09:15",
      "09:30",
      "09:45",
      "10:00",
      "12:30",
      "12:45",
      "13:00",
    ]);
  });

  it("offers nothing when the service is longer than the working day", () => {
    expect(slots({ durationMinutes: 181 })).toEqual([]);
    expect(slots({ durationMinutes: 180 })).toEqual(["09:00"]);
  });

  it("does not let a long service run past midnight", () => {
    const late = day({ open_time: "22:00", close_time: "23:59" });
    expect(slots({ workingHours: [late], durationMinutes: 120 })).toEqual([]);
  });

  it("hides times that already passed today, in the business timezone", () => {
    // 10:00 in Addis Ababa: a slot starting right now is too late.
    expect(slots({ now: new Date("2027-01-07T07:00:00Z") })).toEqual(["10:15", "10:30", "10:45", "11:00"]);
    expect(slots({ now: new Date("2027-01-07T06:59:59Z") })[0]).toBe("10:00");
  });

  it("offers nothing on past dates", () => {
    expect(slots({ now: new Date("2027-01-08T00:00:00Z") })).toEqual([]);
  });

  it("stops 90 days ahead", () => {
    const daysBefore = (n: number) => new Date(Date.parse("2027-01-07T07:00:00Z") - n * 86_400_000);
    // Exactly 90 days before 10:00: later slots are still too far away.
    expect(slots({ now: daysBefore(90) })).toEqual(["09:00", "09:15", "09:30", "09:45", "10:00"]);
    expect(slots({ now: daysBefore(91) })).toEqual([]);
  });

  it("skips times that don't exist when clocks go forward", () => {
    // New York jumps from 02:00 to 03:00 on Sunday 14 March 2027.
    const sunday = day({ day_of_week: 0, open_time: "01:30", close_time: "04:00" });
    expect(
      slots({
        date: "2027-03-14",
        timezone: "America/New_York",
        workingHours: [sunday],
        durationMinutes: 30,
        now: new Date("2027-03-01T00:00:00Z"),
      }),
    ).toEqual(["01:30", "01:45", "03:00", "03:15", "03:30"]);
  });
});

describe("openingHours", () => {
  it("gives the hours and the break in minutes", () => {
    const withBreak = day({ break_start: "10:00:00", break_end: "10:30:00" });
    expect(openingHours(DATE, [withBreak], [])).toEqual({ open: 540, close: 720, pause: { start: 600, end: 630 } });
  });

  it("is null on closed days and days off", () => {
    expect(openingHours(DATE, [day({ is_closed: true })], [])).toBeNull();
    expect(openingHours(DATE, [day()], [DATE])).toBeNull();
    expect(openingHours("2027-01-08", [day()], [])).toBeNull();
  });
});
