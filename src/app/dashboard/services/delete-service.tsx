"use client";

import { useState, useTransition } from "react";
import { deleteService } from "./actions";
import { buttonStyles } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";

const t = strings.services;

// Asks first. Afterwards the action opens the list again.
export function DeleteService({ id, name }: { id: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const remove = () =>
    startTransition(async () => {
      const r = await orElse(() => deleteService(id), { error: strings.common.offline });
      setError(r.error);
      setAsking(false);
    });

  return (
    <div>
      {asking ? (
        // The bar at the bottom could cover the answers, so scroll them above it.
        <div ref={showAnswers} className="scroll-mb-28">
          <p className="mb-2.5 leading-5.5 wrap-anywhere">{t.deleteAsk(name)}</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={remove}
              className={`${buttonStyles.choice} border-burgundy bg-burgundy text-white`}
            >
              {t.deleteYes}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setAsking(false)}
              className={`${buttonStyles.choice} border-line bg-white hover:bg-mist`}
            >
              {t.deleteNo}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setError(undefined);
            setAsking(true);
          }}
          className="min-h-11 font-semibold text-burgundy"
        >
          {t.delete}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-burgundy">
          {error}
        </p>
      )}
    </div>
  );
}

const showAnswers = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });
