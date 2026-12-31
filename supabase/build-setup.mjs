// Builds setup.sql: every migration in one file, each skipped when it has already run.
// Run "npm run setup-sql" after adding a migration and its row in check-setup.sql.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");

export function buildSetup() {
  const check = read("check-setup.sql");
  // The rows look like: (1, 'migrations/name.sql',\n      condition),
  const rows = check.matchAll(/^ {2}\(\d+, '(migrations\/[^']+)',\n([\s\S]*?)\)(?=,\n {2}\(|\n\) as checks)/gm);
  const conditions = new Map(Array.from(rows, ([, file, condition]) => [file, condition.trim()]));

  const steps = readdirSync(new URL("migrations/", import.meta.url))
    .sort()
    .map((name) => {
      const file = `migrations/${name}`;
      const condition = conditions.get(file);
      if (!condition) throw new Error(`Add a row for ${file} to check-setup.sql`);
      // The whole file is one transaction already.
      const sql = read(file).replace(/^(begin|commit);\n/gm, "").trim();
      return `do $step$ begin if not coalesce(${condition}, false) then execute $migration$

${sql}

$migration$; end if; end $step$;
`;
    });

  return `-- Sets up the database, or brings it up to date. Safe to run again at any time: it skips
-- what has already run, and keeps all data.
-- Supabase dashboard -> SQL Editor -> New query -> paste all of it -> Run.
-- At the end, every row should say OK.
--
-- Made by build-setup.mjs from the files in migrations/. Change those, not this one.

begin;

${steps.join("\n")}
commit;

${check.slice(check.indexOf("select step"))}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL("setup.sql", import.meta.url), buildSetup());
}
