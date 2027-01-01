import { format, parseISO } from "date-fns";
import Form from "next/form";
import Link from "next/link";
import tero from "@/images/tero-asleep.webp";
import { LinkPending } from "@/components/link-pending";
import { Picture } from "@/components/picture";
import { BackLink, BottomBar, buttonStyles, ScreenHeader } from "@/components/ui";
import { bookingWindow } from "@/lib/booking-window";
import type { BookingFormState } from "@/lib/create-booking";
import { takenSpans } from "@/lib/day";
import { formatDay, formatDuration, formatPrice, formatShortDay } from "@/lib/format";
import type { PublicBusiness, PublicService, Schedule } from "@/lib/public-booking";
import { getAvailableSlots, openingHours } from "@/lib/slots";
import { strings } from "@/lib/strings";
import { formatEthiopianTime, formatTime, minuteOfDay, todayIn } from "@/lib/time";
import { BookingForm } from "./booking-form";
import { DayStrip, type StripDay } from "./day-strip";
import { NextStepButton } from "./next-step-button";
import { ShopHeader } from "./shop-header";

const t = strings.booking;

type Query = Record<string, string | string[] | undefined>;

// Where the services and the schedule come from: the database, or the example page.
export type BookingSource = {
  services: () => Promise<PublicService[]>;
  schedule: (firstDay: string, lastDay: string) => Promise<Schedule>;
};

type Props = {
  business: PublicBusiness;
  source: BookingSource;
  path: string; // the page these steps are on
  query: Query; // its search params: service, date, from (and "at", see booking-form.tsx)
  action: (prev: BookingFormState, formData: FormData) => Promise<BookingFormState>;
  forOwner?: boolean; // the owner is booking for someone who called
};

