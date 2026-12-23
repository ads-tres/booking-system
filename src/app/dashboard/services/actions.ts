"use server";

import { refresh } from "next/cache";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { fieldErrors, idSchema, serviceSchema } from "@/lib/validation";

export type ServiceFormState = {
  ok?: boolean;
  errors?: Record<string, string>;
  values?: Record<string, string>;
  // Changes after every success so forms know to reset.
  savedAt?: number;
};

const t = strings.services;
const generic = strings.auth.errors.generic;

function readForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    price: String(formData.get("price") ?? ""),
    duration_minutes: String(formData.get("duration_minutes") ?? ""),
  };
}

export async function createService(_prev: ServiceFormState, formData: FormData): Promise<ServiceFormState> {
  const values = readForm(formData);
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const { supabase, business } = await requireBusiness();
  const { error } = await supabase.from("services").insert({ ...parsed.data, business_id: business.id });
  if (error) return { errors: { form: generic }, values };

  refresh();
  return { ok: true, savedAt: Date.now() };
}

export async function updateService(_prev: ServiceFormState, formData: FormData): Promise<ServiceFormState> {
  const values = readForm(formData);
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { errors: { form: t.notFound }, values };
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const { supabase, business } = await requireBusiness();
  const { data, error } = await supabase
    .from("services")
    .update(parsed.data)
    .eq("id", id.data)
    .eq("business_id", business.id)
    .select("id");
  if (error) return { errors: { form: generic }, values };
  if (!data?.length) return { errors: { form: t.notFound }, values };

  refresh();
  return { ok: true, savedAt: Date.now() };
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
  // 23503: bookings still point at this service (on delete restrict).
  if (error?.code === "23503") return { error: t.deleteHasBookings };
  if (error) return { error: generic };

  refresh();
  return {};
}
