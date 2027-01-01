"use server";

import { redirect } from "next/navigation";
import { readBooking, type BookingFormState } from "@/lib/create-booking";

// Checks the form like a real booking, but saves nothing. The name and phone stay out of
// the address, because addresses end up in logs.
export async function bookExample(_prev: BookingFormState, formData: FormData): Promise<BookingFormState> {
  const result = readBooking(formData);
  if ("state" in result) return result.state;
  const { service_id, start_at } = result.booking;
  redirect(`/example/booked?${new URLSearchParams({ service: service_id, at: start_at })}`);
}
