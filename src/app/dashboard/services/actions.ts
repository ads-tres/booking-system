"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { fieldErrors, idSchema, serviceSchema } from "@/lib/validation";

export type ServiceFormState = { errors?: Record<string, string> };

const t = strings.services;
const generic = strings.auth.errors.generic;
const LIST = "/dashboard/services";

function readForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    price: String(formData.get("price") ?? ""),
    duration_minutes: String(formData.get("duration_minutes") ?? ""),
  };
}

export async function createService(_prev: ServiceFormState, formData: FormData): Promise<ServiceFormState> {
  const parsed = serviceSchema.safeParse(readForm(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const { supabase, business } = await requireBusiness();
  const { error } = await supabase.from("services").insert({ ...parsed.data, business_id: business.id });
  if (error) return { errors: { form: generic } };

  redirect(LIST);
}

export async function updateService(_prev: ServiceFormState, formData: FormData): Promise<ServiceFormState> {
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { errors: { form: t.notFound } };
  const parsed = serviceSchema.safeParse(readForm(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const { supabase, business } = await requireBusiness();
  const { data, error } = await supabase
    .from("services")
    .update(parsed.data)
    .eq("id", id.data)
    .eq("business_id", business.id)
    .select("id");
  if (error) return { errors: { form: generic } };
  if (!data?.length) return { errors: { form: t.notFound } };

  redirect(LIST);
}

export async function setServiceActive(id: string, isActive: boolean): Promise<{ error?: string }> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { error: t.notFound };

  const { supabase, business } = await requireBusiness();
  const { data, error } = await supabase
    .from("services")
    .update({ is_active: isActive })
    .eq("id", parsed.data)
    .eq("business_id", business.id)
    .select("id");
  if (error) return { error: generic };
  if (!data?.length) return { error: t.notFound };

  refresh();
  return {};
}

export async function deleteService(id: string): Promise<{ error?: string }> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { error: t.notFound };

  const { supabase, business } = await requireBusiness();
  const { error } = await supabase
    .from("services")
    .delete()
    .eq("id", parsed.data)
    .eq("business_id", business.id);
  // Bookings still point at this service (on delete restrict). Postgres 18 and newer
  // call that 23001, older versions 23503.
  if (error?.code === "23503" || error?.code === "23001") return { error: t.deleteHasBookings };
  if (error) return { error: generic };

  redirect(LIST);
}
