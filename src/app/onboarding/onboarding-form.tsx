"use client";

import { useActionState, useState } from "react";
import { createBusiness, type OnboardingState } from "./actions";
import { BottomBar, buttonStyles, Field, FormError, SubmitButton } from "@/components/ui";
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
  // The link follows the name, so most owners never need this field.
  const [showSlug, setShowSlug] = useState(false);

  return (
    <form action={action} className="flex flex-1 flex-col" noValidate>
      <div className="space-y-4 pb-5">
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
          onBlur={() => {
            // A name in Amharic letters, for example, does not give a link by itself.
            if (name.trim() && slug.length < 3) setShowSlug(true);
          }}
          error={state.errors?.name}
        />
        {showSlug || state.errors?.slug ? (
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
        ) : (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-mist py-3 pr-2 pl-4">
            <div className="min-w-0">
              <p className="text-sm text-slate">{t.linkPreview}</p>
              <p className="text-[1.0625rem] leading-6 font-semibold wrap-anywhere">
                {slug ? `/b/${slug}` : <span className="font-normal text-slate">{t.linkEmpty}</span>}
              </p>
            </div>
            <button type="button" onClick={() => setShowSlug(true)} aria-label={t.changeLink} className={`${buttonStyles.link} shrink-0 px-2`}>
              {t.change}
            </button>
            <input type="hidden" name="slug" value={slug} />
          </div>
        )}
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
        <p className="text-sm text-slate">{t.defaultHoursNote}</p>
      </div>
      <BottomBar className="-mx-5">
        <div className="mb-3 empty:hidden">
          <FormError message={state.errors?.form} />
        </div>
        <SubmitButton pending={pending} pendingText={t.pending}>
          {t.submit}
        </SubmitButton>
      </BottomBar>
    </form>
  );
}
