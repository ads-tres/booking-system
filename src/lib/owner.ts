import "server-only";
import { redirect } from "next/navigation";
import { isOutage } from "@/lib/supabase/outage";
import { createClient } from "@/lib/supabase/server";

export type Business = {
  id: string;
  name: string;
  slug: string;
  phone: string | null;
  address: string | null;
  timezone: string;
};

// The logged-in owner and their business (null if not set up yet).
// Redirects to /login when nobody is logged in. Throws (see error.tsx) when Supabase
// can't answer, so an outage never looks like "logged out" or "no business yet".
export async function getOwner() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (isOutage(authError)) throw new Error("Could not check the login");
  if (!user) redirect("/login");

  const { data: business, error } = await supabase
    .from("businesses")
    .select("id, name, slug, phone, address, timezone")
    .eq("owner_id", user.id)
    .maybeSingle<Business>();
  if (error) throw new Error(`Could not load business: ${error.message}`);

  return { supabase, user, business };
}

// Same as getOwner, but sends owners without a business to onboarding.
export async function requireBusiness() {
  const owner = await getOwner();
  if (!owner.business) redirect("/onboarding");
  return { ...owner, business: owner.business };
}
