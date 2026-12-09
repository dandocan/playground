import { evaluateGuess } from '../src/games/guess-rules.js';
import { MAX_GUESSES } from '../src/games/clues.js';
import type {
  AttemptRow,
  GuessInput,
  HistoryRow,
  OutcomeCount,
  Player,
  PuzzleRow,
  RecordResult,
} from '../src/games/types.js';
import { answerGame, otherGameId, puzzle } from './fixtures.js';

type Stored = AttemptRow;
const keyOf = (player: Player) => (player.kind === 'none' ? null : `${player.kind}:${player.id}`);

export const knownGames = [
  { id: answerGame.id, name: answerGame.name, year: 2015 },
  { id: otherGameId, name: 'Some Other Game', year: 2001 },
  { id: '66666666-6666-4666-8666-666666666666', name: 'Third Game', year: 1999 },
];

// An in-memory stand-in for GamesRepository that applies the same guess rules, so HTTP tests
// can play whole games without a database.
export class FakeGamesRepository {
  attempts = new Map<string, Stored>();
  claims: Array<[string, string]> = [];

  getOrCreatePuzzle(): Promise<PuzzleRow> {
    return Promise.resolve(puzzle);
  }

  getAttempt(_puzzleId: string, player: Player): Promise<AttemptRow | null> {
    const key = keyOf(player);
    return Promise.resolve((key && this.attempts.get(key)) || null);
  }

  recordGuess(args: {
    player: Exclude<Player, { kind: 'none' }>;
    answerGameId: string;
    input: GuessInput;
  }): Promise<RecordResult> {
    const key = keyOf(args.player) as string;
    const gameId = args.input.gameId;
    if (gameId && !knownGames.some((game) => game.id === gameId)) {
      return Promise.resolve({ status: 'rejected', reason: 'unknown-game' });
    }
    const stored = this.attempts.get(key) ?? {
      id: `attempt-${key}`,
      status: 'playing' as const,
      guessCount: 0,
      guesses: [],
    };
    const decision = evaluateGuess({
      status: stored.status,
      guessCount: stored.guessCount,
      guessedGameIds: stored.guesses.flatMap((guess) => (guess.gameId ? [guess.gameId] : [])),
      answerGameId: args.answerGameId,
      input: args.input,
      maxGuesses: MAX_GUESSES,
    });
    this.attempts.set(key, stored);
    if (!decision.ok) return Promise.resolve({ status: 'rejected', reason: decision.reason });

    const known = knownGames.find((game) => game.id === gameId);
    stored.guesses.push({
      position: decision.position,
      gameId,
      name: known?.name ?? null,
      releaseDate: known ? `${known.year}-01-01` : null,
      correct: decision.correct,
    });
    stored.guessCount = decision.position;
    stored.status = decision.status;
    return Promise.resolve({ status: 'recorded' });
  }

  getPuzzleImages(puzzleId: string) {
    return Promise.resolve(
      puzzleId === puzzle.id
        ? { coverUrl: answerGame.coverUrl, screenshotUrls: answerGame.screenshotUrls }
        : null,
    );
  }

  getOutcomeCounts(): Promise<OutcomeCount[]> {
    const counts = new Map<string, OutcomeCount>();
    for (const attempt of this.attempts.values()) {
      if (attempt.status === 'playing') continue;
      const key = `${attempt.status}:${attempt.guessCount}`;
      const entry = counts.get(key) ?? {
        status: attempt.status,
        guessCount: attempt.guessCount,
        count: 0,
      };
      entry.count++;
      counts.set(key, entry);
    }
    return Promise.resolve([...counts.values()]);
  }

  getHistory(): Promise<HistoryRow[]> {
    return Promise.resolve([]);
  }

  claimAnonymous(userId: string, anonId: string): Promise<void> {
    this.claims.push([userId, anonId]);
    const anon = this.attempts.get(`anon:${anonId}`);
    if (anon && !this.attempts.has(`user:${userId}`)) {
      this.attempts.set(`user:${userId}`, anon);
    }
    this.attempts.delete(`anon:${anonId}`);
    return Promise.resolve();
  }

  searchGames(query: string) {
    const q = query.trim().toLowerCase();
    return Promise.resolve(
      q.length < 2
        ? []
        : knownGames.filter((game) => game.name.toLowerCase().includes(q)),
    );
  }
}
