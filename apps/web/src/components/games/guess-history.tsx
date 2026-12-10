import { CheckIcon, MinusIcon, XIcon } from "lucide-react";
import type { Guess } from "@/lib/games/types";
import { cn } from "@/lib/utils";

type GuessHistoryProps = {
  guesses: Guess[];
};

// What the player has guessed so far, oldest first. A skipped guess is shown as such.
export function GuessHistory({ guesses }: GuessHistoryProps) {
  if (guesses.length === 0) return null;

  return (
    <section aria-labelledby="guess-history-heading" className="flex flex-col gap-2">
      <h2 id="guess-history-heading" className="text-sm font-medium">
        Your guesses
      </h2>
      <ol className="flex flex-col gap-1.5">
        {guesses.map((guess) => {
          const skipped = guess.gameId === null;
          const Icon = guess.correct ? CheckIcon : skipped ? MinusIcon : XIcon;
          return (
            <li
              key={guess.position}
              className={cn(
                "flex items-center gap-3 rounded-lg border px-3 py-2 text-sm",
                guess.correct && "border-green-600/40 bg-green-600/10",
              )}
            >
              <span aria-hidden="true" className="w-5 text-xs text-muted-foreground tabular-nums">
                {guess.position}
              </span>
              <span className={cn("min-w-0 flex-1 break-words", skipped && "text-muted-foreground")}>
                {skipped ? "Skipped" : guess.name}
                {guess.year !== null && (
                  <span className="text-muted-foreground"> ({guess.year})</span>
                )}
              </span>
              <Icon
                aria-hidden="true"
                className={cn("size-4 shrink-0", guess.correct ? "text-green-600" : "text-muted-foreground")}
              />
              {!skipped && <span className="sr-only">{guess.correct ? "Correct" : "Wrong"}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
