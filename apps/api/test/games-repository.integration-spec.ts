import pg from 'pg';
import { GamesRepository } from '../src/games/games.repository.js';
import { normaliseName } from '../src/games/normalise-name.js';
import type { Player } from '../src/games/types.js';

// Needs the games schema (`pnpm db:migrate`). Skipped unless TEST_DATABASE_URL is set; see
// apps/api/docs/README.md. Every row it creates uses the mode prefix, game source or user id
// prefix below and is removed afterwards, but use a throwaway database all the same.
const databaseUrl = process.env.TEST_DATABASE_URL;

const MODE = `repo-test-${crypto.randomUUID().slice(0, 8)}`;
const SOURCE = 'repo-test';
const USER_A = `repo-test-user-a-${crypto.randomUUID().slice(0, 8)}`;
const USER_B = `repo-test-user-b-${crypto.randomUUID().slice(0, 8)}`;

const day = (offset: number) =>
  new Date(Date.UTC(2099, 0, 1 + offset)).toISOString().slice(0, 10);
const anon = (): Player => ({ kind: 'anon', id: crypto.randomUUID() });
const userPlayer = (id: string): Player => ({ kind: 'user', id });

const gameDefinitions = [
  'Zzqtest Alpha Quuxmid',
  'Zzqtest Beta',
  'Ōzzqtest Ōkami Saga',
  'Zzqtest Gamma Ray',
];

