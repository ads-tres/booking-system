"use server";

import { refresh } from "next/cache";
import type { BookingStatus } from "@/lib/agenda";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { bookingStatusSchema, idSchema } from "@/lib/validation";

const t = strings.bookings;

export async function setBookingStatus(id: string, status: BookingStatus): Promise<{ error?: string }> {
  const parsedId = idSchema.safeParse(id);
  const parsedStatus = bookingStatusSchema.safeParse(status);
  if (!parsedId.success || !parsedStatus.success) return { error: t.notFound };

  const { supabase, business } = await requireBusiness();
  const { data, error } = await supabase
    .from("bookings")
    .update({ status: parsedStatus.data })
    .eq("id", parsedId.data)
    .eq("business_id", business.id)
    .select("id");
  // 23P01: undoing a cancellation after someone else booked that time.
  if (error?.code === "23P01") return { error: t.timeTaken };
  if (error) return { error: strings.auth.errors.generic };
  if (!data?.length) return { error: t.notFound };

  refresh();
  return {};
}
