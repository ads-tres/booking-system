"use client";

import { useState, useTransition } from "react";
import { buttonStyles, FormError } from "@/components/ui";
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

  return (
    <section className="mt-3 rounded-[14px] border border-line p-4.5" aria-labelledby="telegram-title">
      {/* Owners come back here from the Telegram app: show at once that it worked. */}
      <RefreshOnReturn />
      <div className="flex items-start justify-between gap-3">
        <h2 id="telegram-title" className="title-section">
          {t.title}
        </h2>
        {connected && (
          <span className="shrink-0 rounded-full bg-navy-tint px-2.5 py-1 text-sm leading-4 font-semibold text-navy">
            {t.on}
          </span>
        )}
      </div>
      <p className="mt-1 mb-3.5 text-[0.9375rem] leading-5.5 text-slate">{connected ? t.bodyOn : t.bodyOff}</p>
      {connected ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => run(sendTestAlert)} className={`${buttonStyles.choice} min-h-11 border-line bg-white leading-5 hover:bg-mist`}>
            {t.sendTest}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => confirm(t.disconnectConfirm) && run(disconnectTelegram)}
            className={`${buttonStyles.choice} min-h-11 border-line bg-white text-burgundy hover:bg-mist`}
          >
            {t.disconnect}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(connectTelegram)}
          className={buttonStyles.secondary}
        >
          {busy ? t.opening : t.connect}
        </button>
      )}
      <div className="mt-3 empty:hidden">
        <FormError message={state.error} />
        {state.ok && (
          <p role="status" className="text-[0.9375rem] font-medium text-navy">
            {state.ok}
          </p>
        )}
      </div>
    </section>
  );
}
