import Link from "next/link";
import tero from "@/images/tero-hello.webp";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Picture } from "@/components/picture";
import { buttonStyles } from "@/components/ui";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { ServiceRow, type Service } from "./service-row";

export const metadata = { title: strings.services.title };

const t = strings.services;

export default async function ServicesPage() {
  const { supabase, business } = await requireBusiness();
  const { data: services, error } = await supabase
    .from("services")
    .select("id, name, price, duration_minutes, is_active")
    .eq("business_id", business.id)
    .order("created_at", { ascending: true })
    .returns<Service[]>();
  if (error) throw new Error(`Could not load services: ${error.message}`);

  return (
    <div className="flex flex-1 flex-col px-5 pt-6.5 pb-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="title-page">{t.title}</h1>
        {services.length > 0 && (
          <Link
            href="/dashboard/services/new"
            aria-label={t.addTitle}
            className={`${buttonStyles.small} bg-navy text-white hover:bg-navy-dark`}
          >
            <Icon name="plus" />
            {t.add}
            <LinkPending />
          </Link>
        )}
      </div>
      {services.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-5 text-center">
          <Picture src={tero} preload className="h-56 w-auto" />
          <h2 className="mt-5 font-serif text-2xl font-semibold tracking-[-0.01em]">{t.emptyTitle}</h2>
          <p className="mt-1.5 max-w-78 text-balance text-slate">{t.emptyBody}</p>
          <Link href="/dashboard/services/new" className={`mt-5.5 ${buttonStyles.primary}`}>
            {t.addTitle}
            <LinkPending />
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-1.5 text-[0.9375rem] leading-5.5 text-slate">{t.subtitle}</p>
          <ul className="mt-3">
            {services.map((s) => (
              <ServiceRow key={s.id} service={s} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
