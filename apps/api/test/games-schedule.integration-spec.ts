import pg from 'pg';
import {
  ScheduleError,
  dateRange,
  ensurePuzzles,
  listUpcoming,
  overridePuzzle,
} from '../scripts/games-schedule/lib.mjs';

// Needs the games schema (`pnpm db:migrate`). Skipped unless TEST_DATABASE_URL is set; see
// apps/api/docs/README.md. Like create-puzzle.integration-spec.ts, it works on private copies of
// the tables in a throwaway schema, so it controls the catalogue and touches no real row.
const databaseUrl = process.env.TEST_DATABASE_URL;

const SCHEMA = `games_schedule_test_${crypto.randomUUID().replaceAll('-', '').slice(0, 10)}`;
const MODE = 'clue-master';
const TODAY = '2098-01-10';
const day = (offset: number) =>
  new Date(Date.parse(`${TODAY}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);

describe.skipIf(!databaseUrl)('games:schedule', () => {
  let client: pg.Client;
  let games: { id: string; name: string }[];
  let ineligibleId: string;

  const puzzleFor = async (date: string) =>
    (
      await client.query(
        `select p.id, g.name from puzzle p join game g on g.id = p.game_id
         where p.mode = $1 and p.puzzle_date = $2::date`,
        [MODE, date],
      )
    ).rows[0] as { id: string; name: string } | undefined;
  // A puzzle made by hand, as if it had been scheduled earlier.
  const schedule = (date: string, gameIndex: number) =>
    client.query('insert into puzzle (mode, puzzle_date, game_id) values ($1, $2::date, $3)', [
      MODE,
      date,
      games[gameIndex].id,
    ]);
  const startAttempt = (puzzleId: string) =>
    client.query('insert into attempt (puzzle_id, anon_id) values ($1, $2)', [
      puzzleId,
      crypto.randomUUID(),
    ]);
  const rejection = async (promise: Promise<unknown>): Promise<string> => {
    try {
      await promise;
    } catch (error) {
      expect(error).toBeInstanceOf(ScheduleError);
      return (error as Error).message;
    }
    throw new Error('Expected a ScheduleError.');
  };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    await client.query(`create schema ${SCHEMA}`);
    await client.query(`set search_path to ${SCHEMA}, public`);
    for (const table of ['game', 'puzzle', 'attempt']) {
      await client.query(`create table ${SCHEMA}.${table} (like public.${table} including all)`);
    }
    // LIKE copies no foreign keys, and the one from attempt to puzzle is what holds a player off a
    // puzzle that is being changed (see overridePuzzle).
    await client.query(
      `alter table ${SCHEMA}.attempt add foreign key (puzzle_id) references ${SCHEMA}.puzzle (id) on delete cascade`,
    );
  });
  beforeEach(async () => {
    await client.query('delete from attempt');
    await client.query('delete from puzzle');
    await client.query('delete from game');
    const names = ['Alpha Quest', 'Beta Quest', 'Gamma Quest', 'Twin', 'Twin'];
    games = [];
    for (const [index, name] of names.entries()) {
      const { rows } = await client.query(
        `insert into game (source, source_id, name, slug, search_name, release_date, answer_eligible)
         values ('test', $1, $2, $3, $2, '2001-02-03', true) returning id`,
        [`g${index}`, name, name.toLowerCase().replaceAll(' ', '-')],
      );
      games.push({ id: rows[0].id, name });
    }
    ineligibleId = (
      await client.query(
        `insert into game (source, source_id, name, slug, search_name, answer_eligible)
         values ('test', 'dlc', 'Some DLC', 'some-dlc', 'some dlc', false) returning id`,
      )
    ).rows[0].id;
  });
  afterAll(async () => {
    await client.query(`drop schema ${SCHEMA} cascade`);
    await client.end();
  });

  describe('creating puzzles ahead', () => {
    it('creates every missing puzzle in the range, each a different game, and none for other days', async () => {
      const results = await ensurePuzzles(client, MODE, dateRange(TODAY, 3));

      expect(results.map((result) => result.date)).toEqual([day(0), day(1), day(2), day(3)]);
      expect(results.every((result) => result.created)).toBe(true);
      expect(new Set(results.map((result) => result.name)).size).toBeGreaterThanOrEqual(3);
      expect(await puzzleFor(day(4))).toBeUndefined();
      expect(await puzzleFor(day(-1))).toBeUndefined();
    });

    it('does nothing the second time, and leaves existing puzzles alone', async () => {
      await schedule(day(1), 1);

      const first = await ensurePuzzles(client, MODE, dateRange(TODAY, 2));
      const second = await ensurePuzzles(client, MODE, dateRange(TODAY, 2));

      expect(first.map((result) => result.created)).toEqual([true, false, true]);
      expect(first[1].name).toBe('Beta Quest');
      expect(second.every((result) => !result.created)).toBe(true);
      expect(second.map((result) => result.name)).toEqual(first.map((result) => result.name));
    });

    it('never picks a game that is not an answer', async () => {
      const results = await ensurePuzzles(client, MODE, dateRange(TODAY, 4));

      expect(results.map((result) => result.name)).not.toContain('Some DLC');
    });

    it('says so when there is nothing to pick from', async () => {
      await client.query('update game set answer_eligible = false');

      expect(await rejection(ensurePuzzles(client, MODE, [day(0)]))).toMatch(/Import the catalogue/);
    });
  });

  describe('listing', () => {
    it('shows the puzzles from the start date through the range in date order, with attempts', async () => {
      await schedule(day(2), 0);
      await schedule(day(0), 2);
      await schedule(day(15), 1);
      await schedule(day(-1), 0);
      await startAttempt((await puzzleFor(day(0)))!.id);
      await startAttempt((await puzzleFor(day(0)))!.id);

      const rows = await listUpcoming(client, MODE, TODAY, 14);

      expect(rows.map((row) => [row.date, row.name, row.attempts])).toEqual([
        [day(0), 'Gamma Quest', 2],
        [day(2), 'Alpha Quest', 0],
      ]);
    });
  });

  describe('overriding a day', () => {
    it('creates the puzzle of a day that has none, and replaces one that has attempts of nobody', async () => {
      expect(await overridePuzzle(client, MODE, day(3), 'Alpha Quest', TODAY)).toEqual({
        date: day(3),
        name: 'Alpha Quest',
        previous: null,
      });

      const replaced = await overridePuzzle(client, MODE, day(3), 'Beta Quest', TODAY);

      expect(replaced).toEqual({ date: day(3), name: 'Beta Quest', previous: 'Alpha Quest' });
      expect((await puzzleFor(day(3)))?.name).toBe('Beta Quest');
      const { rows } = await client.query('select count(*)::int as n from puzzle');
      expect(rows[0].n).toBe(1);
    });

    it('accepts today, and finds the game by id, slug or name in any case', async () => {
      await overridePuzzle(client, MODE, day(0), games[2].id, TODAY);
      expect((await puzzleFor(day(0)))?.name).toBe('Gamma Quest');
      await overridePuzzle(client, MODE, day(1), 'alpha-quest', TODAY);
      expect((await puzzleFor(day(1)))?.name).toBe('Alpha Quest');
      await overridePuzzle(client, MODE, day(2), 'bEtA qUeSt', TODAY);
      expect((await puzzleFor(day(2)))?.name).toBe('Beta Quest');
    });

    it('refuses a puzzle that anyone has started, and changes nothing', async () => {
      await overridePuzzle(client, MODE, day(1), 'Alpha Quest', TODAY);
      await startAttempt((await puzzleFor(day(1)))!.id);

      const message = await rejection(overridePuzzle(client, MODE, day(1), 'Beta Quest', TODAY));

      expect(message).toMatch(/already has 1 attempt/);
      expect((await puzzleFor(day(1)))?.name).toBe('Alpha Quest');
    });

    it('refuses a past date', async () => {
      const message = await rejection(overridePuzzle(client, MODE, day(-1), 'Alpha Quest', TODAY));

      expect(message).toMatch(/in the past/);
      expect(await puzzleFor(day(-1))).toBeUndefined();
    });

    it('refuses a game that is not an answer, one that does not exist, and an ambiguous name', async () => {
      expect(await rejection(overridePuzzle(client, MODE, day(1), ineligibleId, TODAY))).toMatch(
        /No answer-eligible game/,
      );
      expect(await rejection(overridePuzzle(client, MODE, day(1), 'Nope', TODAY))).toMatch(
        /No answer-eligible game/,
      );
      const ambiguous = await rejection(overridePuzzle(client, MODE, day(1), 'twin', TODAY));
      expect(ambiguous).toMatch(/matches 2 games/);
      expect(ambiguous).toContain(games[3].id);
      expect(ambiguous).toContain(games[4].id);
      expect(await puzzleFor(day(1))).toBeUndefined();
    });

    it('rejects a date that is not a date', async () => {
      expect(await rejection(overridePuzzle(client, MODE, '2098-02-30', 'Alpha Quest', TODAY))).toMatch(
        /calendar date/,
      );
    });

    it('is not fooled by a player who starts the puzzle at the same moment', async () => {
      await overridePuzzle(client, MODE, day(1), 'Alpha Quest', TODAY);
      const puzzleId = (await puzzleFor(day(1)))!.id;
      const player = new pg.Client({ connectionString: databaseUrl });
      await player.connect();
      await player.query(`set search_path to ${SCHEMA}, public`);
      try {
        // The player's attempt is inserted but not yet committed...
        await player.query('begin');
        await player.query('insert into attempt (puzzle_id, anon_id) values ($1, $2)', [
          puzzleId,
          crypto.randomUUID(),
        ]);

        // ...when the override starts. It must wait for the player, and then see the attempt.
        let settled = false;
        const outcome = rejection(overridePuzzle(client, MODE, day(1), 'Beta Quest', TODAY)).finally(
          () => {
            settled = true;
          },
        );
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(settled).toBe(false);

        await player.query('commit');
        expect(await outcome).toMatch(/already has 1 attempt/);
        expect((await puzzleFor(day(1)))?.name).toBe('Alpha Quest');
      } finally {
        await player.end();
      }
    });
  });
});
