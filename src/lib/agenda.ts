import { todayIn } from "@/lib/time";

export type BookingStatus = "confirmed" | "cancelled" | "completed" | "no_show";

export type Booking = {
  id: string;
  service_id: string;
  customer_name: string;
  customer_phone: string;
  start_at: string;
  end_at: string;
  status: BookingStatus;
};

// Bookings by calendar date in the business timezone, keeping their order.
export function groupByDay<T extends { start_at: string }>(
  bookings: T[],
  timezone: string,
): { date: string; bookings: T[] }[] {
  const days = new Map<string, T[]>();
  for (const booking of bookings) {
    const date = todayIn(timezone, new Date(booking.start_at));
    days.set(date, [...(days.get(date) ?? []), booking]);
  }
  return Array.from(days, ([date, list]) => ({ date, bookings: list }));
}
