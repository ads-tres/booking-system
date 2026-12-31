import Link from "next/link";
import { bookingWindow } from "@/lib/booking-window";
import type { BookingFormState } from "@/lib/create-booking";
import { formatDate, formatDuration, formatPrice } from "@/lib/format";
import { getPublicServices, getSchedule, type PublicBusiness, type PublicService } from "@/lib/public-booking";
import { getAvailableSlots } from "@/lib/slots";
import { strings } from "@/lib/strings";
import { formatEthiopianTime, formatTime, todayIn } from "@/lib/time";
import { BookingForm } from "./booking-form";
import { DayPicker } from "./day-picker";
import { LinkPending } from "@/components/link-pending";

const t = strings.booking;

type Query = Record<string, string | string[] | undefined>;

type Props = {
  business: PublicBusiness;
  path: string; // the page these steps are on
  query: Query; // its search params: service, date, from
  action: (prev: BookingFormState, formData: FormData) => Promise<BookingFormState>;
  forOwner?: boolean; // the owner is booking for someone who called
};

// Service, then day and time, then name and phone. Used by the public booking page
// and by the owner's "Add booking" page. Each step is a link (?service=...&date=...),
// so every view shows fresh times and the phone's back button works.
export async function BookingSteps({ business, path, query, action, forOwner = false }: Props) {
  const services = await getPublicServices(business.id);
  const service = services.find((s) => s.id === query.service);
  if (service) return <ChooseTime {...{ business, path, query, action, forOwner, service }} />;

  if (services.length === 0) {
    return (
      <p className="rounded-2xl bg-brand-50 p-5 text-neutral-700">
        {forOwner ? strings.dashboard.noServicesBody : t.noServices}{" "}
        {!forOwner && business.phone && t.noServicesCall}
      </p>
    );
  }
  return (
    <section>
      <h2 className="mb-3 font-semibold text-neutral-900">
        {forOwner ? strings.addBooking.chooseService : t.chooseService}
      </h2>
      <ul className="space-y-3">
        {services.map((s) => (
          <li key={s.id}>
            <Link
              href={`${path}?service=${s.id}`}
              prefetch={false}
              className="relative block rounded-2xl border border-neutral-200 bg-white p-4 hover:border-brand-600 hover:bg-brand-50"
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

type ChooseTimeProps = Required<Props> & { service: PublicService };

async function ChooseTime({ business, path, query, action, forOwner, service }: ChooseTimeProps) {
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

  const base = `${path}?service=${service.id}`;

  return (
    <div className="space-y-6">
      <section className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50 p-4">
        <div className="min-w-0">
          <p className="font-semibold break-words text-neutral-900">{service.name}</p>
          <p className="text-sm text-neutral-600">
            {formatDuration(service.duration_minutes)} · {formatPrice(service.price)}
          </p>
        </div>
        <Link
          href={path}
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
          action={action}
          forOwner={forOwner}
          serviceId={service.id}
          dateLabel={formatDate(date)}
          slots={slots.map((s) => ({
            start: s.toISOString(),
            time: formatTime(s, timezone),
            localTime: formatEthiopianTime(s, timezone),
          }))}
        />
      ) : (
        <p className="rounded-2xl bg-neutral-100 p-5 text-neutral-700">{date ? t.noFreeDay : t.noFreeWindow}</p>
      )}
    </div>
  );
}
