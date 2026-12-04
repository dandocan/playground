import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

// Needs a Postgres database that already has the Better Auth schema (`pnpm db:migrate`).
// Skipped unless TEST_DATABASE_URL is set; see apps/api/docs/README.md.
const databaseUrl = process.env.TEST_DATABASE_URL;
const script = fileURLToPath(new URL('../scripts/migrate.mjs', import.meta.url));

function migrate() {
  return spawnSync(process.execPath, [script], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_URL_UNPOOLED: databaseUrl },
  });
}

describe.skipIf(!databaseUrl)('games schema migrations', () => {
  let client: pg.Client;
  let puzzleId: string;
  const gameIds: string[] = [];

  beforeAll(async () => {
    client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    for (const sourceId of ['schema-test-1', 'schema-test-2']) {
      const { rows } = await client.query(
        `insert into game (source, source_id, name, slug, search_name)
         values ('test', $1, $1, $1, $1) returning id`,
        [sourceId],
      );
      gameIds.push(rows[0].id);
    }
    const { rows } = await client.query(
      `insert into puzzle (mode, puzzle_date, game_id) values ('schema-test', current_date, $1) returning id`,
      [gameIds[0]],
    );
    puzzleId = rows[0].id;
  });

  afterAll(async () => {
    await client.query(`delete from puzzle where mode = 'schema-test'`);
    await client.query(`delete from game where source = 'test'`);
    await client.end();
  });

  it('applies cleanly and a second run does nothing', () => {
    const first = migrate();
    expect(first.status, first.stderr).toBe(0);
    const second = migrate();
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain('up to date');
  });

  it('records each applied file once', async () => {
    const { rows } = await client.query(
      `select name from schema_migrations where name = '0001_games.sql'`,
    );
    expect(rows).toHaveLength(1);
  });

  it('requires exactly one identity on an attempt', async () => {
    const anon = crypto.randomUUID();
    await expect(
      client.query(`insert into attempt (puzzle_id) values ($1)`, [puzzleId]),
    ).rejects.toThrow(/check constraint/);
    await expect(
      client.query(
        `insert into attempt (puzzle_id, user_id, anon_id) values ($1, 'x', $2)`,
        [puzzleId, anon],
      ),
    ).rejects.toThrow(/check constraint/);
  });

  it('allows one attempt per anonymous player and puzzle', async () => {
    const anon = crypto.randomUUID();
    const insert = () =>
      client.query(
        `insert into attempt (puzzle_id, anon_id) values ($1, $2) returning id`,
        [puzzleId, anon],
      );
    await insert();
    await expect(insert()).rejects.toThrow(/unique/);
  });

  it('rejects an attempt for an unknown user', async () => {
    await expect(
      client.query(
        `insert into attempt (puzzle_id, user_id) values ($1, 'no-such-user')`,
        [puzzleId],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it('allows several skips but not the same game twice', async () => {
    const { rows } = await client.query(
      `insert into attempt (puzzle_id, anon_id) values ($1, $2) returning id`,
      [puzzleId, crypto.randomUUID()],
    );
    const attempt = rows[0].id;
    const guess = (position: number, game: string | null) =>
      client.query(
        `insert into guess (attempt_id, position, game_id) values ($1, $2, $3)`,
        [attempt, position, game],
      );

    await guess(1, null);
    await guess(2, null);
    await guess(3, gameIds[1]);
    await expect(guess(4, gameIds[1])).rejects.toThrow(/unique/);
    await expect(guess(3, gameIds[0])).rejects.toThrow(/duplicate key|unique/);
  });
});
