import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { idSchema } from "@/lib/validation";
import { updateService } from "../actions";
import { DeleteService } from "../delete-service";
import { ServiceForm } from "../service-form";
import type { Service } from "../service-row";

const t = strings.services;

export const metadata = { title: t.editTitle };

export default async function EditServicePage({ params }: PageProps<"/dashboard/services/[id]">) {
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const { supabase, business } = await requireBusiness();
  const { data: service, error } = await supabase
    .from("services")
    .select("id, name, price, duration_minutes, is_active")
    .eq("id", id.data)
    .eq("business_id", business.id)
    .maybeSingle<Service>();
  if (error) throw new Error(`Could not load the service: ${error.message}`);
  if (!service) notFound();

  return (
    <ServiceForm
      action={updateService}
      title={t.editTitle}
      submit={t.save}
      pendingText={t.saving}
      service={{
        id: service.id,
        name: service.name,
        price: String(service.price),
        duration_minutes: String(service.duration_minutes),
      }}
    >
      <DeleteService id={service.id} name={service.name} />
    </ServiceForm>
  );
}
