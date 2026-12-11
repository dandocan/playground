import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { results } from "@/lib/games/fixtures";
import { ResultCard } from "./result-card";

const meta = {
  title: "Games/Result card",
  component: ResultCard,
  decorators: [
    (Story) => (
      <div className="w-[36rem] max-w-full">
        <Story />
      </div>
    ),
  ],
  args: {
    won: true,
    guessCount: 5,
    answer: { id: "a", name: "The Witcher 3: Wild Hunt", year: 2015, coverUrl: null },
    results: results({ distribution: [1, 2, 4, 6, 9, 5, 3, 2, 1, 0, 0], wins: 33, losses: 7, players: 40, betterThan: 62 }),
  },
} satisfies Meta<typeof ResultCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Won: Story = {};

export const Lost: Story = { args: { won: false, guessCount: 11, results: results({ betterThan: null }) } };

export const FirstPlayer: Story = {
  args: {
    guessCount: 3,
    results: results({ players: 1, wins: 1, losses: 0, distribution: [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0], betterThan: null }),
  },
};
