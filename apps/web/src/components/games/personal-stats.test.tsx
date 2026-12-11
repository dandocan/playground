import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getStats } from "@/lib/games/api";
import { GamesApiError } from "@/lib/games/errors";
import { playerStats, results } from "@/lib/games/fixtures";
import { createQueryWrapper } from "@/lib/test-utils";
import { PersonalStats } from "./personal-stats";

vi.mock("@/lib/games/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/api")>()),
  getStats: vi.fn(),
}));

const stats = vi.mocked(getStats);

function setup() {
  const { Wrapper } = createQueryWrapper();
  return render(<PersonalStats />, { wrapper: Wrapper });
}

beforeEach(() => stats.mockReset());

describe("PersonalStats", () => {
  it("shows the player's stats once they arrive", async () => {
    stats.mockResolvedValue({ personal: playerStats(), today: results() });
    const { container } = setup();
    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Your stats" })).toBeInTheDocument();
    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument();
  });

  it("says quietly, without an alert, that stats could not be loaded", async () => {
    stats.mockRejectedValueOnce(new GamesApiError("bad-request", "no"));
    setup();

    expect(await screen.findByText("Your stats could not be loaded.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows nothing when there is no record", async () => {
    stats.mockResolvedValue({ personal: null, today: null });
    const { container } = setup();

    await vi.waitFor(() => expect(stats).toHaveBeenCalled());
    await vi.waitFor(() =>
      expect(container.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument(),
    );
    expect(container).toBeEmptyDOMElement();
  });
});