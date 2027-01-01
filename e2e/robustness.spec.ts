import { expect, test, type Page } from "@playwright/test";
import { chooseTime, createShop, fillCustomer, logIn, openTimes, setMode, sql } from "./helpers";

test.afterEach(() => setMode({}));

const OWNER_PAGES = [
  "/dashboard",
  "/dashboard/bookings/new",
  "/dashboard/services",
  "/dashboard/services/new",
  "/dashboard/hours",
  "/dashboard/settings",
];

async function expectFits(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Compared with the screen, not the window: a page that is too wide zooms out on a phone.
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, `${path} is wider than the screen`).toBeLessThanOrEqual(360);
}

test("every page fits a 360px phone, even with very long names", async ({ page }) => {
  const long = "Wolde-Gebriel".repeat(6);
  const shop = await createShop(long);
  await sql("update businesses set address = $1 where id = $2", ["Bole".repeat(50), shop.id]);
  await sql("update services set name = $1, price = 1000000 where id = $2", [long, shop.serviceId]);
  const [booking] = await sql<{ id: string }>(
    `insert into bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at)
     values ($1, $2, $3, '+251 911 234 567 890', now() + interval '1 day', now() + interval '25 hours')
     returning id`,
    [shop.id, shop.serviceId, long],
  );

  // Seven days from now at 10:00 in Addis Ababa: the step with name and phone.
  const at = new Date(Date.now() + 7 * 86_400_000).toISOString().replace(/T.*/, "T07:00:00.000Z");
  const details = `service=${shop.serviceId}&date=${at.slice(0, 10)}&at=${at}`;

  for (const path of [
    "/",
    "/example",
    "/example?service=00000000-0000-4000-8000-000000000001",
    `/example/booked?service=00000000-0000-4000-8000-000000000001&at=${at}`,
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/reset-password?token_hash=0123456789abcdef",
    "/no-such-page",
    `/b/${shop.slug}`,
    `/b/${shop.slug}?service=${shop.serviceId}`,
    `/b/${shop.slug}?${details}`,
    `/b/${shop.slug}/confirmed/${booking.id}`,
    "/b/no-such-shop",
  ]) {
    await expectFits(page, path);
  }
  await logIn(page, shop);
  for (const path of [
    ...OWNER_PAGES,
    `/dashboard/services/${shop.serviceId}`,
    `/dashboard/bookings/new?service=${shop.serviceId}`,
    `/dashboard/bookings/new?${details}`,
  ]) {
    await expectFits(page, path);
  }
});

test("an outage shows an error with a way to try again, and logs nobody out", async ({ page }) => {
  const shop = await createShop();
  await logIn(page, shop);
  for (const path of [...OWNER_PAGES, `/dashboard/services/${shop.serviceId}`, `/b/${shop.slug}`]) {
    await setMode({ down: true });
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await expect(page).toHaveURL(path);
    await setMode({});
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

for (const when of ["after the page settled", "right after the page opened"]) {
  test(`on a slow connection a tap gets a response at once, ${when}`, async ({ page }) => {
    const shop = await createShop();
    await logIn(page, shop);
    const settled = when === "after the page settled";
    if (settled) await page.waitForLoadState("networkidle");
    await setMode({ delay: 1500 });
    await page.getByRole("link", { name: "Services", exact: true }).click();
    // The loading screen, or the dimmed tab when that screen has not been fetched yet.
    const loading = page.locator("main [aria-busy=true]");
    const response = settled ? loading : loading.or(page.locator("nav .animate-pulse")).first();
    await expect(response).toBeVisible({ timeout: 1000 });
    await expect(page.getByRole("heading", { name: "Services" })).toBeVisible({ timeout: 15_000 });
  });
}

test("losing the internet while booking keeps the form, and trying again works", async ({ page, context }) => {
  const shop = await createShop();
  await openTimes(page, shop.slug, "Thu");
  await chooseTime(page, "11:00");
  await fillCustomer(page, "Meron Tadesse", "0955667788");

  await context.setOffline(true);
  await page.getByRole("button", { name: "Book 11:00" }).click();
  await expect(page.getByText("Could not connect.")).toBeVisible();
  await expect(page.getByLabel("Your name")).toHaveValue("Meron Tadesse");

  await context.setOffline(false);
  await page.getByRole("button", { name: "Book 11:00" }).click();
  await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
});

test("logging in works when tapped before the page has finished loading", async ({ page }) => {
  const shop = await createShop();
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/login?next=/dashboard/hours", { waitUntil: "commit" });
  await page.getByLabel("Email").fill(shop.email);
  await page.getByLabel("Password").fill("secret123");
  await page.getByRole("button", { name: "Log in" }).click({ noWaitAfter: true });
  await expect(page.getByRole("heading", { name: "Hours" })).toBeVisible({ timeout: 15_000 });
});

test("other websites cannot show our pages in a frame", async ({ request }) => {
  for (const path of ["/", "/login", "/b/no-such-shop"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});

test("an expired confirmation link is explained on the login page", async ({ page }) => {
  await page.goto("/login?error=link");
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
});

test("losing the internet never loses what an owner typed", async ({ page, context }) => {
  // Presses the button without internet, checks the form, then presses it again online.
  async function pressTwice(button: string, whileOffline: () => Promise<void>, beforeRetry?: () => Promise<void>) {
    await context.setOffline(true);
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByText("Could not connect.").filter({ visible: true })).toBeVisible();
    await whileOffline();
    await context.setOffline(false);
    await beforeRetry?.();
    await page.getByRole("button", { name: button }).click();
  }
  // Next.js keeps earlier pages hidden in the document, and some have the same fields.
  const field = (label: string) => page.getByLabel(label).filter({ visible: true });
  const kept = (label: string, value: string) => expect(field(label)).toHaveValue(value);

  await page.goto("/signup");
  await page.getByLabel("Email").fill("offline@example.com");
  const password = () => page.getByLabel("Password").fill("secret123");
  await password();
  await pressTwice("Create account", () => kept("Email", "offline@example.com"), password);

  await page.getByLabel("Business name").fill("Offline Tutor");
  await page.getByLabel("Phone").fill("0911223344");
  await pressTwice("Create booking page", async () => {
    await kept("Business name", "Offline Tutor");
    await kept("Phone", "0911223344");
  });
  await page.getByRole("link", { name: "Add a service" }).click();
  await page.getByLabel("Service name").fill("Maths lesson");
  await page.getByLabel("Price in ETB").fill("300");
  await page.getByRole("button", { name: "Another length" }).click();
  await page.getByLabel("Minutes").fill("75");
  await pressTwice("Add service", async () => {
    await kept("Service name", "Maths lesson");
    await kept("Price in ETB", "300");
    await kept("Minutes", "75");
  });
  await expect(page.getByText("1 h 15 min, 300 ETB")).toBeVisible();

  await page.getByRole("link", { name: "Hours", exact: true }).click();
  await page.getByRole("button", { name: "Monday: Add a break" }).click();
  await pressTwice("Save hours", async () => {
    await expect(page.getByRole("button", { name: "Monday: Add a break" })).toHaveCount(0);
    await kept("Monday opens at", "09:00");
    await kept("Saturday closes at", "18:00");
  });
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

  await page.getByRole("link", { name: "My shop", exact: true }).click();
  await field("Address").fill("Bole, near Edna Mall");
  await pressTwice("Save changes", () => kept("Address", "Bole, near Edna Mall"));
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
});
