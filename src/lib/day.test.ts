import { describe, expect, it } from "vitest";
import { barTicks, dayRows, takenSpans, toSpan } from "@/lib/day";

const ADDIS = "Africa/Addis_Ababa";
const DATE = "2027-01-07";
const HOURS = { open: 540, close: 1080, pause: null }; // 9:00 to 18:00

const booked = (from: string, to: string, date = DATE) => ({
  start_at: new Date(`${date}T${from}:00+03:00`).toISOString(),
  end_at: new Date(`${date}T${to}:00+03:00`).toISOString(),
});

describe("toSpan", () => {
  it("is in minutes of the business's own day", () => {
    expect(toSpan(booked("10:00", "10:45"), ADDIS)).toEqual({ start: 600, end: 645 });
  });

  it("can end after midnight", () => {
    const late = { ...booked("23:30", "23:45"), end_at: "2027-01-07T21:30:00.000Z" };
    expect(toSpan(late, ADDIS)).toEqual({ start: 1410, end: 1470 });
  });
});

describe("takenSpans", () => {
  const busyTimes = [booked("14:00", "15:00"), booked("10:00", "10:30"), booked("10:00", "10:30", "2027-01-08")];
  const taken = (patch = {}, hours = HOURS as Parameters<typeof takenSpans>[0]) =>
    takenSpans(hours, { date: DATE, busyTimes, timezone: ADDIS, now: new Date("2027-01-01T00:00:00Z"), ...patch });

  it("has only that day's bookings, in order", () => {
    expect(taken()).toEqual([
      { start: 600, end: 630 },
      { start: 840, end: 900 },
    ]);
  });

  it("includes the break, and what is already past today", () => {
    const now = new Date(`${DATE}T09:45:00+03:00`);
    expect(taken({ busyTimes: [], now }, { ...HOURS, pause: { start: 720, end: 780 } })).toEqual([
      { start: 540, end: 585 },
      { start: 720, end: 780 },
    ]);
  });
});

describe("barTicks", () => {
  it.each([
    [540, 1080, [540, 720, 900, 1080]],
    [510, 1050, [510, 720, 900, 1050]],
    [540, 720, [540, 600, 660, 720]],
    [0, 1439, [0, 360, 720, 1080, 1439]],
  ])("from %i to %i", (open, close, ticks) => {
    expect(barTicks({ open, close })).toEqual(ticks);
  });

  it("always starts and ends with the opening hours, well apart", () => {
    for (let open = 0; open < 1380; open += 45) {
      for (let close = open + 15; close <= 1439; close += 45) {
        const ticks = barTicks({ open, close });
        expect([ticks[0], ticks.at(-1)]).toEqual([open, close]);
        expect(ticks.length).toBeLessThanOrEqual(6);
        for (let i = 1; i < ticks.length; i++) expect(ticks[i] - ticks[i - 1]).toBeGreaterThanOrEqual((close - open) / 6);
      }
    }
  });
});

describe("dayRows", () => {
  const at = (start: number, end: number, cancelled = false) => ({ start, end, cancelled });
  const shape = (...args: Parameters<typeof dayRows>) =>
    dayRows(...args).map((row) => (row.kind === "booking" ? [row.start, "booking"] : [row.start, row.kind, row.length]));

  it("shows free gaps of half an hour or more between bookings", () => {
    expect(shape([at(540, 600), at(630, 700), at(720, 1080)], HOURS)).toEqual([
      [540, "booking"],
      [600, "free", 30],
      [630, "booking"],
      [720, "booking"],
    ]);
  });

  it("shows the break, and the time of a cancelled booking as free", () => {
    expect(shape([at(600, 660, true)], { ...HOURS, pause: { start: 720, end: 780 } })).toEqual([
      [540, "free", 180],
      [600, "booking"],
      [720, "break", 60],
      [780, "free", 300],
    ]);
  });

  it("copes with bookings outside the hours, and with a closed day", () => {
    expect(shape([at(480, 560), at(1070, 1130)], HOURS)).toEqual([
      [480, "booking"],
      [560, "free", 510],
      [1070, "booking"],
    ]);
    expect(shape([at(600, 660)], null)).toEqual([[600, "booking"]]);
  });
});
