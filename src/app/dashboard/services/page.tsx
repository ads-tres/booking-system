import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { AddServiceForm } from "./add-service-form";
import { ServiceRow, type Service } from "./service-row";

export const metadata = { title: strings.services.title };

const t = strings.services;

export default async function ServicesPage() {
  const { supabase, business } = await requireBusiness();
  const { data: services, error } = await supabase
    .from("services")
    .select("id, name, price, duration_minutes, is_active")
    .eq("business_id", business.id)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: true })
    .returns<Service[]>();
  if (error) throw new Error(`Could not load services: ${error.message}`);
  const anyHidden = services.some((s) => !s.is_active);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
        <p className="mt-1 text-sm text-neutral-600">{t.subtitle}</p>
      </div>

      <AddServiceForm />

      {services.length === 0 ? (
        <p className="text-center text-sm text-neutral-500">{t.empty}</p>
      ) : (
        <ul className="space-y-3">
          {services.map((s) => (
            <ServiceRow key={s.id} service={s} />
          ))}
        </ul>
      )}

      {anyHidden && <p className="text-xs text-neutral-500">{t.hiddenHint}</p>}
    </div>
  );
}
