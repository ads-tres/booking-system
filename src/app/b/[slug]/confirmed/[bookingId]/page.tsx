import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { formatDate, formatPrice } from "@/lib/format";
import { getConfirmation } from "@/lib/public-booking";
import { strings } from "@/lib/strings";
import { formatEthiopianTime, formatTime, todayIn } from "@/lib/time";

const t = strings.confirmation;

// Anyone with the link can see the booking, so keep it out of search engines.
export const metadata: Metadata = {
  title: t.metaTitle,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const TITLES = {
  confirmed: t.title,
  cancelled: t.cancelledTitle,
  completed: t.pastTitle,
  no_show: t.pastTitle,
};

export default async function ConfirmationPage({ params }: PageProps<"/b/[slug]/confirmed/[bookingId]">) {
  const { slug, bookingId } = await params;
  const booking = await getConfirmation(bookingId);
  if (!booking) notFound();

  const start = new Date(booking.start_at);
  const localTime = formatEthiopianTime(start, booking.timezone);
  const isConfirmed = booking.status === "confirmed";

  return (
    <div className="space-y-6">
      <header>
        <p className="font-medium break-words text-brand-700">{booking.business_name}</p>
        <h1 className="text-2xl font-bold text-neutral-900">{TITLES[booking.status]}</h1>
        {isConfirmed && (
          <p className="mt-1 break-words text-neutral-600">{t.greeting(booking.customer_name)}</p>
        )}
      </header>

      <dl className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200 px-4">
        <Row label={t.service}>{booking.service_name}</Row>
        <Row label={t.date}>{formatDate(todayIn(booking.timezone, start))}</Row>
        <Row label={t.time}>
          {formatTime(start, booking.timezone)}
          {localTime && (
            <span className="font-normal text-neutral-600"> ({strings.booking.localTime(localTime)})</span>
          )}
        </Row>
        <Row label={t.price}>{formatPrice(booking.price)}</Row>
        {booking.business_address && <Row label={t.place}>{booking.business_address}</Row>}
      </dl>

      {isConfirmed && (
        <div className="space-y-2 text-neutral-700">
          <p>{t.keep}</p>
          {booking.business_phone && (
            <p>
              {t.change}{" "}
              <a
                href={`tel:${booking.business_phone.replaceAll(" ", "")}`}
                className="inline-block py-2 font-semibold whitespace-nowrap text-brand-700"
              >
                {booking.business_phone}
              </a>
            </p>
          )}
        </div>
      )}

      <Link
        href={`/b/${encodeURIComponent(slug)}`}
        prefetch={false}
        className="block rounded-xl border border-neutral-300 px-5 py-3 text-center font-semibold text-neutral-800 hover:bg-neutral-50"
      >
        {t.another}
      </Link>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-3">
      <dt className="text-neutral-600">{label}</dt>
      <dd className="min-w-0 text-right font-semibold break-words text-neutral-900">{children}</dd>
    </div>
  );
}
