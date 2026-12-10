export type GameEntry = {
  slug: string;
  title: string;
  description: string;
  href: string;
};

// The daily games the site offers. The hub page lists these, so adding a game is adding an entry.
export const games: readonly GameEntry[] = [
  {
    slug: "clue-master",
    title: "Clue Master",
    description:
      "Guess the mystery video game. Every wrong guess unlocks another clue, from the genre to a screenshot.",
    href: "/games/clue-master",
  },
];

export function findGame(slug: string): GameEntry | undefined {
  return games.find((game) => game.slug === slug);
}
