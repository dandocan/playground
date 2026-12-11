import type { Clue, PuzzleState } from "./types";

const IMAGE_LABELS = {
  cover: "Cover",
  "screenshot-crop": "Screenshot detail",
  "screenshot-full": "Screenshot",
} as const;

// What a clue is about, never what it says.
export function clueLabel(clue: Clue): string {
  return clue.kind === "text" ? clue.label : IMAGE_LABELS[clue.stage];
}

const plural = (count: number) =>
  count === 1 ? "1 guess" : `${count} guesses`;

// One sentence for a screen reader after a guess: the outcome and what it unlocked. Null before
// the first guess.
export function describeProgress(puzzle: PuzzleState): string | null {
  const last = puzzle.guesses[puzzle.guesses.length - 1];
  if (!last) return null;
  if (last.correct)
    return `Correct! You solved it in ${plural(puzzle.guesses.length)}.`;
  if (puzzle.status === "lost") {
    return puzzle.answer
      ? `Out of guesses. The answer was ${puzzle.answer.name}.`
      : "Out of guesses.";
  }
  const newest = puzzle.clues.reduce(
    (a, b) => (b.position > a.position ? b : a),
    puzzle.clues[0],
  );
  const outcome = last.gameId === null ? "Skipped." : "Wrong.";
  return newest
    ? `${outcome} Clue ${newest.position} unlocked: ${clueLabel(newest)}.`
    : outcome;
}
