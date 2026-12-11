import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { playerStats } from "@/lib/games/fixtures";
import { SignInNudge } from "./sign-in-nudge";
import { StatsPanel } from "./stats-panel";

const meta = {
  title: "Games/Stats panel",
  component: StatsPanel,
  decorators: [
    (Story) => (
      <div className="w-[36rem] max-w-full">
        <Story />
      </div>
    ),
  ],
  args: { stats: playerStats() },
} satisfies Meta<typeof StatsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const FirstGame: Story = {
  args: {
    stats: playerStats({
      played: 1,
      wins: 1,
      losses: 0,
      winRate: 100,
      currentStreak: 1,
      bestStreak: 1,
      distribution: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    }),
  },
};

export const GuestNudge: StoryObj<typeof SignInNudge> = {
  render: () => <SignInNudge />,
};