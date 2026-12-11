import type { Metadata } from "next";
import { ClueMasterGame } from "@/components/games/clue-master-game";

export const metadata: Metadata = {
  title: "Clue Master",
  description:
    "Guess the mystery video game from a handful of clues. A new puzzle every day.",
};

// A static shell: the puzzle is different for every player and must never be cached, so the game
// fetches it in the browser.
export default function ClueMasterPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-4 pb-16">
      <h1 className="text-2xl font-semibold">Clue Master</h1>
      <ClueMasterGame />
    </main>
  );
}
