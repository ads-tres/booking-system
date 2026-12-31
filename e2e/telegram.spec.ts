import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { botCalls, createShop, fillCustomer, logIn, openTimes, resetBot, slot, type Shop } from "./helpers";

const OWNER_CHAT = 5_123_456_789;

test.beforeEach(() => resetBot());

// Taps "Connect Telegram" and returns what the link would make the bot receive.
async function tapConnect(page: Page): Promise<string> {
  // Like a phone with Telegram installed: the app opens and this page stays as it is.
  await page.route("https://t.me/**", (route) => route.fulfill({ status: 204 }));
  const opened = page.waitForRequest("https://t.me/**");
  await page.getByRole("button", { name: "Connect Telegram" }).click();
  const link = new URL((await opened).url());
  expect(link.pathname).toBe("/qetero_test_bot");
  return `/start ${link.searchParams.get("start")}`;
}

// What Telegram sends to the site when someone writes to the bot.
async function writeToBot(request: APIRequestContext, text: string, { type = "private", secret = "" } = {}) {
  const webhook = (await botCalls()).findLast((call) => call.method === "setWebhook");
  expect(webhook?.url).toBe("https://qetero.test/api/telegram");
  return request.post("/api/telegram", {
    headers: { "x-telegram-bot-api-secret-token": secret || webhook!.secret_token! },
    data: { update_id: 1, message: { message_id: 1, text, chat: { id: OWNER_CHAT, type } } },
  });
}

async function openSettings(page: Page) {
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "New bookings on Telegram" })).toBeVisible();
}

const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

async function connect(page: Page, request: APIRequestContext, shop: Shop) {
  await logIn(page, shop);
  await openSettings(page);
  const start = await tapConnect(page);
  const answer = await (await writeToBot(request, start)).json();
  expect(answer).toMatchObject({ method: "sendMessage", chat_id: OWNER_CHAT });
  expect(answer.text).toContain(`Connected. You will get a message here as soon as a customer books at ${shop.name}.`);
  await comeBack(page);
  await expect(page.getByText("On", { exact: true })).toBeVisible();
  return start;
}

async function book(page: Page, shop: Shop, time: string, name: string) {
  await openTimes(page, shop.slug, "Fri");
  await slot(page, time).click();
  await fillCustomer(page, name, "0922334455");
  await page.getByRole("button", { name: "Book now" }).click();
  await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
}

const alerts = async () => (await botCalls()).filter((call) => call.method === "sendMessage");

test("the owner connects Telegram and hears about customers' bookings", async ({ page, browser, request }) => {
  const shop = await createShop("Selam Salon");
  await connect(page, request, shop);

  await page.getByRole("button", { name: "Send a test message" }).click();
  await expect(page.getByText("Sent. Check Telegram.")).toBeVisible();
  await resetBot();

  const customer = await (await browser.newContext()).newPage();
  await book(customer, shop, "9:00 AM", "Sara Tesfaye");
  await expect.poll(async () => (await alerts()).length).toBe(1);
  const [alert] = await alerts();
  expect(alert.chat_id).toBe(OWNER_CHAT);
  expect(alert.text).toMatch(/^New booking\n\nSara Tesfaye, 0922334455\nHaircut\nFri, \d+ \w+ \d{4}\n9:00 AM \(3:00 local\)$/);

  // No alert for a booking the owner adds, or after turning alerts off.
  await page.goto(`/dashboard/bookings/new?service=${shop.serviceId}`);
  await page.getByRole("link", { name: "Later" }).click();
  await expect(page.getByRole("link", { name: "Earlier" })).toBeVisible();
  await slot(page, "4:00 PM").click();
  await page.getByLabel("Customer name").fill("Phone Customer");
  await page.getByLabel("Customer phone").fill("0911000009");
  await page.getByRole("button", { name: "Add booking" }).click();
  await expect(page.getByText("Booking added: Phone Customer")).toBeVisible();

  await openSettings(page);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Turn off" }).click();
  await expect(page.getByRole("button", { name: "Connect Telegram" })).toBeVisible();
  await book(customer, shop, "11:00 AM", "Hana Bekele");
  await customer.waitForTimeout(1000);
  expect(await alerts()).toHaveLength(1);
});

test("a blocked bot never stops a booking, and Settings shows alerts are off", async ({ page, browser, request }) => {
  const shop = await createShop();
  await connect(page, request, shop);
  await resetBot({ blocked: true });

  const customer = await (await browser.newContext()).newPage();
  await book(customer, shop, "9:00 AM", "Sara Tesfaye");
  await expect.poll(async () => (await alerts()).length).toBe(1);

  await page.getByRole("button", { name: "Send a test message" }).click();
  await expect(page.getByText("Telegram could not deliver the message, so alerts are off.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect Telegram" })).toBeEnabled();
});

test("only Telegram can connect a chat, only in private, and a link works once", async ({ page, request }) => {
  const shop = await createShop();
  await logIn(page, shop);
  await openSettings(page);
  const start = await tapConnect(page);
  // The page is not stuck while Telegram is open.
  await expect(page.getByRole("button", { name: "Connect Telegram" })).toBeEnabled();

  expect((await writeToBot(request, start, { secret: "wrong" })).status()).toBe(401);
  expect((await request.post("/api/telegram", { data: {} })).status()).toBe(401);
  const group = await writeToBot(request, start, { type: "group" });
  expect([group.status(), await group.text()]).toEqual([200, ""]);
  expect((await (await writeToBot(request, "hello")).json()).text).toContain("tap Connect Telegram");

  expect((await (await writeToBot(request, start)).json()).text).toContain("Connected.");
  expect((await (await writeToBot(request, start)).json()).text).toContain("already used");
});
