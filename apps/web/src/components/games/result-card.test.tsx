import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { results } from "@/lib/games/fixtures";
import { ResultCard } from "./result-card";

const answer = { id: "a", name: "The Answer", year: 2015, coverUrl: null };
// 10 players: 1 solved in 2 guesses, 6 in 5, 3 lost.
const today = results({
  players: 10,
  wins: 7,
  losses: 3,
  distribution: [0, 1, 0, 0, 6, 0, 0, 0, 0, 0, 0],
  betterThan: 70,
});

describe("ResultCard", () => {
  it("congratulates a winner, names the answer and compares them with the others", () => {
    render(<ResultCard won answer={answer} guessCount={5} results={today} />);

    expect(screen.getByRole("heading", { name: "You solved it in 5 guesses!" })).toBeInTheDocument();
    expect(screen.getByText("The game was The Answer (2015).")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Better than 70% of players. 10 players have finished today, and 70% solved it.",
      ),
    ).toBeInTheDocument();
  });

  it("uses the singular for a first-guess win", () => {
    render(<ResultCard won answer={answer} guessCount={1} results={null} />);

    expect(screen.getByRole("heading", { name: "You solved it in 1 guess!" })).toBeInTheDocument();
  });

  it("tells a loser the answer, without a comparison", () => {
    render(<ResultCard won={false} answer={answer} guessCount={11} results={results({ betterThan: null })} />);

    expect(screen.getByRole("heading", { name: "Out of guesses." })).toBeInTheDocument();
    expect(screen.getByText("The game was The Answer (2015).")).toBeInTheDocument();
    expect(screen.queryByText(/Better than/)).not.toBeInTheDocument();
  });

  it("says so to the first player to finish", () => {
    render(
      <ResultCard won answer={answer} guessCount={3} results={results({ players: 1, wins: 1, betterThan: null })} />,
    );

    expect(screen.getByText("You are the first to finish today's puzzle.")).toBeInTheDocument();
  });

  it("writes the chart out as text and marks the player's own row", () => {
    render(<ResultCard won answer={answer} guessCount={5} results={today} />);

    const rows = within(screen.getByRole("list", { name: "How today's players did" })).getAllByRole("listitem");
    expect(rows).toHaveLength(12);
    expect(rows[1]).toHaveTextContent("2 guesses: 1 player");
    expect(rows[4]).toHaveTextContent("5 guesses: 6 players, your result");
    expect(rows[11]).toHaveTextContent("Not solved: 3 players");
    expect(rows[11]).not.toHaveTextContent("your result");
  });

  it("marks the unsolved row as the player's own after a loss", () => {
    render(<ResultCard won={false} answer={answer} guessCount={11} results={today} />);

    const rows = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(rows[11]).toHaveTextContent("your result");
    expect(rows[4]).not.toHaveTextContent("your result");
  });

  it("shows what it is given under the result", () => {
    render(
      <ResultCard won answer={answer} guessCount={2} results={null}>
        <button>Share</button>
      </ResultCard>,
    );

    expect(screen.getByRole("button", { name: "Share" })).toBeInTheDocument();
  });
});
