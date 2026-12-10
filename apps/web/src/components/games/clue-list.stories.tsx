import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { imageClue, textClue } from "@/lib/games/fixtures";
import { ClueList } from "./clue-list";
import { ClueProgress } from "./clue-progress";

const meta = {
  title: "Games/Clue list",
  component: ClueList,
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ClueList>;

export default meta;
type Story = StoryObj<typeof meta>;

const earlyClues = [
  textClue(1, "Genres and modes", "Role-playing (RPG), Adventure; Single player"),
  textClue(2, "Release year", "2015"),
  textClue(3, "Platforms", "PC, PlayStation 4, Xbox One"),
];

export const Start: Story = {
  args: { clues: earlyClues.slice(0, 1), totalClues: 11, status: "playing" },
};

export const Midway: Story = {
  args: { clues: earlyClues, totalClues: 11, status: "playing" },
};

// The picture links do not resolve in Storybook, so these show the failed state with a retry.
export const WithPictures: Story = {
  args: {
    clues: [...earlyClues, imageClue(9, "cover"), imageClue(10, "screenshot-crop")],
    totalClues: 11,
    status: "playing",
  },
};

export const Finished: Story = {
  args: {
    clues: [...earlyClues, textClue(4, "Developer", "CD Projekt RED")],
    totalClues: 11,
    status: "lost",
  },
};

export const Progress: StoryObj<typeof ClueProgress> = {
  render: () => <ClueProgress guessesMade={4} maxGuesses={11} />,
};
