import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ShareButton } from "./share-button";

function stubClipboard(writeText: ((text: string) => Promise<void>) | undefined) {
  Object.defineProperty(navigator, "clipboard", {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

const click = () =>
  act(async () => fireEvent.click(screen.getByRole("button", { name: "Share result" })));

const label = () => document.querySelector('[data-slot="copied-label"]');

describe("ShareButton", () => {
  it("copies the result and shows a short-lived 'Copied' label that removes itself", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    render(<ShareButton text="Clue Master #4" />);
    expect(label()).not.toBeInTheDocument();

    await click();

    expect(writeText).toHaveBeenCalledExactlyOnceWith("Clue Master #4");
    expect(label()).toHaveTextContent("Copied");
    expect(screen.getByRole("status")).toHaveTextContent("Copied");

    fireEvent.animationEnd(label()!);

    expect(label()).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("starts the label again when copied a second time", async () => {
    stubClipboard(vi.fn().mockResolvedValue(undefined));
    render(<ShareButton text="Clue Master #4" />);

    await click();
    const first = label();
    await click();

    expect(first).not.toBeInTheDocument();
    expect(label()).toBeInTheDocument();
  });

  it("shows the text, selected, to copy by hand when the clipboard refuses", async () => {
    stubClipboard(vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")));
    render(<ShareButton text="Clue Master #4" />);

    await click();

    expect(label()).not.toBeInTheDocument();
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
