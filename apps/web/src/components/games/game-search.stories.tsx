import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { searchQueryOptions } from "@/lib/games/queries";
import { GameSearch } from "./game-search";

// The search answers are put in the query cache up front, so the stories never call the API.
// Type "portal" to see the list.
function withSeededSearch(Story: () => React.ReactElement) {
  const client = new QueryClient();
  client.setQueryData(searchQueryOptions("portal").queryKey, [
    { id: "1", name: "Portal", year: 2007 },
    { id: "2", name: "Portal 2", year: 2011 },
    { id: "3", name: "Portal: Prelude", year: 2008 },
  ]);
  return (
    <QueryClientProvider client={client}>
      <div className="w-96">
        <Story />
      </div>
    </QueryClientProvider>
  );
}

const meta = {
  title: "Games/Game search",
  component: GameSearch,
  decorators: [(Story) => withSeededSearch(Story)],
  args: { onGuess: () => {}, onSkip: () => {} },
} satisfies Meta<typeof GameSearch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Pending: Story = { args: { pending: true } };

export const Disabled: Story = { args: { disabled: true } };
