"use client";

import { useEffect, useRef } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isGamesApiError } from "@/lib/games/errors";
import type { PuzzleState } from "@/lib/games/types";
import { ClueList } from "./clue-list";
import { ClueProgress } from "./clue-progress";
import { GameSearch } from "./game-search";
import { GuessHistory } from "./guess-history";
import { useClueMaster } from "./use-clue-master";

function Finished({ state }: { state: PuzzleState }) {
  const won = state.status === "won";
  return (
    <div className="rounded-xl border p-4">
      <p className="font-medium">
        {won
          ? `You solved it in ${state.guesses.length} ${state.guesses.length === 1 ? "guess" : "guesses"}!`
          : "Out of guesses."}
      </p>
      {state.answer && (
        <p className="mt-1 text-sm text-muted-foreground">
          The game was {state.answer.name}
          {state.answer.year !== null && ` (${state.answer.year})`}.
        </p>
      )}
    </div>
  );
}

function Loading() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label="Loading today's puzzle"
    >
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
}

// Today's Clue Master: the guess box, the clues earned so far and the guesses made.
export function ClueMasterGame() {
  const game = useClueMaster();
  const { state } = game;
  const searchBox = useRef<HTMLButtonElement>(null);

  // Sending a guess disables the box, which drops focus; give it back once the answer is in.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !game.pending) searchBox.current?.focus();
    wasPending.current = game.pending;
  }, [game.pending]);

  if (!state) {
    if (game.loading) return <Loading />;
    if (isGamesApiError(game.loadError, "unavailable")) {
      return (
        <Alert>
          <AlertDescription>
            There is no puzzle today. Please check back later.
          </AlertDescription>
        </Alert>
      );
    }
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive">
          <AlertDescription>
            Today&apos;s puzzle could not be loaded.
          </AlertDescription>
        </Alert>
        <Button type="button" variant="outline" onClick={game.reload}>
          Try again
        </Button>
      </div>
    );
  }

  const playing = state.status === "playing";
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        Puzzle #{state.puzzleNumber}. Every wrong guess unlocks another clue.
      </p>
      {playing ? (
        <GameSearch
          onGuess={game.guess}
          onSkip={game.skip}
          pending={game.pending}
          triggerRef={searchBox}
        />
      ) : (
        <Finished state={state} />
      )}
      {game.guessFailed && (
        <Alert variant="destructive">
          <AlertDescription>
            Your guess could not be sent, so it has not been used. Please try
            again.
          </AlertDescription>
        </Alert>
      )}
      {playing && (
        <ClueProgress
          guessesMade={state.guesses.length}
          maxGuesses={state.maxGuesses}
        />
      )}
      <ClueList
        clues={state.clues}
        totalClues={state.totalClues}
        status={state.status}
        onImageGiveUp={game.reload}
      />
      <GuessHistory guesses={state.guesses} />
      <p role="status" className="sr-only">
        {game.announcement}
      </p>
    </div>
  );
}
