import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "./command";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

// The game search box (a later PR) is this combination: a command list inside a popover. These
// check the pieces work together in jsdom, so that PR can test its own behavior.
function Picker({ onSelect }: { onSelect: (value: string) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button>Choose</Button>
      </PopoverTrigger>
      <PopoverContent>
        <Command>
          <CommandInput placeholder="Search" />
          <CommandList>
            <CommandEmpty>Nothing found</CommandEmpty>
            <CommandItem value="portal" onSelect={onSelect}>
              Portal
            </CommandItem>
            <CommandItem value="half-life" onSelect={onSelect}>
              Half-Life
            </CommandItem>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

describe("Command inside Popover", () => {
  it("opens, filters while typing, and selects an item with the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<Picker onSelect={onSelect} />);

    expect(screen.queryByPlaceholderText("Search")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Choose" }));
    await user.type(await screen.findByPlaceholderText("Search"), "half");

    expect(screen.getByRole("option", { name: "Half-Life" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Portal" })).not.toBeInTheDocument();

    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("half-life");
  });

  it("says so when nothing matches", async () => {
    const user = userEvent.setup();
    render(<Picker onSelect={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Choose" }));
    await user.type(await screen.findByPlaceholderText("Search"), "zzzz");

    expect(screen.getByText("Nothing found")).toBeInTheDocument();
  });

  it("closes with Escape", async () => {
    const user = userEvent.setup();
    render(<Picker onSelect={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Choose" }));
    await screen.findByPlaceholderText("Search");
    await user.keyboard("{Escape}");

    expect(screen.queryByPlaceholderText("Search")).not.toBeInTheDocument();
  });
});
