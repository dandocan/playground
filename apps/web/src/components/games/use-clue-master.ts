"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { describeProgress } from "@/lib/games/announce";
import { submitGuess } from "@/lib/games/api";
import { isGamesApiError } from "@/lib/games/errors";
import { todayQueryOptions } from "@/lib/games/queries";
import type { GameHit, GuessSubmission } from "@/lib/games/types";

// Today's puzzle for this player, and the two things they can do to it. A guess goes out with the
// number it is believed to be (guesses so far plus one), so a repeated or stale request is refused
// by the server (409) instead of costing a second guess; the puzzle is then refetched quietly.
export function useClueMaster() {
  const queryClient = useQueryClient();
  const today = useQuery(todayQueryOptions());
  const [announcement, setAnnouncement] = useState("");

  const submit = useMutation({
    mutationFn: (submission: GuessSubmission) => submitGuess(submission),
    onSuccess: (puzzle) => {
      queryClient.setQueryData(todayQueryOptions().queryKey, puzzle);
      setAnnouncement(describeProgress(puzzle) ?? "");
    },
    onError: (error) => {
      if (isGamesApiError(error, "conflict")) {
        void queryClient.invalidateQueries({
          queryKey: todayQueryOptions().queryKey,
        });
      }
    },
  });

  const puzzle = today.data;

  function send(build: (position: number) => GuessSubmission) {
    if (!puzzle || puzzle.status !== "playing" || submit.isPending) return;
    submit.mutate(build(puzzle.guesses.length + 1));
  }

  return {
    puzzle,
    loadError: puzzle ? null : today.error,
    loading: today.isPending,
    reload: () => void today.refetch(),
    guess: (game: GameHit) =>
      send((position) => ({ position, gameId: game.id })),
    skip: () => send((position) => ({ position, skip: true })),
    pending: submit.isPending,
    // A 409 is not a failure the player needs to hear about: the puzzle is refetched instead.
    guessFailed: submit.isError && !isGamesApiError(submit.error, "conflict"),
    announcement,
  };
}
