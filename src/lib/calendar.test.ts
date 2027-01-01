import { describe, expect, it } from "vitest";
import { calendarFile } from "@/lib/calendar";

const event = {
  id: "b1",
  start: new Date("2027-01-07T06:00:00.000Z"),
  end: new Date("2027-01-07T06:30:00.000Z"),
  title: "Haircut, Abebe Barber",
  place: "Bole, near Edna Mall; 2nd floor",
  notes: "0911 234 567",
};
const now = new Date("2027-01-01T10:00:00.000Z");

describe("calendarFile", () => {
  it("has one event in UTC", () => {
    const file = calendarFile(event, now);
    expect(file.split("\r\n")).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Qetero//Booking//EN",
      "BEGIN:VEVENT",
      "UID:b1@qetero",
      "DTSTAMP:20270101T100000Z",
      "DTSTART:20270107T060000Z",
      "DTEND:20270107T063000Z",
      "SUMMARY:Haircut\\, Abebe Barber",
      "LOCATION:Bole\\, near Edna Mall\\; 2nd floor",
      "DESCRIPTION:0911 234 567",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
  });

  it("leaves out what the business did not fill in", () => {
    expect(calendarFile({ ...event, place: null, notes: null }, now)).not.toMatch(/LOCATION|DESCRIPTION/);
  });

  it("folds long lines without losing text, in Amharic too", () => {
    const title = "የፀጉር ቁረጥ ".repeat(20).trim();
    const file = calendarFile({ ...event, title }, now);
    for (const line of file.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(file.replaceAll("\r\n ", "")).toContain(`SUMMARY:${title}`);
  });

  it("keeps line breaks in a name inside its own line", () => {
    const file = calendarFile({ ...event, title: "Cut\r\nBEGIN:VALARM" }, now);
    expect(file).toContain("SUMMARY:Cut\\nBEGIN:VALARM\r\n");
  });
});
