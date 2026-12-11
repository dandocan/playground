"use client";

import { useEffect, useRef } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { isGamesApiError } from "@/lib/games/errors";
import { findGame } from "@/lib/games/registry";
import { buildShareText } from "@/lib/games/share";
import { ClueList } from "./clue-list";
import { ClueProgress } from "./clue-progress";
import { Countdown } from "./countdown";
import { GameSearch } from "./game-search";
import { GuessHistory } from "./guess-history";
import { PersonalStats } from "./personal-stats";
import { ResultCard } from "./result-card";
import { ShareButton } from "./share-button";
import { SignInNudge } from "./sign-in-nudge";
import { useClueMaster } from "./use-clue-master";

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
  const { puzzle } = game;
  const searchBox = useRef<HTMLButtonElement>(null);

  // Sending a guess disables the box, which drops focus; give it back once the answer is in.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !game.pending) searchBox.current?.focus();
    wasPending.current = game.pending;
  }, [game.pending]);

  if (!puzzle) {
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

  const playing = puzzle.status === "playing";
  // Only reached in the browser (the puzzle is fetched there), so `window` is available.
  const shareText = playing
    ? null
    : buildShareText({
        puzzleNumber: puzzle.puzzleNumber,
        status: puzzle.status,
        guesses: puzzle.guesses,
        maxGuesses: puzzle.maxGuesses,
        url: new URL(findGame("clue-master")?.href ?? "/", window.location.origin).href,
      });
  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        Puzzle #{puzzle.puzzleNumber}. Every wrong guess unlocks another clue.
      </p>
      {playing ? (
        <GameSearch
          onGuess={game.guess}
          onSkip={game.skip}
          pending={game.pending}
          triggerRef={searchBox}
        />
      ) : (
        <>
          <ResultCard
            won={puzzle.status === "won"}
            answer={puzzle.answer}
            guessCount={puzzle.guesses.length}
            results={puzzle.results}
          >
            {shareText && <ShareButton text={shareText} />}
            <Countdown target={puzzle.nextPuzzleAt} onReached={game.reload} />
          </ResultCard>
          {!puzzle.signedIn && <SignInNudge />}
          <PersonalStats />
        </>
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
          guessesMade={puzzle.guesses.length}
          maxGuesses={puzzle.maxGuesses}
        />
      )}
      <ClueList
        clues={puzzle.clues}
        totalClues={puzzle.totalClues}
        status={puzzle.status}
        onImageGiveUp={game.reload}
      />
      <GuessHistory guesses={puzzle.guesses} />
      <p role="status" className="sr-only">
        {game.announcement}
      </p>
    </div>
  );
}
