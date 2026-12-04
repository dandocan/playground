import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

// Applies the numbered SQL files in ../migrations that have not run yet, in order.
// Each file runs in its own transaction, and an advisory lock stops two runs (for example a
// staging push and a manual run) from applying the same file at once.
// The Better Auth tables must exist first: run `pnpm db:migrate` from the repository root,
// which migrates them before this script.
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) {
  console.error("DATABASE_URL_UNPOOLED is not set.");
  process.exit(1);
}

const directory = new URL("../migrations/", import.meta.url);
const LOCK_KEY = 7_424_001;
const client = new pg.Client({ connectionString: url });

try {
  const files = (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();
  await client.connect();
  await client.query("select pg_advisory_lock($1)", [LOCK_KEY]);
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const { rows } = await client.query("select name from schema_migrations");
  const applied = new Set(rows.map((row) => row.name));

  let count = 0;
  for (const name of files) {
    if (applied.has(name)) continue;
    const sql = await readFile(fileURLToPath(new URL(name, directory)), "utf8");
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [name]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback").catch(() => {});
      throw new Error(`${name}: ${error.message}`);
    }
    console.log(`Applied ${name}`);
    count++;
  }
  console.log(count ? `Applied ${count} migration(s).` : "API database is up to date.");
} catch (error) {
  console.error(error.message.replace(/postgres(ql)?:\/\/\S+/g, "<connection string>"));
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
