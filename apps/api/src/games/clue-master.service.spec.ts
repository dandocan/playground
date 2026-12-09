import { BadRequestException, ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { answerGame, otherGameId, puzzle } from '../../test/fixtures.js';
import { buildState, ClueMasterService } from './clue-master.service.js';
import { MAX_GUESSES } from './clues.js';
import type { GamesRepository } from './games.repository.js';
import type { ImageSigner } from './images/image-token.js';
import type { AttemptRow, Player } from './types.js';

const now = new Date('2026-12-10T12:00:00Z');

const attempt = (
  status: AttemptRow['status'],
  wrong: number,
  correctLast = false,
): AttemptRow => ({
  id: 'attempt',
  status,
  guessCount: wrong + (correctLast ? 1 : 0),
  guesses: [
    ...Array.from({ length: wrong }, (_unused, index) => ({
      position: index + 1,
      gameId: index % 2 === 0 ? otherGameId : null,
      name: index % 2 === 0 ? 'Some Game' : null,
      releaseDate: index % 2 === 0 ? '2001-01-01' : null,
      correct: false,
    })),
    ...(correctLast
      ? [
          {
            position: wrong + 1,
            gameId: answerGame.id,
            name: answerGame.name,
            releaseDate: answerGame.releaseDate,
            correct: true,
          },
        ]
      : []),
  ],
});

const imageUrl = (stage: string) => `/api/games/images/test-token.${stage}`;

const state = (attemptRow: AttemptRow | null) =>
  buildState({ puzzle, attempt: attemptRow, signedIn: false, now, results: null, imageUrl });

describe('buildState', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });
  afterEach(() => vi.useRealTimers());

  it('gives a new player the first clue only', () => {
    const result = state(null);

    expect(result).toMatchObject({
      mode: 'clue-master',
      puzzleNumber: 4,
      date: '2026-12-10',
      nextPuzzleAt: '2026-12-11T00:00:00.000Z',
      status: 'playing',
      maxGuesses: MAX_GUESSES,
      totalClues: 11,
      guesses: [],
      answer: null,
      results: null,
    });
    expect(result.clues).toHaveLength(1);
  });

  it('unlocks one more clue per wrong guess, skips included', () => {
    expect(state(attempt('playing', 3)).clues).toHaveLength(4);
    expect(state(attempt('playing', 10)).clues).toHaveLength(11);
  });

  it('signs a picture link only for picture clues the player has earned', () => {
    const sign = vi.fn(imageUrl);
    const build = (wrong: number) =>
      buildState({
        puzzle,
        attempt: attempt('playing', wrong),
        signedIn: false,
        now,
        results: null,
        imageUrl: sign,
      });

    build(7);
    expect(sign).not.toHaveBeenCalled();

    const result = build(9);
    expect(sign.mock.calls.map(([stage]) => stage)).toEqual(['cover', 'screenshot-crop']);
    expect(result.clues.filter((clue) => clue.kind === 'image')).toMatchObject([
      { stage: 'cover', url: '/api/games/images/test-token.cover' },
      { stage: 'screenshot-crop', url: '/api/games/images/test-token.screenshot-crop' },
    ]);
  });

  it('gives text clues no link', () => {
    const clues = state(attempt('playing', 3)).clues;

    expect(clues.every((clue) => clue.kind === 'text' && !('url' in clue))).toBe(true);
  });

  it('lists the guesses with names and years, and skips as empty entries', () => {
    const { guesses } = state(attempt('playing', 2));

    expect(guesses).toEqual([
      { position: 1, gameId: otherGameId, name: 'Some Game', year: 2001, correct: false },
      { position: 2, gameId: null, name: null, year: null, correct: false },
    ]);
  });

  it('never exposes the answer or a locked clue while playing', () => {
    const json = JSON.stringify(state(attempt('playing', 4)));

    // After four wrong guesses clues 1 to 5 are open; everything from the themes clue on is locked.
    expect(json).not.toContain(answerGame.id);
    expect(json).not.toContain('Witcher');
    expect(json).not.toContain('Fantasy');
    expect(json).not.toContain('Third person');
    expect(json).not.toContain('Description');
    expect(json).not.toContain('coaarl');
    expect(json).not.toContain('"screenshot-crop"');
    expect(json).not.toContain('"cover"');
    expect(json).toContain('CD Projekt RED');
  });

  it('reveals the answer and every clue once won', () => {
    const result = state(attempt('won', 2, true));

    expect(result.status).toBe('won');
    expect(result.clues).toHaveLength(11);
    expect(result.answer).toEqual({
      id: answerGame.id,
      name: 'The Witcher 3: Wild Hunt',
      year: 2015,
      coverUrl: answerGame.coverUrl,
    });
  });

  it('reveals the answer once lost', () => {
    expect(state(attempt('lost', MAX_GUESSES)).answer?.name).toBe(answerGame.name);
  });

  it('only includes results for a finished puzzle', () => {
    const results = { players: 2, wins: 1, losses: 1, distribution: [], betterThan: 50 };
    const playing = buildState({ puzzle, attempt: attempt('playing', 1), signedIn: true, now, results, imageUrl });
    const won = buildState({ puzzle, attempt: attempt('won', 0, true), signedIn: true, now, results, imageUrl });

    expect(playing.results).toBeNull();
    expect(won.results).toEqual(results);
    expect(won.signedIn).toBe(true);
  });
});

