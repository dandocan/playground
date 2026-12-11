import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIRMATION_MS, ShareButton } from "./share-button";

function stubClipboard(writeText: ((text: string) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, "clipboard", {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

const click = () => act(async () => fireEvent.click(screen.getByRole("button", { name: "Share result" })));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("ShareButton", () => {
  it("copies the result and confirms, then goes quiet again", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<ShareButton text="Clue Master #4" />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();

    await click();

    expect(writeText).toHaveBeenCalledExactlyOnceWith("Clue Master #4");
    expect(screen.getByRole("status")).toHaveTextContent("Copied to the clipboard.");

    act(() => vi.advanceTimersByTime(CONFIRMATION_MS));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("keeps the confirmation for a full period after the latest copy", async () => {
    stubClipboard(vi.fn().mockResolvedValue(undefined));
    render(<ShareButton text="Clue Master #4" />);

    await click();
    act(() => vi.advanceTimersByTime(CONFIRMATION_MS - 500));
    await click();
    act(() => vi.advanceTimersByTime(1000));

    expect(screen.getByRole("status")).toHaveTextContent("Copied to the clipboard.");
  });

  it("shows the text, selected, to copy by hand when the clipboard refuses", async () => {
    stubClipboard(vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")));
    render(<ShareButton text="Clue Master #4" />);

    await click();

    expect(screen.getByRole("status")).toHaveTextContent("Copying did not work");
    const box = screen.getByLabelText<HTMLTextAreaElement>("Result to copy");
    expect(box).toHaveValue("Clue Master #4");
    expect(box).toHaveAttribute("readonly");
    expect(box.selectionStart).toBe(0);
    expect(box.selectionEnd).toBe("Clue Master #4".length);
  });

  it("does the same where there is no clipboard at all", async () => {
    stubClipboard(undefined);
    render(<ShareButton text="Clue Master #4" />);

    await click();

    expect(screen.getByLabelText("Result to copy")).toBeInTheDocument();
  });
});
