import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Booked } from "@/components/booking/booked";
import { Icon } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { buttonStyles } from "@/components/ui";
import { getConfirmation, getHoursOn } from "@/lib/public-booking";
import { strings } from "@/lib/strings";
import { todayIn } from "@/lib/time";

const t = strings.confirmation;

// Anyone with the link can see the booking, so keep it out of search engines.
export const metadata: Metadata = {
  title: t.metaTitle,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ConfirmationPage({ params }: PageProps<"/b/[slug]/confirmed/[bookingId]">) {
  const { slug, bookingId } = await params;
  const booking = await getConfirmation(bookingId);
  if (!booking) notFound();

  const date = todayIn(booking.timezone, new Date(booking.start_at));
  const hours = await getHoursOn(slug, booking.business_name, date);
  const isConfirmed = booking.status === "confirmed";

  return (
    <Booked booking={booking} hours={hours}>
      {isConfirmed && <p className="mx-2 my-3.5 text-center text-[0.9375rem] leading-5.5 text-balance text-slate">{t.keep}</p>}
      <div className="mt-auto flex flex-col gap-1 pt-2">
        {isConfirmed && (
          // Not a <Link>: the phone opens this file with its own calendar.
          <a href={`/b/${encodeURIComponent(slug)}/confirmed/${bookingId}/calendar`} className={buttonStyles.primary}>
            {t.calendar}
          </a>
        )}
        {isConfirmed && booking.business_phone && (
          <a href={`tel:${booking.business_phone.replaceAll(" ", "")}`} className={`${buttonStyles.link} justify-center gap-2`}>
            <Icon name="phone" />
            {t.change}
          </a>
        )}
        <Link
          href={`/b/${encodeURIComponent(slug)}`}
          prefetch={false}
          className={`relative ${isConfirmed ? `${buttonStyles.link} justify-center rounded-xl` : buttonStyles.primary}`}
        >
          {t.another}
          <LinkPending />
        </Link>
      </div>
    </Booked>
  );
}
