"use server";

import { redirect } from "next/navigation";
import { getOwner } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { businessSchema, fieldErrors } from "@/lib/validation";

export type OnboardingState = {
  errors?: Record<string, string>;
  values?: Record<string, string>;
};

// Monday to Saturday 09:00-18:00, Sunday closed.
const DEFAULT_HOURS = Array.from({ length: 7 }, (_, day) =>
  day === 0
    ? { day_of_week: day, is_closed: true, open_time: null, close_time: null }
    : { day_of_week: day, is_closed: false, open_time: "09:00", close_time: "18:00" },
);

export async function createBusiness(_prev: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    address: String(formData.get("address") ?? ""),
  };

  const parsed = businessSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const { supabase, user, business } = await getOwner();
  if (business) redirect("/dashboard");

  const { data: created, error } = await supabase
    .from("businesses")
    .insert({ ...parsed.data, owner_id: user.id })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505" && error.message.includes("slug")) {
      return { errors: { slug: strings.onboarding.slugTaken }, values };
    }
    if (error.code === "23505") redirect("/dashboard"); // already has a business
    return { errors: { form: strings.auth.errors.generic }, values };
  }

  await supabase
    .from("working_hours")
    .insert(DEFAULT_HOURS.map((h) => ({ ...h, business_id: created.id })));

  redirect("/dashboard?welcome=1");
}
