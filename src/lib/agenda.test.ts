import { describe, expect, it } from "vitest";
import { groupByDay } from "@/lib/agenda";

describe("groupByDay", () => {
  it("groups by the business date, not the UTC date", () => {
    const at = (start_at: string) => ({ start_at });
    const first = at("2027-01-07T06:00:00Z");
    const lastThatDay = at("2027-01-07T20:59:00Z"); // 23:59 in Addis Ababa
    const nextDay = at("2027-01-07T21:00:00Z"); // midnight in Addis Ababa
    expect(groupByDay([first, lastThatDay, nextDay], "Africa/Addis_Ababa")).toEqual([
      { date: "2027-01-07", bookings: [first, lastThatDay] },
      { date: "2027-01-08", bookings: [nextDay] },
    ]);
  });

  it("returns nothing for no bookings", () => {
    expect(groupByDay([], "Africa/Addis_Ababa")).toEqual([]);
  });
});
