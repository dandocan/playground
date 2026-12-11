import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { games } from "@/lib/games/registry";

export const metadata: Metadata = {
  title: "Games",
  description: "Daily games: a new puzzle every day.",
};

// The hub lists whatever the registry holds, so a new game appears here when it is added there.
export default function GamesPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-4">
      <h1 className="text-2xl font-semibold">Games</h1>
      <p className="text-sm text-muted-foreground">A new puzzle every day.</p>
      <ul className="grid gap-4">
        {games.map((game) => (
          <li key={game.slug}>
            <Card>
              <CardHeader>
                <CardTitle>{game.title}</CardTitle>
                <CardDescription>{game.description}</CardDescription>
              </CardHeader>
              <CardFooter>
                <Button asChild>
                  <Link href={game.href}>
                    Play <span className="sr-only">{game.title}</span>
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}