import Link from "next/link";
import { AuthShell } from "@/components/ui";
import { strings } from "@/lib/strings";
import { ForgotPasswordForm } from "./forgot-password-form";

const t = strings.auth;

export const metadata = { title: t.forgotTitle };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title={t.forgotTitle} subtitle={t.forgotSubtitle}>
      <ForgotPasswordForm />
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          {t.backToLogin}
        </Link>
      </p>
    </AuthShell>
  );
}
