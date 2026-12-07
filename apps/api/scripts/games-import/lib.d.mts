import type { Client } from 'pg';

// What every provider produces. Provider-specific ids and image sizes are resolved before this
// point, so the database, API and UI never depend on which provider filled the catalogue.
export type GameRecord = {
  source: string;
  source_id: string;
  name: string;
  slug: string;
  release_date: string | null;
  summary: string | null;
  developers: string[];
  publishers: string[];
  genres: string[];
  platforms: string[];
  themes: string[];
  game_modes: string[];
  perspectives: string[];
  franchises: string[];
  alt_names: string[];
  cover_url: string | null;
  screenshot_urls: string[];
  popularity: number;
  // Whether the provider considers this a base game that may be an answer (not DLC or an edition).
  answer_candidate: boolean;
};

export const MIN_SCREENSHOTS: number;
export function normaliseName(name: string): string;
export function isAnswerEligible(
  record: GameRecord,
  minPopularity: number,
): boolean;
export function upsertGames(
  client: Pick<Client, 'query'>,
  records: GameRecord[],
  options: { answerMinPopularity: number },
): Promise<{ written: number; eligible: number }>;
