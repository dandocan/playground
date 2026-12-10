import { GamesApiError } from "./errors";
import type {
  GameHit,
  GuessSubmission,
  PuzzleState,
  StatsResponse,
} from "./types";

// Same-origin paths: the web app's /api proxy forwards them to the NestJS API, cookies included
// (the anonymous player id is an httpOnly cookie the browser sends on its own).
const BASE = "/api/games";

// The API needs at least two characters to search, so shorter queries never leave the browser.
export const MIN_SEARCH_LENGTH = 2;

type Options = { signal?: AbortSignal };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isPuzzleState = (value: unknown): value is PuzzleState =>
  isObject(value) &&
  Array.isArray(value.clues) &&
  Array.isArray(value.guesses) &&
  typeof value.status === "string" &&
  typeof value.nextPuzzleAt === "string";

const isStats = (value: unknown): value is StatsResponse =>
  isObject(value) && "personal" in value && "today" in value;

const isHits = (value: unknown): value is GameHit[] => Array.isArray(value);

function errorFor(status: number): GamesApiError {
  if (status === 409) {
    return new GamesApiError("conflict", "The game state is out of date.", status);
  }
  if (status === 503) {
    return new GamesApiError("unavailable", "There is no puzzle today.", status);
  }
  if (status === 400) {
    return new GamesApiError("bad-request", "The request was rejected.", status);
  }
  return new GamesApiError("server", `The games service failed (${status}).`, status);
}

async function request<T>(
  path: string,
  init: RequestInit,
  isValid: (value: unknown) => value is T,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      // The state is per player, so it must never come from a cache.
      cache: "no-store",
      credentials: "same-origin",
      headers: { Accept: "application/json", ...init.headers },
    });
  } catch (error) {
    // A cancelled request is the caller's doing, not a failure to report.
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new GamesApiError("network", "Could not reach the games service.");
  }

  if (!response.ok) throw errorFor(response.status);

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new GamesApiError("invalid-response", "The games service sent something unexpected.");
  }
  if (!isValid(body)) {
    throw new GamesApiError("invalid-response", "The games service sent something unexpected.");
  }
  return body;
}

// Today's puzzle as this player sees it: the clues earned so far, their guesses and, once they
// have finished, the answer and everyone's results.
export function getToday({ signal }: Options = {}): Promise<PuzzleState> {
  return request("/clue-master/today", { method: "GET", signal }, isPuzzleState);
}

// Submits a guess and returns the new state. `position` must be the number of the guess being made
// (guesses so far plus one). A `conflict` error means the state is out of date: refetch it.
export function submitGuess(
  submission: GuessSubmission,
  { signal }: Options = {},
): Promise<PuzzleState> {
  return request(
    "/clue-master/today/guess",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submission),
      signal,
    },
    isPuzzleState,
  );
}

// Autocomplete for the guess box. Queries that are too short return nothing without a request.
export async function searchGames(
  query: string,
  { signal }: Options = {},
): Promise<GameHit[]> {
  const trimmed = query.trim();
  if (trimmed.length < MIN_SEARCH_LENGTH) return [];
  return request(`/search?q=${encodeURIComponent(trimmed)}`, { method: "GET", signal }, isHits);
}

// Personal statistics and, once the player has finished, today's results.
export function getStats({ signal }: Options = {}): Promise<StatsResponse> {
  return request("/clue-master/stats", { method: "GET", signal }, isStats);
}
