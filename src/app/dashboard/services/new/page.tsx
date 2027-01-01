import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { createService } from "../actions";
import { ServiceForm } from "../service-form";

const t = strings.services;

export const metadata = { title: t.addTitle };

export default async function NewServicePage() {
  await requireBusiness();
  return <ServiceForm action={createService} title={t.addTitle} submit={t.submit} pendingText={t.adding} />;
}
