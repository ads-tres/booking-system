"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { requireBusiness } from "@/lib/owner";
import { strings } from "@/lib/strings";
import { openChat, prepareBot, sendMessage, startLink, telegramReady } from "@/lib/telegram";

export type TelegramState = { ok?: string; error?: string; open?: string };

const t = strings.alerts;
const generic = strings.auth.errors.generic;
const LINK_MINUTES = 60;

// Returns the link that opens the bot and connects this business, once. Not a redirect:
// phones open the Telegram app and leave this page as it is, waiting for ever.
export async function connectTelegram(): Promise<TelegramState> {
  const { supabase, business } = await requireBusiness();
  const username = telegramReady() ? await prepareBot() : null;
  if (!username) return { error: t.unavailable };

  const token = randomUUID();
  const { error } = await supabase.from("telegram_links").upsert(
    {
      business_id: business.id,
      token,
      token_expires_at: new Date(Date.now() + LINK_MINUTES * 60_000).toISOString(),
    },
    { onConflict: "business_id" },
  );
  if (error) return { error: generic };
  return { open: startLink(username, business.id, token) };
}

export async function sendTestAlert(): Promise<TelegramState> {
  const { supabase, business } = await requireBusiness();
  const { data, error } = await supabase
    .from("telegram_links")
    .select("chat")
    .eq("business_id", business.id)
    .maybeSingle<{ chat: string | null }>();
  if (error) return { error: generic };

  const chat = telegramReady() ? openChat(data?.chat ?? null, business.id) : null;
  const sent = chat === null ? "gone" : await sendMessage(chat, t.test(business.name));
  if (sent === "sent") return { ok: t.testSent };
  if (sent === "failed") return { error: t.unavailable };

  // The owner blocked the bot. Show that they are no longer connected.
  await supabase.from("telegram_links").delete().eq("business_id", business.id);
  refresh();
  return { error: t.gone };
}

export async function disconnectTelegram(): Promise<TelegramState> {
  const { supabase, business } = await requireBusiness();
  const { error } = await supabase.from("telegram_links").delete().eq("business_id", business.id);
  if (error) return { error: generic };
  refresh();
  return {};
}
