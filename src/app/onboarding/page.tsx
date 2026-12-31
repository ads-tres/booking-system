import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/ui";
import { getOwner } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: strings.onboarding.title };

export default function OnboardingPage() {
  return (
    <AuthShell title={strings.onboarding.title} subtitle={strings.onboarding.subtitle}>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-neutral-100" />}>
        <Onboarding />
      </Suspense>
    </AuthShell>
  );
}

async function Onboarding() {
  const { business } = await getOwner();
  if (business) redirect("/dashboard");
  const host = (await headers()).get("host") ?? "";
  return <OnboardingForm host={host} />;
}
