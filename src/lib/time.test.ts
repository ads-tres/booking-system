import { describe, expect, it } from "vitest";
import { dayRange, todayIn } from "@/lib/time";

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
