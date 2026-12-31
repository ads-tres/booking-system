"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { sendBookingAlert } from "@/lib/booking-alert";
import { createBooking, type BookingFormState } from "@/lib/create-booking";
import { SLUG_PATTERN } from "@/lib/slug";
import { strings } from "@/lib/strings";
import { createPublicClient } from "@/lib/supabase/public";

export async function bookAsCustomer(
  slug: string,
  _prev: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  if (typeof slug !== "string" || !SLUG_PATTERN.test(slug)) {
    return { errors: { form: strings.auth.errors.generic } };
  }
  const result = await createBooking(createPublicClient(), formData);
  if ("state" in result) return result.state;
  // Once the customer has their confirmation, so Telegram can never slow it down.
  after(() => sendBookingAlert(result.id, result.booking));
  redirect(`/b/${slug}/confirmed/${result.id}`);
}
