import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { strings } from "@/lib/strings";
import { bookingSchema, fieldErrors } from "@/lib/validation";
import type { z } from "zod";

export type BookingFormState = {
  // "form", "customer_name" or "customer_phone".
  errors?: Record<string, string>;
  // The time these errors are about, so they disappear once another is chosen.
  start?: string;
};

const t = strings.booking.errors;
const generic = strings.auth.errors.generic;

// What create_booking() raises, in words for the person booking.
const MESSAGES: Record<string, string> = {
  SLOT_TAKEN: t.slotGone,
  SLOT_IN_PAST: t.slotGone,
  SLOT_TOO_FAR: t.slotGone,
  OUTSIDE_WORKING_HOURS: t.slotGone,
  SERVICE_NOT_FOUND: t.serviceGone,
  TOO_MANY_BOOKINGS: t.tooMany,
};

type Booking = z.infer<typeof bookingSchema>;

// The filled in form, or what is wrong with it.
export function readBooking(formData: FormData): { booking: Booking } | { state: BookingFormState } {
  const parsed = bookingSchema.safeParse(Object.fromEntries(formData));
  if (parsed.success) return { booking: parsed.data };

  const start = String(formData.get("start_at") ?? "");
  const { customer_name, customer_phone } = fieldErrors(parsed.error);
  // The hidden fields only fail if the page was tampered with or is out of date.
  if (!customer_name && !customer_phone) return { state: { start, errors: { form: generic } } };
  return {
    state: {
      start,
      errors: { ...(customer_name && { customer_name }), ...(customer_phone && { customer_phone }) },
    },
  };
}

// Shared by the customer and owner actions. The client decides who is booking:
// the database skips the limit per phone number only for the logged-in owner.
export async function createBooking(
  supabase: SupabaseClient,
  formData: FormData,
): Promise<{ id: string; booking: Booking } | { state: BookingFormState }> {
  const form = readBooking(formData);
  if ("state" in form) return form;
  const { booking } = form;

  // The database checks the time, the hours and the limit, and works out the end time.
  const { data, error } = await supabase.rpc("create_booking", {
    p_service_id: booking.service_id,
    p_start_at: booking.start_at,
    p_customer_name: booking.customer_name,
    p_customer_phone: booking.customer_phone,
  });
  if (error) {
    const message = MESSAGES[error.message];
    if (message && message !== t.tooMany) refresh(); // show the times that are still free
    return { state: { start: booking.start_at, errors: { form: message ?? generic } } };
  }
  return { id: data as string, booking };
}
