"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { strings } from "@/lib/strings";

const t = strings.booking;

export type StripDay = {
  date: string;
  href: string;
  name: string; // "Today" or "Mon"
  number: string;
  label: string; // for screen readers
  state: "free" | "full" | "closed";
};

type Props = { days: StripDay[]; selected?: string; earlierHref?: string; laterHref?: string };

// Two weeks side by side. Swipe for the rest; "Later" at the end opens the next two weeks.
export function DayStrip({ days, selected, earlierHref, laterHref }: Props) {
  const list = useRef<HTMLUListElement>(null);

  // The chosen day can be outside the part that fits on the screen.
  useEffect(() => {
    const day = list.current?.querySelector<HTMLElement>("[aria-current]");
    if (!list.current || !day) return;
    const { scrollLeft, clientWidth } = list.current;
    const hidden = day.offsetLeft < scrollLeft || day.offsetLeft + day.offsetWidth > scrollLeft + clientWidth;
    if (hidden) list.current.scrollLeft = day.offsetLeft - (clientWidth - day.offsetWidth) / 2;
  }, [selected]);

  const box = "relative flex h-17.5 w-12.5 flex-col items-center justify-center gap-0.5 rounded-xl";

  return (
    <ul ref={list} className="relative mt-3 flex gap-1.5 overflow-x-auto px-5 py-1 [scrollbar-width:none] pointer-fine:[scrollbar-width:thin]">
      {earlierHref && <WindowLink href={earlierHref} name={t.earlier} icon="back" />}
      {days.map(({ date, href, name, number, label, state }) => {
        const content = (
          <>
            <span className="text-[0.8125rem] leading-4.5">{name}</span>
            <span className={`title-screen ${state === "closed" ? "line-through" : ""}`}>{number}</span>
          </>
        );
        return (
          <li key={date} className="shrink-0">
            {state === "closed" ? (
              <span className={`${box} text-field`}>
                <span aria-hidden className="contents">
                  {content}
                </span>
                <span className="sr-only">{label}</span>
              </span>
            ) : (
              <Link
                href={href}
                // Changing the day is not a new step: back returns to the services.
                replace
                scroll={false}
                prefetch={false}
                aria-label={label}
                aria-current={date === selected ? "date" : undefined}
                className={`${box} ${
                  date === selected ? "bg-navy text-white" : `hover:bg-mist ${state === "full" ? "text-slate" : ""}`
                }`}
              >
                {content}
                <LinkPending />
              </Link>
            )}
          </li>
        );
      })}
      {laterHref && <WindowLink href={laterHref} name={t.later} icon="next" />}
    </ul>
  );
}

function WindowLink({ href, name, icon }: { href: string; name: string; icon: "back" | "next" }) {
  return (
    <li className="shrink-0">
      <Link
        href={href}
        replace
        scroll={false}
        prefetch={false}
        className="relative flex h-17.5 w-15 flex-col items-center justify-center gap-1 rounded-xl bg-mist text-[0.8125rem] leading-4.5 font-semibold text-navy hover:bg-navy-tint"
      >
        <Icon name={icon} />
        {name}
        <LinkPending />
      </Link>
    </li>
  );
}
