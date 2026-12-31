"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { strings } from "@/lib/strings";
import { createPublicClient } from "@/lib/supabase/public";
import { bookingSchema, fieldErrors } from "@/lib/validation";

export type BookingFormState = {
  // "form", "customer_name" or "customer_phone".
  errors?: Record<string, string>;
  // The time these errors are about, so they disappear once another is chosen.
  start?: string;
};

const t = strings.booking.errors;

// What create_booking() raises, in words for the customer.
const MESSAGES: Record<string, string> = {
  SLOT_TAKEN: t.slotGone,
  SLOT_IN_PAST: t.slotGone,
  SLOT_TOO_FAR: t.slotGone,
  OUTSIDE_WORKING_HOURS: t.slotGone,
  SERVICE_NOT_FOUND: t.serviceGone,
  TOO_MANY_BOOKINGS: t.tooMany,
};

export async function createBooking(_prev: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const parsed = bookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const { customer_name, customer_phone } = fieldErrors(parsed.error);
    // The hidden fields only fail if the page was tampered with or is out of date.
    const start = String(formData.get("start_at") ?? "");
    if (!customer_name && !customer_phone) return { start, errors: { form: strings.auth.errors.generic } };
    return {
      start,
      errors: { ...(customer_name && { customer_name }), ...(customer_phone && { customer_phone }) },
    };
  }

  const { slug, ...booking } = parsed.data;
  // The database checks the time, the hours and the limit, and works out the end time.
  const { data: id, error } = await createPublicClient().rpc("create_booking", {
    p_service_id: booking.service_id,
    p_start_at: booking.start_at,
    p_customer_name: booking.customer_name,
    p_customer_phone: booking.customer_phone,
  });
  if (error) {
    const message = MESSAGES[error.message];
    if (message && message !== t.tooMany) refresh(); // show the times that are still free
    return { start: booking.start_at, errors: { form: message ?? strings.auth.errors.generic } };
  }

  redirect(`/b/${slug}/confirmed/${id}`);
}
