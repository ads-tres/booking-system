import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { STUB_PORT } from "../playwright.config";

const STUB = `http://localhost:${STUB_PORT}`;
const PASSWORD = "secret123";

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(STUB + path, {
    method: "POST",
    headers: { authorization: "Bearer test-anon-key" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${path}: ${data.message}`);
  return data as T;
}

// Reads or changes the test database directly, for example to imitate another customer.
export const sql = <T = Record<string, unknown>>(query: string, values: unknown[] = []) =>
  post<T[]>("/test/sql", { sql: query, values });

// Imitates an outage or a slow connection to Supabase. `{}` is back to normal.
export const setMode = (mode: { down?: boolean; delay?: number; noEmail?: boolean }) => post("/test/mode", mode);

export type Mail = { email: string; redirect_to: string; token_hash: string; code: string };

// The password reset emails sent to one address.
export const mailsTo = async (email: string) =>
  (await post<Mail[]>("/test/mails", {})).filter((mail) => mail.email === email);

export type BotCall = { method: string; text?: string; chat_id?: number; secret_token?: string; url?: string };

// What the app asked the Telegram bot to do since the last reset.
export const botCalls = () => post<BotCall[]>("/test/telegram", {});
export const resetBot = (state: { blocked?: boolean } = {}) => post("/test/telegram", { calls: [], ...state });

export type Shop = { id: string; slug: string; name: string; email: string; serviceId: string };

// A business that is open 9:00-18:00 every day and offers one 30-minute service.
export async function createShop(name = "Abebe Barber"): Promise<Shop> {
  const slug = `shop-${randomUUID().slice(0, 8)}`;
  const email = `${slug}@example.com`;
  const { user } = await post<{ user: { id: string } }>("/auth/v1/signup", { email, password: PASSWORD });
  const [{ id }] = await sql<{ id: string }>(
    "insert into businesses (owner_id, name, slug, phone) values ($1, $2, $3, '0911 234 567') returning id",
    [user.id, name, slug],
  );
  const [{ id: serviceId }] = await sql<{ id: string }>(
    `insert into services (business_id, name, price, duration_minutes)
     values ($1, 'Haircut', 200, 30) returning id`,
    [id],
  );
  await sql(
    `insert into working_hours (business_id, day_of_week, open_time, close_time)
     select $1, day, '09:00', '18:00' from generate_series(0, 6) as day`,
    [id],
  );
  return { id, slug, name, email, serviceId };
}

export async function tryLogIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}

export async function logIn(page: Page, shop: Shop) {
  await tryLogIn(page, shop.email);
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
}

// From the first two weeks to the next two.
export async function openLater(page: Page) {
  await page.getByRole("link", { name: "Later" }).click();
  await expect(page.getByRole("link", { name: "Earlier" })).toBeVisible();
}

// Opens the booking page two weeks ahead, where every time is still in the future,
// and shows the free times of the first given weekday.
export async function openTimes(page: Page, slug: string, weekday: string) {
  await page.goto(`/b/${slug}`);
  await page.getByRole("radio", { name: /^Haircut/ }).check();
  await page.getByRole("button", { name: "Pick a time" }).click();
  await openLater(page);
  await page.getByRole("link", { name: new RegExp(`^${weekday}`) }).first().click();
  await expect(page.getByRole("heading", { level: 2, name: new RegExp(`^${weekday}`) })).toBeVisible();
}

// "9:00" also has the Ethiopian time inside the button, so match the start only.
export const slot = (page: Page, time: string) => page.getByRole("button", { name: new RegExp(`^${time}`) });

// Taps a time and goes on to the name and phone.
export async function chooseTime(page: Page, time: string) {
  await slot(page, time).click();
  await page.getByRole("button", { name: `Continue with ${time}` }).click();
}

export async function fillCustomer(page: Page, name: string, phone: string) {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Phone number").fill(phone);
}
