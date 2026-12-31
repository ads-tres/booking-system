"use client";

import { useActionState, useState } from "react";
import { createBusiness, type OnboardingState } from "./actions";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { slugify } from "@/lib/slug";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.onboarding;

export function OnboardingForm({ host }: { host: string }) {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(
    (prev, formData) =>
      orElse(() => createBusiness(prev, formData), {
        errors: { form: strings.common.offline },
        values: Object.fromEntries(formData) as Record<string, string>,
      }),
    {},
  );
  const [name, setName] = useState(state.values?.name ?? "");
  const [slug, setSlug] = useState(state.values?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(false);

  return (
    <form action={action} className="space-y-4" noValidate>
      <FormError message={state.errors?.form} />
      <Field
        label={t.name}
        name="name"
        placeholder={t.namePlaceholder}
        autoComplete="organization"
        required
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          if (!slugEdited) setSlug(slugify(e.target.value));
        }}
        error={state.errors?.name}
      />
      <Field
        label={t.slug}
        name="slug"
        prefix={`${host}/b/`}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        value={slug}
        onChange={(e) => {
          setSlugEdited(true);
          setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
        }}
        hint={t.slugHint}
        error={state.errors?.slug}
      />
      <Field
        label={t.phone}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder={t.phonePlaceholder}
        defaultValue={state.values?.phone}
        error={state.errors?.phone}
      />
      <Field
        label={t.address}
        name="address"
        autoComplete="street-address"
        placeholder={t.addressPlaceholder}
        defaultValue={state.values?.address}
        error={state.errors?.address}
      />
      <p className="text-sm text-neutral-500">{t.defaultHoursNote}</p>
      <SubmitButton pending={pending} pendingText={t.pending}>
        {t.submit}
      </SubmitButton>
    </form>
  );
}
