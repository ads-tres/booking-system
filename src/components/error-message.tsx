"use client";

import { buttonStyles } from "@/components/ui";
import { strings } from "@/lib/strings";

const t = strings.common;

// Shown by the error.tsx files when a page could not load.
export function ErrorMessage({ retry }: { retry: () => void }) {
  return (
    <div className="px-5 pt-16 text-center" role="alert">
      <h1 className="title-page">{t.errorTitle}</h1>
      <p className="mt-2 text-balance text-slate">{t.errorBody}</p>
      <button type="button" onClick={() => retry()} className={`mt-6 ${buttonStyles.primary}`}>
        {t.retry}
      </button>
    </div>
  );
}
