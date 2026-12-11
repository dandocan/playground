import pg from 'pg';

// Needs the games schema (`pnpm db:migrate`). Skipped unless TEST_DATABASE_URL is set; see
// apps/api/docs/README.md.
//
// The function reads the unqualified tables `game` and `puzzle`, so these tests run it against
// private copies of the two tables in a throwaway schema (put first on the search_path of every
// connection). That gives each test a small catalogue it fully controls, whatever the database
// holds, and touches no real row.
const databaseUrl = process.env.TEST_DATABASE_URL;

const SCHEMA = `create_puzzle_test_${crypto.randomUUID().replaceAll('-', '').slice(0, 10)}`;
const MODE = 'clue-master';
const day = (offset: number) =>
  new Date(Date.UTC(2098, 0, 1 + offset)).toISOString().slice(0, 10);

describe.skipIf(!databaseUrl)('create_puzzle()', () => {
  let pool: pg.Pool;
  let eligible: string[];
  let ineligible: string;

  const create = async (date: string, mode = MODE): Promise<string | null> =>
    (await pool.query('select create_puzzle($1, $2::date) as id', [mode, date])).rows[0].id;
  const gameOf = async (puzzleId: string): Promise<string> =>
    (await pool.query('select game_id from puzzle where id = $1', [puzzleId])).rows[0].game_id;
  const markUsed = (gameId: string, date: string) =>
    pool.query('insert into puzzle (mode, puzzle_date, game_id) values ($1, $2::date, $3)', [
      MODE,
      date,
      gameId,
    ]);

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: databaseUrl, max: 8 });
    pool.on('connect', (client) => {
      void client.query(`set search_path to ${SCHEMA}, public`);
    });
    await pool.query(`create schema ${SCHEMA}`);
    // Created through the pool's first connection too, so qualify the names explicitly.
    await pool.query(`create table ${SCHEMA}.game (like public.game including all)`);
    await pool.query(`create table ${SCHEMA}.puzzle (like public.puzzle including all)`);
  });
  beforeEach(async () => {
    await pool.query('delete from puzzle');
    await pool.query('delete from game');
    const rows = await Promise.all(
      Array.from({ length: 7 }, (_unused, index) =>
        pool.query(
          `insert into game (source, source_id, name, slug, search_name, answer_eligible)
           values ('test', $1, $2, $1, $2, $3) returning id`,
          [`g${index}`, `Game ${index}`, index < 6],
        ),
      ),
    );
    const ids = rows.map((result) => result.rows[0].id as string);
    eligible = ids.slice(0, 6);
    ineligible = ids[6];
  });
  afterAll(async () => {
    await pool.query(`drop schema ${SCHEMA} cascade`);
    await pool.end();
  });

  it('creates the puzzle of an answer-eligible game, and returns the same one when called again', async () => {
    const picks = new Set<string>();
    for (let offset = 0; offset < 6; offset++) {
      const first = await create(day(offset));
      expect(await create(day(offset))).toBe(first);
      picks.add(await gameOf(first as string));
    }

    // Six days, six eligible games, no repeats: so never the ineligible one.
    expect([...picks].sort()).toEqual([...eligible].sort());
    expect(picks.has(ineligible)).toBe(false);
    const { rows } = await pool.query('select count(*)::int as n from puzzle');
    expect(rows[0].n).toBe(6);
  });

  it('creates exactly one puzzle when many callers arrive at once', async () => {
    const ids = await Promise.all(Array.from({ length: 12 }, () => create(day(0))));

    expect(new Set(ids).size).toBe(1);
    const { rows } = await pool.query('select count(*)::int as n from puzzle');
    expect(rows[0].n).toBe(1);
  });

  it('picks the only game not used recently, whether the others were used before or after the date', async () => {
    const [free, ...others] = eligible;
    // Two before the date, two after: a game already scheduled for later counts as used.
    const dates = [day(-30), day(-1), day(1), day(200), day(-300)];
    for (const [index, game] of others.entries()) await markUsed(game, dates[index]);

    expect(await gameOf((await create(day(0))) as string)).toBe(free);
  });

  it('counts the last 365 days: used exactly 365 or more days ago is free again', async () => {
    for (const daysAgo of [365, 366, 1000]) {
      await pool.query('delete from puzzle');
      const [free, ...others] = eligible;
      for (const [index, game] of others.entries()) await markUsed(game, day(-1 - index));
      await markUsed(free, day(-daysAgo));

      expect(await gameOf((await create(day(0))) as string)).toBe(free);
    }
  });

  it('may reuse a game once every answer has been used', async () => {
    for (const [index, game] of eligible.entries()) await markUsed(game, day(-1 - index));

    const id = await create(day(0));

    expect(eligible).toContain(await gameOf(id as string));
  });

  it('returns null when there is no answer-eligible game', async () => {
    await pool.query('update game set answer_eligible = false');

    expect(await create(day(0))).toBeNull();
    const { rows } = await pool.query('select count(*)::int as n from puzzle');
    expect(rows[0].n).toBe(0);
  });

  it('stays out of the window by a day: used 364 days ago still counts, 365 does not', async () => {
    const [inside, outside, ...others] = eligible;
    for (const [index, game] of others.entries()) await markUsed(game, day(-1 - index));
    await markUsed(inside, day(-364));
    await markUsed(outside, day(-365));

    // Only `outside` is free. Several tries, because a wrong window would only sometimes show.
    for (let attempt = 0; attempt < 8; attempt++) {
      await pool.query('delete from puzzle where puzzle_date = $1::date', [day(0)]);
      expect(await gameOf((await create(day(0))) as string)).toBe(outside);
    }
  });

  it('keeps puzzles of different modes apart: a game used in one mode is free in another', async () => {
    const [free, ...used] = eligible;
    for (const [index, game] of used.entries()) await markUsed(game, day(-1 - index));

    // In this mode only `free` is unused, so it is the only pick. In another mode every game is
    // unused, so the pick is random: over many tries it is not always `free`.
    expect(await gameOf((await create(day(0))) as string)).toBe(free);
    await pool.query('delete from puzzle where mode = $1 and puzzle_date = $2::date', [MODE, day(0)]);
    const picks = new Set<string>();
    for (let attempt = 0; attempt < 12; attempt++) {
      await pool.query(`delete from puzzle where mode = 'another-mode'`);
      picks.add(await gameOf((await create(day(0), 'another-mode')) as string));
    }

    expect([...picks].some((game) => game !== free)).toBe(true);
  });
});