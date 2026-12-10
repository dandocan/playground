import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { correctGuess, skippedGuess, wrongGuess } from "@/lib/games/fixtures";
import { GuessHistory } from "./guess-history";

const meta = {
  title: "Games/Guess history",
  component: GuessHistory,
  decorators: [
    (Story) => (
      <div className="max-w-xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof GuessHistory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playing: Story = {
  args: { guesses: [wrongGuess(1), skippedGuess(2), wrongGuess(3)] },
};

export const Won: Story = {
  args: { guesses: [wrongGuess(1), skippedGuess(2), correctGuess(3)] },
};

export const LongName: Story = {
  args: {
    guesses: [
      {
        ...wrongGuess(1),
        name: "The Hitchhiker's Guide to the Galaxy: A Text Adventure From The Early Nineteen Eighties",
      },
    ],
  },
};
