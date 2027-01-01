import Link from "next/link";
import tero from "@/images/tero-card.webp";
import { Picture } from "@/components/picture";
import { AuthShell, buttonStyles } from "@/components/ui";
import { strings } from "@/lib/strings";
import { SignupForm } from "./signup-form";

const t = strings.auth;

export const metadata = { title: t.signupTitle };

export default function SignupPage() {
  return (
    <AuthShell title={t.signupTitle} subtitle={t.signupSubtitle}>
      <SignupForm />
      <p className="py-3 text-center text-slate">
        {t.haveAccount}{" "}
        <Link href="/login" className={buttonStyles.link}>
          {t.loginLink}
        </Link>
      </p>
      <Picture src={tero} className="mx-auto mt-auto h-51.5 w-auto pb-5" />
    </AuthShell>
  );
}
