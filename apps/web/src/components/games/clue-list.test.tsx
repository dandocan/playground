import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { imageClue, textClue } from "@/lib/games/fixtures";
import { ClueList } from "./clue-list";
import { ClueProgress } from "./clue-progress";

describe("ClueList", () => {
  it("scrolls a newly unlocked clue into view, but not on the first render", () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    const { rerender } = render(
      <ClueList clues={[textClue(1), textClue(2)]} totalClues={11} status="playing" />,
    );
    expect(scroll).not.toHaveBeenCalled();

    rerender(
      <ClueList clues={[textClue(1), textClue(2), textClue(3)]} totalClues={11} status="playing" />,
    );

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(screen.getAllByRole("listitem")[2]);
  });

  it("shows the earned clues in order, with one summary for the locked ones", () => {
    render(
      <ClueList
        clues={[textClue(1, "Genres and modes", "RPG"), textClue(2, "Release year", "2015")]}
        totalClues={11}
        status="playing"
      />,
    );

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveAccessibleName("Clue 1: Genres and modes");
    expect(items[1]).toHaveTextContent("2015");
    expect(items[2]).toHaveTextContent("9 more clues to unlock");
  });

  it("uses the singular for the last locked clue", () => {
    const clues = Array.from({ length: 10 }, (_unused, index) => textClue(index + 1));

    render(<ClueList clues={clues} totalClues={11} status="playing" />);

    expect(screen.getByText("1 more clue to unlock")).toBeInTheDocument();
  });

  it("highlights only the newest clue, and nothing for the first", () => {
    const { rerender } = render(
      <ClueList clues={[textClue(1), textClue(2)]} totalClues={11} status="playing" />,
    );
    const [first, second] = screen.getAllByRole("listitem");
    expect(first).not.toHaveClass("border-primary");
    expect(second).toHaveClass("border-primary");

    rerender(<ClueList clues={[textClue(1)]} totalClues={11} status="playing" />);
    expect(screen.getAllByRole("listitem")[0]).not.toHaveClass("border-primary");
  });

  it("shows no locked row and no highlight once the puzzle is finished", () => {
    render(
      <ClueList
        clues={Array.from({ length: 11 }, (_unused, index) => textClue(index + 1))}
        totalClues={11}
        status="lost"
      />,
    );

    expect(screen.queryByText(/to unlock/)).not.toBeInTheDocument();
    for (const item of screen.getAllByRole("listitem")) {
      expect(item).not.toHaveClass("border-primary");
    }
  });

  it("renders picture clues with the signed link and a description that does not name the game", () => {
    const clue = imageClue(9, "screenshot-crop");
    render(<ClueList clues={[textClue(1), clue]} totalClues={11} status="playing" />);

    const image = screen.getByRole("img");
    expect(image).toHaveAttribute("src", clue.kind === "image" ? clue.url : "");
    expect(image).toHaveAccessibleName("A close-up of part of a game screenshot");
  });
});

describe("ClueProgress", () => {
  it("says how many guesses are left", () => {
    const { rerender } = render(<ClueProgress guessesMade={3} maxGuesses={11} />);
    expect(screen.getByText("8 guesses left")).toBeInTheDocument();

    rerender(<ClueProgress guessesMade={10} maxGuesses={11} />);
    expect(screen.getByText("1 guess left")).toBeInTheDocument();
  });

  it("never goes below zero", () => {
    render(<ClueProgress guessesMade={12} maxGuesses={11} />);

    expect(screen.getByText("0 guesses left")).toBeInTheDocument();
  });
});
