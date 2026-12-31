"use client";

import { useState } from "react";
import { Field } from "@/components/ui";
import { strings } from "@/lib/strings";

const t = strings.services;

type Props = {
  idPrefix: string;
  values?: { name?: string; price?: string; duration_minutes?: string };
  errors?: Record<string, string>;
};

// Name, price and duration inputs shared by the add and edit forms.
export function ServiceFields({ idPrefix, values, errors }: Props) {
  const [duration, setDuration] = useState(values?.duration_minutes ?? "");

  return (
    <div className="space-y-4">
      <Field
        label={t.name}
        name="name"
        id={`${idPrefix}-name`}
        placeholder={t.namePlaceholder}
        required
        maxLength={80}
        defaultValue={values?.name}
        error={errors?.name}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={t.price}
          name="price"
          id={`${idPrefix}-price`}
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder={t.pricePlaceholder}
          required
          defaultValue={values?.price}
          error={errors?.price}
        />
        <Field
          label={t.duration}
          name="duration_minutes"
          id={`${idPrefix}-duration`}
          inputMode="numeric"
          pattern="[0-9]*"
          placeholder={t.durationPlaceholder}
          required
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          error={errors?.duration_minutes}
        />
      </div>
      <div role="group" className="flex flex-wrap gap-2" aria-label={t.durationQuickLabel}>
        {t.durationQuick.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setDuration(String(m))}
            className={`rounded-full border px-3 py-2.5 text-sm ${
              duration === String(m)
                ? "border-brand-700 bg-brand-700 text-white"
                : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
            }`}
          >
            {m} min
          </button>
        ))}
      </div>
    </div>
  );
}
