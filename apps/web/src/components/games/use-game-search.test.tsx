import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GamesApiError } from "@/lib/games/errors";
import type { GameHit } from "@/lib/games/types";
import { SEARCH_DELAY_MS, useGameSearch, type SearchFn } from "./use-game-search";

const hit = (name: string): GameHit => ({ id: name, name, year: 2000 });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// Lets the debounce elapse and the promises settle.
const pause = (ms = SEARCH_DELAY_MS) => act(() => vi.advanceTimersByTimeAsync(ms));

describe("useGameSearch", () => {
  it("waits until typing pauses, then searches for the trimmed text", async () => {
    const search = vi.fn<SearchFn>().mockResolvedValue([hit("Portal")]);
    const { result } = renderHook(() => useGameSearch(search));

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
    const search = vi.fn<SearchFn>().mockResolvedValue([]);
    const { result } = renderHook(() => useGameSearch(search));

    act(() => result.current.setQuery(" p "));
    await pause(1000);

    expect(search).not.toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
  });

  it("cancels the request for text that has changed and ignores its late answer", async () => {
    const signals: AbortSignal[] = [];
    const resolvers: Array<(hits: GameHit[]) => void> = [];
    const search = vi.fn<SearchFn>().mockImplementation(
      (_query, { signal }) =>
        new Promise((resolve) => {
          signals.push(signal);
          resolvers.push(resolve);
        }),
    );
    const { result } = renderHook(() => useGameSearch(search));

    act(() => result.current.setQuery("half"));
    await pause();
    act(() => result.current.setQuery("half-life"));
    expect(signals[0].aborted).toBe(true);
    await pause();

    await act(async () => resolvers[1]([hit("Half-Life")]));
    await act(async () => resolvers[0]([hit("Half-Dead")]));

    expect(result.current.results).toEqual([hit("Half-Life")]);
  });

  it("goes back to idle, without results, when the text is cleared", async () => {
    const search = vi.fn<SearchFn>().mockResolvedValue([hit("Portal")]);
    const { result } = renderHook(() => useGameSearch(search));
    act(() => result.current.setQuery("portal"));
    await pause();
    expect(result.current.results).toHaveLength(1);

    act(() => result.current.setQuery(""));

    expect(result.current.status).toBe("idle");
    expect(result.current.results).toEqual([]);
  });

  it("reports a failed search, and recovers on the next one", async () => {
    const search = vi
      .fn<SearchFn>()
      .mockRejectedValueOnce(new GamesApiError("network", "offline"))
      .mockResolvedValueOnce([hit("Portal")]);
    const { result } = renderHook(() => useGameSearch(search));

    act(() => result.current.setQuery("por"));
    await pause();
    expect(result.current.status).toBe("error");

    act(() => result.current.setQuery("portal"));
    await pause();
    expect(result.current.status).toBe("ready");
  });
});
