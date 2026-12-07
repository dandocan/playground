import type { GuessInput, GuessStatus, RejectReason } from './types.js';

export type GuessDecision =
  | {
      ok: true;
      position: number;
      correct: boolean;
      status: GuessStatus;
    }
  | { ok: false; reason: Exclude<RejectReason, 'unknown-game'> };

// The rules for one guess against the stored attempt. Pure, so the same function is used inside
// the locked database transaction and tested without a database.
export function evaluateGuess({
  status,
  guessCount,
  guessedGameIds,
  answerGameId,
  input,
  maxGuesses,
}: {
  status: GuessStatus;
  guessCount: number;
  guessedGameIds: string[];
  answerGameId: string;
  input: GuessInput;
  maxGuesses: number;
}): GuessDecision {
  if (status !== 'playing') return { ok: false, reason: 'finished' };
  // A retry or double click arrives with a position that has already been used.
  if (input.position !== guessCount + 1) return { ok: false, reason: 'stale' };
  if (input.gameId && guessedGameIds.includes(input.gameId)) {
    return { ok: false, reason: 'duplicate' };
  }

  const correct = input.gameId === answerGameId;
  const position = guessCount + 1;
  const next: GuessStatus = correct
    ? 'won'
    : position >= maxGuesses
      ? 'lost'
      : 'playing';
  return { ok: true, position, correct, status: next };
}
