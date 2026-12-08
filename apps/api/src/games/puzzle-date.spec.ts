import { daysBetween, nextPuzzleAt, puzzleNumber, toDateString } from './puzzle-date.js';

describe('puzzle dates', () => {
  it('uses the UTC calendar day', () => {
    expect(toDateString(new Date('2026-12-10T23:59:59Z'))).toBe('2026-12-10');
    expect(toDateString(new Date('2026-12-11T00:00:00Z'))).toBe('2026-12-11');
  });

  it('numbers puzzles from the first one', () => {
    expect(puzzleNumber('2026-12-07')).toBe(1);
    expect(puzzleNumber('2026-12-08')).toBe(2);
    expect(puzzleNumber('2027-01-01')).toBe(26);
  });

  it('never goes below 1', () => {
    expect(puzzleNumber('2026-01-01')).toBe(1);
  });

  it('counts days across months, years and leap days', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
  });

  it('counts down to the next UTC midnight', () => {
    expect(nextPuzzleAt(new Date('2026-12-10T08:30:00Z'))).toBe('2026-12-11T00:00:00.000Z');
    expect(nextPuzzleAt(new Date('2026-12-31T23:59:59Z'))).toBe('2027-01-01T00:00:00.000Z');
  });
});
