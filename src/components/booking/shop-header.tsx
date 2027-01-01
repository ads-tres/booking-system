import type { StaticImageData } from "next/image";
import barber from "@/images/shop-barber.svg";
import clinic from "@/images/shop-clinic.svg";
import salon from "@/images/shop-salon.svg";
import tutor from "@/images/shop-tutor.svg";
import street from "@/images/street.svg";
import card from "@/images/tero-card.webp";
import comb from "@/images/tero-comb.webp";
import flower from "@/images/tero-flower.webp";
import pencil from "@/images/tero-pencil.webp";
import { Icon } from "@/components/icons";
import { Picture } from "@/components/picture";
import { roundButton } from "@/components/ui";
import { formatMinute } from "@/lib/format";
import type { PublicBusiness } from "@/lib/public-booking";
import { shopKind, type ShopKind } from "@/lib/shop-kind";
import type { OpenHours } from "@/lib/slots";
import { strings } from "@/lib/strings";
import { dayRange, formatEthiopianTime, minuteOfDay } from "@/lib/time";

const t = strings.booking;

// Tero, the hoopoe, carries something from the trade.
const DRAWINGS: Record<ShopKind, { shop: StaticImageData; tero: StaticImageData }> = {
  barber: { shop: barber, tero: comb },
  salon: { shop: salon, tero: flower },
  tutor: { shop: tutor, tero: pencil },
  clinic: { shop: clinic, tero: card },
  other: { shop: street, tero: card },
};

type Props = {
  business: PublicBusiness;
  services: string[];
  today: { date: string; hours: OpenHours | null } | null;
};

export function ShopHeader({ business, services, today }: Props) {
  const { shop, tero } = DRAWINGS[shopKind(business.name, services)];
  return (
    <header>
      <div className="relative">
        <Picture src={shop} preload className="aspect-[360/186] w-full object-cover object-[50%_43%]" />
        <Picture src={tero} preload className="absolute bottom-px left-[-2%] h-[61%] w-auto" />
      </div>
      <div className="flex items-start justify-between gap-3 px-5 pt-4.5">
        <div className="min-w-0">
          <h1 className="font-serif text-[1.625rem] leading-8 font-semibold tracking-[-0.01em] wrap-anywhere">
            {business.name}
          </h1>
          <p className="mt-1 text-[0.9375rem] leading-5.5 text-slate">
            {business.address && <span className="block wrap-anywhere">{business.address}</span>}
            {today && openText(today, business.timezone)}
          </p>
        </div>
        {business.phone && (
          <a href={`tel:${business.phone.replaceAll(" ", "")}`} aria-label={t.call(business.name)} className={`${roundButton} size-12 text-navy`}>
            <Icon name="phone" className="size-5.5" />
          </a>
        )}
      </div>
    </header>
  );
}

function openText({ date, hours }: NonNullable<Props["today"]>, timezone: string): string {
  if (!hours) return t.closedToday;
  if (minuteOfDay(new Date(), timezone) >= hours.close) return t.closedNow;
  const closes = new Date(dayRange(date, timezone).start.getTime() + hours.close * 60_000);
  const local = formatEthiopianTime(closes, timezone);
  const time = formatMinute(hours.close);
  return t.openUntil(local ? strings.common.bothClocks(time, local) : time);
}
