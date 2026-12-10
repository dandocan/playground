import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QueryProvider } from "@/components/query-provider";
import { GamesApiError } from "@/lib/games/errors";
import { MAX_RETRIES, makeQueryClient } from "./query-client";

describe("makeQueryClient", () => {
  const retry = makeQueryClient().getDefaultOptions().queries?.retry as (
    failureCount: number,
    error: Error,
  ) => boolean;

  it.each(["network", "server"] as const)("retries a %s failure, up to the limit", (kind) => {
    const error = new GamesApiError(kind, "failed");

    expect(retry(0, error)).toBe(true);
    expect(retry(MAX_RETRIES - 1, error)).toBe(true);
    expect(retry(MAX_RETRIES, error)).toBe(false);
  });

  it.each(["conflict", "unavailable", "bad-request", "invalid-response"] as const)(
    "does not retry a %s failure, which would come out the same",
    (kind) => {
      expect(retry(0, new GamesApiError(kind, "failed"))).toBe(false);
    },
  );

  it("does not retry an error it does not know", () => {
    expect(retry(0, new Error("boom"))).toBe(false);
  });
});

describe("QueryProvider", () => {
  it("gives its children one query client, and each provider its own", () => {
    const seen: QueryClient[] = [];
    function Probe() {
      seen.push(useQueryClient());
      return null;
    }

    render(
      <>
        <QueryProvider>
          <Probe />
          <Probe />
        </QueryProvider>
        <QueryProvider>
          <Probe />
        </QueryProvider>
      </>,
    );

    expect(seen).toHaveLength(3);
    expect(seen[0]).toBeInstanceOf(QueryClient);
    expect(seen[1]).toBe(seen[0]);
    expect(seen[2]).not.toBe(seen[0]);
  });
});
