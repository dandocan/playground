import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { playerStats } from "@/lib/games/fixtures";
import { SignInNudge } from "./sign-in-nudge";
import { StatsPanel } from "./stats-panel";

describe("StatsPanel", () => {
  it("shows played, win rate and both streaks", () => {
    render(<StatsPanel stats={playerStats()} />);

    const figures = within(screen.getByRole("heading", { name: "Your stats" }).parentElement!);
    expect(figures.getByText("Played").nextSibling).toHaveTextContent("12");
    expect(figures.getByText("Win rate").nextSibling).toHaveTextContent("75%");
    expect(figures.getByText("Current streak").nextSibling).toHaveTextContent("2");
    expect(figures.getByText("Best streak").nextSibling).toHaveTextContent("5");
  });

  it("writes the distribution out as text, without marking any row as today's", () => {
    render(<StatsPanel stats={playerStats()} />);

    const rows = within(screen.getByRole("list", { name: "Your guess distribution" })).getAllByRole(
      "listitem",
    );
    expect(rows).toHaveLength(12);
    expect(rows[1]).toHaveTextContent("2 guesses: 1 game");
    expect(rows[3]).toHaveTextContent("4 guesses: 3 games");
    expect(rows[11]).toHaveTextContent("Not solved: 3 games");
    for (const row of rows) expect(row).not.toHaveTextContent("your result");
  });
});

describe("SignInNudge", () => {
  it("tells a guest their record is only in this browser and links to signing in or up that bring them back here", () => {
    render(<SignInNudge />);

    expect(screen.getByText(/saved in this browser only/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Fgames%2Fclue-master",
    );
    expect(screen.getByRole("link", { name: "create an account" })).toHaveAttribute(
      "href",
      "/sign-up?next=%2Fgames%2Fclue-master",
    );
  });
});