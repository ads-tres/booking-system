"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LinkPending } from "@/components/link-pending";
import { strings } from "@/lib/strings";

const links = [
  { href: "/dashboard", label: strings.dashboard.nav.bookings },
  { href: "/dashboard/services", label: strings.dashboard.nav.services },
  { href: "/dashboard/hours", label: strings.dashboard.nav.hours },
  { href: "/dashboard/settings", label: strings.dashboard.nav.settings },
] as const;

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <nav className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-2" aria-label="Dashboard">
      {links.map((l) => {
        const active = l.href === "/dashboard"
          ? pathname === l.href || pathname.startsWith("/dashboard/bookings")
          : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`relative border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap ${
              active
                ? "border-brand-700 text-brand-700"
                : "border-transparent text-neutral-600 hover:text-neutral-900"
            }`}
          >
            {l.label}
            <LinkPending />
          </Link>
        );
      })}
    </nav>
  );
}
