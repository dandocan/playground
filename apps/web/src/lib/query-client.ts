import { QueryClient } from "@tanstack/react-query";
import { isRetryableError } from "@/lib/games/errors";

export const MAX_RETRIES = 2;

// The app's query client. Queries are fresh for no time by default (the games state is per player,
// so the server is always the authority); give a query its own `staleTime` when its data is shared
// and rarely changes, as the game search does. Failures are retried only when they may pass.
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => failureCount < MAX_RETRIES && isRetryableError(error),
      },
    },
  });
}
