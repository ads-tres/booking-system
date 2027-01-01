"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { strings } from "@/lib/strings";

const t = strings.dashboard.nav;

const TABS: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: t.today, icon: "calendar" },
  { href: "/dashboard/services", label: t.services, icon: "tag" },
  { href: "/dashboard/hours", label: t.hours, icon: "clock" },
  { href: "/dashboard/settings", label: t.shop, icon: "shop" },
];

// At the bottom on phones, within reach of the thumb; at the top on larger screens.
// Screens inside a tab, like "Add a service", have a back button instead.
export function DashboardNav() {
  const pathname = usePathname();
  if (!TABS.some((tab) => tab.href === pathname)) return null;
  return (
    <nav
      aria-label={t.label}
      className="sticky bottom-0 z-20 border-t border-line bg-white md:top-0 md:bottom-auto md:-order-1 md:border-t-0 md:border-b"
    >
      <ul className="mx-auto grid h-19 max-w-lg grid-cols-4 px-2.5 pt-2">
        {TABS.map(({ href, label, icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-xl pb-1 text-[0.8125rem] leading-4.5 ${
                  active ? "font-semibold text-navy" : "font-medium text-slate hover:text-navy"
                }`}
              >
                <span
                  className={`relative flex h-8 w-14 items-center justify-center rounded-xl ${active ? "bg-navy-tint" : ""}`}
                >
                  <Icon name={icon} className="size-5.5" />
                  <LinkPending />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
