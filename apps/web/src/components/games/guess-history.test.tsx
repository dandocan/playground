import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { correctGuess, skippedGuess, wrongGuess } from "@/lib/games/fixtures";
import { GuessHistory } from "./guess-history";

describe("GuessHistory", () => {
  it("lists the guesses in order with their year and outcome", () => {
    render(<GuessHistory guesses={[wrongGuess(1), skippedGuess(2), correctGuess(3)]} />);

    const [first, second, third] = screen.getAllByRole("listitem");
    expect(first).toHaveTextContent("Game 1 (2001)");
    expect(within(first).getByText("Wrong")).toBeInTheDocument();
    expect(second).toHaveTextContent("Skipped");
    expect(within(second).queryByText(/Wrong|Correct/)).not.toBeInTheDocument();
    expect(third).toHaveTextContent("The Answer (2015)");
    expect(within(third).getByText("Correct")).toBeInTheDocument();
  });

  it("renders nothing before the first guess", () => {
    const { container } = render(<GuessHistory guesses={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
