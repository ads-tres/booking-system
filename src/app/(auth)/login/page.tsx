import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/ui";
import { strings } from "@/lib/strings";
import { LoginForm } from "./login-form";

const t = strings.auth;

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell title={t.loginTitle} subtitle={t.loginSubtitle}>
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-neutral-600">
        {t.noAccount}{" "}
        <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
          {t.createAccountLink}
        </Link>
      </p>
    </AuthShell>
  );
}

async function LoginFormWithParams({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const initialError = params.error === "link" ? t.errors.linkExpired : undefined;
  return <LoginForm next={next} initialError={initialError} />;
}
