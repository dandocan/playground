import { MAX_GUESSES } from './clues.js';
import { daysBetween } from './puzzle-date.js';
import type {
  HistoryRow,
  OutcomeCount,
  PlayerStats,
  PuzzleResults,
} from './types.js';

// Personal statistics from a player's finished puzzles. A streak is consecutive calendar days
// with a win; a loss or a missed day ends it. A streak that ended yesterday still counts as
// current while today's puzzle is unplayed.
export function computePlayerStats(
  history: HistoryRow[],
  today: string,
): PlayerStats {
  const distribution = new Array<number>(MAX_GUESSES).fill(0);
  const winDates: string[] = [];
  let losses = 0;
  for (const row of history) {
    if (row.status === 'won') {
      distribution[row.guessCount - 1]++;
      winDates.push(row.date);
    } else {
      losses++;
    }
  }
  winDates.sort();

  let bestStreak = 0;
  let run = 0;
  for (let index = 0; index < winDates.length; index++) {
    const consecutive =
      index > 0 && daysBetween(winDates[index - 1], winDates[index]) === 1;
    run = consecutive ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
  }

  const wonOn = new Set(winDates);
  let cursor = today;
  if (!wonOn.has(cursor)) {
    const yesterday = new Date(`${today}T00:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    cursor = yesterday.toISOString().slice(0, 10);
  }
  let currentStreak = 0;
  while (wonOn.has(cursor)) {
    currentStreak++;
    const previous = new Date(`${cursor}T00:00:00Z`);
    previous.setUTCDate(previous.getUTCDate() - 1);
    cursor = previous.toISOString().slice(0, 10);
  }

  const played = history.length;
  const wins = winDates.length;
  return {
    played,
    wins,
    losses,
    winRate: played === 0 ? 0 : Math.round((wins / played) * 100),
    currentStreak,
    bestStreak,
    distribution,
  };
}

// How everyone did on one puzzle. `mine` is the finished player's own outcome, used to say how
// many players they beat.
export function computePuzzleResults(
  counts: OutcomeCount[],
  mine?: { status: 'won' | 'lost'; guessCount: number },
): PuzzleResults {
  const distribution = new Array<number>(MAX_GUESSES).fill(0);
  let wins = 0;
  let losses = 0;
  for (const row of counts) {
    if (row.status === 'won') {
      distribution[row.guessCount - 1] += row.count;
      wins += row.count;
    } else {
      losses += row.count;
    }
  }
  const players = wins + losses;

  let betterThan: number | null = null;
  if (mine?.status === 'won' && players > 1) {
    const slower = distribution
      .slice(mine.guessCount)
      .reduce((sum, count) => sum + count, 0);
    betterThan = Math.round(((slower + losses) / players) * 100);
  }
  return { players, wins, losses, distribution, betterThan };
}
