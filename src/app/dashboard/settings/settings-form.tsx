"use client";

import { useActionState, useState } from "react";
import { saveSettings, type SettingsFormState } from "./actions";
import { Field, FormError, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.settings;
const labels = strings.onboarding;

type Values = { name: string; slug: string; phone: string; address: string };

export function SettingsForm({ initial, host }: { initial: Values; host: string }) {
  const [values, setValues] = useState(initial);
  // The button says "Saved" until something changes again.
  const [edited, setEdited] = useState(false);
  const [state, action, pending] = useActionState<SettingsFormState, FormData>((prev, formData) => {
    setEdited(false);
    return orElse(() => saveSettings(prev, formData), { errors: { form: strings.common.offline } });
  }, {});

  const change = (patch: Partial<Values>) => {
    setEdited(true);
    setValues((v) => ({ ...v, ...patch }));
  };

  return (
    <form action={action} className="mt-5.5 space-y-4" noValidate>
      <Field
        label={labels.name}
        name="name"
        autoComplete="organization"
        required
        value={values.name}
        onChange={(e) => change({ name: e.target.value })}
        error={state.errors?.name}
      />
      <Field
        label={labels.phone}
        name="phone"
        type="tel"
        autoComplete="tel"
        placeholder={labels.phonePlaceholder}
        value={values.phone}
        onChange={(e) => change({ phone: e.target.value })}
        hint={t.phoneHint}
        error={state.errors?.phone}
      />
      <Field
        label={labels.address}
        name="address"
        autoComplete="street-address"
        placeholder={labels.addressPlaceholder}
        value={values.address}
        onChange={(e) => change({ address: e.target.value })}
        error={state.errors?.address}
      />
      <Field
        label={labels.slug}
        name="slug"
        prefix={`${host}/b/`}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
        value={values.slug}
        onChange={(e) => change({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") })}
        hint={t.slugHint}
        error={state.errors?.slug}
      />
      <FormError message={state.errors?.form} />
      <SubmitButton pending={pending} pendingText={t.saving}>
        <span aria-live="polite">{state.ok && !edited ? t.saved : t.save}</span>
      </SubmitButton>
    </form>
  );
}
