import type { ReactNode } from "react";
import body from "@/images/tero-body.webp";
import crest from "@/images/tero-crest.svg";
import { DayBar } from "@/components/day-bar";
import { Picture } from "@/components/picture";
import { formatDay, formatPrice } from "@/lib/format";
import type { BookingConfirmation } from "@/lib/public-booking";
import type { OpenHours } from "@/lib/slots";
import { toSpan } from "@/lib/day";
import { strings } from "@/lib/strings";
import { formatEthiopianTime, formatTime, todayIn } from "@/lib/time";

const t = strings.confirmation;

const TITLES = {
  confirmed: t.title,
  cancelled: t.cancelledTitle,
  completed: t.pastTitle,
  no_show: t.pastTitle,
};

type Props = {
  booking: Omit<BookingConfirmation, "booking_id" | "business_phone">;
  hours: OpenHours | null;
  children: ReactNode; // what to do next
};

// The booking as a ticket, made to fit one screenshot.
export function Booked({ booking, hours, children }: Props) {
  const start = new Date(booking.start_at);
  const local = formatEthiopianTime(start, booking.timezone);
  const isConfirmed = booking.status === "confirmed";

  return (
    <div className="flex flex-1 flex-col bg-mist px-5 pt-5.5 pb-4">
      <header className="text-center">
        <h1 className="font-serif text-4xl leading-10.5 font-semibold tracking-[-0.01em] text-balance">
          {TITLES[booking.status]}
        </h1>
        {isConfirmed && booking.customer_name && (
          <p className="mt-0.5 text-balance wrap-anywhere text-slate">
            {t.expecting(booking.business_name, booking.customer_name.split(" ")[0])}
          </p>
        )}
      </header>
      {isConfirmed ? (
        // His crest opens in the drawing itself, and stays still for people who prefer that.
        <div className="relative z-10 mx-auto mt-1 -mb-1.5 h-38 w-37">
          <Picture src={crest} preload className="absolute inset-0 size-full" />
          <Picture src={body} preload className="absolute inset-0 size-full" />
        </div>
      ) : (
        <div className="h-5" />
      )}
      <section className="rounded-2xl bg-white p-2">
        <div className="rounded-[10px] border border-taken px-4 pt-4 pb-2.5 text-center">
          <p className="title-section wrap-anywhere">{booking.business_name}</p>
          {booking.business_address && (
            <p className="text-sm wrap-anywhere text-slate">{booking.business_address}</p>
          )}
          <p className="mt-2 font-serif text-[3.375rem] leading-14.5 font-semibold tracking-[-0.01em] text-navy">
            {formatTime(start, booking.timezone)}
          </p>
          {local && <p className="leading-6 text-slate">{strings.booking.localTime(local)}</p>}
          <p className="text-[1.0625rem] leading-6 font-semibold">{formatDay(todayIn(booking.timezone, start))}</p>
          {hours && (
            <div className="mt-4">
              <DayBar hours={hours} blocks={[{ ...toSpan(booking, booking.timezone), color: "bg-navy" }]} label={t.barLabel} />
            </div>
          )}
          <dl className="mt-3.5 border-t border-line pt-2">
            <Row label={t.service}>{booking.service_name}</Row>
            <Row label={t.pay}>{formatPrice(booking.price)}</Row>
          </dl>
        </div>
      </section>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-slate">{label}</dt>
      <dd className="min-w-0 text-right font-medium wrap-anywhere">{children}</dd>
    </div>
  );
}
