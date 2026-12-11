import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/registry";
import GamesPage from "./page";

describe("games hub", () => {
  it("lists every game in the registry with a link to play it", () => {
    render(<GamesPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Games" })).toBeInTheDocument();
    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(games.length);
    for (const game of games) {
      expect(screen.getByText(game.description)).toBeInTheDocument();
      expect(screen.getByRole("link", { name: `Play ${game.title}` })).toHaveAttribute(
        "href",
        game.href,
      );
    }
  });
});