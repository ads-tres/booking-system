import { expect, test } from "@playwright/test";
import { chooseTime, createShop, fillCustomer, logIn, openLater, openTimes, slot, sql } from "./helpers";

test("from signup to a booked, cancelled and freed time", async ({ page: owner, browser }) => {
  // The owner signs up and sets up the business.
  await owner.goto("/signup");
  await owner.getByLabel("Email").fill("new-owner@example.com");
  await owner.getByLabel("Password").fill("secret123");
  await owner.getByRole("button", { name: "Create account" }).click();
  await owner.getByLabel("Business name").fill("Selam Salon");
  await owner.getByRole("button", { name: "Create booking page" }).click();
  await expect(owner.getByText("your first day")).toBeVisible();

  await owner.getByRole("link", { name: "Add a service" }).click();
  await owner.getByLabel("Service name").fill("Haircut");
  await owner.getByLabel("Price in ETB").fill("200");
  await owner.getByRole("button", { name: "30 min", exact: true }).click();
  await owner.getByRole("button", { name: "Add service" }).click();
  await expect(owner.getByText("30 min, 200 ETB")).toBeVisible();

  await owner.getByRole("link", { name: "Hours", exact: true }).click();
  await owner.getByRole("button", { name: "Monday: Add a break" }).click();
  await owner.getByRole("button", { name: "Save hours" }).click();
  await expect(owner.getByRole("button", { name: "Saved" })).toBeVisible();

  // A customer books, without an account.
  const customer = await (await browser.newContext()).newPage();
  await openTimes(customer, "selam-salon", "Mon");
  await expect(slot(customer, "12:00")).toHaveCount(0); // the break
  await expect(slot(customer, "13:00")).toBeVisible();
  await expect(slot(customer, "9:00")).toContainText("3:00 local");
  await chooseTime(customer, "9:00");
  await fillCustomer(customer, "Sara Tesfaye", "0922334455");
  await customer.getByRole("button", { name: "Book 9:00" }).click();
  await expect(customer.getByRole("heading", { name: "You're booked" })).toBeVisible();
  await expect(customer.getByText("Selam Salon is expecting you, Sara.")).toBeVisible();
  await expect(customer.getByText("3:00 local").filter({ visible: true })).toBeVisible();

  // The owner sees it, and cancels it.
  await owner.getByRole("link", { name: "Today", exact: true }).click();
  await expect(owner.getByText("No bookings today.")).toBeVisible();
  await owner.getByRole("button", { name: "Coming days" }).click();
  const booking = owner.getByRole("listitem").filter({ hasText: "Sara Tesfaye" });
  await expect(booking).toContainText("9:00");
  await booking.getByRole("button", { name: /^Sara Tesfaye/ }).click();
  await expect(booking.getByText("0922334455")).toBeVisible();
  await booking.getByRole("button", { name: "Cancel" }).click();
  await expect(booking.getByText("Call Sara first")).toBeVisible();
  await booking.getByRole("button", { name: "Cancel it" }).click();
  await expect(booking.getByText("Cancelled")).toBeVisible();

  // The customer's page says so, and the time is free again.
  await customer.reload();
  await expect(customer.getByRole("heading", { name: "This booking was cancelled" })).toBeVisible();
  await openTimes(customer, "selam-salon", "Mon");
  await expect(slot(customer, "9:00")).toBeVisible();
});

test("a time taken by someone else is refused, and the form is kept", async ({ page, browser }) => {
  const shop = await createShop();
  await openTimes(page, shop.slug, "Tue");
  await chooseTime(page, "10:00");
  await fillCustomer(page, "Slow Customer", "0911000001");

  const other = await (await browser.newContext()).newPage();
  await openTimes(other, shop.slug, "Tue");
  await chooseTime(other, "10:00");
  await fillCustomer(other, "Fast Customer", "0911000002");
  await other.getByRole("button", { name: "Book 10:00" }).click();
  await expect(other.getByRole("heading", { name: "You're booked" })).toBeVisible();

  await page.getByRole("button", { name: "Book 10:00" }).click();
  await expect(page.getByText("that time was just taken")).toBeVisible();
  await expect(slot(page, "10:00")).toHaveCount(0);
  await chooseTime(page, "10:30");
  await expect(page.getByLabel("Your name")).toHaveValue("Slow Customer");
  await page.getByRole("button", { name: "Book 10:30" }).click();
  await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
});

test("a phone number can hold 3 upcoming bookings, but the owner can add more", async ({ page }) => {
  const shop = await createShop();
  for (const time of ["9:00", "9:30", "10:00", "10:30"]) {
    await openTimes(page, shop.slug, "Wed");
    await chooseTime(page, time);
    await fillCustomer(page, "Hana Bekele", "0933445566");
    await page.getByRole("button", { name: `Book ${time}` }).click();
    const last = time === "10:30";
    await expect(
      last ? page.getByText("already has 3 upcoming bookings") : page.getByRole("heading", { name: "You're booked" }),
    ).toBeVisible();
  }

  await logIn(page, shop);
  await page.getByRole("link", { name: "Add booking" }).click();
  await page.getByRole("button", { name: "Pick a time" }).click();
  await openLater(page);
  await chooseTime(page, "16:00");
  await page.getByLabel("Customer name").fill("Hana Bekele");
  await page.getByLabel("Customer phone").fill("+251 933 445 566");
  await page.getByRole("button", { name: "Add booking" }).click();
  await expect(page.getByText("Booking added: Hana Bekele")).toBeVisible();
});

