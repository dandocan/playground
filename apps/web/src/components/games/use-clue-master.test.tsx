import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getToday, submitGuess } from "@/lib/games/api";
import { GamesApiError } from "@/lib/games/errors";
import { puzzleState, textClue, wrongGuess } from "@/lib/games/fixtures";
import { createQueryWrapper } from "@/lib/test-utils";
import { useClueMaster } from "./use-clue-master";

vi.mock("@/lib/games/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/api")>()),
  getToday: vi.fn(),
  submitGuess: vi.fn(),
}));

const today = vi.mocked(getToday);
const guess = vi.mocked(submitGuess);
const portal = { id: "p1", name: "Portal", year: 2007 };

async function setup() {
  const { Wrapper } = createQueryWrapper();
  const hook = renderHook(() => useClueMaster(), { wrapper: Wrapper });
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

const afterOne = () =>
  puzzleState({
    guesses: [wrongGuess(1)],
    clues: [textClue(1), textClue(2, "Release year", "2015")],
  });

beforeEach(() => {
  today.mockReset();
  guess.mockReset();
});

describe("useClueMaster", () => {
  it("loads today's puzzle", async () => {
    today.mockResolvedValue(puzzleState());

    const { result } = await setup();

    expect(result.current.puzzle?.puzzleNumber).toBe(4);
    expect(result.current.loadError).toBeNull();
  });

  it("reports a puzzle that cannot be loaded", async () => {
    today.mockRejectedValue(new GamesApiError("unavailable", "none", 503));

    const { result } = await setup();

    expect(result.current.puzzle).toBeUndefined();
    expect(result.current.loadError).toMatchObject({ kind: "unavailable" });
  });

  it("sends a guess numbered after those already made, then shows the new puzzle and announces it", async () => {
    today.mockResolvedValue(puzzleState());
    guess.mockResolvedValue(afterOne());
    const { result } = await setup();

    act(() => result.current.guess(portal));

    await waitFor(() => expect(result.current.puzzle?.guesses).toHaveLength(1));
    expect(guess).toHaveBeenCalledExactlyOnceWith({ position: 1, gameId: "p1" });
    expect(result.current.announcement).toBe("Wrong. Clue 2 unlocked: Release year.");

    guess.mockResolvedValue(puzzleState());
    act(() => result.current.skip());

    await waitFor(() => expect(guess).toHaveBeenCalledTimes(2));
    expect(guess).toHaveBeenLastCalledWith({ position: 2, skip: true });
  });

  it("ignores a second guess while one is being sent", async () => {
    today.mockResolvedValue(puzzleState());
    guess.mockReturnValue(new Promise(() => {}));
    const { result } = await setup();

    act(() => result.current.guess(portal));
    await waitFor(() => expect(result.current.pending).toBe(true));
    await act(async () => result.current.guess(portal));

    expect(guess).toHaveBeenCalledTimes(1);
  });

  it("sends nothing once the puzzle is finished", async () => {
    today.mockResolvedValue(puzzleState({ status: "lost" }));
    const { result } = await setup();

    await act(async () => {
      result.current.guess(portal);
      result.current.skip();
    });

    expect(guess).not.toHaveBeenCalled();
  });

  it("refetches quietly on a 409, and does not call it a failure", async () => {
    today.mockResolvedValue(puzzleState());
    guess.mockRejectedValueOnce(new GamesApiError("conflict", "stale", 409));
    const { result } = await setup();

    act(() => result.current.guess(portal));

    await waitFor(() => expect(today).toHaveBeenCalledTimes(2));
    expect(result.current.guessFailed).toBe(false);
  });

  it("reports any other failed guess, and clears it on the next one", async () => {
    today.mockResolvedValue(puzzleState());
    guess
      .mockRejectedValueOnce(new GamesApiError("network", "offline"))
      .mockResolvedValueOnce(afterOne());
    const { result } = await setup();

    act(() => result.current.guess(portal));
    await waitFor(() => expect(result.current.guessFailed).toBe(true));

    act(() => result.current.guess(portal));
    await waitFor(() => expect(result.current.guessFailed).toBe(false));
  });
});
