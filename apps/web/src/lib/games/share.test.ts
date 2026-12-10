import { describe, expect, it } from "vitest";
import { correctGuess, skippedGuess, wrongGuess } from "./fixtures";
import { buildShareText } from "./share";

const base = { puzzleNumber: 42, maxGuesses: 11, url: "https://example.test" };
const RED = "\u{1F7E5}";
const WHITE = "\u2B1C";
const GREEN = "\u{1F7E9}";

describe("buildShareText", () => {
  it("shows a win as a row of squares ending in green, with the score", () => {
    const text = buildShareText({
      ...base,
      status: "won",
      guesses: [wrongGuess(1), skippedGuess(2), wrongGuess(3), correctGuess(4)],
    });

    expect(text).toBe(`Clue Master #42\n${RED}${WHITE}${RED}${GREEN}\n4/11\nhttps://example.test`);
  });

  it("shows a loss with an X and no green", () => {
    const guesses = Array.from({ length: 11 }, (_unused, index) => wrongGuess(index + 1));

    const text = buildShareText({ ...base, status: "lost", guesses });

    expect(text).toBe(`Clue Master #42\n${RED.repeat(11)}\nX/11\nhttps://example.test`);
  });

  it("scores a first-guess win as 1", () => {
    const text = buildShareText({ ...base, status: "won", guesses: [correctGuess(1)] });

    expect(text).toContain(`\n${GREEN}\n1/11\n`);
  });

  it("gives nothing while the puzzle is still being played", () => {
    expect(buildShareText({ ...base, status: "playing", guesses: [wrongGuess(1)] })).toBeNull();
  });

  it("never contains a guessed game, its year or the answer", () => {
    const text = buildShareText({
      ...base,
      status: "won",
      guesses: [wrongGuess(1), correctGuess(2)],
    }) as string;

    expect(text).not.toContain("Game 1");
    expect(text).not.toContain("The Answer");
    expect(text).not.toContain("2015");
  });
});
