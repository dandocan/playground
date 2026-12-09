export type GuessStatus = 'playing' | 'won' | 'lost';

export type Player =
  | { kind: 'user'; id: string }
  | { kind: 'anon'; id: string }
  | { kind: 'none' };

// Which processed picture an image clue shows. The image endpoint turns a stage into pixels.
export type ImageStage = 'cover' | 'screenshot-crop' | 'screenshot-full';

export type TextClue = {
  position: number;
  kind: 'text';
  label: string;
  value: string;
};
export type ImageClue = { position: number; kind: 'image'; stage: ImageStage };
export type Clue = TextClue | ImageClue;

// What a player receives for an image clue: the stage plus a signed, ready-to-use path.
export type ImageClueView = ImageClue & { url: string };
export type ClueView = TextClue | ImageClueView;

// A game as stored in the catalogue (the columns the puzzle needs).
export type GameRow = {
  id: string;
  name: string;
  releaseDate: string | null;
  summary: string | null;
  developers: string[];
  publishers: string[];
  genres: string[];
  platforms: string[];
  themes: string[];
  gameModes: string[];
  perspectives: string[];
  franchises: string[];
  altNames: string[];
  coverUrl: string | null;
  screenshotUrls: string[];
};

export type PuzzleRow = {
  id: string;
  mode: string;
  puzzleDate: string;
  game: GameRow;
};

export type GuessRow = {
  position: number;
  gameId: string | null;
  name: string | null;
  releaseDate: string | null;
  correct: boolean;
};

export type AttemptRow = {
  id: string;
  status: GuessStatus;
  guessCount: number;
  guesses: GuessRow[];
};

export type GuessInput = {
  // The number of the guess the player believes they are making (1 for the first).
  position: number;
  // Null skips the guess.
  gameId: string | null;
};

export type RejectReason = 'finished' | 'stale' | 'duplicate' | 'unknown-game';
export type RecordResult =
  | { status: 'recorded' }
  | { status: 'rejected'; reason: RejectReason };

export type HistoryRow = {
  date: string;
  status: Exclude<GuessStatus, 'playing'>;
  guessCount: number;
};

export type OutcomeCount = {
  status: Exclude<GuessStatus, 'playing'>;
  guessCount: number;
  count: number;
};

export type GuessView = {
  position: number;
  gameId: string | null;
  name: string | null;
  year: number | null;
  correct: boolean;
};

export type AnswerView = {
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
  // Percentage of finished players this player beat; null unless they won, or if alone.
  betterThan: number | null;
};

export type PuzzleState = {
  mode: 'clue-master';
  puzzleNumber: number;
  date: string;
  nextPuzzleAt: string;
  maxGuesses: number;
  totalClues: number;
  status: GuessStatus;
  // Only the clues the player has earned. Locked clues never appear here.
  clues: ClueView[];
  guesses: GuessView[];
  signedIn: boolean;
  // Present once the puzzle is finished.
  answer: AnswerView | null;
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
