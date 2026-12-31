import { expect, test, type Page } from "@playwright/test";
import { createShop, mailsTo, setMode, tryLogIn } from "./helpers";

test.afterEach(() => setMode({}));

async function askForLink(page: Page, email: string) {
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.getByRole("button", { name: "Send link" }).waitFor();
  await page.getByLabel("Email").filter({ visible: true }).fill(email);
  await page.getByRole("button", { name: "Send link" }).click();
}

async function sentLink(page: Page, email: string) {
  await askForLink(page, email);
  await expect(page.getByText(`If ${email} has an account`)).toBeVisible();
  const mail = (await mailsTo(email)).at(-1)!;
  expect(mail.redirect_to).toBe("http://localhost:3100/reset-password");
  return mail;
}

const save = async (page: Page, password: string) => {
  await page.getByLabel("New password").fill(password);
  await page.getByRole("button", { name: "Save and log in" }).click();
};
const bookings = (page: Page) => page.getByRole("heading", { name: "Bookings", exact: true });
const expired = (page: Page) => page.getByText("This link was already used or has expired.");

test("an owner sets a new password from an email opened on another phone", async ({ page, browser, request }) => {
  const shop = await createShop();
  await tryLogIn(page, shop.email, "wrong-password");
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  const link = `/reset-password?token_hash=${(await sentLink(page, shop.email)).token_hash}`;

  // An email app that opens the link to check it does not use it up.
  expect((await request.get(link)).status()).toBe(200);

  const phone = await (await browser.newContext()).newPage();
  await phone.goto(link);
  await save(phone, "short");
  await expect(phone.getByText("Password must be 8 to 72 characters.")).toBeVisible();
  // Refused by Supabase after the link was accepted: the next try must still work.
  await save(phone, "password123");
  await expect(phone.getByText("Choose a stronger password.")).toBeVisible();
  await save(phone, "new-secret-456");
  await expect(bookings(phone)).toBeVisible();

  await phone.goto(link);
  await save(phone, "another-secret-789");
  await expect(expired(phone)).toBeVisible();
  await phone.getByRole("link", { name: "Send a new link" }).click();
  await expect(phone.getByRole("button", { name: "Send link" })).toBeVisible();

  await tryLogIn(page, shop.email);
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await tryLogIn(page, shop.email, "new-secret-456");
  await expect(bookings(page)).toBeVisible();
});

test("Supabase's own email works too, in the same browser", async ({ page, browser }) => {
  const shop = await createShop();
  const link = `/reset-password?code=${(await sentLink(page, shop.email)).code}`;

  const other = await (await browser.newContext()).newPage();
  await other.goto(link);
  await save(other, "new-secret-456");
  await expect(expired(other)).toBeVisible();

  await page.goto(link);
  // The old password again is fine too.
  await save(page, "secret123");
  await expect(bookings(page)).toBeVisible();
});

test("a new password logs out every other device", async ({ page, browser }) => {
  const shop = await createShop();
  const link = `/reset-password?token_hash=${(await sentLink(page, shop.email)).token_hash}`;
  await tryLogIn(page, shop.email);
  await expect(bookings(page)).toBeVisible();

  const phone = await (await browser.newContext()).newPage();
  await phone.goto(link);
  await save(phone, "new-secret-456");
  await expect(bookings(phone)).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await phone.reload();
  await expect(bookings(phone)).toBeVisible();
});

test("losing the internet keeps the link usable", async ({ page, context }) => {
  const shop = await createShop();
  await page.goto(`/reset-password?token_hash=${(await sentLink(page, shop.email)).token_hash}`);
  await context.setOffline(true);
  await save(page, "new-secret-456");
  await expect(page.getByText("Could not connect.")).toBeVisible();
  await context.setOffline(false);
  await setMode({ down: true });
  await save(page, "new-secret-456");
  await expect(page.getByText("Something went wrong. Please try again.")).toBeVisible();
  await setMode({});
  await save(page, "new-secret-456");
  await expect(bookings(page)).toBeVisible();
});

test("an unknown email gets the same answer, and a missing email service is said", async ({ page }) => {
  await askForLink(page, "nobody@example.com");
  await expect(page.getByText("If nobody@example.com has an account")).toBeVisible();
  expect(await mailsTo("nobody@example.com")).toHaveLength(0);

  const shop = await createShop();
  await setMode({ noEmail: true });
  await askForLink(page, shop.email);
  await expect(page.getByText("We could not send the email.")).toBeVisible();
  await expect(page.getByLabel("Email").filter({ visible: true })).toHaveValue(shop.email);

  await page.goto("/reset-password");
  await expect(expired(page)).toBeVisible();
});
