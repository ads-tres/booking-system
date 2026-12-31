// Runs the real migration on PGlite (Postgres in WebAssembly) with a small
// stand-in for Supabase's auth schema and roles, then checks the security rules.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { beforeAll, describe, expect, it } from "vitest";
import { getAvailableSlots, type WorkingHours } from "@/lib/slots";

const OWNER_A = "11111111-1111-1111-1111-111111111111";
const OWNER_B = "22222222-2222-2222-2222-222222222222";

let db: PGlite;

type Who = { role: "anon" } | { role: "authenticated"; uid: string };

async function as<T>(who: Who, fn: () => Promise<T>): Promise<T> {
  const uid = who.role === "authenticated" ? who.uid : "";
  await db.exec(`set role ${who.role}; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role;`);
  }
}

const owner = (uid: string): Who => ({ role: "authenticated", uid });
const anon: Who = { role: "anon" };

// A date 7 days from now (UTC calendar date) and the next day.
const base = new Date(Date.now() + 7 * 86_400_000);
const day = base.toISOString().slice(0, 10);
const dow = base.getUTCDay();
const nextDay = new Date(base.getTime() + 86_400_000).toISOString().slice(0, 10);
const nextDow = (dow + 1) % 7;
// Addis Ababa is UTC+3 all year: 10:00 local = 07:00Z.
const at = (d: string, localHHMM: string) => {
  const [h, m] = localHHMM.split(":").map(Number);
  return new Date(`${d}T00:00:00Z`).getTime() + ((h - 3) * 60 + m) * 60_000;
};
const iso = (ms: number) => new Date(ms).toISOString();

let businessId: string;
let serviceId: string;
let inactiveServiceId: string;

// A different phone each time, so the limit per phone only matters where it is tested.
let phoneCount = 0;
const newPhone = () => `09${String(10_000_000 + phoneCount++)}`;

async function book(startMs: number, serviceIdArg = serviceId, phone = newPhone(), name = "Abebe Kebede") {
  const r = await db.query<{ id: string }>(
    `select public.create_booking($1, $2, $3, $4) as id`,
    [serviceIdArg, iso(startMs), name, phone],
  );
  return r.rows[0].id;
}

async function expectError(p: Promise<unknown>, match: RegExp) {
  await expect(p).rejects.toThrow(match);
}

