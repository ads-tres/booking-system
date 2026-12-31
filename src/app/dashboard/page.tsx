import Link from "next/link";
import type { ReactNode } from "react";
import { groupByDay, type Booking } from "@/lib/agenda";
import { getBookingUrl } from "@/lib/booking-url";
import { formatDate } from "@/lib/format";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { dayRange, formatEthiopianTime, formatTime, todayIn } from "@/lib/time";
import { BookingRow } from "./booking-row";
import { CopyLink } from "./copy-link";
import { RefreshOnReturn } from "./refresh-on-return";

const t = strings.dashboard;

export const metadata = { title: t.title };

// Supabase returns at most 1000 rows for one request.
const PAGE = 100;
const MAX = 900;

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const query = await searchParams;
  const { supabase, business } = await requireBusiness();
  const { timezone } = business;
  const now = new Date();
  const today = todayIn(timezone, now);
  const show = Math.min(Math.max(Number(query.show) || PAGE, PAGE), MAX);

  const [bookings, services] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, service_id, customer_name, customer_phone, start_at, status")
      .eq("business_id", business.id)
      .gte("start_at", dayRange(today, timezone).start.toISOString())
      .order("start_at", { ascending: true })
      .limit(show + 1) // one extra tells us whether there are more
      .returns<Booking[]>(),
    supabase
      .from("services")
      .select("id, name, is_active")
      .eq("business_id", business.id)
      .returns<{ id: string; name: string; is_active: boolean }[]>(),
  ]);

  // "No bookings" must never be shown just because loading failed.
  if (bookings.error) throw new Error(`Could not load bookings: ${bookings.error.message}`);
  if (services.error) throw new Error(`Could not load services: ${services.error.message}`);

  const serviceNames = new Map(services.data.map((s) => [s.id, s.name]));
  const hasMore = bookings.data.length > show;
  const days = groupByDay(bookings.data.slice(0, show), timezone);
  const todays = days.find((d) => d.date === today)?.bookings ?? [];
  const upcoming = days.filter((d) => d.date !== today);
  const added = bookings.data.find((b) => b.id === query.added);

  const rows = (list: Booking[], isToday: boolean) => (
    <ul className="space-y-3">
      {list.map((b) => {
        const start = new Date(b.start_at);
        return (
          <BookingRow
            key={b.id}
            id={b.id}
            status={b.status}
            time={formatTime(start, timezone)}
            localTime={formatEthiopianTime(start, timezone)}
            customer={b.customer_name}
            phone={b.customer_phone}
            service={serviceNames.get(b.service_id) ?? ""}
            isToday={isToday}
          />
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-6">
      <RefreshOnReturn />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
        {services.data.some((s) => s.is_active) && (
          <Link
            href="/dashboard/bookings/new"
            className="shrink-0 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            {t.addBooking}
          </Link>
        )}
      </div>

      {added && (
        <p role="status" className="rounded-xl bg-brand-50 px-4 py-3 text-sm text-brand-900">
          {t.added(
            added.customer_name,
            formatDate(todayIn(timezone, new Date(added.start_at))),
            formatTime(new Date(added.start_at), timezone),
          )}
        </p>
      )}

      {!services.data.some((s) => s.is_active) && (
        <section className="rounded-2xl bg-brand-50 p-5">
          <h2 className="font-semibold text-brand-900">{t.noServicesTitle}</h2>
          <p className="mt-1 text-sm text-neutral-700">{t.noServicesBody}</p>
          <Link
            href="/dashboard/services"
            className="mt-3 inline-block rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            {t.noServicesCta}
          </Link>
        </section>
      )}

      <Section title={t.today(formatDate(today))}>
        {todays.length > 0 ? rows(todays, true) : <p className="text-sm text-neutral-500">{t.noneToday}</p>}
      </Section>

      <Section title={t.upcoming}>
        {upcoming.length > 0 ? (
          <div className="space-y-5">
            {upcoming.map((d) => (
              <section key={d.date}>
                <h3 className="mb-2 text-sm font-semibold text-neutral-600">{formatDate(d.date)}</h3>
                {rows(d.bookings, false)}
              </section>
            ))}
          </div>
        ) : (
          <p className="text-sm text-neutral-500">{t.noneUpcoming}</p>
        )}
        {hasMore && show < MAX && (
          <Link
            href={`/dashboard?show=${show + PAGE}`}
            scroll={false}
            prefetch={false}
            className="mt-4 block rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-center font-semibold text-neutral-700 hover:bg-neutral-50"
          >
            {t.showMore}
          </Link>
        )}
      </Section>

      {days.length === 0 && (
        <Section title={t.yourLink}>
          <CopyLink url={await getBookingUrl(business.slug)} />
          <p className="mt-2 text-sm text-neutral-500">{t.shareHint}</p>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 font-semibold text-neutral-900">{title}</h2>
      {children}
    </section>
  );
}
