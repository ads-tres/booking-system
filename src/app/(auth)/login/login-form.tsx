"use client";

import { useActionState } from "react";
import { login, type AuthState } from "../actions";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { strings } from "@/lib/strings";

const t = strings.auth;

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {
    errors: initialError ? { form: initialError } : undefined,
  });

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.errors?.form} />
      <input type="hidden" name="next" value={next ?? ""} />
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
    </form>
  );
}
