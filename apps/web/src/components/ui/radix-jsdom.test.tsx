import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

// Radix Select needs pointer capture, scrollIntoView and ResizeObserver, which jsdom lacks. This
// proves the stand-ins in vitest.setup.ts are enough for Radix-based components, such as the
// popover the game search box will use. Without them this test fails.
describe("Radix components under jsdom", () => {
  it("opens a select, picks an option with the keyboard and shows it", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger aria-label="Fruit">
          <SelectValue placeholder="Pick one" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="apple">Apple</SelectItem>
          <SelectItem value="pear">Pear</SelectItem>
        </SelectContent>
      </Select>,
    );

    await user.click(screen.getByRole("combobox", { name: "Fruit" }));
    expect(await screen.findByRole("option", { name: "Pear" })).toBeInTheDocument();

    await user.keyboard("{ArrowDown}{Enter}");

    expect(onValueChange).toHaveBeenCalledWith("pear");
    expect(screen.getByRole("combobox", { name: "Fruit" })).toHaveTextContent("Pear");
  });
});
