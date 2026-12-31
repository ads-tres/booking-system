"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { login, type AuthState } from "../actions";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.auth;

type Props = {
  /** Hidden field with the page to open after login. */
  nextField: ReactNode;
  /** Shown until the form is sent, for example when a confirmation link has expired. */
  notice: ReactNode;
};

export function LoginForm({ nextField, notice }: Props) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    (prev, formData) =>
      orElse(() => login(prev, formData), {
        errors: { form: strings.common.offline },
        email: String(formData.get("email") ?? ""),
      }),
    {},
  );

  return (
    <form action={action} className="space-y-4" noValidate>
      {state.errors ? <FormError message={state.errors.form} /> : notice}
      {nextField}
      <Field
        label={t.email}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.email}
        error={state.errors?.email}
      />
      <Field
        label={t.password}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state.errors?.password}
      />
      <SubmitButton pending={pending} pendingText={t.loginPending}>
        {t.loginButton}
      </SubmitButton>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="inline-block py-2 font-semibold text-brand-700 hover:underline">
          {t.forgotLink}
        </Link>
      </p>
    </form>
  );
}
