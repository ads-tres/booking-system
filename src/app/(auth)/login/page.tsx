import Link from "next/link";
import { Suspense } from "react";
import { AuthShell, FormError } from "@/components/ui";
import { strings } from "@/lib/strings";
import { LoginForm } from "./login-form";

const t = strings.auth;

export const metadata = { title: t.loginTitle };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell title={t.loginTitle} subtitle={t.loginSubtitle}>
      {/* The form itself never waits for the link's parameters. If it were swapped for
          another copy, someone on a slow phone would lose what they already typed. */}
      <LoginForm
        nextField={
          <Suspense fallback={null}>
            <NextField searchParams={searchParams} />
          </Suspense>
        }
        notice={
          <Suspense fallback={null}>
            <LinkNotice searchParams={searchParams} />
          </Suspense>
        }
      />
      <p className="mt-6 text-center text-sm text-neutral-600">
        {t.noAccount}{" "}
        <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
          {t.createAccountLink}
        </Link>
      </p>
    </AuthShell>
  );
}

type Params = Pick<PageProps<"/login">, "searchParams">;

async function NextField({ searchParams }: Params) {
  const { next } = await searchParams;
  return typeof next === "string" ? <input type="hidden" name="next" value={next} /> : null;
}

async function LinkNotice({ searchParams }: Params) {
  const { error } = await searchParams;
  return error === "link" ? <FormError message={t.errors.linkExpired} /> : null;
}
