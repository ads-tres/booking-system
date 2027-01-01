"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { buttonStyles } from "@/components/ui";
import { strings } from "@/lib/strings";
import { CopyLink } from "./copy-link";

const t = strings.dashboard;

type Tab = { sub: string; content: ReactNode };

// "Today" and "Coming days". Both are already loaded, so switching is instant.
type Props = {
  url: string;
  canBook: boolean; // at least one service is switched on
  notice?: string;
  today: Tab;
  coming: Tab;
};

export function DayTabs({ url, canBook, notice, today, coming }: Props) {
  const [tab, setTab] = useState<"today" | "coming">("today");
  const shown = tab === "today" ? today : coming;

  return (
    <div className="px-5 pt-6.5 pb-5">
      <TodayHeader title={t[tab]} sub={shown.sub}>
        {tab === "today" && <CopyLink url={url} className={`${buttonStyles.small} bg-mist text-navy hover:bg-navy-tint`} />}
        {canBook && <AddBookingLink />}
      </TodayHeader>
      {notice && (
        <p role="status" className="mt-4 rounded-xl bg-mist px-4 py-3 text-[0.9375rem]">
          {notice}
        </p>
      )}
      {!canBook && (
        <p className="mt-4 rounded-xl border border-honey-line bg-honey-tint px-4 py-3 text-[0.9375rem] leading-5.5">
          {t.allOff}{" "}
          <Link href="/dashboard/services" className="inline-block py-1 font-semibold text-navy underline">
            {t.checkServices}
          </Link>
        </p>
      )}
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-[13px] bg-mist p-1">
        {(["today", "coming"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            onClick={() => setTab(name)}
            className={`h-11 rounded-[10px] font-semibold ${tab === name ? "bg-white" : "text-slate hover:text-ink"}`}
          >
            {t[name]}
          </button>
        ))}
      </div>
      <div className="mt-4.5">{shown.content}</div>
    </div>
  );
}

export function TodayHeader({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) {
  return (
    <header>
      <div className="flex items-center justify-between gap-2">
        <h1 className="title-page whitespace-nowrap">{title}</h1>
        <div className="flex gap-2">{children}</div>
      </div>
      <p className="mt-0.5 text-[0.9375rem] leading-5.5 text-slate">{sub}</p>
    </header>
  );
}

export function AddBookingLink() {
  return (
    <Link
      href="/dashboard/bookings/new"
      aria-label={t.addBooking}
      className={`${buttonStyles.small} bg-navy text-white hover:bg-navy-dark`}
    >
      <Icon name="plus" />
      {t.add}
      <LinkPending />
    </Link>
  );
}
