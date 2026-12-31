"use server";

import { redirect } from "next/navigation";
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
  redirect(`/b/${slug}/confirmed/${result.id}`);
}
