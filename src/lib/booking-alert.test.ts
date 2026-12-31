import { describe, expect, it } from "vitest";
import { alertText } from "@/lib/booking-alert";

const booking = {
  customer_name: "Sara Tesfaye",
  customer_phone: "0922334455",
  start_at: "2027-01-14T06:00:00.000Z",
};

describe("alertText", () => {
  it("says who, what and when, in the business timezone and on the Ethiopian clock", () => {
    expect(alertText(booking, "Haircut", "Africa/Addis_Ababa")).toBe(
      "New booking\n\nSara Tesfaye, 0922334455\nHaircut\nThu, 14 Jan 2027\n9:00 AM (3:00 local)",
    );
  });

  it("uses the date of the business, not of the server", () => {
    const late = { ...booking, start_at: "2027-01-14T22:30:00.000Z" };
    expect(alertText(late, "Haircut", "Africa/Addis_Ababa")).toContain("Fri, 15 Jan 2027\n1:30 AM");
  });
});
