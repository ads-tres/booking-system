// Who may connect Telegram, and when an alert may be sent.
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createLocalDb } from "./local-db.mjs";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";
const TOKEN = "33333333-3333-3333-3333-333333333333";

let db: PGlite;
let shopA: string;
let shopB: string;
let service: string;

async function as<T>(uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(
    `set role ${uid ? "authenticated" : "anon"}; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`,
  );
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
}
const one = async (sql: string, values: unknown[] = []) =>
  (await db.query<Record<string, string | null>>(sql, values)).rows[0];

const link = (business: string, token = TOKEN, chat = "sealed") =>
  as(null, async () => (await one("select public.link_telegram($1, $2, $3) as name", [business, token, chat])).name);
const claim = (booking: string) =>
  as(null, async () => (await db.query("select * from public.claim_booking_alert($1)", [booking])).rows);
const offerToken = (expires = "1 hour") =>
  as(A, () =>
    db.query(
      `insert into public.telegram_links (business_id, token, token_expires_at) values ($1, $2, now() + $3::interval)
       on conflict (business_id) do update set token = excluded.token, token_expires_at = excluded.token_expires_at`,
      [shopA, TOKEN, expires],
    ),
  );
const booking = async (age = "0 minutes", status = "confirmed") =>
  (await one(
    `insert into public.bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at, created_at, status)
     values ($1, $2, 'Sara', '0911223344', now() + interval '1 day', now() + interval '25 hours', now() - $3::interval, $4)
     returning id`,
    [shopA, service, age, status],
  )).id as string;

beforeAll(async () => {
  db = await createLocalDb();
  await db.query("insert into auth.users values ($1), ($2)", [A, B]);
  const shop = async (uid: string, slug: string) =>
    (await one("insert into public.businesses (owner_id, name, slug) values ($1, $2, $2) returning id", [uid, slug])).id as string;
  shopA = await shop(A, "shop-a");
  shopB = await shop(B, "shop-b");
  service = (await one(
    "insert into public.services (business_id, name, price, duration_minutes) values ($1, 'Haircut', 200, 60) returning id",
    [shopA],
  )).id as string;
});
beforeEach(() => db.exec("delete from public.bookings; delete from public.telegram_links;"));

describe("connecting", () => {
  it("works once with the right token", async () => {
    await offerToken();
    expect(await link(shopA)).toBe("shop-a");
    expect(await link(shopA, TOKEN, "someone else")).toBeNull();
    expect((await one("select chat from public.telegram_links")).chat).toBe("sealed");
  });

  it("is refused for a wrong or expired token, or another business", async () => {
    await offerToken();
    expect(await link(shopA, B)).toBeNull();
    expect(await link(shopB)).toBeNull();
    await offerToken("-1 minute");
    expect(await link(shopA)).toBeNull();
  });

  it("keeps the old chat until a new one is connected", async () => {
    await offerToken();
    await link(shopA);
    await offerToken();
    expect((await one("select chat from public.telegram_links")).chat).toBe("sealed");
    await link(shopA, TOKEN, "new phone");
    expect((await one("select chat from public.telegram_links")).chat).toBe("new phone");
  });

  it("is private to the owner", async () => {
    await offerToken();
    const all = () => db.query("select * from public.telegram_links");
    expect((await as(A, all)).rows).toHaveLength(1);
    expect((await as(B, all)).rows).toHaveLength(0);
    await expect(as(null, all)).rejects.toThrow(/permission denied/);
    await expect(
      as(B, () => db.query("insert into public.telegram_links (business_id, token) values ($1, $2)", [shopA, TOKEN])),
    ).rejects.toThrow(/row-level security/);
    expect((await as(B, () => db.query("delete from public.telegram_links returning 1"))).rows).toHaveLength(0);
  });
});

describe("claiming an alert", () => {
  it("answers once, and never says who booked", async () => {
    await offerToken();
    await link(shopA);
    const id = await booking();
    expect(await claim(id)).toEqual([
      { business_id: shopA, chat: "sealed", timezone: "Africa/Addis_Ababa", service_name: "Haircut" },
    ]);
    expect(await claim(id)).toEqual([]);
  });

  it("answers nothing when not connected, too old or cancelled", async () => {
    const early = await booking();
    expect(await claim(early)).toEqual([]);
    await db.exec("delete from public.bookings");
    await offerToken();
    expect(await claim(await booking())).toEqual([]); // only started connecting
    await link(shopA);
    await db.exec("delete from public.bookings");
    expect(await claim(await booking("11 minutes"))).toEqual([]);
    expect(await claim(await booking("0 minutes", "cancelled"))).toEqual([]);
    expect(await claim(TOKEN)).toEqual([]);
  });

  it("can't be marked as sent by an owner or visitor directly", async () => {
    await booking();
    for (const uid of [A, null]) {
      await expect(as(uid, () => db.query("update public.bookings set alerted_at = now()"))).rejects.toThrow(/permission denied/);
    }
  });
});
