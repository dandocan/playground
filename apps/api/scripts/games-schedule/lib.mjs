// The logic of `pnpm games:schedule`, kept apart from the command line so it can be tested.
// Every function takes a connected pg client. Dates are UTC calendar days ("2026-12-11").

export const DEFAULT_MODE = "clue-master";
const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// A problem the owner should be told about plainly (bad input, a refused override).
export class ScheduleError extends Error {
  constructor(message) {
    super(message);
    this.name = "ScheduleError";
  }
}

export function assertDate(text, name = "date") {
  // Parsing alone is too forgiving ("2026-02-30" becomes March 2), so compare the round trip.
  const time = DATE_PATTERN.test(text) ? Date.parse(`${text}T00:00:00Z`) : Number.NaN;
  const valid = !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text;
  if (!valid) throw new ScheduleError(`${name} must be a calendar date like 2026-12-11 (got "${text}").`);
  return text;
}

export const todayUtc = (now = new Date()) => now.toISOString().slice(0, 10);

export function addDays(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

// `from` and the `days` days after it: --days 14 covers today and the next two weeks.
export function dateRange(from, days) {
  return Array.from({ length: days + 1 }, (_unused, index) => addDays(from, index));
}

// Creates the puzzles that do not exist yet, in date order, through create_puzzle() (migration
// 0002: the same pick the API uses). Puzzles that exist are left alone, so repeating it is safe.
export async function ensurePuzzles(client, mode, dates) {
  const results = [];
  for (const date of dates) {
    const existing = await client.query(
      `select p.id, g.name from puzzle p join game g on g.id = p.game_id
       where p.mode = $1 and p.puzzle_date = $2::date`,
      [mode, date],
    );
    if (existing.rows[0]) {
      results.push({ date, created: false, name: existing.rows[0].name });
      continue;
    }
    const { rows } = await client.query("select create_puzzle($1, $2::date) as id", [mode, date]);
    if (!rows[0].id) {
      throw new ScheduleError("There is no answer-eligible game to pick from. Import the catalogue first.");
    }
    const created = await client.query(
      "select g.name from puzzle p join game g on g.id = p.game_id where p.id = $1",
      [rows[0].id],
    );
    results.push({ date, created: true, name: created.rows[0].name });
  }
  return results;
}

// The puzzles from `from` on, with their answers and how many players have started each.
export async function listUpcoming(client, mode, from, days) {
  const { rows } = await client.query(
    `select p.puzzle_date::text as date, g.name, g.release_date::text as release_date,
            (select count(*)::int from attempt a where a.puzzle_id = p.id) as attempts
     from puzzle p join game g on g.id = p.game_id
     where p.mode = $1 and p.puzzle_date >= $2::date and p.puzzle_date <= $3::date
     order by p.puzzle_date`,
    [mode, from, addDays(from, days)],
  );
  return rows;
}
