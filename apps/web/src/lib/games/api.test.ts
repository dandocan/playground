import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getStats, getToday, searchGames, submitGuess } from "./api";
import { GamesApiError, isAbortError, isGamesApiError } from "./errors";
import type { PuzzleState, PuzzleResults } from "./types";

const puzzleState = (overrides: Partial<PuzzleState> = {}): PuzzleState => ({
  mode: "clue-master",
  puzzleNumber: 4,
  date: "2026-12-10",
  nextPuzzleAt: "2026-12-11T00:00:00.000Z",
  maxGuesses: 11,
  totalClues: 11,
  status: "playing",
  clues: [{ position: 1, kind: "text", label: "Genres and modes", value: "RPG" }],
  guesses: [],
  signedIn: false,
  answer: null,
  results: null,
  ...overrides,
});

const results = (): PuzzleResults => ({
  players: 10,
  wins: 7,
  losses: 3,
  distribution: [0, 3, 0, 0, 4, 0, 0, 0, 0, 0, 0],
  betterThan: 70,
});

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls[0];
  return { url: url as string, init: init as RequestInit };
};

describe("getToday", () => {
  it("fetches the state without caching and sends cookies", async () => {
    const puzzle = puzzleState({ puzzleNumber: 9 });
    fetchMock.mockResolvedValue(json(puzzle));

    expect(await getToday()).toEqual(puzzle);

    const { url, init } = lastCall();
    expect(url).toBe("/api/games/clue-master/today");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.credentials).toBe("same-origin");
  });

  it("passes the abort signal on", async () => {
    fetchMock.mockResolvedValue(json(puzzleState()));
    const controller = new AbortController();

    await getToday({ signal: controller.signal });

    expect(lastCall().init.signal).toBe(controller.signal);
  });
});

describe("submitGuess", () => {
  it("posts a picked game or a skip with the guess number", async () => {
    const puzzle = puzzleState({ status: "won" });
    fetchMock.mockImplementation(() => Promise.resolve(json(puzzle)));

    expect(await submitGuess({ position: 3, gameId: "abc" })).toEqual(puzzle);

    const { url, init } = lastCall();
    expect(url).toBe("/api/games/clue-master/today/guess");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ position: 3, gameId: "abc" });
    expect(new Headers(init.headers).get("Content-Type")).toBe("application/json");

    await submitGuess({ position: 1, skip: true });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({
      position: 1,
      skip: true,
    });
  });
});

describe("searchGames", () => {
  it("encodes and trims the query", async () => {
    fetchMock.mockResolvedValue(json([{ id: "1", name: "Half-Life", year: 1998 }]));

    const hits = await searchGames("  half life & more ");

    expect(lastCall().url).toBe("/api/games/search?q=half%20life%20%26%20more");
    expect(hits).toEqual([{ id: "1", name: "Half-Life", year: 1998 }]);
  });

  it.each(["", " ", "a", " a "])("does not call the API for %j", async (query) => {
    expect(await searchGames(query)).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("getStats", () => {
  it("fetches personal stats and today's results", async () => {
    const body = { personal: null, today: results() };
    fetchMock.mockResolvedValue(json(body));

    expect(await getStats()).toEqual(body);
    expect(lastCall().url).toBe("/api/games/clue-master/stats");
  });
});

describe("errors", () => {
  const failure = (call: () => Promise<unknown>) =>
    call().then(
      () => undefined,
      (error: unknown) => error,
    );

  it.each([
    [409, "conflict"],
    [503, "unavailable"],
    [400, "bad-request"],
    [500, "server"],
    [502, "server"],
    [404, "server"],
  ])("maps status %i to %s", async (status, kind) => {
    fetchMock.mockResolvedValue(new Response("nope", { status }));

    const error = await failure(() => getToday());

    expect(error).toBeInstanceOf(GamesApiError);
    expect(error).toMatchObject({ kind, status });
  });

  it("reports an unreachable service as a network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await failure(() => getToday());

    expect(isGamesApiError(error, "network")).toBe(true);
  });

  it("lets a cancelled request through as an abort, not an error to show", async () => {
    fetchMock.mockRejectedValue(new DOMException("Aborted", "AbortError"));

    const error = await failure(() => searchGames("portal"));

    expect(isAbortError(error)).toBe(true);
    expect(isGamesApiError(error)).toBe(false);
  });

  it.each([
    ["a body that is not JSON", new Response("<html>oops</html>", { status: 200 })],
    ["JSON of the wrong shape", json({ hello: "world" })],
    ["JSON that is not an object", json("text")],
  ])("rejects %s with a 200 status", async (_name, response) => {
    fetchMock.mockResolvedValue(response);

    const error = await failure(() => getToday());

    expect(isGamesApiError(error, "invalid-response")).toBe(true);
  });

  it("rejects a search answer that is not a list", async () => {
    fetchMock.mockResolvedValue(json({ not: "a list" }));

    expect(isGamesApiError(await failure(() => searchGames("portal")), "invalid-response")).toBe(
      true,
    );
  });

  it("rejects stats without the expected fields", async () => {
    fetchMock.mockResolvedValue(json({ personal: null }));

    expect(isGamesApiError(await failure(() => getStats()), "invalid-response")).toBe(true);
  });

  it("does not put server error text into the message", async () => {
    fetchMock.mockResolvedValue(new Response("stack trace with secrets", { status: 500 }));

    const error = (await failure(() => getToday())) as GamesApiError;

    expect(error.message).not.toContain("secrets");
  });
});
