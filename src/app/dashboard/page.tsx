import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import tero from "@/images/tero-hello.webp";
import { DayBar } from "@/components/day-bar";
import { LinkPending } from "@/components/link-pending";
import { Picture } from "@/components/picture";
import { buttonStyles } from "@/components/ui";
import { groupByDay, type Booking, type BookingStatus } from "@/lib/agenda";
import { getBookingUrl } from "@/lib/booking-url";
import { dayRows, toSpan } from "@/lib/day";
import { formatDay, formatDuration, formatMinute, formatPrice, formatShortDay } from "@/lib/format";
import { requireBusiness } from "@/lib/owner";
import { openingHours, type WorkingHours } from "@/lib/slots";
import { strings } from "@/lib/strings";
import { dayRange, formatEthiopianTime, formatTime, todayIn } from "@/lib/time";
import { BookingList, type ListRow } from "./booking-list";
import type { BookingView } from "./booking-row";
import { CopyLink } from "./copy-link";
import { AddBookingLink, DayTabs, TodayHeader } from "./day-tabs";
import { RefreshOnReturn } from "./refresh-on-return";

const t = strings.dashboard;

export const metadata = { title: t.title };

// Supabase returns at most 1000 rows for one request.
const PAGE = 100;
const MAX = 900;

const BAR_COLORS: Record<BookingStatus, string> = {
  confirmed: "bg-honey",
  completed: "bg-done",
  no_show: "bg-missed",
  cancelled: "",
};

type Service = { id: string; name: string; price: number; is_active: boolean };

