import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchGames } from "@/lib/games/api";
import { GamesApiError } from "@/lib/games/errors";
import type { GameHit } from "@/lib/games/types";
import { createQueryWrapper } from "@/lib/test-utils";
import { SEARCH_DELAY_MS, useGameSearch } from "./use-game-search";

vi.mock("@/lib/games/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/api")>()),
  searchGames: vi.fn(),
}));

const search = vi.mocked(searchGames);
const hit = (name: string): GameHit => ({ id: name, name, year: 2000 });

function setup() {
  const { Wrapper } = createQueryWrapper();
  return renderHook(() => useGameSearch(), { wrapper: Wrapper });
}

beforeEach(() => {
  vi.useFakeTimers();
  search.mockReset();
});
afterEach(() => vi.useRealTimers());

// Lets the debounce elapse and the request run. Each step is its own act so React renders and
// starts the query in between; the last one flushes the zero-delay timer TanStack Query uses to
// notify components of a result, without moving the clock.
const pause = async (ms = SEARCH_DELAY_MS) => {
  await act(() => vi.advanceTimersByTimeAsync(ms));
  await act(() => vi.advanceTimersByTimeAsync(0));
  await act(() => vi.advanceTimersByTimeAsync(0));
};
describe("useGameSearch", () => {
  it("waits until typing pauses, then searches for the trimmed text", async () => {
    search.mockResolvedValue([hit("Portal")]);
    const { result } = setup();

    act(() => result.current.setQuery("po"));
    await pause(SEARCH_DELAY_MS - 1);
    act(() => result.current.setQuery(" por "));
    await pause(SEARCH_DELAY_MS - 1);
    expect(search).not.toHaveBeenCalled();
    expect(result.current.status).toBe("loading");

    await pause(1);

    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0][0]).toBe("por");
    expect(result.current.status).toBe("ready");
    expect(result.current.results).toEqual([hit("Portal")]);
  });

  it("does not search for fewer than two characters", async () => {
    search.mockResolvedValue([]);
    const { result } = setup();

    act(() => result.current.setQuery(" p "));
    await pause(1000);

    expect(search).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
  });

  it("cancels the request for replaced text and ignores its late answer", async () => {
    const signals: Array<AbortSignal | undefined> = [];
    const resolvers: Array<(hits: GameHit[]) => void> = [];
    search.mockImplementation(
      (_query, options) =>
        new Promise((resolve) => {
          signals.push(options?.signal);
          resolvers.push(resolve);
        }),
    );
    const { result } = setup();

    act(() => result.current.setQuery("half"));
    await pause();
    act(() => result.current.setQuery("half-life"));
    await pause();
    expect(signals[0]?.aborted).toBe(true);

    resolvers[1]([hit("Half-Life")]);
    await pause(0);
    resolvers[0]([hit("Half-Dead")]);
    await pause(0);

    expect(result.current.results).toEqual([hit("Half-Life")]);
  });

  it("goes back to idle, without results, when the text is cleared", async () => {
    search.mockResolvedValue([hit("Portal")]);
    const { result } = setup();
    act(() => result.current.setQuery("portal"));
    await pause();
    expect(result.current.results).toHaveLength(1);

    act(() => result.current.setQuery(""));

    expect(result.current.status).toBe("idle");
    expect(result.current.results).toEqual([]);
  });

  it("reuses the answer when the same text is typed again", async () => {
    search.mockResolvedValue([hit("Portal")]);
    const { result } = setup();

    act(() => result.current.setQuery("portal"));
    await pause();
    act(() => result.current.setQuery(""));
    await pause();
    act(() => result.current.setQuery("portal"));
    await pause();

    expect(search).toHaveBeenCalledTimes(1);
    expect(result.current.results).toEqual([hit("Portal")]);
  });

  it("reports a failed search, and recovers on the next one", async () => {
    search
      .mockRejectedValueOnce(new GamesApiError("network", "offline"))
      .mockResolvedValueOnce([hit("Portal")]);
    const { result } = setup();

    act(() => result.current.setQuery("por"));
    await pause();
    expect(result.current.status).toBe("error");

    act(() => result.current.setQuery("portal"));
    await pause();
    expect(result.current.status).toBe("ready");
  });
});
