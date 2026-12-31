import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Everything about the Telegram bot. The only setting is TELEGRAM_BOT_TOKEN; without it
// alerts are off and hidden. The secrets below are made from that token, so a new token
// means owners connect again (Settings then shows "not connected").

const botToken = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || undefined;

export const telegramReady = () => botToken() !== undefined;

function secretFor(purpose: string): Buffer {
  const token = botToken();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  return createHmac("sha256", token).update(`qetero:${purpose}`).digest();
}

// ---------------------------------------------------------------------------
// The owner's chat, encrypted
// ---------------------------------------------------------------------------

// Only readable by this app, and only for the business it was made for: a copy in
// another business's row does not open.
export function sealChat(chatId: number, businessId: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretFor("chat"), iv).setAAD(Buffer.from(businessId));
  const data = Buffer.concat([cipher.update(String(chatId)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

export function openChat(sealed: string | null, businessId: string): number | null {
  if (!sealed) return null;
  try {
    const bytes = Buffer.from(sealed, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", secretFor("chat"), bytes.subarray(0, 12), {
      authTagLength: 16,
    })
      .setAAD(Buffer.from(businessId))
      .setAuthTag(bytes.subarray(12, 28));
    return Number(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// The link an owner opens to connect
// ---------------------------------------------------------------------------

const hex = (uuid: string) => uuid.replaceAll("-", "");
const uuid = (value: string) => value.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");

// Telegram allows 64 characters after "start=": exactly two ids without dashes.
export const startLink = (username: string, businessId: string, token: string) =>
  `https://t.me/${username}?start=${hex(businessId)}${hex(token)}`;

// What the bot receives once the owner taps Start: "/start <the 64 characters>".
export function readStart(text: string): { businessId: string; token: string } | null {
  const match = /^\/start ([0-9a-f]{32})([0-9a-f]{32})$/.exec(text.trim());
  return match && { businessId: uuid(match[1]), token: uuid(match[2]) };
}

// ---------------------------------------------------------------------------
// Talking to Telegram
// ---------------------------------------------------------------------------

type Result<T> = { ok: true; result: T } | { ok: false; status: number };

// Never throws. The address holds the token, so only the method and the reason are logged.
async function call<T>(method: string, body: object = {}): Promise<Result<T>> {
  const api = process.env.TELEGRAM_API_URL ?? "https://api.telegram.org";
  try {
    const response = await fetch(`${api}/bot${botToken()}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    const data = await response.json();
    if (data.ok) return { ok: true, result: data.result as T };
    console.error(`Telegram ${method}: ${response.status} ${data.description}`);
    return { ok: false, status: response.status };
  } catch (error) {
    console.error(`Telegram ${method}: ${error instanceof Error ? error.name : "failed"}`);
    return { ok: false, status: 0 };
  }
}

// "gone": the owner blocked the bot or deleted the chat, so trying again won't help.
export async function sendMessage(chatId: number, text: string): Promise<"sent" | "gone" | "failed"> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const sent = await call("sendMessage", { chat_id: chatId, text });
    if (sent.ok) return "sent";
    if (sent.status === 400 || sent.status === 403) return "gone";
  }
  return "failed";
}

// Makes sure Telegram sends "Start" messages to this site, and returns the bot's name.
// Repeating it is harmless, so there is no separate setup step.
export async function prepareBot(): Promise<string | null> {
  // Vercel sets this to the real address, also on preview copies of the site. Not taken
  // from the request: a faked address would receive the secret below.
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!host) {
    console.error("Telegram: VERCEL_PROJECT_PRODUCTION_URL is not set, so Telegram can't reach this site");
    return null;
  }
  const [bot, webhook] = await Promise.all([
    call<{ username: string }>("getMe"),
    call("setWebhook", {
      url: `https://${host}/api/telegram`,
      secret_token: secretFor("webhook").toString("hex"),
      allowed_updates: ["message"],
    }),
  ]);
  return bot.ok && webhook.ok ? bot.result.username : null;
}

// Telegram repeats the secret in every message it sends us; nobody else knows it.
export function isFromTelegram(header: string | null): boolean {
  const expected = Buffer.from(secretFor("webhook").toString("hex"));
  const actual = Buffer.from(header ?? "");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
