import { expect, test } from "@playwright/test";
import { createShop, logIn, sql } from "./helpers";

test("the owner changes, switches off and deletes a service", async ({ page }) => {
  const shop = await createShop();
  await logIn(page, shop);
  await page.getByRole("link", { name: "Services", exact: true }).click();
  await page.getByRole("link", { name: "Edit Haircut" }).click();
  await page.getByLabel("Price in ETB").fill("250");
  await page.getByRole("button", { name: "45 min" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("45 min, 250 ETB")).toBeVisible();

  const onOff = page.getByRole("switch", { name: "Customers can book Haircut" });
  await onOff.click();
  await expect(onOff).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => sql("select is_active from services where id = $1", [shop.serviceId])).toEqual([{ is_active: false }]);
  await page.goto(`/b/${shop.slug}`);
  await expect(page.getByText("Online booking is not open yet.")).toBeVisible();

  // With bookings it stays, because those need it.
  await sql(
    `insert into bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at)
     values ($1, $2, 'Sara Tesfaye', '0922334455', now() + interval '1 day', now() + interval '25 hours')`,
    [shop.id, shop.serviceId],
  );
  await page.goto(`/dashboard/services/${shop.serviceId}`);
  await page.getByRole("button", { name: "Delete this service" }).click();
  await page.getByRole("button", { name: "Keep it" }).click();
  await page.getByRole("button", { name: "Delete this service" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByText("This service has bookings")).toBeVisible();
  await sql("delete from bookings where business_id = $1", [shop.id]);
  await page.getByRole("button", { name: "Delete this service" }).click();
  await page.getByRole("button", { name: "Delete it" }).click();
  await expect(page.getByRole("heading", { name: "No services yet" })).toBeVisible();

  await page.goto("/dashboard/services/00000000-0000-4000-8000-000000000000");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("the owner sets hours and days off", async ({ page }) => {
  const shop = await createShop();
  await logIn(page, shop);
  await page.getByRole("link", { name: "Hours", exact: true }).click();
  await page.getByRole("switch", { name: "Open on Sunday" }).click();
  await page.getByLabel("Monday opens at").selectOption("10:30");
  await page.getByLabel("Tuesday closes at").selectOption("8:00");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByText("Closing time must be after opening time.")).toBeVisible();
  await expect(page.getByLabel("Monday opens at")).toHaveValue("10:30");
  await expect(page.getByLabel("Wednesday opens at")).toHaveValue("09:00");
  await page.getByLabel("Tuesday closes at").selectOption("17:15");
  await page.getByRole("button", { name: "Save hours" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Monday opens at")).toHaveValue("10:30");
  await expect(page.getByLabel("Tuesday closes at")).toHaveValue("17:15");
  await expect(page.getByRole("switch", { name: "Open on Sunday" })).toHaveAttribute("aria-checked", "false");

  const [{ day }] = await sql<{ day: string }>("select to_char(now() + interval '10 days', 'YYYY-MM-DD') as day");
  await page.getByRole("button", { name: "Add a day", exact: true }).click();
  await page.getByLabel("Date").fill(day);
  await page.getByRole("button", { name: "Add day off" }).click();
  const remove = page.getByRole("button", { name: /^Remove day off/ });
  await expect(remove).toBeVisible();
  // Customers see it crossed out.
  const customer = await page.context().newPage();
  await customer.goto(`/b/${shop.slug}?service=${shop.serviceId}`);
  await expect(customer.getByText(new RegExp(` ${Number(day.slice(8))} \\w+, closed$`))).toBeAttached();
  await remove.click();
  await expect(remove).toHaveCount(0);
});

test("a shop on a quiet day is not greeted as new, and hears when nobody can book", async ({ page }) => {
  const shop = await createShop();
  await logIn(page, shop);
  await expect(page.getByRole("heading", { name: "No bookings yet" })).toBeVisible();

  await sql(
    `insert into bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at, status)
     values ($1, $2, 'Sara Tesfaye', '0922334455', now() - interval '9 days', now() - interval '215 hours', 'completed')`,
    [shop.id, shop.serviceId],
  );
  await sql("update services set is_active = false where id = $1", [shop.serviceId]);
  await page.reload();
  await expect(page.getByText("No bookings today.")).toBeVisible();
  await expect(page.getByText("no service is switched on")).toBeVisible();
  await page.getByRole("link", { name: "Check my services" }).click();
  await expect(page.getByRole("switch", { name: "Customers can book Haircut" })).toBeVisible();
});

test("the owner logs out from My shop", async ({ page }) => {
  await logIn(page, await createShop());
  await page.getByRole("link", { name: "My shop", exact: true }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).not.toHaveURL(/dashboard/);
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
});
