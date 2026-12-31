"use server";

import { refresh } from "next/cache";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { businessSchema, fieldErrors } from "@/lib/validation";

export type SettingsFormState = { ok?: boolean; errors?: Record<string, string> };

export async function saveSettings(_prev: SettingsFormState, formData: FormData): Promise<SettingsFormState> {
  const text = (name: string) => String(formData.get(name) ?? "");
  const parsed = businessSchema.safeParse({
    name: text("name"),
    slug: text("slug"),
    phone: text("phone"),
    address: text("address"),
  });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const { supabase, business } = await requireBusiness();
  const { error } = await supabase.from("businesses").update(parsed.data).eq("id", business.id);
  // 23505: another business already uses this link.
  if (error?.code === "23505") return { errors: { slug: strings.onboarding.slugTaken } };
  if (error) return { errors: { form: strings.auth.errors.generic } };

  refresh();
  return { ok: true };
}
