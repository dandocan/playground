type ClueProgressProps = {
  guessesMade: number;
  maxGuesses: number;
};

// How far into the puzzle the player is: one segment per guess, and the number left in words.
export function ClueProgress({ guessesMade, maxGuesses }: ClueProgressProps) {
  const left = Math.max(0, maxGuesses - guessesMade);
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className="flex gap-1">
        {Array.from({ length: maxGuesses }, (_unused, index) => (
          <span
            key={index}
            className={`h-1.5 flex-1 rounded-full ${index < guessesMade ? "bg-primary" : "bg-muted"}`}
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {left === 1 ? "1 guess left" : `${left} guesses left`}
      </p>
    </div>
  );
}
