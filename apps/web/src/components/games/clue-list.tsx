import type { Clue, GuessStatus } from "@/lib/games/types";
import { ClueCard } from "./clue-card";
import { ImageClue } from "./image-clue";

type ClueListProps = {
  clues: Clue[];
  totalClues: number;
  status: GuessStatus;
  onImageGiveUp?: () => void;
};

const IMAGE_LABELS = {
  cover: "Cover",
  "screenshot-crop": "Screenshot detail",
  "screenshot-full": "Screenshot",
} as const;

// The clues earned so far, in order, with the newest highlighted while the puzzle is being played.
// Clues still locked are one summary row rather than a placeholder each.
export function ClueList({ clues, totalClues, status, onImageGiveUp }: ClueListProps) {
  const playing = status === "playing";
  const newest = clues.reduce((max, clue) => Math.max(max, clue.position), 0);
  const locked = Math.max(0, totalClues - clues.length);

  return (
    <ol className="flex flex-col gap-3">
      {clues.map((clue) => (
        <ClueCard
          key={clue.position}
          position={clue.position}
          label={clue.kind === "text" ? clue.label : IMAGE_LABELS[clue.stage]}
          highlighted={playing && clue.position === newest && clues.length > 1}
        >
          {clue.kind === "text" ? (
            <p>{clue.value}</p>
          ) : (
            <ImageClue stage={clue.stage} url={clue.url} onGiveUp={onImageGiveUp} />
          )}
        </ClueCard>
      ))}
      {playing && locked > 0 && (
        <li className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
          {locked === 1 ? "1 more clue to unlock" : `${locked} more clues to unlock`}
        </li>
      )}
    </ol>
  );
}
