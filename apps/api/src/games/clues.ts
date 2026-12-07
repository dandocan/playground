import { normaliseName } from './normalise-name.js';
import { redactSummary } from './redact-summary.js';
import type { Clue, GameRow, ImageClue, TextClue } from './types.js';

type TextDraft = Omit<TextClue, 'position'>;
type Draft = TextDraft | Omit<ImageClue, 'position'>;

export const CLUE_COUNT = 11;
// Every wrong guess reveals the next clue, so the last guess is made with all clues visible.
export const MAX_GUESSES = CLUE_COUNT;

const MAX_PLATFORMS = 6;
const MAX_DEVELOPERS = 3;
const MAX_PUBLISHERS = 2;
const MAX_FRANCHISES = 2;

const text = (label: string, value: string): TextDraft => ({
  kind: 'text',
  label,
  value,
});

function capped(values: string[], limit: number): string {
  const shown = values.slice(0, limit).join(', ');
  const rest = values.length - limit;
  return rest > 0 ? `${shown} and ${rest} more` : shown;
}

// Last-resort clues, used when a game lacks the data for one of the regular clues. Each can be
// used once, so a game missing several things still ends up with a full ladder.
function titleShapes(name: string): TextDraft[] {
  const words = name.split(/\s+/).filter(Boolean).length;
  const letters = name.replace(/\s+/g, '').length;
  return [
    text('Title length', `The title has ${words} word${words === 1 ? '' : 's'}`),
    text('Title length', `The title has ${letters} letters and digits`),
    text(
      'First letter',
      `The title starts with the letter "${name.trim().charAt(0).toUpperCase()}"`,
    ),
  ];
}

const sameSet = (a: string[], b: string[]) => {
  const lower = new Set(b.map((value) => value.toLowerCase()));
  return a.every((value) => lower.has(value.toLowerCase()));
};

// A series named exactly like the game (or like its title before the subtitle) would give the
// answer away, so it is not a usable clue.
function usableSeries(game: GameRow): string[] {
  const title = normaliseName(game.name);
  const base = normaliseName(game.name.split(/\s*[:\u2013\u2014-]\s+/)[0] ?? '');
  return game.franchises.filter((series) => {
    const normalised = normaliseName(series);
    return normalised !== title && normalised !== base;
  });
}

// Builds the full ordered ladder of CLUE_COUNT clues for a game, easiest-to-guess last.
// Callers must only ever send the clues a player has earned (see revealedClues).
export function buildClues(game: GameRow): Clue[] {
  const fallbacks = titleShapes(game.name);
  const fallback = () => fallbacks.shift() as TextDraft;

  const year = game.releaseDate?.slice(0, 4);
  const genres = [...game.genres, ...game.gameModes];
  const themes = [...game.themes, ...game.perspectives];
  const series = usableSeries(game);

  const publisherClue =
    game.publishers.length > 0 && !sameSet(game.publishers, game.developers)
      ? text('Publisher', capped(game.publishers, MAX_PUBLISHERS))
      : series.length > 0
        ? text('Series', capped(series, MAX_FRANCHISES))
        : fallback();
  // The series may already have been used in place of the publisher.
  const seriesUsed = publisherClue.label === 'Series';

  const drafts: Draft[] = [
    genres.length > 0
      ? text(
          'Genres and modes',
          game.genres.length > 0 && game.gameModes.length > 0
            ? `${game.genres.join(', ')} · ${game.gameModes.join(', ')}`
            : genres.join(', '),
        )
      : fallback(),
    year ? text('Release year', year) : fallback(),
    game.platforms.length > 0
      ? text('Platforms', capped(game.platforms, MAX_PLATFORMS))
      : fallback(),
    game.developers.length > 0
      ? text('Developer', capped(game.developers, MAX_DEVELOPERS))
      : fallback(),
    publisherClue,
    themes.length > 0
      ? text(
          'Themes and perspective',
          game.themes.length > 0 && game.perspectives.length > 0
            ? `${game.themes.join(', ')} · ${game.perspectives.join(', ')}`
            : themes.join(', '),
        )
      : fallback(),
    series.length > 0 && !seriesUsed
      ? text('Series', capped(series, MAX_FRANCHISES))
      : fallback(),
    game.summary
      ? text('Description', redactSummary(game.summary, game.name, game.altNames))
      : fallback(),
    { kind: 'image', stage: 'cover' },
    { kind: 'image', stage: 'screenshot-crop' },
    { kind: 'image', stage: 'screenshot-full' },
  ];

  return drafts.map((draft, index) => ({ ...draft, position: index + 1 }) as Clue);
}

// How many clues a player sees. Finished players see them all (the answer is out anyway).
export function revealedCount(
  status: 'playing' | 'won' | 'lost',
  guessCount: number,
): number {
  if (status !== 'playing') return CLUE_COUNT;
  return Math.min(guessCount + 1, CLUE_COUNT);
}

export function revealedClues(
  clues: Clue[],
  status: 'playing' | 'won' | 'lost',
  guessCount: number,
): Clue[] {
  return clues.slice(0, revealedCount(status, guessCount));
}
