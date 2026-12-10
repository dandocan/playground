import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "./command";

const meta = {
  title: "UI/Command",
  component: Command,
  tags: ["autodocs"],
} satisfies Meta<typeof Command>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Command className="w-80 rounded-lg border">
      <CommandInput placeholder="Search a game…" />
      <CommandList>
        <CommandEmpty>No games found.</CommandEmpty>
        <CommandGroup heading="Suggestions">
          <CommandItem>Half-Life 2 (2004)</CommandItem>
          <CommandItem>Portal 2 (2011)</CommandItem>
          <CommandItem>The Witcher 3: Wild Hunt (2015)</CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Recent">
          <CommandItem>Dark Souls (2011)</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  ),
};

export const Empty: Story = {
  render: () => (
    <Command className="w-80 rounded-lg border">
      <CommandInput placeholder="Search a game…" defaultValue="zzzz" />
      <CommandList>
        <CommandEmpty>No games found.</CommandEmpty>
      </CommandList>
    </Command>
  ),
};
