"use server";

import { redirect } from "next/navigation";
import { createBooking, type BookingFormState } from "@/lib/create-booking";
import { requireBusiness } from "@/lib/owner";

// Uses the owner's session, so the limit per phone number does not apply.
export async function bookAsOwner(_prev: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const { supabase } = await requireBusiness();
  const result = await createBooking(supabase, formData);
  if ("state" in result) return result.state;
  redirect(`/dashboard?added=${result.id}`);
}
