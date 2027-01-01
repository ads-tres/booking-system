import { logout } from "@/app/(auth)/actions";
import { buttonStyles } from "@/components/ui";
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
    <div className="px-5 pt-6.5 pb-5">
      <h1 className="title-page">{t.title}</h1>
      <section className="mt-3.5 rounded-[14px] bg-mist p-4.5">
        <h2 className="text-[0.9375rem] leading-5.5 text-slate">{t.yourLink}</h2>
        <p className="mt-0.5 font-serif text-[1.4375rem] leading-7.5 font-semibold tracking-[-0.01em] wrap-anywhere">
          /b/{business.slug}
        </p>
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <CopyLink url={await getBookingUrl(business.slug)} className={buttonStyles.outline} />
          <a href={`/b/${business.slug}`} target="_blank" className={buttonStyles.outline}>
            {t.viewPage}
          </a>
        </div>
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
      <form action={logout} className="mt-3 text-center">
        <button type="submit" className="min-h-11 px-4 font-semibold hover:text-navy">
          {strings.auth.logout}
        </button>
      </form>
    </div>
  );
}
