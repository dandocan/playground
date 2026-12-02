import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PasswordInput } from "./password-input";

const meta = {
  title: "Auth/PasswordInput",
  component: PasswordInput,
  tags: ["autodocs"],
  args: { defaultValue: "correct horse battery staple" },
} satisfies Meta<typeof PasswordInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
