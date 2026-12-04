import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { resetBlocker, tablesToClear } from "./reset-guard.mjs";

// Usage: db-reset.mjs [--drop] [--yes] [--dry-run]
//   (default)  delete all rows from every table in the public schema except the ones in
//              PRESERVED_TABLES, keeping the schema
//   --drop     drop every table in the public schema, then re-run the migrations
//   --yes      skip the confirmation prompt (required in GitHub Actions)
//   --dry-run  show the target and row counts without changing anything
const args = new Set(process.argv.slice(2));
const drop = args.has("--drop");
const yes = args.has("--yes");
const dryRun = args.has("--dry-run");

const blocker = resetBlocker({ env: process.env, yes: yes || dryRun });
if (blocker) {
  console.error(blocker);
  process.exit(1);
}

const quote = (name) => `"${name.replaceAll('"', '""')}"`;
const url = process.env.DATABASE_URL_UNPOOLED;
const branch = process.env.NEON_BRANCH;
const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  const { rows } = await client.query(
    "select tablename from pg_tables where schemaname = 'public' order by tablename",
  );
  const tables = rows.map((row) => row.tablename);
  const toClear = drop ? tables : tablesToClear(tables);

  console.log(`Target: ${new URL(url).hostname}${branch ? ` (Neon branch: ${branch})` : ""}`);
  for (const table of tables) {
    const { rows: count } = await client.query(`select count(*)::int as n from ${quote(table)}`);
    const kept = toClear.includes(table) ? "" : " (kept)";
    console.log(`  ${table}: ${count[0].n} rows${kept}`);
  }
  if (tables.length === 0) console.log("  (no tables in the public schema)");

  if (dryRun) {
    console.log("Dry run: nothing was changed.");
  } else {
    if (toClear.length === 0 && !drop) {
      console.log("Nothing to reset. Run `pnpm db:migrate` to create the tables.");
    } else {
      if (!yes) {
        const prompt = createInterface({ input: process.stdin, output: process.stdout });
        const action = drop ? "drop all tables and re-run migrations" : "delete all rows";
        const answer = await prompt.question(`Type "${branch}" to ${action}: `);
        prompt.close();
        if (answer.trim() !== branch) {
          console.log("Aborted.");
          process.exit(1);
        }
      }

      if (toClear.length > 0) {
        const list = toClear.map(quote).join(", ");
        await client.query("begin");
        await client.query(
          drop ? `drop table if exists ${list} cascade` : `truncate table ${list} restart identity cascade`,
        );
        await client.query("commit");
        console.log(drop ? "Dropped all tables." : "Deleted all rows.");
      }
    }
  }
} catch (error) {
  await client.query("rollback").catch(() => {});
  console.error(error.message.replace(/postgres(ql)?:\/\/\S+/g, "<connection string>"));
  process.exitCode = 1;
} finally {
  await client.end();
}

if (!process.exitCode && !dryRun && drop) {
  // The auth tables first: the game tables reference them.
  for (const script of ["./db-migrate.mjs", "../../api/scripts/migrate.mjs"]) {
    const migrate = spawnSync(process.execPath, [fileURLToPath(new URL(script, import.meta.url))], {
      stdio: "inherit",
      env: process.env,
    });
    if (migrate.status !== 0) process.exit(migrate.status ?? 1);
  }
}