// Service, then day and time, then name and phone. Used by the public booking page
// and by the owner's "Add booking" page. Each step has its own address, so every view
// shows fresh times and the phone's back button works.
export async function BookingSteps({ business, source, path, query, action, forOwner = false }: Props) {
  const today = todayIn(business.timezone);
  const [services, todays] = await Promise.all([
    source.services(),
    // Only the first screen says how long the shop is open today.
    query.service || forOwner ? null : source.schedule(today, today),
  ]);
  const service = services.find((s) => s.id === query.service);
  if (service) return <PickTime {...{ business, source, path, query, action, forOwner, service }} />;

  const header = forOwner ? (
    <ScreenHeader
      back={<BackLink href="/dashboard" label={strings.addBooking.back} />}
      title={strings.addBooking.title}
      sub={strings.addBooking.subtitle}
    />
  ) : (
    <ShopHeader
      business={business}
      services={services.map((s) => s.name)}
      today={todays && { date: today, hours: openingHours(today, todays.workingHours, todays.closedDates) }}
    />
  );

  if (services.length === 0) {
    return (
      <>
        {header}
        <p className="mx-5 mt-5 rounded-xl bg-mist p-5">
          {forOwner ? strings.dashboard.noServicesBody : t.noServices}{" "}
          {!forOwner && business.phone && t.noServicesCall}
        </p>
      </>
    );
  }
  return (
    <Form action={path} className="flex flex-1 flex-col">
      {header}
      <fieldset className="mt-5 min-w-0 px-5 pb-5">
        <legend className="title-section">{forOwner ? strings.addBooking.chooseService : t.chooseService}</legend>
        <div className="mt-2">
          {services.map((s, i) => (
            <label
              key={s.id}
              className="-mx-3 flex min-h-16.5 cursor-pointer items-center gap-3.5 rounded-xl px-3 py-2 has-checked:bg-mist"
            >
              <input
                type="radio"
                name="service"
                value={s.id}
                defaultChecked={i === 0}
                className="size-5 shrink-0 accent-navy"
              />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2 text-[1.0625rem] leading-6 font-semibold">
                  <span className="min-w-0 wrap-anywhere">{s.name}</span>
                  <span aria-hidden className="min-w-3 flex-1 border-b-2 border-dotted border-taken" />
                  <span className="whitespace-nowrap">{formatPrice(s.price)}</span>
                </span>
                <span className="block text-sm text-slate">{formatDuration(s.duration_minutes)}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <BottomBar>
        <NextStepButton>{t.pickTime}</NextStepButton>
      </BottomBar>
    </Form>
  );
}

type PickTimeProps = Required<Props> & { service: PublicService };

async function PickTime({ business, source, path, query, action, forOwner, service }: PickTimeProps) {
  const { timezone } = business;
  const now = new Date();
  const today = todayIn(timezone, now);
  const { days, date: chosen, earlier, later } = bookingWindow(today, query);
  const schedule = await source.schedule(days[0], days[days.length - 1]);

  const plans = days.map((date) => ({
    date,
    hours: openingHours(date, schedule.workingHours, schedule.closedDates),
    slots: getAvailableSlots({ ...schedule, date, timezone, durationMinutes: service.duration_minutes, now }),
  }));
  // Open on the first day with a free time, so most people can skip choosing a day.
  const plan = plans.find((p) => (chosen ? p.date === chosen : p.slots.length > 0));
  const nextFree = plans.find((p) => p.slots.length > 0 && p.date > (plan?.date ?? ""));

  const base = `${path}?service=${service.id}`;
  const nextHref = nextFree ? `${base}&date=${nextFree.date}` : later && `${base}&from=${later}`;

  return (
    <BookingForm
      // The name and phone are kept when the day changes, not when the service does.
      key={service.id}
      action={action}
      forOwner={forOwner}
      businessName={business.name}
      service={{
        id: service.id,
        name: service.name,
        price: formatPrice(service.price),
        duration: formatDuration(service.duration_minutes),
        minutes: service.duration_minutes,
      }}
      backHref={path}
      strip={
        <DayStrip
          days={plans.map(({ date, hours, slots }): StripDay => {
            const label = formatDay(date);
            return {
              date,
              href: `${base}&date=${date}`,
              name: date === today ? t.today : format(parseISO(date), "EEE"),
              number: format(parseISO(date), "d"),
              ...(slots.length > 0
                ? { state: "free", label }
                : hours
                  ? { state: "full", label: t.dayFull(label) }
                  : { state: "closed", label: t.dayClosed(label) }),
            };
          })}
          selected={plan?.date}
          earlierHref={earlier && `${base}&from=${earlier}`}
          laterHref={later && `${base}&from=${later}`}
        />
      }
      day={
        plan?.hours
          ? {
              date: plan.date,
              label: formatDay(plan.date),
              hours: plan.hours,
              taken: takenSpans(plan.hours, { date: plan.date, busyTimes: schedule.busyTimes, timezone, now }),
            }
          : undefined
      }
      slots={(plan?.slots ?? []).map((s) => {
        const end = new Date(s.getTime() + service.duration_minutes * 60_000);
        const local = formatEthiopianTime(s, timezone);
        return {
          start: s.toISOString(),
          minute: minuteOfDay(s, timezone),
          time: formatTime(s, timezone),
          end: formatTime(end, timezone),
          localTime: local,
          localRange: local && t.localTime(t.range(local, formatEthiopianTime(end, timezone)!)),
        };
      })}
      empty={
        <div className="mx-5 mt-4 flex flex-col items-center rounded-xl bg-mist p-5 text-center">
          <Picture src={tero} className="h-37.5 w-auto" />
          <h3 className="title-section mt-3">{t.noFreeTimes}</h3>
          <p className="mt-1 text-balance text-slate">
            {!plan ? t.noFreeWindow : plan.date === today ? t.noFreeToday : t.noFreeDay(formatShortDay(plan.date))}
          </p>
          {nextHref && (
            <Link href={nextHref} replace scroll={false} prefetch={false} className={`mt-4 ${buttonStyles.primary}`}>
              {nextFree ? t.nextFreeDay : t.laterDays}
              <LinkPending />
            </Link>
          )}
        </div>
      }
    />
  );
}
