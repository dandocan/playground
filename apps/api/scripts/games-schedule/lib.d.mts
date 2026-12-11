import type { Client } from 'pg';

export const DEFAULT_MODE: string;

export class ScheduleError extends Error {}

export function assertDate(text: string, name?: string): string;
export function todayUtc(now?: Date): string;
export function addDays(date: string, days: number): string;
export function dateRange(from: string, days: number): string[];

export function ensurePuzzles(
  client: Client,
  mode: string,
  dates: string[],
): Promise<{ date: string; created: boolean; name: string }[]>;

export function listUpcoming(
  client: Client,
  mode: string,
  from: string,
  days: number,
): Promise<{ date: string; name: string; release_date: string | null; attempts: number }[]>;

export function overridePuzzle(
  client: Client,
  mode: string,
  date: string,
  reference: string,
  today: string,
): Promise<{ date: string; name: string; previous: string | null }>;
