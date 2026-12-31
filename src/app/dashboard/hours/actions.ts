"use server";

import { refresh } from "next/cache";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { dayRange, todayIn } from "@/lib/time";
import { dateSchema, fieldErrors, idSchema, weekHoursSchema } from "@/lib/validation";

export type HoursFormState = {
  ok?: boolean;
  // "form" or a day index ("0" = Sunday).
  errors?: Record<string, string>;
};

export type ClosedDateFormState = {
  error?: string;
  // Shown after a success, for example when the date already has bookings.
  notice?: string;
  savedAt?: number;
};

const t = strings.closedDates;
const generic = strings.auth.errors.generic;

export async function saveHours(_prev: HoursFormState, formData: FormData): Promise<HoursFormState> {
  const text = (name: string) => String(formData.get(name) ?? "");
  const week = Array.from({ length: 7 }, (_, day) => ({
    is_closed: text(`${day}-closed`) === "1",
    has_break: text(`${day}-has-break`) === "1",
    open_time: text(`${day}-open`),
    close_time: text(`${day}-close`),
    break_start: text(`${day}-break-start`),
    break_end: text(`${day}-break-end`),
  }));
  const parsed = weekHoursSchema.safeParse(week);
  if (!parsed.success) {
    return { errors: { ...fieldErrors(parsed.error), form: strings.hours.fixErrors } };
  }

  const { supabase, business } = await requireBusiness();
  // One statement, so either the whole week is saved or nothing is.
  const { error } = await supabase.from("working_hours").upsert(
    parsed.data.map((day, day_of_week) => ({ ...day, day_of_week, business_id: business.id })),
    { onConflict: "business_id,day_of_week" },
  );
  if (error) return { errors: { form: generic } };

  refresh();
  return { ok: true };
}

export async function addClosedDate(
  _prev: ClosedDateFormState,
  formData: FormData,
): Promise<ClosedDateFormState> {
  const parsed = dateSchema.safeParse(formData.get("date"));
  if (!parsed.success) return { error: strings.validation.date };
  const date = parsed.data;

  const { supabase, business } = await requireBusiness();
  if (date < todayIn(business.timezone)) return { error: strings.validation.datePast };

  const { error } = await supabase
    .from("closed_dates")
    .insert({ business_id: business.id, closed_on: date });
  // 23505: this date is already in the list.
  if (error?.code === "23505") return { error: t.duplicate };
  if (error) return { error: generic };

  const { start, end } = dayRange(date, business.timezone);
  const { count } = await supabase
    .from("bookings")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("status", "confirmed")
    .gte("start_at", start.toISOString())
    .lt("start_at", end.toISOString());

  refresh();
  return { savedAt: Date.now(), notice: count ? t.hasBookings(count) : undefined };
}

export async function removeClosedDate(id: string): Promise<{ error?: string }> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { error: t.notFound };

  const { supabase, business } = await requireBusiness();
  const { data, error } = await supabase
    .from("closed_dates")
    .delete()
    .eq("id", parsed.data)
    .eq("business_id", business.id)
    .select("id");
  if (error) return { error: generic };
  if (!data?.length) return { error: t.notFound };

  refresh();
  return {};
}