describe('ClueMasterService', () => {
  const user: Player = { kind: 'user', id: 'user-1' };
  const anon: Player = { kind: 'anon', id: '55555555-5555-4555-8555-555555555555' };

  const repository = {
    getOrCreatePuzzle: vi.fn<GamesRepository['getOrCreatePuzzle']>(),
    getAttempt: vi.fn<GamesRepository['getAttempt']>(),
    recordGuess: vi.fn<GamesRepository['recordGuess']>(),
    getOutcomeCounts: vi.fn<GamesRepository['getOutcomeCounts']>(),
    getHistory: vi.fn<GamesRepository['getHistory']>(),
    claimAnonymous: vi.fn<GamesRepository['claimAnonymous']>(),
    searchGames: vi.fn<GamesRepository['searchGames']>(),
  };
  const service = new ClueMasterService(
    repository as unknown as GamesRepository,
    { url: imageUrl } as unknown as ImageSigner,
  );

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    for (const fn of Object.values(repository)) fn.mockReset();
    repository.getOrCreatePuzzle.mockResolvedValue(puzzle);
    repository.getAttempt.mockResolvedValue(null);
    repository.getOutcomeCounts.mockResolvedValue([]);
    repository.getHistory.mockResolvedValue([]);
  });
  afterEach(() => vi.useRealTimers());

  it("asks for today's puzzle in UTC", async () => {
    await service.getToday(anon);

    expect(repository.getOrCreatePuzzle).toHaveBeenCalledWith('clue-master', '2026-12-10');
  });

  it('reports a missing catalogue as service unavailable', async () => {
    repository.getOrCreatePuzzle.mockResolvedValue(null);

    await expect(service.getToday(anon)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('does not look up an attempt for a player without an identity', async () => {
    const result = await service.getToday({ kind: 'none' });

    expect(result.clues).toHaveLength(1);
    expect(result.signedIn).toBe(false);
  });

  it('loads the results only when the puzzle is finished', async () => {
    repository.getAttempt.mockResolvedValue(attempt('playing', 2));
    await service.getToday(user);
    expect(repository.getOutcomeCounts).not.toHaveBeenCalled();

    repository.getAttempt.mockResolvedValue(attempt('won', 1, true));
    repository.getOutcomeCounts.mockResolvedValue([
      { status: 'won', guessCount: 2, count: 1 },
      { status: 'lost', guessCount: 11, count: 1 },
    ]);
    const result = await service.getToday(user);

    expect(result.results).toMatchObject({ players: 2, betterThan: 50 });
  });

  it('records a guess and returns the new state', async () => {
    repository.recordGuess.mockResolvedValue({ status: 'recorded' });
    repository.getAttempt.mockResolvedValue(attempt('playing', 1));

    const result = await service.submitGuess(anon, { position: 1, gameId: otherGameId });

    expect(repository.recordGuess).toHaveBeenCalledWith({
      puzzleId: puzzle.id,
      player: anon,
      answerGameId: answerGame.id,
      input: { position: 1, gameId: otherGameId },
    });
    expect(result.clues).toHaveLength(2);
  });

  it.each(['finished', 'stale', 'duplicate'] as const)(
    'answers a %s guess with 409 so the client can refresh',
    async (reason) => {
      repository.recordGuess.mockResolvedValue({ status: 'rejected', reason });

      await expect(
        service.submitGuess(anon, { position: 1, gameId: otherGameId }),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('answers a guess for an unknown game with 400', async () => {
    repository.recordGuess.mockResolvedValue({ status: 'rejected', reason: 'unknown-game' });

    await expect(
      service.submitGuess(anon, { position: 1, gameId: otherGameId }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('shows no personal stats to a player without an identity', async () => {
    await expect(service.getStats({ kind: 'none' })).resolves.toEqual({
      personal: null,
      today: null,
    });
  });

  it("keeps today's results hidden until the player has finished", async () => {
    repository.getAttempt.mockResolvedValue(attempt('playing', 3));
    repository.getHistory.mockResolvedValue([
      { date: '2026-12-09', status: 'won', guessCount: 4 },
    ]);

    const stats = await service.getStats(user);

    expect(stats.today).toBeNull();
    expect(stats.personal).toMatchObject({ played: 1, currentStreak: 1 });
    expect(repository.getOutcomeCounts).not.toHaveBeenCalled();
  });

  it('delegates claiming and searching', async () => {
    repository.searchGames.mockResolvedValue([]);

    await service.claimAnonymous('user-1', anon.id);
    await service.search('witcher');

    expect(repository.claimAnonymous).toHaveBeenCalledWith('user-1', anon.id);
    expect(repository.searchGames).toHaveBeenCalledWith('witcher');
  });
});
