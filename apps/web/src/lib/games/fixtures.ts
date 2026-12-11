import type { Clue, Guess, PlayerStats, PuzzleResults, PuzzleState } from "./types";

// Test data in the shape the API sends. Not imported by application code.
export const textClue = (position: number, label = "Genres and modes", value = "RPG"): Clue => ({
  position,
  kind: "text",
  label,
  value,
});

export const imageClue = (
  position: number,
  stage: "cover" | "screenshot-crop" | "screenshot-full" = "cover",
): Clue => ({
  position,
  kind: "image",
  stage,
  url: `/api/games/images/22222222-2222-4222-8222-222222222222.${stage}.signature`,
});

export const wrongGuess = (position: number): Guess => ({
  position,
  gameId: `00000000-0000-4000-8000-${String(position).padStart(12, "0")}`,
  name: `Game ${position}`,
  year: 2000 + position,
  correct: false,
});

export const skippedGuess = (position: number): Guess => ({
  position,
  gameId: null,
  name: null,
  year: null,
  correct: false,
});

export const correctGuess = (position: number): Guess => ({
  position,
  gameId: "99999999-9999-4999-8999-999999999999",
  name: "The Answer",
  year: 2015,
  correct: true,
});

export const results = (overrides: Partial<PuzzleResults> = {}): PuzzleResults => ({
  players: 10,
  wins: 7,
  losses: 3,
  distribution: [0, 3, 0, 0, 4, 0, 0, 0, 0, 0, 0],
  betterThan: 70,
  ...overrides,
});

export function puzzleState(overrides: Partial<PuzzleState> = {}): PuzzleState {
  return {
    mode: "clue-master",
    puzzleNumber: 4,
    date: "2026-12-10",
    nextPuzzleAt: "2026-12-11T00:00:00.000Z",
    maxGuesses: 11,
    totalClues: 11,
    status: "playing",
    clues: [textClue(1)],
    guesses: [],
    signedIn: false,
    answer: null,
    results: null,
    ...overrides,
  };
}

export const playerStats = (overrides: Partial<PlayerStats> = {}): PlayerStats => ({
  played: 12,
  wins: 9,
  losses: 3,
  winRate: 75,
  currentStreak: 2,
  bestStreak: 5,
  distribution: [0, 1, 2, 3, 2, 1, 0, 0, 0, 0, 0],
  ...overrides,
});
