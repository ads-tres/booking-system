"use client";

import { useState, useTransition } from "react";
import { FormError } from "@/components/ui";
import { orElse } from "@/lib/or-else";
import { strings } from "@/lib/strings";
import { RefreshOnReturn } from "../refresh-on-return";
import { connectTelegram, disconnectTelegram, sendTestAlert, type TelegramState } from "./telegram-actions";

const t = strings.alerts;

export function TelegramAlerts({ connected }: { connected: boolean }) {
  const [state, setState] = useState<TelegramState>({});
  const [busy, startTransition] = useTransition();

  const run = (action: () => Promise<TelegramState>) => {
    setState({});
    startTransition(async () => {
      const result = await orElse(action, { error: strings.common.offline });
      setState(result);
      if (result.open) window.location.assign(result.open);
    });
  };

  const button = "rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold disabled:opacity-60";

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm" aria-labelledby="telegram-title">
      {/* Owners come back here from the Telegram app: show at once that it worked. */}
      <RefreshOnReturn />
      <div className="flex items-start justify-between gap-3">
        <h2 id="telegram-title" className="font-semibold text-neutral-900">
          {t.title}
        </h2>
        {connected && (
          <span className="shrink-0 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-900">
            {t.on}
          </span>
        )}
      </div>
      <p className="mt-1 mb-4 text-sm text-neutral-600">{connected ? t.bodyOn : t.bodyOff}</p>
      {connected ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => run(sendTestAlert)} className={`${button} text-neutral-900`}>
            {t.sendTest}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => confirm(t.disconnectConfirm) && run(disconnectTelegram)}
            className={`${button} border-transparent text-red-600`}
          >
            {t.disconnect}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(connectTelegram)}
          className="w-full rounded-xl bg-brand-700 px-5 py-3 font-semibold text-white hover:bg-brand-900 disabled:opacity-60"
        >
          {busy ? t.opening : t.connect}
        </button>
      )}
      <div className="mt-3 empty:hidden">
        <FormError message={state.error} />
        {state.ok && (
          <p role="status" className="text-sm font-medium text-brand-700">
            {state.ok}
          </p>
        )}
      </div>
    </section>
  );
}