describe.skipIf(!databaseUrl)('GamesRepository', () => {
  let pool: pg.Pool;
  let repo: GamesRepository;
  const gameIds: string[] = [];

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: databaseUrl, max: 8 });
    repo = new GamesRepository(pool);
    for (const [index, name] of gameDefinitions.entries()) {
      const { rows } = await pool.query(
        `insert into game (source, source_id, name, slug, search_name, release_date, summary,
           developers, publishers, genres, platforms, cover_url, screenshot_urls, popularity,
           answer_eligible)
         values ($1, $2, $3, $2, $4, '2001-02-03', 'A summary.', '{Dev}', '{Pub}', '{RPG}',
           '{PC}', 'https://example.test/c.jpg', '{a,b,c}', $5, true) returning id`,
        [SOURCE, `repo-test-${index}`, name, normaliseName(name), 100 - index * 10],
      );
      gameIds.push(rows[0].id);
    }
    for (const id of [USER_A, USER_B]) {
      await pool.query(
        `insert into "user" (id, name, email, "emailVerified") values ($1, 'Test', $2, true)`,
        [id, `${id}@example.test`],
      );
    }
  });

  afterAll(async () => {
    await pool.query('delete from puzzle where mode = $1', [MODE]);
    await pool.query('delete from "user" where id = any($1)', [[USER_A, USER_B]]);
    await pool.query('delete from game where source = $1', [SOURCE]);
    await pool.end();
  });

  describe('puzzles', () => {
    it('creates exactly one puzzle when many requests arrive at once', async () => {
      const results = await Promise.all(
        Array.from({ length: 12 }, () => repo.getOrCreatePuzzle(MODE, day(0))),
      );

      expect(new Set(results.map((puzzle) => puzzle?.id)).size).toBe(1);
      expect(new Set(results.map((puzzle) => puzzle?.game.id)).size).toBe(1);
      const { rows } = await pool.query(
        'select count(*)::int as n from puzzle where mode = $1 and puzzle_date = $2',
        [MODE, day(0)],
      );
      expect(rows[0].n).toBe(1);
    });

    it("returns the pictures of the puzzle's game by puzzle id", async () => {
      const puzzle = await repo.getOrCreatePuzzle(MODE, day(0));
      const pictures = await repo.getPuzzleImages(puzzle?.id as string);

      expect(pictures).toEqual({
        coverUrl: puzzle?.game.coverUrl,
        screenshotUrls: puzzle?.game.screenshotUrls,
      });
      expect(pictures?.screenshotUrls.length).toBeGreaterThanOrEqual(3);
      expect(await repo.getPuzzleImages(crypto.randomUUID())).toBeNull();
    });

    it('returns the game with every clue field', async () => {
      const puzzle = await repo.getOrCreatePuzzle(MODE, day(0));

      expect(puzzle).toMatchObject({ mode: MODE, puzzleDate: day(0) });
      expect(puzzle?.game).toMatchObject({
        name: expect.any(String),
        developers: expect.any(Array),
        publishers: expect.any(Array),
        screenshotUrls: expect.any(Array),
      });
      expect(puzzle?.game.releaseDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('picks different games on consecutive days', async () => {
      const mode = `${MODE}-seq`;
      const picked: string[] = [];
      for (let offset = 0; offset < 4; offset++) {
        picked.push((await repo.getOrCreatePuzzle(mode, day(offset)))?.game.id as string);
      }
      await pool.query('delete from puzzle where mode = $1', [mode]);

      expect(new Set(picked).size).toBe(4);
    });
  });

  describe('guesses', () => {
    let puzzleId: string;
    let answerId: string;

    beforeAll(async () => {
      const puzzle = await repo.getOrCreatePuzzle(MODE, day(10));
      puzzleId = puzzle?.id as string;
      answerId = puzzle?.game.id as string;
    });

    const wrongGame = () => gameIds.find((id) => id !== answerId) as string;
    const guess = (player: Player, position: number, gameId: string | null) =>
      repo.recordGuess({
        puzzleId,
        player: player as Exclude<Player, { kind: 'none' }>,
        answerGameId: answerId,
        input: { position, gameId },
      });

    it('has no attempt until the first guess', async () => {
      expect(await repo.getAttempt(puzzleId, anon())).toBeNull();
      expect(await repo.getAttempt(puzzleId, { kind: 'none' })).toBeNull();
    });

    it('records guesses, skips and the win', async () => {
      const player = anon();

      expect(await guess(player, 1, null)).toEqual({ status: 'recorded' });
      expect(await guess(player, 2, wrongGame())).toEqual({ status: 'recorded' });
      expect(await guess(player, 3, answerId)).toEqual({ status: 'recorded' });

      const attempt = await repo.getAttempt(puzzleId, player);
      expect(attempt).toMatchObject({ status: 'won', guessCount: 3 });
      expect(attempt?.guesses.map((g) => [g.position, g.gameId === null, g.correct])).toEqual([
        [1, true, false],
        [2, false, false],
        [3, false, true],
      ]);
      expect(attempt?.guesses[1].name).toEqual(expect.any(String));
    });

    it('rejects a guess after the puzzle is finished', async () => {
      const player = anon();
      await guess(player, 1, answerId);

      expect(await guess(player, 2, null)).toEqual({ status: 'rejected', reason: 'finished' });
    });

    it('rejects a stale position and the same game twice', async () => {
      const player = anon();
      await guess(player, 1, wrongGame());

      expect(await guess(player, 1, null)).toEqual({ status: 'rejected', reason: 'stale' });
      expect(await guess(player, 3, null)).toEqual({ status: 'rejected', reason: 'stale' });
      expect(await guess(player, 2, wrongGame())).toEqual({
        status: 'rejected',
        reason: 'duplicate',
      });
      expect((await repo.getAttempt(puzzleId, player))?.guessCount).toBe(1);
    });

    it('loses after the eleventh wrong guess', async () => {
      const player = anon();
      for (let position = 1; position <= 11; position++) {
        expect(await guess(player, position, null)).toEqual({ status: 'recorded' });
      }

      expect(await repo.getAttempt(puzzleId, player)).toMatchObject({
        status: 'lost',
        guessCount: 11,
      });
    });

    it('rejects an unknown game and leaves no attempt behind', async () => {
      const player = anon();

      expect(await guess(player, 1, crypto.randomUUID())).toEqual({
        status: 'rejected',
        reason: 'unknown-game',
      });
      expect(await repo.getAttempt(puzzleId, player)).toBeNull();
    });

    it('lets only one of several simultaneous identical requests through', async () => {
      const player = anon();

      const results = await Promise.all(
        Array.from({ length: 8 }, () => guess(player, 1, null)),
      );

      expect(results.filter((result) => result.status === 'recorded')).toHaveLength(1);
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(7);
      const attempt = await repo.getAttempt(puzzleId, player);
      expect(attempt?.guessCount).toBe(1);
      expect(attempt?.guesses).toHaveLength(1);
    });

    it('keeps signed-in and anonymous attempts separate', async () => {
      const visitor = anon();
      await guess(userPlayer(USER_A), 1, null);

      expect(await repo.getAttempt(puzzleId, visitor)).toBeNull();
      expect(await repo.getAttempt(puzzleId, userPlayer(USER_A))).toMatchObject({ guessCount: 1 });
      expect(await repo.getAttempt(puzzleId, userPlayer(USER_B))).toBeNull();
    });

    it('summarises finished attempts and ignores those still playing', async () => {
      const { rows } = await pool.query(
        'select count(*)::int as n from attempt where puzzle_id = $1 and status <> $2',
        [puzzleId, 'playing'],
      );
      const counts = await repo.getOutcomeCounts(puzzleId);

      expect(counts.reduce((sum, row) => sum + row.count, 0)).toBe(rows[0].n);
      expect(counts.every((row) => row.status === 'won' || row.status === 'lost')).toBe(true);
    });
  });

  describe('history and claiming', () => {
    async function finish(mode: string, offset: number, player: Player, win: boolean) {
      const puzzle = await repo.getOrCreatePuzzle(mode, day(offset));
      const input = (position: number) =>
        position === 2 && win
          ? { position, gameId: puzzle?.game.id as string }
          : { position, gameId: null };
      const rounds = win ? 2 : 11;
      for (let position = 1; position <= rounds; position++) {
        await repo.recordGuess({
          puzzleId: puzzle?.id as string,
          player: player as Exclude<Player, { kind: 'none' }>,
          answerGameId: puzzle?.game.id as string,
          input: input(position),
        });
      }
      return puzzle?.id as string;
    }

    it("lists a player's finished puzzles in date order", async () => {
      const mode = `${MODE}-history`;
      const player = userPlayer(USER_A);
      await finish(mode, 20, player, true);
      await finish(mode, 21, player, false);
      await finish(mode, 22, player, true);
      // An unfinished puzzle is not part of the history.
      const open = await repo.getOrCreatePuzzle(mode, day(23));
      await repo.recordGuess({
        puzzleId: open?.id as string,
        player: player as Exclude<Player, { kind: 'none' }>,
        answerGameId: open?.game.id as string,
        input: { position: 1, gameId: null },
      });

      const history = await repo.getHistory(mode, player);
      await pool.query('delete from puzzle where mode = $1', [mode]);

      expect(history).toEqual([
        { date: day(20), status: 'won', guessCount: 2 },
        { date: day(21), status: 'lost', guessCount: 11 },
        { date: day(22), status: 'won', guessCount: 2 },
      ]);
    });

    it('has no history for someone without an identity', async () => {
      expect(await repo.getHistory(MODE, { kind: 'none' })).toEqual([]);
    });

    it('moves anonymous attempts to the account that signs in', async () => {
      const mode = `${MODE}-claim`;
      const visitor = anon();
      const first = await finish(mode, 30, visitor, true);
      const second = await finish(mode, 31, visitor, false);

      await repo.claimAnonymous(USER_B, (visitor as { id: string }).id);

      expect(await repo.getAttempt(first, visitor)).toBeNull();
      expect(await repo.getAttempt(first, userPlayer(USER_B))).toMatchObject({ status: 'won' });
      expect(await repo.getAttempt(second, userPlayer(USER_B))).toMatchObject({ status: 'lost' });
      await pool.query('delete from puzzle where mode = $1', [mode]);
    });

    it('keeps the account attempt when both played the same puzzle, and drops the anonymous one', async () => {
      const mode = `${MODE}-conflict`;
      const visitor = anon();
      const account = userPlayer(USER_A);
      const shared = await finish(mode, 40, account, false);
      await finish(mode, 40, visitor, true);
      const anonOnly = await finish(mode, 41, visitor, true);

      await repo.claimAnonymous(USER_A, (visitor as { id: string }).id);

      expect(await repo.getAttempt(shared, account)).toMatchObject({ status: 'lost' });
      expect(await repo.getAttempt(anonOnly, account)).toMatchObject({ status: 'won' });
      const { rows } = await pool.query(
        'select count(*)::int as n from attempt where anon_id = $1',
        [(visitor as { id: string }).id],
      );
      expect(rows[0].n).toBe(0);
      await pool.query('delete from puzzle where mode = $1', [mode]);
    });

    it('claiming with nothing to claim does nothing', async () => {
      await expect(repo.claimAnonymous(USER_B, crypto.randomUUID())).resolves.toBeUndefined();
    });
  });

  describe('search', () => {
    const names = async (query: string) => (await repo.searchGames(query)).map((hit) => hit.name);

    it('finds a game by a prefix of its name, best match first', async () => {
      expect((await names('zzqtest alp'))[0]).toBe('Zzqtest Alpha Quuxmid');
    });

    it('finds a game by a word in the middle of its name', async () => {
      expect(await names('quuxmid')).toEqual(['Zzqtest Alpha Quuxmid']);
    });

    it('ignores case, accents and punctuation', async () => {
      expect((await names('OZZQTEST okami'))[0]).toBe('Ōzzqtest Ōkami Saga');
      expect((await names('zzqtest: beta!'))[0]).toBe('Zzqtest Beta');
    });

    it('puts an exact name first, then prefix matches by popularity rather than name length', async () => {
      const prefix = await names('zzqtest');

      expect((await names('zzqtest beta'))[0]).toBe('Zzqtest Beta');
      // Alpha is the most popular and has the longest name; it still comes first.
      expect(prefix.slice(0, 3)).toEqual([
        'Zzqtest Alpha Quuxmid',
        'Zzqtest Beta',
        'Zzqtest Gamma Ray',
      ]);
    });

    it('tolerates a typo', async () => {
      expect(await names('zzqtest alpah quuxmid')).toContain('Zzqtest Alpha Quuxmid');
    });

    it('returns the game id and release year, at most eight hits', async () => {
      const [hit] = await repo.searchGames('zzqtest alpha');

      expect(hit).toEqual({ id: gameIds[0], name: 'Zzqtest Alpha Quuxmid', year: 2001 });
      expect((await repo.searchGames('the')).length).toBeLessThanOrEqual(8);
    });

    it('returns nothing for a query that is too short or empty after cleaning', async () => {
      expect(await repo.searchGames('a')).toEqual([]);
      expect(await repo.searchGames('!!')).toEqual([]);
      expect(await repo.searchGames('')).toEqual([]);
    });

    it('treats LIKE wildcards as ordinary text', async () => {
      // % and _ are removed by the normalisation, so they cannot widen the match.
      expect(await names('%%%zzqtest')).toEqual(await names('zzqtest'));
      expect(await repo.searchGames('_ _ _')).toEqual([]);
    });
  });
});
