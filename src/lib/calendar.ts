// An .ics file with one event, which phones and computers add to their own calendar.

export type CalendarEvent = {
  id: string;
  start: Date;
  end: Date;
  title: string;
  place: string | null;
  notes: string | null;
};

const utc = (date: Date) => date.toISOString().replace(/[-:]|\.\d+/g, "");
const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

// Lines are at most 75 bytes; longer ones continue on the next line after a space.
function fold(line: string): string {
  const bytes = new TextEncoder();
  let out = "";
  let length = 0;
  for (const char of line) {
    const size = bytes.encode(char).length;
    if (length + size > 75) {
      out += "\r\n ";
      length = 1;
    }
    out += char;
    length += size;
  }
  return out;
}

export function calendarFile(event: CalendarEvent, now: Date = new Date()): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Qetero//Booking//EN",
    "BEGIN:VEVENT",
    `UID:${event.id}@qetero`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(event.start)}`,
    `DTEND:${utc(event.end)}`,
    `SUMMARY:${escape(event.title)}`,
    ...(event.place ? [`LOCATION:${escape(event.place)}`] : []),
    ...(event.notes ? [`DESCRIPTION:${escape(event.notes)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map((line) => `${fold(line)}\r\n`)
    .join("");
}
