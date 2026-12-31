"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteService, setServiceActive, updateService, type ServiceFormState } from "./actions";
import { ServiceFields } from "./service-fields";
import { FormError } from "@/components/ui";
import { formatDuration, formatPrice } from "@/lib/format";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.services;

export type Service = {
  id: string;
  name: string;
  price: number;
  duration_minutes: number;
  is_active: boolean;
};

export function ServiceRow({ service }: { service: Service }) {
  const [editing, setEditing] = useState(false);
  // Close the editor as soon as a save succeeds.
  const [state, action, saving] = useActionState<ServiceFormState, FormData>(async (prev, formData) => {
    const result = await orElse(() => updateService(prev, formData), {
      errors: { form: strings.common.offline },
      values: Object.fromEntries(formData) as Record<string, string>,
    });
    if (result.ok) setEditing(false);
    return result;
  }, {});
  const [busy, startTransition] = useTransition();
  const [rowError, setRowError] = useState<string>();

  if (editing) {
    return (
      <li className="rounded-2xl bg-white p-4 shadow-sm">
        <form action={action} className="space-y-4" noValidate>
          <input type="hidden" name="id" value={service.id} />
          <FormError message={state.errors?.form} />
          <ServiceFields
            idPrefix={service.id}
            values={
              state.values ?? {
                name: service.name,
                price: String(service.price),
                duration_minutes: String(service.duration_minutes),
              }
            }
            errors={state.errors}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
            >
              {saving ? t.saving : t.save}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="flex-1 rounded-xl border border-neutral-300 px-4 py-2.5 font-semibold text-neutral-700 hover:bg-neutral-50"
            >
              {t.cancel}
            </button>
          </div>
        </form>
      </li>
    );
  }

  const run = (fn: () => Promise<{ error?: string }>) => {
    setRowError(undefined);
    startTransition(async () => {
      const r = await orElse(fn, { error: strings.common.offline });
      if (r.error) setRowError(r.error);
    });
  };

  return (
    <li className={`rounded-2xl bg-white p-4 shadow-sm ${busy ? "opacity-60" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`font-semibold break-words ${service.is_active ? "text-neutral-900" : "text-neutral-400"}`}>
            {service.name}
            {!service.is_active && (
              <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 align-middle text-xs font-medium text-neutral-500">
                {t.hidden}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-sm text-neutral-600">
            {formatDuration(service.duration_minutes)} · {formatPrice(service.price)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="shrink-0 rounded-lg px-3 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"
        >
          {t.edit}
        </button>
      </div>

      <div className="mt-3 flex gap-2 border-t border-neutral-100 pt-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => setServiceActive(service.id, !service.is_active))}
          className="rounded-lg border border-neutral-300 px-3 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50"
        >
          {service.is_active ? t.hide : t.show}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (confirm(t.deleteConfirm(service.name))) run(() => deleteService(service.id));
          }}
          className="rounded-lg px-3 py-2.5 text-sm text-red-600 hover:bg-red-50"
        >
          {t.delete}
        </button>
      </div>
      {rowError && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {rowError}
        </p>
      )}
    </li>
  );
}
