"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { MIN_SEARCH_LENGTH } from "@/lib/games/api";
import { searchQueryOptions } from "@/lib/games/queries";

export type GameSearchStatus =
  // Too little typed to search yet.
  | "idle"
  | "loading"
  | "ready"
  | "error";

export const SEARCH_DELAY_MS = 250;

// Autocomplete state for the guess box: the typed text, and the matches for it. Searching waits
// until typing pauses and needs at least two characters. The request itself is a query, so answers
// are cached per text, the request for text that has been replaced is cancelled, and a late answer
// can never overwrite a newer one.
export function useGameSearch(delay: number = SEARCH_DELAY_MS) {
  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const searchFor = useDebouncedValue(trimmed, delay);
  const active = trimmed.length >= MIN_SEARCH_LENGTH;
  const search = useQuery({
    ...searchQueryOptions(searchFor),
    enabled: searchFor.length >= MIN_SEARCH_LENGTH,
  });

  // The query follows the debounced text, so until it catches up with what is typed there is
  // nothing to show for it yet.
  const caughtUp = active && searchFor === trimmed;
  const status: GameSearchStatus = !active
    ? "idle"
    : !caughtUp || search.isPending
      ? "loading"
      : search.isError
        ? "error"
        : "ready";

  return { query, setQuery, results: caughtUp && search.data ? search.data : [], status };
}
