"use client";

import { useEffect, useRef } from "react";
import { clueLabel } from "@/lib/games/announce";
import type { Clue, GuessStatus } from "@/lib/games/types";
import { ClueCard } from "./clue-card";
import { ImageClue } from "./image-clue";

type ClueListProps = {
  clues: Clue[];
  totalClues: number;
  status: GuessStatus;
  onImageGiveUp?: () => void;
};

// The clues earned so far, in order, with the newest highlighted while the puzzle is being played.
// Clues still locked are one summary row rather than a placeholder each.
export function ClueList({ clues, totalClues, status, onImageGiveUp }: ClueListProps) {
  const playing = status === "playing";
  const newest = clues.reduce((max, clue) => Math.max(max, clue.position), 0);
  const locked = Math.max(0, totalClues - clues.length);

  // Bring a newly unlocked clue into view (the list can be longer than the screen), but not on the
  // first render, when the player is only returning to a puzzle.
  const newestCard = useRef<HTMLLIElement>(null);
  const shownNewest = useRef(newest);
  useEffect(() => {
    if (newest === shownNewest.current) return;
    shownNewest.current = newest;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    newestCard.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
  }, [newest]);

  return (
    <ol className="flex flex-col gap-3">
      {clues.map((clue) => (
        <ClueCard
          key={clue.position}
          position={clue.position}
          ref={clue.position === newest ? newestCard : undefined}
          label={clueLabel(clue)}
          highlighted={playing && clue.position === newest && clues.length > 1}
        >
          {clue.kind === "text" ? (
            <p>{clue.value}</p>
          ) : (
            <ImageClue stage={clue.stage} url={clue.url} onGiveUp={onImageGiveUp} />
          )}
        </ClueCard>
      ))}
      {playing && locked > 0 && (
        <li className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
          {locked === 1 ? "1 more clue to unlock" : `${locked} more clues to unlock`}
        </li>
      )}
    </ol>
  );
}
