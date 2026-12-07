import { parseArgs } from "node:util";
import pg from "pg";
import { isAnswerEligible, upsertGames } from "./games-import/lib.mjs";
import { igdb } from "./games-import/providers/igdb.mjs";

// Usage: import-games.mjs [--provider igdb] [--min-ratings 10] [--answer-min-ratings 120]
//                         [--limit N] [--dry-run]
//   --min-ratings         smallest popularity (IGDB rating count) a game needs to be imported,
//                         i.e. to appear in the guess box
//   --answer-min-ratings  smallest popularity for a game to be allowed as a daily answer
//   --limit               stop after N games (for a trial run)
//   --dry-run             fetch and report, but do not touch the database
// Safe to repeat: games are matched on (source, source_id) and refreshed in place.
const providers = { igdb };

const { values } = parseArgs({
  options: {
    provider: { type: "string", default: "igdb" },
    "min-ratings": { type: "string", default: "10" },
    "answer-min-ratings": { type: "string", default: "120" },
    limit: { type: "string" },
    "dry-run": { type: "boolean", default: false },
  },
});

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const number = (name, text) => {
  const value = Number(text);
  if (!Number.isInteger(value) || value < 0) fail(`--${name} must be a non-negative integer.`);
  return value;
};

const provider = providers[values.provider];
if (!provider) fail(`Unknown provider "${values.provider}". Available: ${Object.keys(providers).join(", ")}.`);
const missing = provider.requiredEnv.filter((name) => !process.env[name]);
if (missing.length) fail(`Missing environment variable(s): ${missing.join(", ")}.`);

const minPopularity = number("min-ratings", values["min-ratings"]);
const answerMinPopularity = number("answer-min-ratings", values["answer-min-ratings"]);
const limit = values.limit === undefined ? Infinity : number("limit", values.limit);
const dryRun = values["dry-run"];

let client;
if (!dryRun) {
  const url = process.env.DATABASE_URL_UNPOOLED;
  if (!url) fail("DATABASE_URL_UNPOOLED is not set.");
  client = new pg.Client({ connectionString: url });
  await client.connect();
  const { rows } = await client.query("select to_regclass('public.game') as game");
  if (!rows[0].game) {
    await client.end();
    fail("The game table does not exist. Run `pnpm db:migrate` first.");
  }
  console.log(`Target: ${new URL(url).hostname}`);
}

let total = 0;
let eligible = 0;
let pages = 0;
try {
  for await (const records of provider.fetchGames({
    env: process.env,
    minPopularity,
    limit,
  })) {
    pages++;
    if (client) {
      const result = await upsertGames(client, records, { answerMinPopularity });
      total += result.written;
      eligible += result.eligible;
    } else {
      total += records.length;
      eligible += records.filter((record) => isAnswerEligible(record, answerMinPopularity)).length;
    }
    console.log(`Page ${pages}: ${total} games so far, ${eligible} answer-eligible`);
  }
  console.log(
    `${dryRun ? "Dry run: would import" : "Imported"} ${total} games from ${provider.source} (${eligible} can be the daily answer).`,
  );
  if (!dryRun && eligible < 1000) {
    console.warn(
      "Fewer than 1,000 answer-eligible games: check the options, or the puzzle pool will repeat quickly.",
    );
  }
} catch (error) {
  console.error(error.message.replace(/postgres(ql)?:\/\/\S+/g, "<connection string>"));
  process.exitCode = 1;
} finally {
  await client?.end();
}
