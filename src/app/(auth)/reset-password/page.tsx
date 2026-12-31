import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/ui";
import { strings } from "@/lib/strings";
import { resetLinkSchema } from "@/lib/validation";
import { LinkExpired, ResetPasswordForm } from "./reset-password-form";

const t = strings.auth;

export const metadata: Metadata = { title: t.resetTitle, robots: { index: false } };

// The link in the reset email opens this page. The link is only used up when the form is
// sent: some email apps open links in advance to check them, and that must not spoil it.
export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <AuthShell title={t.resetTitle}>
      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-neutral-100" aria-busy="true" />}>
        <ResetPassword searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function ResetPassword({ searchParams }: Pick<PageProps<"/reset-password">, "searchParams">) {
  const link = resetLinkSchema.safeParse(await searchParams);
  return link.success ? <ResetPasswordForm link={link.data} /> : <LinkExpired />;
}