beforeAll(async () => {
  db = new PGlite({ extensions: { btree_gist } });
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema public, auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    -- Same defaults Supabase sets for new objects in public.
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
    insert into auth.users values ('${OWNER_A}'), ('${OWNER_B}');
  `);

  const dir = join(__dirname, "..", "migrations");
  for (const file of readdirSync(dir).sort()) {
    await db.exec(readFileSync(join(dir, file), "utf8"));
  }

  await as(owner(OWNER_A), async () => {
    const b = await db.query<{ id: string }>(
      `insert into public.businesses (owner_id, name, slug) values ($1, 'Abebe Barber', 'abebe-barber') returning id`,
      [OWNER_A],
    );
    businessId = b.rows[0].id;
    const s = await db.query<{ id: string }>(
      `insert into public.services (business_id, name, price, duration_minutes)
       values ($1, 'Haircut', 200, 30) returning id`,
      [businessId],
    );
    serviceId = s.rows[0].id;
    const s2 = await db.query<{ id: string }>(
      `insert into public.services (business_id, name, price, duration_minutes, is_active)
       values ($1, 'Old service', 100, 30, false) returning id`,
      [businessId],
    );
    inactiveServiceId = s2.rows[0].id;
    for (let d = 0; d < 7; d++) {
      if (d === nextDow) {
        await db.query(
          `insert into public.working_hours (business_id, day_of_week, is_closed) values ($1, $2, true)`,
          [businessId, d],
        );
      } else {
        await db.query(
          `insert into public.working_hours (business_id, day_of_week, open_time, close_time)
           values ($1, $2, '09:00', '18:00')`,
          [businessId, d],
        );
      }
    }
  });
}, 60_000);

describe("businesses and services", () => {
  it("lets anyone view a business by slug", async () => {
    const r = await as(anon, () =>
      db.query(`select name from public.businesses where slug = 'abebe-barber'`),
    );
    expect(r.rows).toEqual([{ name: "Abebe Barber" }]);
  });

  it("shows only active services to the public", async () => {
    const r = await as(anon, () => db.query(`select name from public.services`));
    expect(r.rows).toEqual([{ name: "Haircut" }]);
  });

  it("shows inactive services to the owner", async () => {
    const r = await as(owner(OWNER_A), () => db.query(`select name from public.services`));
    expect(r.rows).toHaveLength(2);
  });

  it("stops another owner from changing the business", async () => {
    const r = await as(owner(OWNER_B), () =>
      db.query(`update public.businesses set name = 'Hacked' where id = $1`, [businessId]),
    );
    expect(r.affectedRows).toBe(0);
  });

  it("stops another owner from adding services to it", async () => {
    await expectError(
      as(owner(OWNER_B), () =>
        db.query(
          `insert into public.services (business_id, name, price, duration_minutes) values ($1, 'X', 1, 30)`,
          [businessId],
        ),
      ),
      /row-level security/,
    );
  });

  it("stops an owner from creating a business for someone else", async () => {
    await expectError(
      as(owner(OWNER_B), () =>
        db.query(`insert into public.businesses (owner_id, name, slug) values ($1, 'X', 'xyz')`, [
          OWNER_A,
        ]),
      ),
      /row-level security/,
    );
  });

  it("rejects bad slugs and unknown timezones", async () => {
    await expectError(
      as(owner(OWNER_B), () =>
        db.query(`insert into public.businesses (owner_id, name, slug) values ($1, 'B', 'Bad Slug')`, [
          OWNER_B,
        ]),
      ),
      /check constraint/,
    );
    await expectError(
      as(owner(OWNER_B), () =>
        db.query(
          `insert into public.businesses (owner_id, name, slug, timezone) values ($1, 'B', 'b-shop', 'Mars/Base')`,
          [OWNER_B],
        ),
      ),
      /Unknown timezone/,
    );
  });
});

describe("bookings", () => {
  it("does not let the public read or insert bookings directly", async () => {
    await expectError(as(anon, () => db.query(`select * from public.bookings`)), /permission denied/);
    await expectError(
      as(anon, () =>
        db.query(
          `insert into public.bookings (business_id, service_id, customer_name, customer_phone, start_at, end_at)
           values ($1, $2, 'X Y', '0911000000', now() + interval '1 day', now() + interval '1 day 30 min')`,
          [businessId, serviceId],
        ),
      ),
      /permission denied/,
    );
  });

  it("creates a booking inside working hours and computes the end time", async () => {
    const id = await as(anon, () => book(at(day, "10:00")));
    const r = await as(anon, () =>
      db.query<{ service_name: string; start_at: Date; end_at: Date }>(
        `select service_name, start_at, end_at from public.get_booking_confirmation($1)`,
        [id],
      ),
    );
    expect(r.rows[0].service_name).toBe("Haircut");
    expect(r.rows[0].end_at.getTime() - r.rows[0].start_at.getTime()).toBe(30 * 60_000);
  });

  it("refuses an overlapping booking", async () => {
    await expectError(as(anon, () => book(at(day, "10:15"))), /SLOT_TAKEN/);
  });

  it("allows a booking right after another one", async () => {
    await expect(as(anon, () => book(at(day, "10:30")))).resolves.toBeTruthy();
  });

  it("refuses bookings outside working hours", async () => {
    await expectError(as(anon, () => book(at(day, "08:30"))), /OUTSIDE_WORKING_HOURS/);
    await expectError(as(anon, () => book(at(day, "17:45"))), /OUTSIDE_WORKING_HOURS/);
    await expectError(as(anon, () => book(at(nextDay, "10:00"))), /OUTSIDE_WORKING_HOURS/);
  });

  it("allows a booking that ends exactly at closing time", async () => {
    await expect(as(anon, () => book(at(day, "17:30")))).resolves.toBeTruthy();
  });

  it("refuses past times and inactive services", async () => {
    await expectError(as(anon, () => book(Date.now() - 3_600_000)), /SLOT_IN_PAST/);
    await expectError(as(anon, () => book(at(day, "12:00"), inactiveServiceId)), /SERVICE_NOT_FOUND/);
  });

  it("shows busy times to the public without customer details", async () => {
    const r = await as(anon, () =>
      db.query(`select * from public.get_busy_times($1, $2, $3)`, [
        businessId,
        iso(at(day, "00:00")),
        iso(at(day, "23:59")),
      ]),
    );
    expect(r.rows).toHaveLength(3);
    expect(Object.keys(r.rows[0] as object).sort()).toEqual(["end_at", "start_at"]);
  });

  it("lets only the owner see bookings", async () => {
    const a = await as(owner(OWNER_A), () => db.query(`select id from public.bookings`));
    const b = await as(owner(OWNER_B), () => db.query(`select id from public.bookings`));
    expect(a.rows).toHaveLength(3);
    expect(b.rows).toHaveLength(0);
  });

  it("lets the owner change status but not the time", async () => {
    await expectError(
      as(owner(OWNER_A), () => db.query(`update public.bookings set start_at = now()`)),
      /permission denied/,
    );
    const r = await as(owner(OWNER_A), () =>
      db.query(`update public.bookings set status = 'cancelled' where start_at = $1`, [
        iso(at(day, "10:00")),
      ]),
    );
    expect(r.affectedRows).toBe(1);
  });

  it("frees a cancelled slot for a new booking", async () => {
    await expect(as(anon, () => book(at(day, "10:00")))).resolves.toBeTruthy();
  });

  it("refuses to delete a service that has bookings", async () => {
    await expectError(
      as(owner(OWNER_A), () => db.query(`delete from public.services where id = $1`, [serviceId])),
      /foreign key/,
    );
  });

  it("stops another owner from deleting a service", async () => {
    const r = await as(owner(OWNER_B), () =>
      db.query(`delete from public.services where id = $1`, [inactiveServiceId]),
    );
    expect(r.affectedRows).toBe(0);
  });

  it("lets the owner delete a service without bookings", async () => {
    const r = await as(owner(OWNER_A), () =>
      db.query(`delete from public.services where id = $1`, [inactiveServiceId]),
    );
    expect(r.affectedRows).toBe(1);
  });
});

describe("breaks and closed dates", () => {
  // Two weeks out, same weekday as `day`, so no other test has bookings here.
  const breakDay = new Date(base.getTime() + 7 * 86_400_000).toISOString().slice(0, 10);
  const holiday = new Date(base.getTime() + 14 * 86_400_000).toISOString().slice(0, 10);

  const setBreak = (start: string | null, end: string | null) =>
    db.query(
      `update public.working_hours set break_start = $1, break_end = $2
       where business_id = $3 and day_of_week = $4`,
      [start, end, businessId, dow],
    );

  it("accepts a break inside working hours", async () => {
    const r = await as(owner(OWNER_A), () => setBreak("12:00", "13:00"));
    expect(r.affectedRows).toBe(1);
  });

  it.each([
    ["only a start", "12:00", null],
    ["only an end", null, "13:00"],
    ["end before start", "13:00", "12:00"],
    ["starting at opening time", "09:00", "10:00"],
    ["ending at closing time", "17:00", "18:00"],
  ])("rejects a break with %s", async (_name, start, end) => {
    await expectError(as(owner(OWNER_A), () => setBreak(start, end)), /working_hours_break_valid/);
  });

  it("refuses bookings that touch the break", async () => {
    for (const time of ["11:45", "12:00", "12:15", "12:45"]) {
      await expectError(as(anon, () => book(at(breakDay, time))), /OUTSIDE_WORKING_HOURS/);
    }
  });

  it("allows bookings right before and right after the break", async () => {
    await expect(as(anon, () => book(at(breakDay, "11:30")))).resolves.toBeTruthy();
    await expect(as(anon, () => book(at(breakDay, "13:00")))).resolves.toBeTruthy();
  });

  it("stops another owner and the public from adding closed dates", async () => {
    const add = () =>
      db.query(`insert into public.closed_dates (business_id, closed_on) values ($1, $2)`, [
        businessId,
        holiday,
      ]);
    await expectError(as(owner(OWNER_B), add), /row-level security/);
    await expectError(as(anon, add), /row-level security/);
  });

  it("refuses bookings on a closed date", async () => {
    await as(owner(OWNER_A), () =>
      db.query(`insert into public.closed_dates (business_id, closed_on) values ($1, $2)`, [
        businessId,
        holiday,
      ]),
    );
    await expectError(as(anon, () => book(at(holiday, "10:00"))), /OUTSIDE_WORKING_HOURS/);
  });

  it("uses the business timezone to decide which date is closed", async () => {
    const setOpen = (time: string) =>
      db.query(`update public.working_hours set open_time = $1 where business_id = $2 and day_of_week = $3`, [
        time,
        businessId,
        dow,
      ]);
    await as(owner(OWNER_A), () => setOpen("00:30"));
    // 01:00 in Addis Ababa is still the previous date in UTC.
    await expectError(as(anon, () => book(at(holiday, "01:00"))), /OUTSIDE_WORKING_HOURS/);
    await expect(as(anon, () => book(at(breakDay, "01:00")))).resolves.toBeTruthy();
    await as(owner(OWNER_A), () => setOpen("09:00"));
  });

  it("refuses the same closed date twice", async () => {
    await expectError(
      as(owner(OWNER_A), () =>
        db.query(`insert into public.closed_dates (business_id, closed_on) values ($1, $2)`, [
          businessId,
          holiday,
        ]),
      ),
      /duplicate key/,
    );
  });

  it("lets the public see closed dates but only the owner remove them", async () => {
    const seen = await as(anon, () => db.query(`select closed_on from public.closed_dates`));
    expect(seen.rows).toHaveLength(1);
    const other = await as(owner(OWNER_B), () => db.query(`delete from public.closed_dates`));
    expect(other.affectedRows).toBe(0);
    const mine = await as(owner(OWNER_A), () => db.query(`delete from public.closed_dates`));
    expect(mine.affectedRows).toBe(1);
  });

  it("opens the date again once it is removed", async () => {
    await expect(as(anon, () => book(at(holiday, "10:00")))).resolves.toBeTruthy();
  });
});

describe("limit per phone number", () => {
  const limitDay = new Date(base.getTime() + 42 * 86_400_000).toISOString().slice(0, 10);
  const ids: string[] = [];

  it("allows 3 upcoming bookings, however the number is written", async () => {
    for (const [time, phone] of [
      ["09:00", "0922334455"],
      ["09:30", "+251922334455"],
      ["10:00", "251 92 233 4455"],
    ]) {
      ids.push(await as(anon, () => book(at(limitDay, time), serviceId, phone)));
    }
    for (const phone of ["0922334455", "+251 922 334 455"]) {
      await expectError(
        as(anon, () => book(at(limitDay, "10:30"), serviceId, phone)),
        /TOO_MANY_BOOKINGS/,
      );
    }
  });

  it("returns the same booking when it is sent twice, even at the limit", async () => {
    const again = await as(anon, () => book(at(limitDay, "10:00"), serviceId, "0922334455"));
    expect(again).toBe(ids[2]);
  });

  it("does not hand the booking to someone who only knows the phone number", async () => {
    await expectError(
      as(anon, () => book(at(limitDay, "10:00"), serviceId, "0922334455", "Someone Else")),
      /TOO_MANY_BOOKINGS/,
    );
  });

  it("does not affect other phone numbers", async () => {
    await expect(as(anon, () => book(at(limitDay, "10:30"), serviceId, "0922334456"))).resolves.toBeTruthy();
  });

  it("does not count bookings at another business", async () => {
    const other = await as(owner(OWNER_B), async () => {
      const b = await db.query<{ id: string }>(
        `insert into public.businesses (owner_id, name, slug) values ($1, 'Other', 'other-shop') returning id`,
        [OWNER_B],
      );
      await db.query(
        `insert into public.working_hours (business_id, day_of_week, open_time, close_time)
         values ($1, $2, '09:00', '18:00')`,
        [b.rows[0].id, dow],
      );
      const s = await db.query<{ id: string }>(
        `insert into public.services (business_id, name, price, duration_minutes)
         values ($1, 'Cut', 100, 30) returning id`,
        [b.rows[0].id],
      );
      return s.rows[0].id;
    });
    await expect(as(anon, () => book(at(limitDay, "09:00"), other, "0922334455"))).resolves.toBeTruthy();
  });

  it("frees a place when a booking is cancelled or already past", async () => {
    await as(owner(OWNER_A), () =>
      db.query(`update public.bookings set status = 'cancelled' where id = $1`, [ids[0]]),
    );
    await expect(as(anon, () => book(at(limitDay, "09:00"), serviceId, "0922334455"))).resolves.toBeTruthy();
    await expectError(
      as(anon, () => book(at(limitDay, "11:00"), serviceId, "0922334455")),
      /TOO_MANY_BOOKINGS/,
    );
    await db.query(
      `update public.bookings set start_at = now() - interval '1 day', end_at = now() - interval '23 hours'
       where id = $1`,
      [ids[1]],
    );
    await expect(as(anon, () => book(at(limitDay, "11:00"), serviceId, "0922334455"))).resolves.toBeTruthy();
  });
});

describe("bookings added by the owner", () => {
  const ownerDay = new Date(base.getTime() + 49 * 86_400_000).toISOString().slice(0, 10);
  const PHONE = "0944556677";

  it("has no limit per phone number for the owner", async () => {
    for (const time of ["09:00", "09:30", "10:00", "10:30"]) {
      await as(owner(OWNER_A), () => book(at(ownerDay, time), serviceId, PHONE));
    }
  });

  it("still limits customers and other owners", async () => {
    for (const who of [anon, owner(OWNER_B)]) {
      await expectError(as(who, () => book(at(ownerDay, "11:00"), serviceId, PHONE)), /TOO_MANY_BOOKINGS/);
    }
  });

  it("keeps the other rules for the owner", async () => {
    await expectError(as(owner(OWNER_A), () => book(at(ownerDay, "09:15"))), /SLOT_TAKEN/);
    await expectError(as(owner(OWNER_A), () => book(at(ownerDay, "07:00"))), /OUTSIDE_WORKING_HOURS/);
  });

  it("can undo a cancellation only while the time is still free", async () => {
    const setStatus = (id: string, status: string) =>
      as(owner(OWNER_A), () => db.query(`update public.bookings set status = $1 where id = $2`, [status, id]));
    const id = await as(owner(OWNER_A), () => book(at(ownerDay, "14:00")));
    await setStatus(id, "cancelled");
    await setStatus(id, "confirmed");
    await setStatus(id, "cancelled");
    await as(anon, () => book(at(ownerDay, "14:00")));
    await expect(setStatus(id, "confirmed")).rejects.toMatchObject({ code: "23P01" });
  });

  it("stops another owner from changing the status", async () => {
    const r = await as(owner(OWNER_B), () => db.query(`update public.bookings set status = 'cancelled'
      where business_id = $1`, [businessId]));
    expect(r.affectedRows).toBe(0);
  });
});

// The booking page offers slots from getAvailableSlots(); create_booking() has the
// final say. Try every 15-minute start of a day against both: they must agree.
describe("getAvailableSlots agrees with create_booking", () => {
  const dateIn = (days: number) =>
    new Date(base.getTime() + days * 86_400_000).toISOString().slice(0, 10);
  const target = dateIn(28); // same weekday as `day`, with no bookings from other tests

  async function offered(date: string, durationMinutes: number) {
    const read = <T>(sql: string, params: unknown[]) => db.query<T>(sql, params).then((r) => r.rows);
    return as(anon, async () => {
      const busy = await read<{ start_at: Date; end_at: Date }>(
        `select * from public.get_busy_times($1, $2, $3)`,
        [businessId, iso(at(date, "00:00")), iso(at(date, "24:00"))],
      );
      const closed = await read<{ closed_on: string }>(
        `select closed_on::text from public.closed_dates where business_id = $1`,
        [businessId],
      );
      return getAvailableSlots({
        date,
        timezone: "Africa/Addis_Ababa",
        workingHours: await read<WorkingHours>(
          `select * from public.working_hours where business_id = $1`,
          [businessId],
        ),
        closedDates: closed.map((c) => c.closed_on),
        durationMinutes,
        busyTimes: busy.map((b) => ({ start_at: b.start_at.toISOString(), end_at: b.end_at.toISOString() })),
        now: new Date(),
      }).map((s) => s.toISOString());
    });
  }

  // Every start the database accepts. Each try is rolled back.
  async function accepted(date: string, service: string) {
    const starts: string[] = [];
    await as(anon, async () => {
      for (let minute = 0; minute < 24 * 60; minute += 15) {
        const start = at(date, "00:00") + minute * 60_000;
        await db.exec("begin");
        try {
          await book(start, service);
          starts.push(iso(start));
        } catch (e) {
          expect(String(e)).toMatch(/OUTSIDE_WORKING_HOURS|SLOT_TAKEN/);
        } finally {
          await db.exec("rollback");
        }
      }
    });
    return starts;
  }

  beforeAll(async () => {
    await as(owner(OWNER_A), () =>
      db.query(
        `update public.working_hours set break_start = '12:00', break_end = '13:00'
         where business_id = $1 and day_of_week = $2`,
        [businessId, dow],
      ),
    );
    await as(anon, () => book(at(target, "10:00")));
    // Off the 15-minute grid, as an owner's own booking could be later.
    await as(anon, () => book(at(target, "15:20")));
  });

  it.each([15, 30, 45, 90, 120])("for a %i minute service", async (minutes) => {
    const s = await as(owner(OWNER_A), () =>
      db.query<{ id: string }>(
        `insert into public.services (business_id, name, price, duration_minutes)
         values ($1, 'Test', 1, $2) returning id`,
        [businessId, minutes],
      ),
    );
    const slots = await offered(target, minutes);
    expect(slots).toEqual(await accepted(target, s.rows[0].id));
    expect(slots.length).toBeGreaterThan(0);
  });

  it("on a closed weekday and a closed date", async () => {
    const closedWeekday = dateIn(29);
    expect(await offered(closedWeekday, 30)).toEqual([]);
    expect(await accepted(closedWeekday, serviceId)).toEqual([]);

    const closedDate = dateIn(35);
    expect(await offered(closedDate, 30)).not.toEqual([]);
    await as(owner(OWNER_A), () =>
      db.query(`insert into public.closed_dates (business_id, closed_on) values ($1, $2)`, [
        businessId,
        closedDate,
      ]),
    );
    expect(await offered(closedDate, 30)).toEqual([]);
    expect(await accepted(closedDate, serviceId)).toEqual([]);
  });
});
