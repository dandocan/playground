import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchGames } from "@/lib/games/api";
import { GamesApiError } from "@/lib/games/errors";
import { createQueryWrapper } from "@/lib/test-utils";
import { GameSearch } from "./game-search";

vi.mock("@/lib/games/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/games/api")>()),
  searchGames: vi.fn(),
}));

const search = vi.mocked(searchGames);
const portal = { id: "p1", name: "Portal", year: 2007 };
const portal2 = { id: "p2", name: "Portal 2", year: 2011 };

function setup(props: Partial<React.ComponentProps<typeof GameSearch>> = {}) {
  const { Wrapper } = createQueryWrapper();
  const onGuess = vi.fn();
  const onSkip = vi.fn();
  const user = userEvent.setup();
  render(<GameSearch onGuess={onGuess} onSkip={onSkip} {...props} />, { wrapper: Wrapper });
  return { user, onGuess, onSkip };
}

const openBox = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("combobox"));

beforeEach(() => search.mockReset());

describe("GameSearch", () => {
  it("submits the game the player picks, and closes", async () => {
    search.mockResolvedValue([portal, portal2]);
    const { user, onGuess } = setup();

    await openBox(user);
    await user.type(screen.getByLabelText("Game name"), "portal");
    await user.click(await screen.findByRole("option", { name: /Portal 2/ }));

    expect(onGuess).toHaveBeenCalledExactlyOnceWith(portal2);
    expect(screen.queryByLabelText("Game name")).not.toBeInTheDocument();
  });

  it("picks with the keyboard", async () => {
    search.mockResolvedValue([portal]);
    const { user, onGuess } = setup();

    await openBox(user);
    await user.type(screen.getByLabelText("Game name"), "portal");
    await screen.findByRole("option", { name: /Portal/ });
    await user.keyboard("{Enter}");

    expect(onGuess).toHaveBeenCalledExactlyOnceWith(portal);
  });

  it("never submits typed text that was not picked from the list", async () => {
    search.mockResolvedValue([]);
    const { user, onGuess } = setup();

    await openBox(user);
    await user.type(screen.getByLabelText("Game name"), "not a game{Enter}");

    expect(await screen.findByText("No games found.")).toBeInTheDocument();
    expect(onGuess).not.toHaveBeenCalled();
  });

  it("starts with an empty box each time it is opened", async () => {
    search.mockResolvedValue([portal]);
    const { user } = setup();

    await openBox(user);
    await user.type(screen.getByLabelText("Game name"), "portal");
    await user.keyboard("{Escape}");
    await openBox(user);

    expect(screen.getByLabelText("Game name")).toHaveValue("");
    expect(screen.getByText(/Type at least 2 letters/)).toBeInTheDocument();
  });

  it("says so when the search fails", async () => {
    search.mockRejectedValueOnce(new GamesApiError("network", "offline"));
    const { user } = setup();

    await openBox(user);
    await user.type(screen.getByLabelText("Game name"), "portal");

    expect(await screen.findByText(/The search failed/)).toBeInTheDocument();
  });

  it("skips", async () => {
    const { user, onSkip } = setup();

    await user.click(screen.getByRole("button", { name: "Skip" }));

    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("cannot be used when disabled", async () => {
    const { user, onSkip } = setup({ disabled: true });

    await openBox(user);

    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Skip" })).toBeDisabled();
    expect(screen.queryByLabelText("Game name")).not.toBeInTheDocument();
    expect(onSkip).not.toHaveBeenCalled();
  });

  it("shows that a guess is being sent, and blocks a second one", () => {
    setup({ pending: true });

    expect(screen.getByRole("combobox")).toHaveTextContent("Sending your guess");
    expect(screen.getByRole("combobox")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Skip" })).toBeDisabled();
  });
});
