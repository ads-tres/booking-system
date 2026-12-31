"use client";

import { useActionState } from "react";
import { requestPasswordReset, type AuthState } from "../actions";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.auth;

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    (prev, formData) =>
      orElse(() => requestPasswordReset(prev, formData), {
        errors: { form: strings.common.offline },
        email: String(formData.get("email") ?? ""),
      }),
    {},
  );

  if (state.checkEmail && state.email) {
    return (
      <div role="status" className="rounded-2xl bg-brand-50 p-5">
        <h2 className="font-semibold text-brand-900">{t.checkEmailTitle}</h2>
        <p className="mt-1 text-sm break-words text-neutral-700">{t.resetSentBody(state.email)}</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.errors?.form} />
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
      <SubmitButton pending={pending} pendingText={t.forgotPending}>
        {t.forgotButton}
      </SubmitButton>
    </form>
  );
}
