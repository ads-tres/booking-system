import Link from "next/link";
import { headers } from "next/headers";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { CopyLink } from "./copy-link";

const t = strings.dashboard;

export default async function DashboardPage() {
  const { supabase, business } = await requireBusiness();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const bookingUrl = `${proto}://${host}/b/${business.slug}`;

  const { count } = await supabase
    .from("services")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("is_active", true);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-neutral-900">{t.welcome(business.name)}</h1>

      {!count && (
        <section className="rounded-2xl bg-brand-50 p-5">
          <h2 className="font-semibold text-brand-900">{t.noServicesTitle}</h2>
          <p className="mt-1 text-sm text-neutral-700">{t.noServicesBody}</p>
          <Link
            href="/dashboard/services"
            className="mt-3 inline-block rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            {t.noServicesCta}
          </Link>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">{t.yourLink}</h2>
        <CopyLink url={bookingUrl} />
      </section>

      <p className="rounded-2xl border border-dashed border-neutral-300 p-5 text-sm text-neutral-600">
        {t.comingSoon}
      </p>
    </div>
  );
}
