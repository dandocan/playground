import { parseArgs } from "node:util";
import pg from "pg";
import {
  DEFAULT_MODE,
  ScheduleError,
 dateRange,
  ensurePuzzles,
  listUpcoming,
  todayUtc,
} from "./games-schedule/lib.mjs";

// Usage: schedule-games.mjs [--days 14] [--mode clue-master]            create missing puzzles
//        schedule-games.mjs --list [--days 14]                          show upcoming answers
//   --days   how many days after today to cover (today included); default 14
//   --list   show the puzzles from today on, with their answers (spoilers: for the owner only)
// Creating is safe to repeat: puzzles that exist are left alone. The pick is the database's
// create_puzzle() function, the same one the API uses when a puzzle is missing.
const { values } = parseArgs({
  options: {
    days: { type: "string", default: "14" },
    mode: { type: "string", default: DEFAULT_MODE },
    list: { type: "boolean", default: false },
  },
});

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const days = Number(values.days);
if (!Number.isInteger(days) || days < 0 || days > 60) fail("--days must be a whole number from 0 to 60.");

const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) fail("DATABASE_URL_UNPOOLED is not set.");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const { rows } = await client.query("select to_regclass('public.puzzle') as puzzle");
  if (!rows[0].puzzle) fail("The puzzle table does not exist. Run `pnpm db:migrate` first.");
  console.log(`Target: ${new URL(url).hostname}`);
  const today = todayUtc();

  if (values.list) {
    const upcoming = await listUpcoming(client, values.mode, today, days);
    if (upcoming.length === 0) console.log("No puzzles from today on.");
    for (const row of upcoming) {
      const year = row.release_date ? ` (${row.release_date.slice(0, 4)})` : "";
      const started = row.attempts ? `, ${row.attempts} started` : "";
      console.log(`${row.date}  ${row.name}${year}${started}`);
    }
  } else {
    const results = await ensurePuzzles(client, values.mode, dateRange(today, days));
    const created = results.filter((result) => result.created);
    for (const result of created) console.log(`${result.date}: created`);
    console.log(
      `${created.length} created, ${results.length - created.length} already there, through ${results.at(-1).date}.`,
    );
  }
} catch (error) {
  if (error instanceof ScheduleError) fail(error.message);
  throw error;
} finally {
  await client.end();
}
