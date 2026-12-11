import { cn } from "@/lib/utils";

type ResultChartProps = {
  // Index 0 is "solved with 1 guess".
  distribution: number[];
  losses: number;
  // Which row to mark as the player's own: the number of guesses they needed, or null for a loss.
  // Leave it out to mark none.
  yourGuesses?: number | null;
  // What the list is called, for screen readers.
  label: string;
  // What is being counted, for screen readers: "player" or "game".
  noun: string;
};

type Row = { key: string; label: string; spoken: string; count: number; yours: boolean };

function rowsFor(distribution: number[], losses: number, yourGuesses?: number | null): Row[] {
  const solved = distribution.map((count, index) => ({
    key: String(index + 1),
    label: String(index + 1),
    spoken: index === 0 ? "1 guess" : `${index + 1} guesses`,
    count,
    yours: yourGuesses === index + 1,
  }));
  return [
    ...solved,
    { key: "lost", label: "X", spoken: "Not solved", count: losses, yours: yourGuesses === null },
  ];
}

// How games ended: one row per number of guesses, and one for those not solved. The numbers are
// written out in each row, so the bars are only decoration.
export function ResultChart({ distribution, losses, yourGuesses, label, noun }: ResultChartProps) {
  const rows = rowsFor(distribution, losses, yourGuesses);
  const most = Math.max(1, ...rows.map((row) => row.count));

  return (
    <ul aria-label={label} className="flex flex-col gap-1">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-2 text-sm">
          <span aria-hidden="true" className="w-5 text-right text-muted-foreground tabular-nums">
            {row.label}
          </span>
          <span className="sr-only">
            {row.spoken}: {row.count} {row.count === 1 ? noun : `${noun}s`}
            {row.yours && ", your result"}
          </span>
          <span aria-hidden="true" className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className={cn(
                "h-4 rounded-sm",
                row.yours ? "bg-primary" : "bg-muted-foreground/40",
                row.count === 0 && "hidden",
              )}
              style={{ width: `${Math.max(4, (row.count / most) * 85)}%` }}
            />
            <span className="text-xs text-muted-foreground tabular-nums">{row.count}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
