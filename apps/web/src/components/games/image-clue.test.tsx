import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ImageClue } from "./image-clue";

const URL = "/api/games/images/abc.cover.sig";

describe("ImageClue", () => {
  it("shows a loading skeleton until the picture arrives", () => {
    const { container } = render(<ImageClue stage="cover" url={URL} />);
    expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();

    fireEvent.load(screen.getByRole("img"));

    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument();
  });

  it("offers a retry on failure and requests the picture again", async () => {
    const user = userEvent.setup();
    render(<ImageClue stage="cover" url={URL} />);

    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("alert")).toHaveTextContent("could not be loaded");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByRole("img")).toHaveAttribute("src", URL);
  });

  it("gives up only when it fails again after a retry", async () => {
    const user = userEvent.setup();
    const onGiveUp = vi.fn();
    render(<ImageClue stage="cover" url={URL} onGiveUp={onGiveUp} />);

    fireEvent.error(screen.getByRole("img"));
    expect(onGiveUp).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    fireEvent.error(screen.getByRole("img"));

    expect(onGiveUp).toHaveBeenCalledTimes(1);
  });
});
