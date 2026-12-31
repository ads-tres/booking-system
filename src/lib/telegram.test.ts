import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isFromTelegram, openChat, prepareBot, readStart, sealChat, sendMessage, startLink, telegramReady } from "@/lib/telegram";

const SHOP = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const TOKEN = "33333333-3333-4333-8333-333333333333";
const CHAT = 5_123_456_789; // newer Telegram ids no longer fit in 32 bits

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:abc");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "qetero.test");
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the owner's chat", () => {
  it("can be read back, but only for the same business", () => {
    const sealed = sealChat(CHAT, SHOP);
    expect(openChat(sealed, SHOP)).toBe(CHAT);
    expect(openChat(sealed, OTHER)).toBeNull();
  });

  it("does not show the chat, and fits in the database", () => {
    const sealed = sealChat(CHAT, SHOP);
    expect(Buffer.from(sealed, "base64url").toString("latin1")).not.toContain(String(CHAT));
    expect(sealed.length).toBeLessThanOrEqual(200);
  });

  it("is not connected when missing, damaged, or made with another bot", () => {
    const sealed = sealChat(CHAT, SHOP);
    expect(openChat(null, SHOP)).toBeNull();
    expect(openChat("", SHOP)).toBeNull();
    expect(openChat("abc", SHOP)).toBeNull();
    expect(openChat(sealed.slice(0, -2) + "AA", SHOP)).toBeNull();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "456:def");
    expect(openChat(sealed, SHOP)).toBeNull();
  });
});

describe("the connect link", () => {
  it("fits Telegram's limit of 64 characters and can be read back", () => {
    const link = new URL(startLink("qetero_bot", SHOP, TOKEN));
    const start = link.searchParams.get("start")!;
    expect(link.origin + link.pathname).toBe("https://t.me/qetero_bot");
    expect(start).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(readStart(`/start ${start}`)).toEqual({ businessId: SHOP, token: TOKEN });
  });

  it("ignores anything else people write", () => {
    for (const text of ["", "hello", "/start", "/start abc", `/start ${"a".repeat(65)}`, `/stop ${"a".repeat(64)}`]) {
      expect(readStart(text)).toBeNull();
    }
  });
});

describe("isFromTelegram", () => {
  it("only accepts the secret given to Telegram", async () => {
    fetchMock.mockImplementation(async () => reply(200, { ok: true, result: { username: "qetero_bot" } }));
    expect(await prepareBot()).toBe("qetero_bot");
    const setWebhook = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/setWebhook"))!;
    const body = JSON.parse(setWebhook[1]!.body as string);
    expect(body.url).toBe("https://qetero.test/api/telegram");
    expect(body.secret_token).toMatch(/^[A-Za-z0-9_-]{1,256}$/);

    expect(isFromTelegram(body.secret_token)).toBe(true);
    expect(isFromTelegram(null)).toBe(false);
    expect(isFromTelegram("")).toBe(false);
    expect(isFromTelegram("x".repeat(body.secret_token.length))).toBe(false);
  });
});

describe("talking to Telegram", () => {
  it("tries once more after a short failure", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValueOnce(reply(200, { ok: true, result: {} }));
    expect(await sendMessage(CHAT, "Hi")).toBe("sent");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gives up after two failures, and at once when blocked", async () => {
    fetchMock.mockImplementation(async () => reply(500, { ok: false }));
    expect(await sendMessage(CHAT, "Hi")).toBe("failed");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fetchMock.mockReset().mockImplementation(async () => reply(403, { ok: false, description: "blocked" }));
    expect(await sendMessage(CHAT, "Hi")).toBe("gone");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("never writes the bot's token to the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockRejectedValue(new TypeError("could not reach https://api.telegram.org/bot123:abc/getMe"));
    expect(await prepareBot()).toBeNull();
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("123:abc");
  });

  it("is off without a token, and can't connect without a public address", async () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", undefined);
    expect(await prepareBot()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.stubEnv("TELEGRAM_BOT_TOKEN", " ");
    expect(telegramReady()).toBe(false);
  });
});
