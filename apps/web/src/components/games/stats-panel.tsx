import type { PlayerStats } from "@/lib/games/types";
import { ResultChart } from "./result-chart";

type StatsPanelProps = {
  stats: PlayerStats;
};

// The player's record over all their games: how many, how often they won, their streaks and how
// many guesses their wins took.
export function StatsPanel({ stats }: StatsPanelProps) {
  const figures = [
    { label: "Played", value: stats.played },
    { label: "Win rate", value: `${stats.winRate}%` },
    { label: "Current streak", value: stats.currentStreak },
    { label: "Best streak", value: stats.bestStreak },
  ];

  return (
    <section aria-labelledby="stats-heading" className="flex flex-col gap-4 rounded-xl border p-4">
      <h2 id="stats-heading" className="font-medium">
        Your stats
      </h2>
      <dl className="grid grid-cols-4 gap-2 text-center">
        {figures.map(({ label, value }) => (
          <div key={label} className="flex flex-col">
            <dt className="order-2 text-xs text-muted-foreground">{label}</dt>
            <dd className="order-1 text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <ResultChart
        distribution={stats.distribution}
        losses={stats.losses}
        label="Your guess distribution"
        noun="game"
      />
    </section>
  );
}
