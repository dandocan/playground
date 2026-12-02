import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { UserMenu } from "./user-menu";

const meta = {
  title: "Auth/UserMenu",
  component: UserMenu,
  tags: ["autodocs"],
  args: { name: "Ada Lovelace", email: "ada@example.com" },
} satisfies Meta<typeof UserMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
