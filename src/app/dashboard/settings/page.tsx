import { getBookingUrl, getHost } from "@/lib/booking-url";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { openChat, telegramReady } from "@/lib/telegram";
import { CopyLink } from "../copy-link";
import { SettingsForm } from "./settings-form";
import { TelegramAlerts } from "./telegram-alerts";

const t = strings.settings;

export const metadata = { title: t.title };

export default async function SettingsPage() {
  const { supabase, business } = await requireBusiness();
  const telegram = telegramReady()
    ? await supabase
        .from("telegram_links")
        .select("chat")
        .eq("business_id", business.id)
        .maybeSingle<{ chat: string | null }>()
    : null;
  if (telegram?.error) throw new Error(`Could not load Telegram link: ${telegram.error.message}`);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{t.title}</h1>
        <p className="mt-1 text-sm text-neutral-600">{strings.onboarding.subtitle}</p>
      </div>
      <section>
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">{strings.dashboard.yourLink}</h2>
        <CopyLink url={await getBookingUrl(business.slug)} />
        <a
          href={`/b/${business.slug}`}
          target="_blank"
          className="mt-1 inline-block py-2 text-sm font-semibold text-brand-700"
        >
          {t.viewPage}
        </a>
      </section>
      {telegram && <TelegramAlerts connected={openChat(telegram.data?.chat ?? null, business.id) !== null} />}
      <SettingsForm
        host={await getHost()}
        initial={{
          name: business.name,
          slug: business.slug,
          phone: business.phone ?? "",
          address: business.address ?? "",
        }}
      />
    </div>
  );
}
