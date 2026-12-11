"use client";

import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { statsQueryOptions } from "@/lib/games/queries";
import { StatsPanel } from "./stats-panel";

// The finished player's own stats, fetched when this is shown. Stats are a bonus on the result, so
// a failure is a quiet line rather than an alert.
export function PersonalStats() {
  const stats = useQuery(statsQueryOptions());

  if (stats.isPending) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (stats.isError) {
    return <p className="text-sm text-muted-foreground">Your stats could not be loaded.</p>;
  }
  return stats.data.personal ? <StatsPanel stats={stats.data.personal} /> : null;
}
