"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPassword, type ResetState } from "../actions";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";
import type { ResetLink } from "@/lib/validation";

const t = strings.auth;

export function LinkExpired() {
  return (
    <div className="space-y-4">
      <FormError message={t.errors.resetLinkExpired} />
      <Link
        href="/forgot-password"
        className="block rounded-xl bg-brand-700 px-5 py-3 text-center font-semibold text-white hover:bg-brand-900"
      >
        {t.newLink}
      </Link>
      <p className="text-center text-sm">
        <Link href="/login" className="inline-block py-2 font-semibold text-brand-700 hover:underline">
          {t.backToLogin}
        </Link>
      </p>
    </div>
  );
}

export function ResetPasswordForm({ link }: { link: ResetLink }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(
    (prev, formData) =>
      // "verified" must survive: the link works once, so it can't be checked again.
      orElse(() => resetPassword(link, prev, formData), {
        verified: prev.verified,
        errors: { form: strings.common.offline },
      }),
    {},
  );

  if (state.expired) return <LinkExpired />;

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.errors?.form} />
      <Field
        label={t.newPassword}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        hint={t.passwordHint}
        error={state.errors?.password}
      />
      <SubmitButton pending={pending} pendingText={t.resetPending}>
        {t.resetButton}
      </SubmitButton>
    </form>
  );
}
