import { eachDayOfInterval, format, parseISO } from "date-fns";
import type { PublicBusiness, PublicService, Schedule } from "@/lib/public-booking";
import { strings } from "@/lib/strings";
import { dayRange } from "@/lib/time";

// The made-up shop on /example. Nothing here touches the database.
const t = strings.example;

export const exampleBusiness: PublicBusiness = {
  id: "00000000-0000-4000-8000-000000000000",
  name: t.business,
  slug: "example",
  phone: null, // any number could belong to someone
  address: t.address,
  timezone: "Africa/Addis_Ababa",
};

export const exampleServices: PublicService[] = [
  { price: 200, duration_minutes: 30 },
  { price: 280, duration_minutes: 45 },
  { price: 100, duration_minutes: 15 },
  { price: 150, duration_minutes: 30 },
].map((service, i) => ({ ...service, id: `00000000-0000-4000-8000-00000000000${i + 1}`, name: t.services[i] }));

// Monday to Saturday 9:00 to 18:00, with a lunch break.
const workingHours: Schedule["workingHours"] = Array.from({ length: 7 }, (_, day) => ({
  day_of_week: day,
  is_closed: day === 0,
  open_time: day === 0 ? null : "09:00",
  close_time: day === 0 ? null : "18:00",
  break_start: day === 0 ? null : "13:00",
  break_end: day === 0 ? null : "14:00",
}));

// Bookings on each weekday, as [start, length] in minutes. Thursday is full, to show that too.
const BOOKED: [number, number][][] = [
  [],
  [[570, 60], [690, 30], [900, 45]],
  [[540, 90], [840, 60], [1020, 30]],
  [[600, 30], [660, 45], [870, 90], [990, 30]],
  [[540, 240], [840, 240]],
  [[540, 60], [630, 90], [960, 75]],
  [[540, 150], [720, 45], [840, 120], [990, 45]],
];

export async function exampleSchedule(firstDay: string, lastDay: string): Promise<Schedule> {
  const days = eachDayOfInterval({ start: parseISO(firstDay), end: parseISO(lastDay) });
  const busyTimes = days.flatMap((day) => {
    const midnight = dayRange(format(day, "yyyy-MM-dd"), exampleBusiness.timezone).start.getTime();
    return BOOKED[day.getDay()].map(([start, length]) => ({
      start_at: new Date(midnight + start * 60_000).toISOString(),
      end_at: new Date(midnight + (start + length) * 60_000).toISOString(),
    }));
  });
  return { workingHours, closedDates: [], busyTimes };
}
