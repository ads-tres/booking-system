import { format, parseISO } from "date-fns";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { strings } from "@/lib/strings";
import { LinkPending } from "@/components/link-pending";

const t = strings.booking;

type Props = {
  days: { date: string; free: boolean }[];
  selected?: string;
  hrefForDay: (date: string) => string;
  earlierHref?: string;
  laterHref?: string;
};

// Two rows of seven days. A grid, not a scrolling strip, so nothing is hidden at 360px.
export function DayPicker({ days, selected, hrefForDay, earlierHref, laterHref }: Props) {
  const label = (date: string) => format(parseISO(date), "d MMM");
  return (
    <section>
      <h2 className="font-semibold text-neutral-900">{t.chooseDate}</h2>
      <div className="mt-1 mb-2 flex min-h-10 items-center justify-between text-sm">
        <p className="text-neutral-600">
          {label(days[0].date)} – {label(days[days.length - 1].date)}
        </p>
        <div className="flex gap-1">
          {earlierHref && <WindowLink href={earlierHref}>{t.earlier}</WindowLink>}
          {laterHref && <WindowLink href={laterHref}>{t.later}</WindowLink>}
        </div>
      </div>
      <ul className="grid grid-cols-7 gap-1">
        {days.map(({ date, free }) => {
          const isSelected = date === selected;
          const content = (
            <>
              <span className="block text-xs">{format(parseISO(date), "EEE")}</span>
              <span className="block text-lg leading-6 font-semibold">{format(parseISO(date), "d")}</span>
            </>
          );
          const box = "relative block rounded-xl border py-2 text-center";
          return (
            <li key={date}>
              {free ? (
                <Link
                  href={hrefForDay(date)}
                  // Changing the day is not a new step: back returns to the services.
                  replace
                  scroll={false}
                  prefetch={false}
                  aria-label={formatDate(date)}
                  aria-current={isSelected ? "date" : undefined}
                  className={`${box} ${
                    isSelected
                      ? "border-brand-700 bg-brand-700 text-white"
                      : "border-neutral-300 bg-white text-neutral-900 hover:border-brand-600"
                  }`}
                >
                  {content}
                  <LinkPending />
                </Link>
              ) : (
                <span className={`${box} border-transparent bg-neutral-100 text-neutral-400`}>
                  {content}
                  <span className="sr-only">{t.noFreeTimes}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function WindowLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      prefetch={false}
      className="relative rounded-lg px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50"
    >
      {children}
      <LinkPending />
    </Link>
  );
}
