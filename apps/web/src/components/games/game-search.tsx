"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import { useState, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MIN_SEARCH_LENGTH } from "@/lib/games/api";
import type { GameHit } from "@/lib/games/types";
import { useGameSearch } from "./use-game-search";

type GameSearchProps = {
  // Called with the game picked from the list. Free text is never submitted.
  onGuess: (game: GameHit) => void;
  onSkip: () => void;
  // The puzzle is finished or unavailable.
  disabled?: boolean;
  // A guess is being sent.
  pending?: boolean;
  // For returning focus to the box after a guess has been sent.
  triggerRef?: Ref<HTMLButtonElement>;
};

// The guess box: a button that opens a list of matching games, and a Skip button. A guess is
// always a game picked from the list, so a typo cannot cost a guess.
export function GameSearch({
  onGuess,
  onSkip,
  disabled = false,
  pending = false,
  triggerRef,
}: GameSearchProps) {
  const [open, setOpen] = useState(false);
  const { query, setQuery, results, status } = useGameSearch();
  const blocked = disabled || pending;

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setQuery("");
  }

  function pick(game: GameHit) {
    handleOpenChange(false);
    onGuess(game);
  }

  return (
    <div className="flex gap-2">
      <Popover open={open && !blocked} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            ref={triggerRef}
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open && !blocked}
            disabled={blocked}
            className="min-w-0 flex-1 justify-between font-normal"
          >
            <span className="truncate text-muted-foreground">
              {pending ? "Sending your guess…" : "Search for a game…"}
            </span>
            <ChevronsUpDownIcon aria-hidden="true" className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-(--radix-popover-trigger-width) gap-0 p-0"
        >
          {/* The server does the matching, so the list must not be filtered again here. */}
          <Command shouldFilter={false}>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Type a game's name"
              aria-label="Game name"
            />
            <CommandList>
              {results.map((game) => (
                <CommandItem key={game.id} value={game.id} onSelect={() => pick(game)}>
                  <span className="min-w-0 flex-1 truncate">{game.name}</span>
                  {game.year !== null && (
                    <span className="text-xs text-muted-foreground">{game.year}</span>
                  )}
                </CommandItem>
              ))}
            </CommandList>
            <p role="status" className="px-3 py-3 text-center text-sm text-muted-foreground">
              {status === "idle" && `Type at least ${MIN_SEARCH_LENGTH} letters to search.`}
              {status === "loading" && "Searching…"}
              {status === "ready" && results.length === 0 && "No games found."}
              {status === "ready" && results.length > 0 && `${results.length} found.`}
              {status === "error" && "The search failed. Keep typing to try again."}
            </p>
          </Command>
        </PopoverContent>
      </Popover>
      <Button type="button" variant="secondary" disabled={blocked} onClick={onSkip}>
        Skip
      </Button>
    </div>
  );
}
