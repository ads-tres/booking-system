import { headers } from "next/headers";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { CopyLink } from "./copy-link";

const t = strings.dashboard;

export default async function DashboardPage() {
  const { business } = await requireBusiness();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "http";
  const bookingUrl = `${proto}://${host}/b/${business.slug}`;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-neutral-900">{t.welcome(business.name)}</h1>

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
