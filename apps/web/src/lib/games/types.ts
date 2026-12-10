// The shapes the games API returns. This is a hand-kept copy of the response types in
// apps/api/src/games/types.ts (the apps share no package), so change the two together. Only what
// the browser receives is mirrored: nothing about stored rows, and no answers before a puzzle ends.

export type GuessStatus = "playing" | "won" | "lost";

export type ImageStage = "cover" | "screenshot-crop" | "screenshot-full";

export type TextClue = {
  position: number;
  kind: "text";
  label: string;
  value: string;
};

// `url` is a ready-to-use signed path. Use it as it is.
export type ImageClue = {
  position: number;
  kind: "image";
  stage: ImageStage;
  url: string;
};

export type Clue = TextClue | ImageClue;

export type Guess = {
  position: number;
  // Null for a skipped guess.
  gameId: string | null;
  name: string | null;
  year: number | null;
  correct: boolean;
};

export type Answer = {
  id: string;
  name: string;
  year: number | null;
  coverUrl: string | null;
};

export type PuzzleResults = {
  players: number;
  wins: number;
  losses: number;
  // Index 0 is "solved with 1 guess".
  distribution: number[];
  // Share of finished players this player beat; null for a loss, or when playing alone.
  betterThan: number | null;
};

export type PuzzleState = {
  mode: "clue-master";
  puzzleNumber: number;
  date: string;
  // ISO time of the next UTC midnight.
  nextPuzzleAt: string;
  maxGuesses: number;
  totalClues: number;
  status: GuessStatus;
  // Only the clues the player has earned.
  clues: Clue[];
  guesses: Guess[];
  signedIn: boolean;
  // Present once the puzzle is finished.
  answer: Answer | null;
  results: PuzzleResults | null;
};

export type PlayerStats = {
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
  distribution: number[];
};

export type StatsResponse = {
  personal: PlayerStats | null;
  today: PuzzleResults | null;
};

export type GameHit = { id: string; name: string; year: number | null };

// What a guess submits: the game picked from the search, or a skip.
export type GuessSubmission =
  | { position: number; gameId: string }
  | { position: number; skip: true };
