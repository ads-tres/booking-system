import { describe, expect, it } from "vitest";
import { bookingWindow } from "@/lib/booking-window";

const TODAY = "2026-12-31";

describe("bookingWindow", () => {
  it("starts with two weeks from today", () => {
    const w = bookingWindow(TODAY, {});
    expect(w.days).toHaveLength(14);
    expect(w.days[0]).toBe("2026-12-31");
    expect(w.days[13]).toBe("2027-01-13");
    expect(w).toMatchObject({ date: undefined, earlier: undefined, later: "2027-01-14" });
  });

  it("opens the two weeks that contain the chosen date", () => {
    const w = bookingWindow(TODAY, { date: "2027-01-20" });
    expect(w.days[0]).toBe("2027-01-14");
    expect(w).toMatchObject({ date: "2027-01-20", earlier: "2026-12-31", later: "2027-01-28" });
  });

  it("opens a window without choosing a date", () => {
    const w = bookingWindow(TODAY, { from: "2027-01-14" });
    expect(w.days[0]).toBe("2027-01-14");
    expect(w.date).toBeUndefined();
  });

  it("stops at the last bookable day", () => {
    // 90 days after 31 December 2026.
    const w = bookingWindow(TODAY, { from: "2027-03-31" });
    expect(w.days.at(-1)).toBe("2027-03-31");
    expect(w.days).toHaveLength(7);
    expect(w.later).toBeUndefined();
  });

  it.each(["2026-12-30", "2027-04-01", "2027-02-30", "x", "", undefined, ["2027-01-20", "2027-01-21"]])(
    "ignores %j",
    (date) => {
      expect(bookingWindow(TODAY, { date, from: date })).toEqual(bookingWindow(TODAY, {}));
    },
  );
});
