import { describe, expect, it } from "vitest";
import { dayRange, formatEthiopianTime, formatTime, minuteOfDay, todayIn } from "@/lib/time";

const ADDIS = "Africa/Addis_Ababa";

describe("todayIn", () => {
  it("uses the business date, not the UTC date", () => {
    // 22:30 UTC is already 01:30 the next day in Addis Ababa.
    expect(todayIn(ADDIS, new Date("2026-12-31T22:30:00Z"))).toBe("2027-01-01");
    expect(todayIn(ADDIS, new Date("2026-12-31T20:59:00Z"))).toBe("2026-12-31");
  });
});

describe("dayRange", () => {
  it("covers one local day in UTC", () => {
    const { start, end } = dayRange("2026-12-31", ADDIS);
    expect(start.toISOString()).toBe("2026-12-30T21:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-31T21:00:00.000Z");
  });

  it("handles days that are not 24 hours long", () => {
    // Clocks go forward in New York on 14 March 2027.
    const { start, end } = dayRange("2027-03-14", "America/New_York");
    expect(end.getTime() - start.getTime()).toBe(23 * 3_600_000);
  });
});

describe("formatTime and formatEthiopianTime", () => {
  const at = (hhmm: string) => new Date(`2027-01-07T${hhmm}:00+03:00`);

  it.each([
    ["09:00", "9:00", "3:00"],
    ["07:15", "7:15", "1:15"],
    ["06:00", "6:00", "12:00"],
    ["12:30", "12:30", "6:30"],
    ["17:45", "17:45", "11:45"],
    ["18:00", "18:00", "12:00"],
    ["00:05", "0:05", "6:05"],
  ])("%s is %s, or %s on the Ethiopian clock", (time, international, ethiopian) => {
    expect(formatTime(at(time), ADDIS)).toBe(international);
    expect(formatEthiopianTime(at(time), ADDIS)).toBe(ethiopian);
  });

  it("has no Ethiopian time for businesses elsewhere", () => {
    expect(formatEthiopianTime(at("09:00"), "Africa/Nairobi")).toBeNull();
  });
});

describe("minuteOfDay", () => {
  it("counts from midnight in the business timezone", () => {
    expect(minuteOfDay(new Date("2027-01-07T06:30:00Z"), ADDIS)).toBe(9 * 60 + 30);
    expect(minuteOfDay(new Date("2027-01-07T21:00:00Z"), ADDIS)).toBe(0);
  });
});
