"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPassword, type ResetState } from "../actions";
import { buttonStyles, Field, FormError, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";
import type { ResetLink } from "@/lib/validation";

const t = strings.auth;

export function LinkExpired() {
  return (
    <div className="space-y-4.5">
      <FormError message={t.errors.resetLinkExpired} />
      <Link
        href="/forgot-password"
        className={buttonStyles.primary}
      >
        {t.newLink}
      </Link>
      <p className="!mt-2 text-center">
        <Link href="/login" className={buttonStyles.link}>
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
    <form action={action} className="space-y-4.5" noValidate>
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
