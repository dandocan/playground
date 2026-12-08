import { MAX_GUESSES } from './clues.js';
import { computePlayerStats, computePuzzleResults } from './stats.js';
import type { HistoryRow } from './types.js';

const won = (date: string, guessCount: number): HistoryRow => ({
  date,
  status: 'won',
  guessCount,
});
const lost = (date: string): HistoryRow => ({
  date,
  status: 'lost',
  guessCount: MAX_GUESSES,
});

describe('computePlayerStats', () => {
  it('is empty for a new player', () => {
    expect(computePlayerStats([], '2026-12-10')).toEqual({
      played: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      currentStreak: 0,
      bestStreak: 0,
      distribution: new Array(MAX_GUESSES).fill(0),
    });
  });

  it('counts results and the guess distribution', () => {
    const stats = computePlayerStats(
      [won('2026-12-07', 3), won('2026-12-08', 3), lost('2026-12-09'), won('2026-12-10', 1)],
      '2026-12-10',
    );

    expect(stats).toMatchObject({ played: 4, wins: 3, losses: 1, winRate: 75 });
    expect(stats.distribution[0]).toBe(1);
    expect(stats.distribution[2]).toBe(2);
  });

  it('counts consecutive winning days as the current streak', () => {
    const stats = computePlayerStats(
      [won('2026-12-08', 4), won('2026-12-09', 2), won('2026-12-10', 5)],
      '2026-12-10',
    );

    expect(stats).toMatchObject({ currentStreak: 3, bestStreak: 3 });
  });

  it('keeps the streak alive while today is not yet played', () => {
    const stats = computePlayerStats(
      [won('2026-12-08', 4), won('2026-12-09', 2)],
      '2026-12-10',
    );

    expect(stats.currentStreak).toBe(2);
  });

  it('ends the streak after a missed day', () => {
    const stats = computePlayerStats(
      [won('2026-12-06', 4), won('2026-12-07', 2)],
      '2026-12-10',
    );

    expect(stats).toMatchObject({ currentStreak: 0, bestStreak: 2 });
  });

  it('ends the streak after a loss but keeps the best one', () => {
    const stats = computePlayerStats(
      [won('2026-12-05', 1), won('2026-12-06', 1), won('2026-12-07', 1), lost('2026-12-08'), won('2026-12-09', 2)],
      '2026-12-09',
    );

    expect(stats).toMatchObject({ currentStreak: 1, bestStreak: 3 });
  });

  it('copes with month and year boundaries', () => {
    const stats = computePlayerStats(
      [won('2026-12-31', 2), won('2027-01-01', 2)],
      '2027-01-01',
    );

    expect(stats.currentStreak).toBe(2);
  });
});

describe('computePuzzleResults', () => {
  const counts = [
    { status: 'won' as const, guessCount: 2, count: 3 },
    { status: 'won' as const, guessCount: 5, count: 4 },
    { status: 'lost' as const, guessCount: MAX_GUESSES, count: 3 },
  ];

  it('summarises how everyone did', () => {
    const results = computePuzzleResults(counts);

    expect(results).toMatchObject({ players: 10, wins: 7, losses: 3, betterThan: null });
    expect(results.distribution[1]).toBe(3);
    expect(results.distribution[4]).toBe(4);
  });

  it('says how many players a winner beat: slower winners and everyone who lost', () => {
    expect(computePuzzleResults(counts, { status: 'won', guessCount: 2 }).betterThan).toBe(70);
    expect(computePuzzleResults(counts, { status: 'won', guessCount: 5 }).betterThan).toBe(30);
  });

  it('gives nobody a ranking for losing', () => {
    expect(computePuzzleResults(counts, { status: 'lost', guessCount: MAX_GUESSES }).betterThan).toBeNull();
  });

  it('gives a lone player no ranking', () => {
    const alone = computePuzzleResults([{ status: 'won', guessCount: 4, count: 1 }], {
      status: 'won',
      guessCount: 4,
    });

    expect(alone.betterThan).toBeNull();
  });
});
