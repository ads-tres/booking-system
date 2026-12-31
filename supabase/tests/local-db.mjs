// The real migrations on PGlite (Postgres in WebAssembly), with a small stand-in for
// Supabase's auth schema and roles. Used by the schema tests and the end-to-end tests.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

/** Every migration as SQL, in the order they are run. */
export const migrations = readdirSync(MIGRATIONS)
  .sort()
  .map((file) => readFileSync(join(MIGRATIONS, file), "utf8"));

/**
 * @param {import("@electric-sql/pglite").PGliteOptions} [options]
 * @param {number} [count] how many migrations to run; all of them by default
 * @param {boolean} [openTables] imitate a project from before 30 October 2026, when
 *   Supabase let the app use every new table without being asked
 */
export async function createLocalDb(options = {}, count = migrations.length, openTables = false) {
  const db = new PGlite({ ...options, extensions: { btree_gist } });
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
    ${openTables ? "alter default privileges in schema public grant all on tables to anon, authenticated;" : ""}
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `);
  for (const sql of migrations.slice(0, count)) await db.exec(sql);
  return db;
}
