"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { setServiceActive } from "./actions";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { Switch } from "@/components/ui";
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
  // Moves at once, and back again if it could not be saved.
  const [isOn, setIsOn] = useOptimistic(service.is_active);
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  const change = (on: boolean) => {
    setError(undefined);
    startTransition(async () => {
      setIsOn(on);
      const r = await orElse(() => setServiceActive(service.id, on), { error: strings.common.offline });
      if (r.error) setError(r.error);
    });
  };

  return (
    <li className="border-b border-line">
      <div className="flex min-h-19.5 items-center gap-2.5">
        <Link
          href={`/dashboard/services/${service.id}`}
          prefetch={false}
          aria-label={t.editLabel(service.name)}
          className="relative -ml-2 flex min-w-0 flex-1 items-center gap-2 rounded-xl py-3 pl-2 hover:bg-mist"
        >
          <span className="min-w-0 flex-1">
            <span className={`block text-[1.0625rem] leading-6 font-semibold wrap-anywhere ${isOn ? "" : "text-slate"}`}>
              {service.name}
            </span>
            <span className="block text-[0.9375rem] leading-5.5 text-slate">
              {formatDuration(service.duration_minutes)}, {formatPrice(service.price)}
            </span>
          </span>
          <span className="flex size-10 shrink-0 items-center justify-center text-slate">
            <Icon name="pencil" />
          </span>
          <LinkPending />
        </Link>
        <Switch on={isOn} label={t.switchLabel(service.name)} disabled={busy} onChange={change} />
      </div>
      {error && (
        <p role="alert" className="pb-3 text-sm text-burgundy">
          {error}
        </p>
      )}
    </li>
  );
}
