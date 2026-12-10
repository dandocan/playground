import type { Guess, GuessStatus } from "./types";

// Unicode escapes keep the source readable in any editor.
const WRONG = "\u{1F7E5}"; // red square
const SKIPPED = "\u2B1C"; // white square
const SOLVED = "\u{1F7E9}"; // green square

export type ShareInput = {
  puzzleNumber: number;
  status: GuessStatus;
  guesses: Guess[];
  maxGuesses: number;
  // The address to show at the end, for example the site's origin.
  url: string;
};

function square(guess: Guess): string {
  if (guess.correct) return SOLVED;
  return guess.gameId === null ? SKIPPED : WRONG;
}

// A result that can be pasted anywhere without spoiling the puzzle: the puzzle number, one square
// per guess in order, the score, and a link. It never contains a clue, a guess or the answer.
// Returns null while the puzzle is still being played, so nothing partial can be shared.
export function buildShareText({
  puzzleNumber,
  status,
  guesses,
  maxGuesses,
  url,
}: ShareInput): string | null {
  if (status === "playing") return null;
  const score = status === "won" ? guesses.length : "X";
  return [
    `Clue Master #${puzzleNumber}`,
    guesses.map(square).join(""),
    `${score}/${maxGuesses}`,
    url,
  ].join("\n");
}