test("the owner marks today's bookings and can undo it", async ({ page }) => {
  const shop = await createShop();
  // The first minutes of today in Addis Ababa: always today, whenever this test runs.
  await sql(
    `insert into bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at)
     select $1, $2, 'Dawit Alemu', '0944556677', start, start + interval '30 minutes'
     from (select date_trunc('day', now(), 'Africa/Addis_Ababa') as start) as today`,
    [shop.id, shop.serviceId],
  );
  await logIn(page, shop);
  const booking = page.getByRole("listitem").filter({ hasText: "Dawit Alemu" });
  const row = booking.getByRole("button", { name: /^Dawit Alemu/ });
  // Open by itself only while it is the next one, so close it first if it is.
  const open = async () => {
    if ((await row.getAttribute("aria-expanded")) === "false") await row.click();
  };
  await open();
  await booking.getByRole("button", { name: "No-show", exact: true }).click();
  await expect(row).toContainText("No-show");
  await open();
  await booking.getByRole("button", { name: "Undo" }).click();
  await expect(row).not.toContainText("No-show");
  await open();
  await booking.getByRole("button", { name: "Done", exact: true }).click();
  await expect(row).toContainText("Done");
});

test("the phone's back button returns to the times, and what was typed is kept", async ({ page }) => {
  const shop = await createShop();
  await openTimes(page, shop.slug, "Thu");
  await chooseTime(page, "11:00");
  await expect(page.getByRole("heading", { name: "Your details" })).toBeVisible();
  await expect(page.getByText("11:00 to 11:30")).toBeVisible();
  await fillCustomer(page, "Meron Tadesse", "0955667788");

  await page.goBack();
  await expect(page.getByRole("heading", { level: 2, name: /^Thu/ })).toBeVisible();
  await expect(slot(page, "11:00")).toHaveAttribute("aria-pressed", "true");
  await chooseTime(page, "14:30");
  await expect(page.getByLabel("Your name")).toHaveValue("Meron Tadesse");

  // The button in the corner does the same, also after a reload.
  await page.reload();
  await expect(page.getByText("14:30 to 15:00")).toBeVisible();
  await page.getByRole("button", { name: "Back to times" }).click();
  await expect(slot(page, "14:30")).toBeVisible();
  await page.getByRole("link", { name: "Back to services" }).click();
  await expect(page.getByRole("radio", { name: /^Haircut/ })).toBeVisible();
});

test("a booking can be added to the phone's calendar until it is cancelled", async ({ page, request }) => {
  const shop = await createShop();
  await openTimes(page, shop.slug, "Fri");
  await chooseTime(page, "15:00");
  await fillCustomer(page, "Hana Bekele", "0933445566");
  await page.getByRole("button", { name: "Book 15:00" }).click();

  const link = await page.getByRole("link", { name: "Add to calendar" }).getAttribute("href");
  const file = await request.get(link!);
  expect(file.headers()["content-type"]).toContain("text/calendar");
  expect(await file.text()).toMatch(/DTSTART:\d{8}T120000Z\r\nDTEND:\d{8}T123000Z\r\nSUMMARY:Haircut\\, Abebe Barber/);

  await sql("update bookings set status = 'cancelled' where business_id = $1", [shop.id]);
  expect((await request.get(link!)).status()).toBe(404);
  expect((await request.get(`/b/${shop.slug}/confirmed/not-an-id/calendar`)).status()).toBe(404);
});

test("a full day says so and leads to the next free one", async ({ page }) => {
  const shop = await createShop();
  await openTimes(page, shop.slug, "Wed");
  const url = new URL(page.url());
  const date = url.searchParams.get("date")!;
  await sql(
    `insert into bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at)
     values ($1, $2, 'Big Group', '0911000001', $3::timestamptz, $4::timestamptz)`,
    [shop.id, shop.serviceId, `${date}T09:00:00+03:00`, `${date}T18:00:00+03:00`],
  );
  await page.reload();
  await expect(page.getByRole("heading", { name: "No free times" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Wednesday .* no free times$/ })).toHaveAttribute("aria-current", "date");
  await page.getByRole("link", { name: "See the next free day" }).click();
  await expect(page.getByRole("heading", { level: 2, name: /^Thursday/ })).toBeVisible();
  await expect(slot(page, "9:00")).toBeVisible();
});

test("the example page works like a real one, but saves nothing", async ({ page }) => {
  const before = await sql("select count(*) from bookings");
  await page.goto("/");
  await page.getByRole("link", { name: "See an example page" }).click();
  await page.getByRole("radio", { name: /^Beard trim/ }).check();
  await page.getByRole("button", { name: "Pick a time" }).click();
  await openLater(page);
  await page.getByRole("link", { name: /^Tuesday/ }).first().click();
  await expect(page.getByRole("heading", { level: 2, name: /^Tuesday/ })).toBeVisible();
  await chooseTime(page, "11:00");
  await page.getByRole("button", { name: "Book 11:00" }).click();
  await expect(page.getByText("Enter a valid phone number")).toBeVisible();
  await fillCustomer(page, "Curious Owner", "0911000001");
  await page.getByRole("button", { name: "Book 11:00" }).click();
  await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
  expect(page.url()).not.toContain("Curious");
  expect(await sql("select count(*) from bookings")).toEqual(before);
});
