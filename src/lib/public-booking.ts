import "server-only";
import { cache } from "react";
import { openingHours, type BusyTime, type OpenHours, type WorkingHours } from "@/lib/slots";
import { createPublicClient } from "@/lib/supabase/public";
import { dayRange } from "@/lib/time";
import { idSchema } from "@/lib/validation";

// What the public booking pages read. Errors are thrown and shown by error.tsx:
// "no free times" must never be shown just because the database was unreachable.

export type PublicBusiness = {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  address: string | null;
  timezone: string;
};

export type PublicService = { id: string; name: string; price: number; duration_minutes: number };

export type BookingConfirmation = {
  booking_id: string;
  business_name: string;
  business_phone: string | null;
  business_address: string | null;
  timezone: string;
  service_name: string;
  price: number;
  start_at: string;
  end_at: string;
  status: "confirmed" | "cancelled" | "completed" | "no_show";
  customer_name: string;
};

// cache(): the page and its metadata share one request.
export const getPublicBusiness = cache(async (slug: string): Promise<PublicBusiness | null> => {
  const { data, error } = await createPublicClient()
    .from("businesses")
    .select("id, name, slug, phone, address, timezone")
    .eq("slug", slug)
    .maybeSingle<PublicBusiness>();
  if (error) throw new Error(`Could not load business: ${error.message}`);
  return data;
});

export async function getPublicServices(businessId: string): Promise<PublicService[]> {
  const { data, error } = await createPublicClient()
    .from("services")
    .select("id, name, price, duration_minutes")
    .eq("business_id", businessId)
    .eq("is_active", true)
    .order("created_at", { ascending: true })
    .returns<PublicService[]>();
  if (error) throw new Error(`Could not load services: ${error.message}`);
  return data;
}

export type Schedule = { workingHours: WorkingHours[]; closedDates: string[]; busyTimes: BusyTime[] };

// Everything getAvailableSlots() needs for a range of days (inclusive).
export async function getSchedule(business: PublicBusiness, firstDay: string, lastDay: string): Promise<Schedule> {
  const supabase = createPublicClient();
  const [hours, closed, busy] = await Promise.all([
    supabase
      .from("working_hours")
      .select("day_of_week, is_closed, open_time, close_time, break_start, break_end")
      .eq("business_id", business.id)
      .returns<WorkingHours[]>(),
    supabase
      .from("closed_dates")
      .select("closed_on")
      .eq("business_id", business.id)
      .gte("closed_on", firstDay)
      .lte("closed_on", lastDay)
      .returns<{ closed_on: string }[]>(),
    supabase
      .rpc("get_busy_times", {
        p_business_id: business.id,
        p_from: dayRange(firstDay, business.timezone).start.toISOString(),
        p_to: dayRange(lastDay, business.timezone).end.toISOString(),
      })
      .returns<BusyTime[]>(),
  ]);
  const error = hours.error ?? closed.error ?? busy.error;
  if (error) throw new Error(`Could not load the schedule: ${error.message}`);

  return {
    workingHours: hours.data as WorkingHours[],
    closedDates: (closed.data as { closed_on: string }[]).map((d) => d.closed_on),
    busyTimes: busy.data as BusyTime[],
  };
}

// For <BookingSteps>, which the example page gives made-up services and times.
export const bookingSource = (business: PublicBusiness) => ({
  services: () => getPublicServices(business.id),
  schedule: (firstDay: string, lastDay: string) => getSchedule(business, firstDay, lastDay),
});

// The opening hours on one date, for the bar on the confirmation page. That page must
// never fail for it: the booking is made, so without hours the bar is left out.
export async function getHoursOn(slug: string, businessName: string, date: string): Promise<OpenHours | null> {
  try {
    const business = await getPublicBusiness(slug);
    // Anyone can change the address, so check that it is the business that was booked.
    if (!business || business.name !== businessName) return null;
    const { workingHours } = await getSchedule(business, date, date);
    return openingHours(date, workingHours, []);
  } catch {
    return null;
  }
}

export async function getConfirmation(bookingId: string): Promise<BookingConfirmation | null> {
  if (!idSchema.safeParse(bookingId).success) return null;
  const { data, error } = await createPublicClient()
    .rpc("get_booking_confirmation", { p_booking_id: bookingId })
    .maybeSingle<BookingConfirmation>();
  if (error) throw new Error(`Could not load booking: ${error.message}`);
  return data;
}
