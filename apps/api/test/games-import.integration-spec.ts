import pg from 'pg';
import {
  upsertGames,
  type GameRecord,
} from '../scripts/games-import/lib.mjs';

// Needs the games schema (`pnpm db:migrate`). Skipped unless TEST_DATABASE_URL is set; see
// apps/api/docs/README.md.
const databaseUrl = process.env.TEST_DATABASE_URL;

const record = (sourceId: string, change: Partial<GameRecord> = {}): GameRecord => ({
  source: 'import-test',
  source_id: sourceId,
  name: `Pokémon ${sourceId}`,
  slug: `pokemon-${sourceId}`,
  release_date: '1999-09-28',
  summary: 'A summary.',
  developers: ['Game Freak'],
  publishers: ['Nintendo', 'The Pokémon Company'],
  genres: ['RPG'],
  platforms: ['Game Boy'],
  themes: ['Fantasy'],
  game_modes: ['Single player'],
  perspectives: ['Third person'],
  franchises: ['Pokémon'],
  alt_names: ['Pocket Monsters'],
  cover_url: 'https://images.igdb.com/igdb/image/upload/t_cover_big/x.jpg',
  screenshot_urls: ['a', 'b', 'c'],
  popularity: 900,
  answer_candidate: true,
  ...change,
});

describe.skipIf(!databaseUrl)('game catalogue upsert', () => {
  let client: pg.Client;
  const options = { answerMinPopularity: 120 };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
  });

  afterAll(async () => {
    await client.query(`delete from game where source = 'import-test'`);
    await client.end();
  });

  const rows = async () =>
    (
      await client.query(
        `select *, release_date::text as release_date_text from game where source = 'import-test' order by source_id`,
      )
    ).rows;

  it('stores every field, including arrays, dates and the normalised search name', async () => {
    const result = await upsertGames(client, [record('1')], options);

    expect(result).toEqual({ written: 1, eligible: 1 });
    const [row] = await rows();
    expect(row).toMatchObject({
      name: 'Pokémon 1',
      search_name: 'pokemon 1',
      publishers: ['Nintendo', 'The Pokémon Company'],
      screenshot_urls: ['a', 'b', 'c'],
      popularity: 900,
      answer_eligible: true,
    });
    expect(row.release_date_text).toBe('1999-09-28');
  });

  it('refreshes an existing game instead of duplicating it', async () => {
    await upsertGames(client, [record('1', { popularity: 50, genres: ['Adventure'] })], options);

    const all = await rows();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({
      popularity: 50,
      genres: ['Adventure'],
      answer_eligible: false,
    });
  });

  it('writes a batch, flags eligibility per game and tolerates empty arrays and nulls', async () => {
    const result = await upsertGames(
      client,
      [
        record('2'),
        record('3', { answer_candidate: false }),
        record('4', { release_date: null, summary: null, cover_url: null, themes: [], screenshot_urls: [] }),
        record('2'),
      ],
      options,
    );

    expect(result).toEqual({ written: 3, eligible: 1 });
    const all = await rows();
    expect(all.map((row) => [row.source_id, row.answer_eligible])).toEqual([
      ['1', false],
      ['2', true],
      ['3', false],
      ['4', false],
    ]);
    expect(all[3]).toMatchObject({ release_date_text: null, summary: null, themes: [] });
  });

  it('does nothing for an empty page', async () => {
    expect(await upsertGames(client, [], options)).toEqual({ written: 0, eligible: 0 });
  });

  it('can be found by an accent-insensitive trigram search', async () => {
    const { rows: found } = await client.query(
      `select source_id from game where source = 'import-test' and search_name % $1 order by source_id`,
      ['pokemon 2'],
    );

    expect(found.map((row) => row.source_id)).toContain('2');
  });
});
