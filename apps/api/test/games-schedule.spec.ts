import {
  ScheduleError,
  addDays,
  assertDate,
  dateRange,
  todayUtc,
} from '../scripts/games-schedule/lib.mjs';

describe('games:schedule dates', () => {
  it('adds days across month, year and leap-day boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 2)).toBe('2028-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-11', 0)).toBe('2026-12-11');
  });

  it('covers today and the given number of days after it', () => {
    expect(dateRange('2026-12-30', 3)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(dateRange('2026-12-11', 0)).toEqual(['2026-12-11']);
    expect(dateRange('2026-12-11', 14)).toHaveLength(15);
  });

  it('uses the UTC day, whatever the local time', () => {
    expect(todayUtc(new Date('2026-12-11T23:59:59.999Z'))).toBe('2026-12-11');
    expect(todayUtc(new Date('2026-12-12T00:00:00.000Z'))).toBe('2026-12-12');
  });

  it.each(['2026-13-01', '2026-02-30', '2026-1-1', '12/11/2026', '', 'tomorrow', '2026-12-11T00:00'])(
    'rejects %j as a date',
    (text) => {
      expect(() => assertDate(text, '--date')).toThrow(ScheduleError);
    },
  );

  it('accepts a real date, including a leap day', () => {
    expect(assertDate('2028-02-29')).toBe('2028-02-29');
  });
});
