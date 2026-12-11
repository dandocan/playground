import { queryOptions } from "@tanstack/react-query";
import { getStats, getToday, searchGames } from "./api";

// Query keys for the games API, from the most general to the most specific, so that
// `invalidateQueries({ queryKey: gamesKeys.all })` reaches all of them.
export const gamesKeys = {
  all: ["games"] as const,
  today: () => [...gamesKeys.all, "clue-master", "today"] as const,
  stats: () => [...gamesKeys.all, "clue-master", "stats"] as const,
  search: (query: string) => [...gamesKeys.all, "search", query] as const,
};

// The catalogue changes only when it is re-imported, so a search answer can be reused for a while.
export const SEARCH_STALE_MS = 5 * 60 * 1000;

// `signal` comes from the query: it is aborted when nothing is waiting for the answer any more.
export const todayQueryOptions = () =>
  queryOptions({
    queryKey: gamesKeys.today(),
    queryFn: ({ signal }) => getToday({ signal }),
  });

export const statsQueryOptions = () =>
  queryOptions({
    queryKey: gamesKeys.stats(),
    queryFn: ({ signal }) => getStats({ signal }),
  });

export const searchQueryOptions = (query: string) =>
  queryOptions({
    queryKey: gamesKeys.search(query),
    queryFn: ({ signal }) => searchGames(query, { signal }),
    staleTime: SEARCH_STALE_MS,
  });
