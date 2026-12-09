import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  buildClues,
  CLUE_COUNT,
  MAX_GUESSES,
  revealedClues,
} from './clues.js';
import { GamesRepository, type SearchHit } from './games.repository.js';
import { ImageSigner } from './images/image-token.js';
import {
  nextPuzzleAt,
  puzzleNumber,
  toDateString,
} from './puzzle-date.js';
import { computePlayerStats, computePuzzleResults } from './stats.js';
import type {
  AttemptRow,
  Clue,
  ClueView,
  GuessInput,
  ImageStage,
  Player,
  PlayerStats,
  PuzzleResults,
  PuzzleRow,
  PuzzleState,
} from './types.js';

export const MODE = 'clue-master';

const year = (date: string | null) => (date ? Number(date.slice(0, 4)) : null);

// Turns the stored puzzle and attempt into what a player may see. This is the only place a
// response is assembled, so it is where "never send the answer or a locked clue" is enforced.
// `imageUrl` signs the path of a picture; it is only called for clues the player has earned.
export function buildState({
  puzzle,
  attempt,
  signedIn,
  now,
  results,
  imageUrl,
}: {
  puzzle: PuzzleRow;
  attempt: AttemptRow | null;
  signedIn: boolean;
  now: Date;
  results: PuzzleResults | null;
  imageUrl: (stage: ImageStage) => string;
}): PuzzleState {
  const status = attempt?.status ?? 'playing';
  const finished = status !== 'playing';
  const game = puzzle.game;
  const earned: Clue[] = revealedClues(buildClues(game), status, attempt?.guessCount ?? 0);

  return {
    mode: MODE,
    puzzleNumber: puzzleNumber(puzzle.puzzleDate),
    date: puzzle.puzzleDate,
    nextPuzzleAt: nextPuzzleAt(now),
    maxGuesses: MAX_GUESSES,
    totalClues: CLUE_COUNT,
    status,
    clues: earned.map(
      (clue): ClueView =>
        clue.kind === 'image' ? { ...clue, url: imageUrl(clue.stage) } : clue,
    ),
    guesses: (attempt?.guesses ?? []).map((guess) => ({
      position: guess.position,
      gameId: guess.gameId,
      name: guess.name,
      year: year(guess.releaseDate),
      correct: guess.correct,
    })),
    signedIn,
    answer: finished
      ? {
          id: game.id,
          name: game.name,
          year: year(game.releaseDate),
          coverUrl: game.coverUrl,
        }
      : null,
    results: finished ? results : null,
  };
}

@Injectable()
export class ClueMasterService {
  // Explicit @Inject: `vercel dev` does not emit decorator metadata.
  constructor(
    @Inject(GamesRepository) private readonly games: GamesRepository,
    @Inject(ImageSigner) private readonly signer: ImageSigner,
  ) {}

  private async todaysPuzzle(now: Date): Promise<PuzzleRow> {
    const puzzle = await this.games.getOrCreatePuzzle(MODE, toDateString(now));
    if (!puzzle) {
      throw new ServiceUnavailableException(
        'There is no puzzle today. The game catalogue has not been imported.',
      );
    }
    return puzzle;
  }

  private async resultsFor(
    puzzle: PuzzleRow,
    attempt: AttemptRow | null,
  ): Promise<PuzzleResults | null> {
    if (!attempt || attempt.status === 'playing') return null;
    return computePuzzleResults(await this.games.getOutcomeCounts(puzzle.id), {
      status: attempt.status,
      guessCount: attempt.guessCount,
    });
  }

  async getToday(player: Player): Promise<PuzzleState> {
    const now = new Date();
    const puzzle = await this.todaysPuzzle(now);
    const attempt = await this.games.getAttempt(puzzle.id, player);
    return buildState({
      puzzle,
      attempt,
      signedIn: player.kind === 'user',
      now,
      results: await this.resultsFor(puzzle, attempt),
      imageUrl: (stage) => this.signer.url(puzzle.id, stage),
    });
  }

  async submitGuess(
    player: Exclude<Player, { kind: 'none' }>,
    input: GuessInput,
  ): Promise<PuzzleState> {
    const puzzle = await this.todaysPuzzle(new Date());
    const result = await this.games.recordGuess({
      puzzleId: puzzle.id,
      player,
      answerGameId: puzzle.game.id,
      input,
    });
    if (result.status === 'rejected') {
      if (result.reason === 'unknown-game') {
        throw new BadRequestException('That game does not exist.');
      }
      // The client's view is out of date (finished, already guessed, or a repeated request).
      throw new ConflictException(result.reason);
    }
    return this.getToday(player);
  }

  async getStats(
    player: Player,
  ): Promise<{ personal: PlayerStats | null; today: PuzzleResults | null }> {
    const now = new Date();
    if (player.kind === 'none') return { personal: null, today: null };
    const puzzle = await this.todaysPuzzle(now);
    const [history, attempt] = await Promise.all([
      this.games.getHistory(MODE, player),
      this.games.getAttempt(puzzle.id, player),
    ]);
    return {
      personal: computePlayerStats(history, toDateString(now)),
      // Today's results only appear once the player has finished, so they do not spoil it.
      today: await this.resultsFor(puzzle, attempt),
    };
  }

  claimAnonymous(userId: string, anonId: string): Promise<void> {
    return this.games.claimAnonymous(userId, anonId);
  }

  search(query: string): Promise<SearchHit[]> {
    return this.games.searchGames(query);
  }
}
