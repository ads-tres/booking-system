import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/ui";
import { getHost } from "@/lib/booking-url";
import { getOwner } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: strings.onboarding.title };

export default function OnboardingPage() {
  return (
    <AuthShell title={strings.onboarding.title} subtitle={strings.onboarding.subtitle}>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-mist" aria-busy="true" />}>
        <Onboarding />
      </Suspense>
    </AuthShell>
  );
}

async function Onboarding() {
  const { business } = await getOwner();
  if (business) redirect("/dashboard");
  return <OnboardingForm host={await getHost()} />;
}
