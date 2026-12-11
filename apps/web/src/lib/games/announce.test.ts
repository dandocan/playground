import { describe, expect, it } from "vitest";
import { describeProgress } from "./announce";
import {
  correctGuess,
  imageClue,
  puzzleState,
  skippedGuess,
  textClue,
  wrongGuess,
} from "./fixtures";

describe("describeProgress", () => {
  it("is empty before the first guess", () => {
    expect(describeProgress(puzzleState())).toBeNull();
  });

  it("names the clue a wrong guess or a skip unlocked, but not what it says", () => {
    const wrong = puzzleState({
      guesses: [wrongGuess(1)],
      clues: [textClue(1), textClue(2, "Release year", "2015")],
    });
    expect(describeProgress(wrong)).toBe(
      "Wrong. Clue 2 unlocked: Release year.",
    );

    const skipped = puzzleState({
      guesses: [wrongGuess(1), skippedGuess(2)],
      clues: [textClue(1), textClue(2), textClue(3, "Platforms", "PC")],
    });
    expect(describeProgress(skipped)).toBe(
      "Skipped. Clue 3 unlocked: Platforms.",
    );
  });

  it("describes a picture clue without a game name", () => {
    const puzzle = puzzleState({
      guesses: [wrongGuess(1)],
      clues: [textClue(1), imageClue(9)],
    });

    expect(describeProgress(puzzle)).toBe("Wrong. Clue 9 unlocked: Cover.");
  });

  it("announces a win with the number of guesses", () => {
    expect(
      describeProgress(
        puzzleState({ status: "won", guesses: [correctGuess(1)] }),
      ),
    ).toBe("Correct! You solved it in 1 guess.");
    expect(
      describeProgress(
        puzzleState({
          status: "won",
          guesses: [wrongGuess(1), correctGuess(2)],
        }),
      ),
    ).toBe("Correct! You solved it in 2 guesses.");
  });

  it("announces a loss with the answer", () => {
    const puzzle = puzzleState({
      status: "lost",
      guesses: [wrongGuess(1)],
      answer: { id: "a", name: "The Answer", year: 2015, coverUrl: null },
    });

    expect(describeProgress(puzzle)).toBe(
      "Out of guesses. The answer was The Answer.",
    );
  });
});
