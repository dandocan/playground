// The first puzzle is number 1. Dates are UTC calendar days ("2026-12-07").
export const FIRST_PUZZLE_DATE = '2026-12-07';

const DAY_MS = 86_400_000;

export const toDateString = (date: Date) => date.toISOString().slice(0, 10);

const dayNumber = (date: string) => Date.UTC(
  Number(date.slice(0, 4)),
  Number(date.slice(5, 7)) - 1,
  Number(date.slice(8, 10)),
) / DAY_MS;

export function daysBetween(from: string, to: string): number {
  return Math.round(dayNumber(to) - dayNumber(from));
}

export function puzzleNumber(date: string): number {
  return Math.max(1, daysBetween(FIRST_PUZZLE_DATE, date) + 1);
}

// When the next puzzle appears: the coming UTC midnight.
export function nextPuzzleAt(now: Date): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  ).toISOString();
}
