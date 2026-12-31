// check-setup.sql must tell the owner of the project exactly which migrations are missing.
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { createLocalDb, migrations } from "./local-db.mjs";

const CHECK = readFileSync(new URL("../check-setup.sql", import.meta.url), "utf8");
const statuses = async (db: PGlite) =>
  (await db.query<{ status: string }>(CHECK)).rows.map((row) => row.status);

describe("check-setup.sql", () => {
  it.each(migrations.map((_, i) => i))("finds what is missing after %i migrations", async (count) => {
    const result = await statuses(await createLocalDb({}, count));
    const expected = migrations.map((_, i) => (i < count ? "OK" : "MISSING"));
    expect(result).toEqual([...expected, count > 0 ? "OK" : "MISSING"]);
  });

  it("says OK for everything when all have run, also when one is run twice", async () => {
    const db = await createLocalDb();
    expect(new Set(await statuses(db))).toEqual(new Set(["OK"]));
    for (const sql of migrations) {
      // A repeat may be refused, but must never undo a later migration.
      await db.exec(sql).catch(() => db.exec("rollback"));
      expect(new Set(await statuses(db))).toEqual(new Set(["OK"]));
    }
  });

  it("notices missing permissions on old and new Supabase projects", async () => {
    for (const openTables of [false, true]) {
      const db = await createLocalDb({}, migrations.length - 1, openTables);
      expect((await statuses(db)).at(-2)).toBe("MISSING");
    }
  });

  it("notices a table without security rules", async () => {
    const db = await createLocalDb();
    await db.exec("alter table public.bookings disable row level security");
    expect((await statuses(db)).at(-1)).toBe("MISSING");
  });
});
