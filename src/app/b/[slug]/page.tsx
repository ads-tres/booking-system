import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { bookingWindow } from "@/lib/booking-window";
import { formatDate, formatDuration, formatPrice } from "@/lib/format";
import {
  getPublicBusiness,
  getPublicServices,
  getSchedule,
  type PublicBusiness,
  type PublicService,
} from "@/lib/public-booking";
import { getAvailableSlots } from "@/lib/slots";
import { strings } from "@/lib/strings";
import { formatEthiopianTime, formatTime, todayIn } from "@/lib/time";
import { BookingForm } from "./booking-form";
import { DayPicker } from "./day-picker";
import { LinkPending } from "./link-pending";

const t = strings.booking;

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const business = await getPublicBusiness((await params).slug);
  return business ? { title: t.metaTitle(business.name) } : { title: t.notFoundTitle };
}

// Each step is a link (?service=...&date=...), so every view shows fresh times
// from the server clock and the phone's back button works.
export default async function BookingPage({ params, searchParams }: PageProps<"/b/[slug]">) {
  const { slug } = await params;
  const query = await searchParams;
  const business = await getPublicBusiness(slug);
  if (!business) notFound();

  const services = await getPublicServices(business.id);
  const service = services.find((s) => s.id === query.service);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold break-words text-neutral-900">{business.name}</h1>
        {business.address && <p className="mt-1 text-neutral-600">{business.address}</p>}
        {business.phone && <PhoneLink phone={business.phone} />}
      </header>
      {service ? (
        <ChooseTime business={business} service={service} query={query} />
      ) : (
        <ChooseService business={business} services={services} />
      )}
    </div>
  );
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone.replaceAll(" ", "")}`} className="inline-block py-1 font-medium text-brand-700">
      {phone}
    </a>
  );
}

function ChooseService({ business, services }: { business: PublicBusiness; services: PublicService[] }) {
  if (services.length === 0) {
    return (
      <p className="rounded-2xl bg-brand-50 p-5 text-neutral-700">
        {t.noServices} {business.phone && t.noServicesCall}
      </p>
    );
  }
  return (
    <section>
      <h2 className="mb-3 font-semibold text-neutral-900">{t.chooseService}</h2>
      <ul className="space-y-3">
        {services.map((s) => (
          <li key={s.id}>
            <Link
              href={`/b/${business.slug}?service=${s.id}`}
              prefetch={false}
              className="relative block rounded-2xl border border-neutral-200 p-4 hover:border-brand-600 hover:bg-brand-50"
            >
              <span className="block font-semibold break-words text-neutral-900">{s.name}</span>
              <span className="mt-0.5 block text-sm text-neutral-600">
                {formatDuration(s.duration_minutes)} · {formatPrice(s.price)}
              </span>
              <LinkPending />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

type ChooseTimeProps = {
  business: PublicBusiness;
  service: PublicService;
  query: Awaited<PageProps<"/b/[slug]">["searchParams"]>;
};

async function ChooseTime({ business, service, query }: ChooseTimeProps) {
  const { timezone } = business;
  const now = new Date();
  const { days, date: chosen, earlier, later } = bookingWindow(todayIn(timezone, now), query);
  const schedule = await getSchedule(business, days[0], days[days.length - 1]);

  const slotsByDay = new Map(
    days.map((date) => [
      date,
      getAvailableSlots({ ...schedule, date, timezone, durationMinutes: service.duration_minutes, now }),
    ]),
  );
  // Open on the first day with a free time, so most people can skip choosing a day.
  const date = chosen ?? days.find((d) => slotsByDay.get(d)?.length);
  const slots = (date && slotsByDay.get(date)) || [];

  const base = `/b/${business.slug}?service=${service.id}`;

  return (
    <>
      <section className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50 p-4">
        <div className="min-w-0">
          <p className="font-semibold break-words text-neutral-900">{service.name}</p>
          <p className="text-sm text-neutral-600">
            {formatDuration(service.duration_minutes)} · {formatPrice(service.price)}
          </p>
        </div>
        <Link
          href={`/b/${business.slug}`}
          prefetch={false}
          className="relative shrink-0 rounded-lg px-2 py-2 text-sm font-semibold text-brand-700"
        >
          {t.changeService}
          <LinkPending />
        </Link>
      </section>

      <DayPicker
        days={days.map((d) => ({ date: d, free: Boolean(slotsByDay.get(d)?.length) }))}
        selected={date}
        hrefForDay={(d) => `${base}&date=${d}`}
        earlierHref={earlier && `${base}&from=${earlier}`}
        laterHref={later && `${base}&from=${later}`}
      />

      {date && slots.length > 0 ? (
        <BookingForm
          slug={business.slug}
          serviceId={service.id}
          dateLabel={formatDate(date)}
          slots={slots.map((s) => ({
            start: s.toISOString(),
            time: formatTime(s, timezone),
            localTime: formatEthiopianTime(s, timezone),
          }))}
        />
      ) : (
        <p className="rounded-2xl bg-neutral-50 p-5 text-neutral-700">{date ? t.noFreeDay : t.noFreeWindow}</p>
      )}
    </>
  );
}
