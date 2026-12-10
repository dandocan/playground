"use client";

import { useEffect, useState } from "react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { isAbortError } from "@/lib/games/errors";
import { MIN_SEARCH_LENGTH } from "@/lib/games/api";
import type { GameHit } from "@/lib/games/types";

export type SearchFn = (query: string, options: { signal: AbortSignal }) => Promise<GameHit[]>;

export type GameSearchStatus =
  // Too little typed to search yet.
  | "idle"
  | "loading"
  | "ready"
  | "error";

export const SEARCH_DELAY_MS = 250;

type Settled = { query: string; results: GameHit[]; failed: boolean };

// Autocomplete state for the guess box: the typed text, and the matches for it. Searching waits
// until typing pauses, needs at least two characters, and cancels the request for text that has
// since been replaced, so a slow answer can never overwrite a newer one. `search` should be a
// stable function (a module-level one, or memoised).
export function useGameSearch(search: SearchFn, delay: number = SEARCH_DELAY_MS) {
  const [query, setQuery] = useState("");
  const [settled, setSettled] = useState<Settled | null>(null);
  const trimmed = query.trim();
  const active = trimmed.length >= MIN_SEARCH_LENGTH;
  const searchFor = useDebouncedValue(trimmed, delay);

  useEffect(() => {
    if (searchFor.length < MIN_SEARCH_LENGTH) return;
    const controller = new AbortController();
    search(searchFor, { signal: controller.signal }).then(
      (results) => {
        if (!controller.signal.aborted) setSettled({ query: searchFor, results, failed: false });
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setSettled({ query: searchFor, results: [], failed: true });
      },
    );
    return () => controller.abort();
  }, [searchFor, search]);

  // Answers are kept with the text they were for, so one that arrives late is ignored.
  const current = active && settled?.query === trimmed ? settled : null;
  const status: GameSearchStatus = !active
    ? "idle"
    : !current
      ? "loading"
      : current.failed
        ? "error"
        : "ready";

  return { query, setQuery, results: current?.results ?? [], status };
}