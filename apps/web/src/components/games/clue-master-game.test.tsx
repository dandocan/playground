import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getStats, getToday, searchGames, submitGuess } from "@/lib/games/api";
import { GamesApiError } from "@/lib/games/errors";
import {
  correctGuess,
  imageClue,
  playerStats,
  puzzleState,
  results,
  skippedGuess,
  textClue,
  wrongGuess,
} from "@/lib/games/fixtures";
import { createQueryWrapper } from "@/lib/test-utils";
import { ClueMasterGame } from "./clue-master-game";

vi.mock("@/lib/games/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/api")>()),
  getToday: vi.fn(),
  getStats: vi.fn(),
  submitGuess: vi.fn(),
  searchGames: vi.fn(),
}));

const today = vi.mocked(getToday);
const guess = vi.mocked(submitGuess);
const search = vi.mocked(searchGames);
const stats = vi.mocked(getStats);
const portal = { id: "p1", name: "Portal", year: 2007 };

function setup() {
  const { Wrapper } = createQueryWrapper();
  render(<ClueMasterGame />, { wrapper: Wrapper });
  return userEvent.setup();
}

async function pickPortal(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("combobox"));
  await user.type(screen.getByLabelText("Game name"), "portal");
  await user.click(await screen.findByRole("option", { name: /Portal/ }));
}

beforeEach(() => {
  today.mockReset();
  guess.mockReset();
  search.mockReset().mockResolvedValue([portal]);
  stats.mockReset().mockResolvedValue({ personal: playerStats(), today: null });
});

