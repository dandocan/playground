import {
  isAnswerEligible,
  normaliseName,
  type GameRecord,
} from '../scripts/games-import/lib.mjs';
import { igdb, toRecord } from '../scripts/games-import/providers/igdb.mjs';

const complete: GameRecord = {
  source: 'igdb',
  source_id: '1',
  name: 'Example',
  slug: 'example',
  release_date: '2015-05-19',
  summary: 'An example.',
  developers: ['Dev'],
  publishers: ['Pub'],
  genres: ['RPG'],
  platforms: ['PC'],
  themes: [],
  game_modes: [],
  perspectives: [],
  franchises: [],
  alt_names: [],
  cover_url: 'https://example.test/cover.jpg',
  screenshot_urls: ['a', 'b', 'c'],
  popularity: 500,
  answer_candidate: true,
};

describe('normaliseName', () => {
  it('lower-cases and strips accents and punctuation', () => {
    expect(normaliseName('Pokémon Red & Blue: Special!')).toBe(
      'pokemon red blue special',
    );
    expect(normaliseName('Ōkami')).toBe('okami');
    expect(normaliseName('ＦＩＮＡＬ  FANTASY VII')).toBe('final fantasy vii');
  });

  it('keeps letters from other scripts, including marks that change the letter', () => {
    expect(normaliseName('ドラゴンクエスト XI')).toBe(
      'ドラゴンクエスト xi'.normalize('NFKD'),
    );
    expect(normaliseName('ドラゴン')).not.toBe(normaliseName('トラコン'));
  });
});

describe('isAnswerEligible', () => {
  it('accepts a complete, popular base game', () => {
    expect(isAnswerEligible(complete, 120)).toBe(true);
  });

  it.each<[string, Partial<GameRecord>]>([
    ['not an answer type', { answer_candidate: false }],
    ['too few ratings', { popularity: 119 }],
    ['no release date', { release_date: null }],
    ['no summary', { summary: null }],
    ['no cover', { cover_url: null }],
    ['only two screenshots', { screenshot_urls: ['a', 'b'] }],
    ['no developer', { developers: [] }],
    ['no publisher', { publishers: [] }],
    ['no genre', { genres: [] }],
    ['no platform', { platforms: [] }],
  ])('rejects a game with %s', (_name, change) => {
    expect(isAnswerEligible({ ...complete, ...change }, 120)).toBe(false);
  });
});

describe('IGDB toRecord', () => {
  const raw = {
    id: 1942,
    name: 'The Witcher 3: Wild Hunt',
    slug: 'the-witcher-3-wild-hunt',
    first_release_date: 1431993600,
    summary: '  An open-world RPG.  ',
    total_rating_count: 5592,
    game_type: 0,
    genres: [{ name: 'Role-playing (RPG)' }, { name: 'Adventure' }],
    platforms: [{ name: 'PC (Microsoft Windows)' }, { name: 'PlayStation 4' }],
    franchises: [{ name: 'The Witcher' }],
    collections: [{ name: 'The Witcher' }, { name: 'Open world games' }],
    alternative_names: [{ name: 'Witcher III' }],
    cover: { image_id: 'coaarl' },
    screenshots: [{ image_id: 'sctj8u' }, { image_id: 'sctj8u' }, { image_id: 'abc' }],
    involved_companies: [
      { company: { name: 'WB Games' }, developer: false, publisher: true },
      { company: { name: 'CD Projekt RED' }, developer: true, publisher: false },
      { company: { name: 'Saber Interactive' }, developer: false, publisher: false },
      { company: { name: 'CD Projekt RED' }, developer: true, publisher: true },
    ],
  };

  it('maps fields and builds image URLs', () => {
    const record = toRecord(raw);

    expect(record).toMatchObject({
      source: 'igdb',
      source_id: '1942',
      slug: 'the-witcher-3-wild-hunt',
      release_date: '2015-05-19',
      summary: 'An open-world RPG.',
      popularity: 5592,
      answer_candidate: true,
      cover_url: 'https://images.igdb.com/igdb/image/upload/t_cover_big/coaarl.jpg',
      alt_names: ['Witcher III'],
    });
    expect(record.screenshot_urls).toEqual([
      'https://images.igdb.com/igdb/image/upload/t_1080p/sctj8u.jpg',
      'https://images.igdb.com/igdb/image/upload/t_1080p/abc.jpg',
    ]);
  });

  it('splits companies by role, ignores support studios and removes duplicates', () => {
    const record = toRecord(raw);

    expect(record.developers).toEqual(['CD Projekt RED']);
    expect(record.publishers).toEqual(['WB Games', 'CD Projekt RED']);
  });

  it('merges franchises and collections without duplicates', () => {
    expect(toRecord(raw).franchises).toEqual(['The Witcher', 'Open world games']);
  });

  it('only lets main games and remakes be answers', () => {
    const type = (game_type: number) => toRecord({ ...raw, game_type }).answer_candidate;

    expect([0, 8].map(type)).toEqual([true, true]);
    expect([1, 3, 9, 10, 11].map(type)).toEqual([false, false, false, false, false]);
  });

  it('copes with missing fields', () => {
    const record = toRecord({ id: 7, name: 'Bare', game_type: 0 });

    expect(record).toMatchObject({
      release_date: null,
      summary: null,
      cover_url: null,
      developers: [],
      screenshot_urls: [],
      popularity: 0,
      slug: '7',
    });
  });
});

