import { expect, test } from "@playwright/test";
import { createShop, fillCustomer, logIn, openTimes, slot, sql } from "./helpers";

test("from signup to a booked, cancelled and freed time", async ({ page: owner, browser }) => {
  // The owner signs up and sets up the business.
  await owner.goto("/signup");
  await owner.getByLabel("Email").fill("new-owner@example.com");
  await owner.getByLabel("Password").fill("secret123");
  await owner.getByRole("button", { name: "Create account" }).click();
  await owner.getByLabel("Business name").fill("Selam Salon");
  await owner.getByRole("button", { name: "Create booking page" }).click();
  await expect(owner.getByText("No bookings today.")).toBeVisible();

  await owner.getByRole("link", { name: "Services", exact: true }).click();
  await owner.getByLabel("Service name").fill("Haircut");
  await owner.getByLabel("Price (ETB)").fill("200");
  await owner.getByLabel("Duration (minutes)").fill("30");
  await owner.getByRole("button", { name: "Add service" }).click();
  await expect(owner.getByText("30 min · 200 ETB")).toBeVisible();

  await owner.getByRole("link", { name: "Hours", exact: true }).click();
  await owner.getByRole("button", { name: "Monday: Add a break" }).click();
  await owner.getByRole("button", { name: "Save hours" }).click();
  await expect(owner.getByText("Hours saved.")).toBeVisible();

  // A customer books, without an account.
  const customer = await (await browser.newContext()).newPage();
  await openTimes(customer, "selam-salon", "Mon");
  await expect(slot(customer, "12:00 PM")).toHaveCount(0); // the break
  await expect(slot(customer, "1:00 PM")).toBeVisible();
  await expect(slot(customer, "9:00 AM")).toContainText("3:00 local");
  await slot(customer, "9:00 AM").click();
  await fillCustomer(customer, "Sara Tesfaye", "0922334455");
  await customer.getByRole("button", { name: "Book now" }).click();
  await expect(customer.getByRole("heading", { name: "You're booked" })).toBeVisible();
  await expect(customer.getByText("9:00 AM (3:00 local)")).toBeVisible();

  // The owner sees it, and cancels it.
  await owner.getByRole("link", { name: "Bookings", exact: true }).click();
  const booking = owner.getByRole("listitem").filter({ hasText: "Sara Tesfaye" });
  await expect(booking).toContainText("9:00 AM");
  owner.on("dialog", (dialog) => dialog.accept());
  await booking.getByRole("button", { name: "Cancel" }).click();
  await expect(booking.getByText("Cancelled")).toBeVisible();

  // The customer's page says so, and the time is free again.
  await customer.reload();
  await expect(customer.getByRole("heading", { name: "This booking was cancelled" })).toBeVisible();
  await openTimes(customer, "selam-salon", "Mon");
  await expect(slot(customer, "9:00 AM")).toBeVisible();
});

test("a time taken by someone else is refused, and the form is kept", async ({ page, browser }) => {
  const shop = await createShop();
  await openTimes(page, shop.slug, "Tue");
  await slot(page, "10:00 AM").click();
  await fillCustomer(page, "Slow Customer", "0911000001");

  const other = await (await browser.newContext()).newPage();
  await openTimes(other, shop.slug, "Tue");
  await slot(other, "10:00 AM").click();
  await fillCustomer(other, "Fast Customer", "0911000002");
  await other.getByRole("button", { name: "Book now" }).click();
  await expect(other.getByRole("heading", { name: "You're booked" })).toBeVisible();

  await page.getByRole("button", { name: "Book now" }).click();
  await expect(page.getByText("that time was just taken")).toBeVisible();
  await expect(slot(page, "10:00 AM")).toHaveCount(0);
  await slot(page, "10:30 AM").click();
  await expect(page.getByLabel("Your name")).toHaveValue("Slow Customer");
  await page.getByRole("button", { name: "Book now" }).click();
  await expect(page.getByRole("heading", { name: "You're booked" })).toBeVisible();
});

test("a phone number can hold 3 upcoming bookings, but the owner can add more", async ({ page }) => {
  const shop = await createShop();
  for (const time of ["9:00 AM", "9:30 AM", "10:00 AM", "10:30 AM"]) {
    await openTimes(page, shop.slug, "Wed");
    await slot(page, time).click();
    await fillCustomer(page, "Hana Bekele", "0933445566");
    await page.getByRole("button", { name: "Book now" }).click();
    const last = time === "10:30 AM";
    await expect(
      last ? page.getByText("already has 3 upcoming bookings") : page.getByRole("heading", { name: "You're booked" }),
    ).toBeVisible();
  }

  await logIn(page, shop);
  await page.getByRole("link", { name: "Add booking" }).click();
  await page.getByRole("link", { name: /^Haircut/ }).click();
  await page.getByRole("link", { name: "Later" }).click();
  await expect(page.getByRole("link", { name: "Earlier" })).toBeVisible();
  await slot(page, "4:00 PM").click();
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
  await booking.getByRole("button", { name: "No-show" }).click();
  await booking.getByRole("button", { name: "Undo" }).click();
  await booking.getByRole("button", { name: "Completed" }).click();
  await expect(booking.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(booking.getByText("Completed")).toBeVisible();
});