// Tells a new business from one that only has a quiet day.
async function hasEarlierBookings(supabase: SupabaseClient, businessId: string): Promise<boolean> {
  const { data, error } = await supabase.from("bookings").select("id").eq("business_id", businessId).limit(1);
  if (error) throw new Error(`Could not load bookings: ${error.message}`);
  return data.length > 0;
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const query = await searchParams;
  const { supabase, business } = await requireBusiness();
  const { timezone } = business;
  const now = new Date();
  const today = todayIn(timezone, now);
  const show = Math.min(Math.max(Number(query.show) || PAGE, PAGE), MAX);

  const [bookings, services, hours, closed] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, service_id, customer_name, customer_phone, start_at, end_at, status")
      .eq("business_id", business.id)
      .gte("start_at", dayRange(today, timezone).start.toISOString())
      .order("start_at", { ascending: true })
      .limit(show + 1) // one extra tells us whether there are more
      .returns<Booking[]>(),
    supabase
      .from("services")
      .select("id, name, price, is_active")
      .eq("business_id", business.id)
      .returns<Service[]>(),
    supabase
      .from("working_hours")
      .select("day_of_week, is_closed, open_time, close_time, break_start, break_end")
      .eq("business_id", business.id)
      .returns<WorkingHours[]>(),
    supabase
      .from("closed_dates")
      .select("closed_on")
      .eq("business_id", business.id)
      .eq("closed_on", today)
      .returns<{ closed_on: string }[]>(),
  ]);

  // "No bookings" must never be shown just because loading failed.
  if (bookings.error) throw new Error(`Could not load bookings: ${bookings.error.message}`);
  if (services.error) throw new Error(`Could not load services: ${services.error.message}`);
  if (hours.error) throw new Error(`Could not load hours: ${hours.error.message}`);
  if (closed.error) throw new Error(`Could not load closed dates: ${closed.error.message}`);

  const url = await getBookingUrl(business.slug);
  const canBook = services.data.some((s) => s.is_active);

  if (bookings.data.length === 0 && !(await hasEarlierBookings(supabase, business.id))) {
    const day = formatShortDay(today);
    return (
      <div className="flex flex-1 flex-col px-5 pt-6.5 pb-5">
        <RefreshOnReturn />
        <TodayHeader title={t.title} sub={query.welcome ? t.firstDay(day) : day}>
          {canBook && <AddBookingLink />}
        </TodayHeader>
        <div className="flex flex-1 flex-col items-center justify-center py-5 text-center">
          <Picture src={tero} preload className="h-56 w-auto" />
          <h2 className="mt-5 font-serif text-2xl font-semibold tracking-[-0.01em]">
            {canBook ? t.emptyTitle : t.noServicesTitle}
          </h2>
          <p className="mt-1.5 max-w-78 text-balance text-slate">{canBook ? t.emptyBody : t.noServicesBody}</p>
          <div className="mt-5.5 w-full space-y-2">
            {canBook ? (
              <>
                <CopyLink url={url} label={t.copyMyLink} className={buttonStyles.primary} />
                <Link href="/dashboard/services" className={buttonStyles.secondary}>
                  {t.checkServices}
                  <LinkPending />
                </Link>
              </>
            ) : (
              <Link href="/dashboard/services/new" className={buttonStyles.primary}>
                {t.noServicesCta}
                <LinkPending />
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const service = new Map(services.data.map((s) => [s.id, s]));
  const minutes = (b: Booking) => (new Date(b.end_at).getTime() - new Date(b.start_at).getTime()) / 60_000;
  const view = (b: Booking, canMark: boolean): BookingView => {
    const start = new Date(b.start_at);
    return {
      id: b.id,
      status: b.status,
      time: formatTime(start, timezone),
      localTime: formatEthiopianTime(start, timezone),
      customer: b.customer_name,
      phone: b.customer_phone,
      service: `${service.get(b.service_id)?.name ?? ""}, ${formatDuration(minutes(b))}`,
      price: formatPrice(service.get(b.service_id)?.price ?? 0),
      canMark,
    };
  };

  const hasMore = bookings.data.length > show;
  const days = groupByDay(bookings.data.slice(0, show), timezone);
  const todays = days.find((d) => d.date === today)?.bookings ?? [];
  const coming = days.filter((d) => d.date !== today);
  const comingCount = coming.flatMap((d) => d.bookings).filter((b) => b.status === "confirmed").length;

  const open = openingHours(today, hours.data, closed.data.map((d) => d.closed_on));
  const left = todays.filter((b) => b.status === "confirmed" && new Date(b.end_at) > now);
  const spans = todays.map((b) => ({ ...toSpan(b, timezone), cancelled: b.status === "cancelled", data: b }));
  const rows = dayRows(spans, todays.length > 0 ? open : null).map((row): ListRow => {
    if (row.kind === "booking") return { kind: "booking", booking: view(row.booking.data, true) };
    return { kind: row.kind, time: formatMinute(row.start), text: t[row.kind](formatDuration(row.length)) };
  });

  const added = bookings.data.find((b) => b.id === query.added);

  return (
    <>
      <RefreshOnReturn />
      <DayTabs
        url={url}
        canBook={canBook}
        notice={
          added &&
          t.added(
            added.customer_name,
            formatShortDay(todayIn(timezone, new Date(added.start_at))),
            formatTime(new Date(added.start_at), timezone),
          )
        }
        today={{
          sub: t.toCome(formatShortDay(today), left.length),
          content: (
            <>
              {open && (
                <DayBar
                  hours={open}
                  blocks={[
                    ...(open.pause ? [{ ...open.pause, color: "bg-line" }] : []),
                    ...spans.filter((s) => !s.cancelled).map((s) => ({ ...s, color: BAR_COLORS[s.data.status] })),
                  ]}
                  label={t.barLabel(formatMinute(open.open), formatMinute(open.close))}
                />
              )}
              {!open && <p className="text-slate">{t.closedToday}</p>}
              {open && todays.length === 0 && <p className="mt-4 text-slate">{t.noneToday}</p>}
              <div className="mt-4">
                <BookingList rows={rows} next={left[0]?.id} />
              </div>
            </>
          ),
        }}
        coming={{
          sub: t.comingCount(comingCount, hasMore),
          content: (
            <>
              {coming.length === 0 && <p className="text-slate">{t.noneComing}</p>}
              {coming.map((d) => (
                <section key={d.date} className="mb-5.5">
                  <h2 className="title-section mb-2.5">{formatDay(d.date)}</h2>
                  <BookingList rows={d.bookings.map((b) => ({ kind: "booking", booking: view(b, false) }))} />
                </section>
              ))}
              {hasMore && show < MAX && (
                <Link href={`/dashboard?show=${show + PAGE}`} scroll={false} prefetch={false} className={buttonStyles.secondary}>
                  {t.showMore}
                  <LinkPending />
                </Link>
              )}
            </>
          ),
        }}
      />
    </>
  );
}
