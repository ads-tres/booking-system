"use client";

import { useActionState } from "react";
import { createService, type ServiceFormState } from "./actions";
import { ServiceFields } from "./service-fields";
import { FormError, SubmitButton } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.services;

export function AddServiceForm() {
  const [state, action, pending] = useActionState<ServiceFormState, FormData>(
    (prev, formData) =>
      orElse(() => createService(prev, formData), {
        errors: { form: strings.common.offline },
        values: Object.fromEntries(formData) as Record<string, string>,
      }),
    {},
  );

  return (
    <form action={action} className="space-y-4 rounded-2xl bg-white p-4 shadow-sm" noValidate>
      <h2 className="font-semibold text-neutral-900">{t.addTitle}</h2>
      <FormError message={state.errors?.form} />
      {/* A new key after each save clears the inputs. */}
      <ServiceFields key={state.savedAt ?? "new"} idPrefix="new" values={state.values} errors={state.errors} />
      <SubmitButton pending={pending} pendingText={t.adding}>
        {t.add}
      </SubmitButton>
    </form>
  );
}
