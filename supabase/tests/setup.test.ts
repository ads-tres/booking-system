// setup.sql is what the owner of the project pastes into Supabase, so it must work from
// any starting point, on old and new Supabase projects.
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { buildSetup } from "../build-setup.mjs";
import { createLocalDb, migrations } from "./local-db.mjs";

const SETUP = readFileSync(new URL("../setup.sql", import.meta.url), "utf8");
const OWNER = "00000000-0000-0000-0000-000000000001";

// Runs the file like the SQL Editor does, and returns the statuses it shows at the end.
async function run(db: PGlite) {
  const results = await db.exec(SETUP);
  return (results.at(-1)!.rows as { status: string }[]).map((row) => row.status);
}

const permissions = async (db: PGlite) =>
  (
    await db.query<{ permission: string }>(`
      select format('%s: %s %s', r, string_agg(p, ',' order by p), c.relname) as permission
      from pg_class c, unnest(array['anon', 'authenticated']) r,
        unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) p
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and has_table_privilege(r, c.oid, p)
      group by r, c.relname
      order by 1`)
  ).rows.map((row) => row.permission);

describe("setup.sql", () => {
  it("is up to date (if not: npm run setup-sql)", () => {
    expect(SETUP).toBe(buildSetup());
  });

  const starts = [false, true].flatMap((openTables) =>
    [...migrations.keys(), migrations.length].map((count) => ({ openTables, count })),
  );
  it.each(starts)("finishes the database: $count files run before, old project: $openTables", async (start) => {
    const db = await createLocalDb({}, start.count, start.openTables);
    if (start.count > 0) {
      await db.query("insert into auth.users values ($1)", [OWNER]);
      await db.query("insert into businesses (owner_id, name, slug) values ($1, 'Selam Salon', 'selam')", [OWNER]);
    }

    for (const round of ["first", "again"]) {
      const statuses = await run(db);
      expect(statuses, round).toHaveLength(migrations.length + 1);
      expect(new Set(statuses), round).toEqual(new Set(["OK"]));
    }

    const { rows } = await db.query<{ count: number }>("select count(*)::int as count from businesses");
    expect(rows[0].count).toBe(start.count > 0 ? 1 : 0);
    // Nothing more than this, whatever Supabase gave the tables at first.
    expect(await permissions(db)).toEqual([
      "anon: select businesses",
      "anon: select closed_dates",
      "anon: select services",
      "anon: select working_hours",
      "authenticated: delete,insert,select,update businesses",
      "authenticated: delete,insert,select,update closed_dates",
      "authenticated: delete,insert,select,update services",
      "authenticated: delete,insert,select,update telegram_links",
      "authenticated: delete,insert,select,update working_hours",
      "authenticated: select bookings",
    ]);
  });
});
