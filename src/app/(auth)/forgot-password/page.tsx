import Link from "next/link";
import { AuthShell, buttonStyles } from "@/components/ui";
import { strings } from "@/lib/strings";
import { ForgotPasswordForm } from "./forgot-password-form";

const t = strings.auth;

export const metadata = { title: t.forgotTitle };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title={t.forgotTitle} subtitle={t.forgotSubtitle}>
      <ForgotPasswordForm />
      <p className="py-3 text-center">
        <Link href="/login" className={buttonStyles.link}>
          {t.backToLogin}
        </Link>
      </p>
    </AuthShell>
  );
}
