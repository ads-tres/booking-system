"use client";

import { strings } from "@/lib/strings";

const t = strings.common;

// Shown by the error.tsx files when a page could not load.
export function ErrorMessage({ retry }: { retry: () => void }) {
  return (
    <div className="pt-10 text-center" role="alert">
      <h1 className="text-2xl font-bold text-neutral-900">{t.errorTitle}</h1>
      <p className="mt-2 text-neutral-600">{t.errorBody}</p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-6 rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-900"
      >
        {t.retry}
      </button>
    </div>
  );
}
