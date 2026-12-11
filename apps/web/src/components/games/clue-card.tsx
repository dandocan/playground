import type { ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

type ClueCardProps = {
  position: number;
  label: string;
  // True for the clue unlocked by the latest guess.
  highlighted?: boolean;
  ref?: Ref<HTMLLIElement>;
  children: ReactNode;
};

// One unlocked clue: its number, what it is about, and the clue itself.
export function ClueCard({ position, label, highlighted = false, ref, children }: ClueCardProps) {
  return (
    <li
      ref={ref}
      className={cn(
        "flex gap-3 rounded-xl border bg-card p-4 text-card-foreground",
        highlighted && "border-primary ring-2 ring-primary/20",
      )}
      aria-label={`Clue ${position}: ${label}`}
    >
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium"
      >
        {position}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
        <div className="mt-1 break-words">{children}</div>
      </div>
    </li>
  );
}
