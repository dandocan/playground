import type { ReactNode } from "react";
import type { Answer, PuzzleResults } from "@/lib/games/types";
import { ResultChart } from "./result-chart";

type ResultCardProps = {
  won: boolean;
  answer: Answer | null;
  guessCount: number;
  results: PuzzleResults | null;
  // Actions under the result, such as sharing.
  children?: ReactNode;
};

const plural = (count: number) => (count === 1 ? "1 guess" : `${count} guesses`);

function summary(results: PuzzleResults, won: boolean): string | null {
  if (results.players <= 1) return "You are the first to finish today's puzzle.";
  const solved = Math.round((results.wins / results.players) * 100);
  const crowd = `${results.players} players have finished today, and ${solved}% solved it.`;
  return won && results.betterThan !== null
    ? `Better than ${results.betterThan}% of players. ${crowd}`
    : crowd;
}

// What a finished player sees: how it went, the answer, and how everyone else did.
export function ResultCard({ won, answer, guessCount, results, children }: ResultCardProps) {
  return (
    <section aria-labelledby="result-heading" className="flex flex-col gap-4 rounded-xl border p-4">
      <div>
        <h2 id="result-heading" className="font-medium">
          {won ? `You solved it in ${plural(guessCount)}!` : "Out of guesses."}
        </h2>
        {answer && (
          <p className="mt-1 text-sm text-muted-foreground">
            The game was {answer.name}
            {answer.year !== null && ` (${answer.year})`}.
          </p>
        )}
        {results && <p className="mt-1 text-sm text-muted-foreground">{summary(results, won)}</p>}
      </div>
      {results && (
        <ResultChart
          distribution={results.distribution}
          losses={results.losses}
          yourGuesses={won ? guessCount : null}
          label="How today's players did"
          noun="player"
        />
      )}
      {children}
    </section>
  );
}
