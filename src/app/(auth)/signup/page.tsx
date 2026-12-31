import Link from "next/link";
import { AuthShell } from "@/components/ui";
import { strings } from "@/lib/strings";
import { SignupForm } from "./signup-form";

const t = strings.auth;

export const metadata = { title: t.signupTitle };

export default function SignupPage() {
  return (
    <AuthShell title={t.signupTitle} subtitle={t.signupSubtitle}>
      <SignupForm />
      <p className="mt-6 text-center text-sm text-neutral-600">
        {t.haveAccount}{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          {t.loginLink}
        </Link>
      </p>
    </AuthShell>
  );
}
