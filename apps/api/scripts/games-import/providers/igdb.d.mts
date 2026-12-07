import type { GameRecord } from '../lib.mjs';

export function toRecord(raw: Record<string, any>): GameRecord;

export const igdb: {
  source: string;
  requiredEnv: string[];
  fetchGames(options: {
    env: Record<string, string | undefined>;
    minPopularity: number;
    limit?: number;
    fetchImpl?: typeof fetch;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
  }): AsyncGenerator<GameRecord[]>;
};