describe("ClueMasterGame", () => {
  it("shows today's clues and the guesses left", async () => {
    today.mockResolvedValue(
      puzzleState({ clues: [textClue(1, "Genres and modes", "RPG")] }),
    );
    setup();

    expect(await screen.findByText("RPG")).toBeInTheDocument();
    expect(
      screen.getByText("Puzzle #4. Every wrong guess unlocks another clue."),
    ).toBeInTheDocument();
    expect(screen.getByText("11 guesses left")).toBeInTheDocument();
    expect(screen.getByText("10 more clues to unlock")).toBeInTheDocument();
  });

  it("sends the picked game as the next guess, shows the result and announces it", async () => {
    today.mockResolvedValue(puzzleState());
    guess.mockResolvedValue(
      puzzleState({
        guesses: [wrongGuess(1)],
        clues: [textClue(1), textClue(2, "Release year", "2015")],
      }),
    );
    const user = setup();

    await pickPortal(user);

    expect(guess).toHaveBeenCalledExactlyOnceWith({
      position: 1,
      gameId: "p1",
    });
    expect(await screen.findByText("2015")).toBeInTheDocument();
    expect(screen.getByText("Game 1", { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent(
      "Wrong. Clue 2 unlocked: Release year.",
    );
  });

  it("numbers a skip after the guesses already made", async () => {
    today.mockResolvedValue(
      puzzleState({
        guesses: [wrongGuess(1), skippedGuess(2)],
        clues: [textClue(1), textClue(2), textClue(3)],
      }),
    );
    guess.mockResolvedValue(puzzleState());
    const user = setup();

    await user.click(await screen.findByRole("button", { name: "Skip" }));

    expect(guess).toHaveBeenCalledExactlyOnceWith({ position: 3, skip: true });
  });

  it("refetches quietly when the server says the state is out of date", async () => {
    today.mockResolvedValue(puzzleState());
    guess.mockRejectedValue(new GamesApiError("conflict", "stale", 409));
    const user = setup();

    await pickPortal(user);

    await vi.waitFor(() => expect(today).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says when a guess could not be sent, and that it was not used", async () => {
    today.mockResolvedValue(puzzleState());
    guess.mockRejectedValue(new GamesApiError("network", "offline"));
    const user = setup();

    await pickPortal(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "has not been used",
    );
  });

  it("shows the result card and no guess box once the puzzle is finished", async () => {
    today.mockResolvedValue(
      puzzleState({
        status: "won",
        guesses: [wrongGuess(1), correctGuess(2)],
        clues: [textClue(1), textClue(2)],
        answer: { id: "a", name: "The Answer", year: 2015, coverUrl: null },
        results: results(),
      }),
    );
    setup();

    expect(
      await screen.findByText("You solved it in 2 guesses!"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("The game was The Answer (2015)."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "How today's players did" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByText(/to unlock/)).not.toBeInTheDocument();
  });

  it("lets a finished player share a spoiler-free result and shows the time to the next puzzle", async () => {
    today.mockResolvedValue(
      puzzleState({
        status: "won",
        puzzleNumber: 4,
        nextPuzzleAt: "2999-01-01T00:00:00.000Z",
        guesses: [wrongGuess(1), skippedGuess(2), correctGuess(3)],
        clues: [textClue(1), textClue(2), textClue(3)],
        answer: { id: "a", name: "The Answer", year: 2015, coverUrl: null },
      }),
    );
    const user = setup();

    await user.click(await screen.findByRole("button", { name: "Share result" }));

    expect(await navigator.clipboard.readText()).toBe(
      `Clue Master #4\n\u{1F7E5}\u2B1C\u{1F7E9}\n3/11\n${window.location.origin}/games/clue-master`,
    );
    expect(screen.getByText(/^Next puzzle in \d+:\d\d:\d\d$/)).toBeInTheDocument();
  });

  it("shows a finished player their stats, and tells a guest how to keep them", async () => {
    const finished = {
      status: "lost" as const,
      guesses: [wrongGuess(1)],
      clues: [textClue(1)],
      answer: { id: "a", name: "The Answer", year: 2015, coverUrl: null },
    };
    today.mockResolvedValue(puzzleState({ ...finished, signedIn: false }));
    const { unmount } = render(<ClueMasterGame />, { wrapper: createQueryWrapper().Wrapper });

    expect(await screen.findByRole("heading", { name: "Your stats" })).toBeInTheDocument();
    expect(screen.getByText(/You are playing as a guest/)).toBeInTheDocument();
    unmount();

    today.mockResolvedValue(puzzleState({ ...finished, signedIn: true }));
    render(<ClueMasterGame />, { wrapper: createQueryWrapper().Wrapper });

    expect(await screen.findByRole("heading", { name: "Your stats" })).toBeInTheDocument();
    expect(screen.queryByText(/You are playing as a guest/)).not.toBeInTheDocument();
  });

  it("does not ask for stats while the puzzle is being played", async () => {
    today.mockResolvedValue(puzzleState());
    setup();

    await screen.findByRole("combobox");

    expect(stats).not.toHaveBeenCalled();
  });

  it("says there is no puzzle today", async () => {
    today.mockRejectedValue(new GamesApiError("unavailable", "none", 503));
    setup();

    expect(await screen.findByText(/no puzzle today/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
  });

  it("offers to try again when the puzzle cannot be loaded", async () => {
    today
      .mockRejectedValueOnce(new GamesApiError("bad-request", "no"))
      .mockResolvedValueOnce(
        puzzleState({ clues: [textClue(1, "Genres and modes", "RPG")] }),
      );
    const user = setup();

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("RPG")).toBeInTheDocument();
  });

  it("refetches the state, for fresh picture links, when a picture keeps failing", async () => {
    today.mockResolvedValue(
      puzzleState({
        clues: [textClue(1), imageClue(9)],
        guesses: Array.from({ length: 8 }, (_u, i) => wrongGuess(i + 1)),
      }),
    );
    const user = setup();

    fireEvent.error(await screen.findByRole("img"));
    await user.click(screen.getByRole("button", { name: "Try again" }));
    fireEvent.error(screen.getByRole("img"));

    await vi.waitFor(() => expect(today).toHaveBeenCalledTimes(2));
  });
});