describe('IGDB fetchGames', () => {
  const env = { TWITCH_CLIENT_ID: 'id', TWITCH_CLIENT_SECRET: 'top-secret' };

  function fakeApi(pageSizes: number[], failures: number[] = []) {
    const bodies: string[] = [];
    let call = 0;
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).includes('oauth2/token')) {
        return Response.json({ access_token: 'token' });
      }
      bodies.push(String(init?.body));
      const status = failures.shift();
      if (status) return new Response('', { status });
      const size = pageSizes[call++] ?? 0;
      return Response.json(
        Array.from({ length: size }, (_unused, index) => ({
          id: call * 1000 + index,
          name: `Game ${call}-${index}`,
        })),
      );
    });
    return { fetchImpl: fetchImpl as unknown as typeof fetch, bodies };
  }

  async function collect(options: Partial<Parameters<typeof igdb.fetchGames>[0]> & { fetchImpl: typeof fetch }) {
    const pages: GameRecord[][] = [];
    for await (const page of igdb.fetchGames({
      env,
      minPopularity: 10,
      sleep: async () => undefined,
      ...options,
    })) {
      pages.push(page);
    }
    return pages;
  }

  it('pages by offset until a short page, filtering on the popularity floor', async () => {
    const { fetchImpl, bodies } = fakeApi([500, 500, 120]);

    const pages = await collect({ fetchImpl, minPopularity: 25 });

    expect(pages.map((page) => page.length)).toEqual([500, 500, 120]);
    expect(bodies.map((body) => body.match(/offset (\d+)/)?.[1])).toEqual(['0', '500', '1000']);
    expect(bodies[0]).toContain('total_rating_count >= 25');
    expect(bodies[0]).toContain('version_parent = null');
    expect(bodies[0]).toContain('game_type = (0,8,9,10)');
  });

  it('stops at the limit', async () => {
    const { fetchImpl, bodies } = fakeApi([500, 100]);

    const pages = await collect({ fetchImpl, limit: 600 });

    expect(pages.flat()).toHaveLength(600);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toContain('limit 100;');
  });

  it('waits between requests to stay under the rate limit', async () => {
    const { fetchImpl } = fakeApi([500, 0]);
    const sleep = vi.fn(async () => undefined);

    // The clock never advances, so the second request has to wait the full gap.
    await collect({ fetchImpl, sleep, now: () => 1_000 });

    expect(sleep).toHaveBeenCalledWith(350);
  });

  it('retries a rate-limited request and then continues', async () => {
    const { fetchImpl, bodies } = fakeApi([3], [429]);
    const sleep = vi.fn(async () => undefined);

    const pages = await collect({ fetchImpl, sleep });

    expect(pages.flat()).toHaveLength(3);
    expect(bodies).toHaveLength(2);
    expect(sleep).toHaveBeenCalledWith(1000);
  });

  it('gives up on a persistent failure without leaking credentials', async () => {
    const { fetchImpl } = fakeApi([], [500, 500, 500, 500, 500]);

    const error = await collect({ fetchImpl }).catch((caught: Error) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('500');
    expect((error as Error).message).not.toContain('top-secret');
  });

  it('does not retry a client error', async () => {
    const { fetchImpl, bodies } = fakeApi([], [400]);

    await expect(collect({ fetchImpl })).rejects.toThrow('400');
    expect(bodies).toHaveLength(1);
  });
});
