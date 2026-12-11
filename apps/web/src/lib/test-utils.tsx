import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { makeQueryClient } from "@/lib/query-client";

// A wrapper for hook and component tests: a fresh query client per test, and no retries, so a
// failing request fails at once and nothing is cached between tests.
export function createQueryWrapper() {
  const client = makeQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, Wrapper };
}
