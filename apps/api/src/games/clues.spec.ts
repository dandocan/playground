import { answerGame } from '../../test/fixtures.js';
import {
  buildClues,
  CLUE_COUNT,
  MAX_GUESSES,
  revealedClues,
} from './clues.js';
import type { TextClue } from './types.js';

const texts = (clues: ReturnType<typeof buildClues>) =>
  clues.filter((clue): clue is TextClue => clue.kind === 'text');

describe('buildClues', () => {
  it('always produces a full, numbered ladder ending with the three pictures', () => {
    const clues = buildClues(answerGame);

    expect(clues).toHaveLength(CLUE_COUNT);
    expect(clues.map((clue) => clue.position)).toEqual(
      Array.from({ length: CLUE_COUNT }, (_unused, index) => index + 1),
    );
    expect(clues.slice(-3)).toEqual([
      { kind: 'image', stage: 'cover', position: 9 },
      { kind: 'image', stage: 'screenshot-crop', position: 10 },
      { kind: 'image', stage: 'screenshot-full', position: 11 },
    ]);
  });

  it('allows as many guesses as there are clues', () => {
    expect(MAX_GUESSES).toBe(CLUE_COUNT);
  });

  it('builds the text clues in order', () => {
    const [genres, year, platforms, developer, publisher, themes, series, description] =
      texts(buildClues(answerGame));

    expect(genres).toMatchObject({
      label: 'Genres and modes',
      value: 'Role-playing (RPG), Adventure · Single player',
    });
    expect(year).toMatchObject({ label: 'Release year', value: '2015' });
    expect(platforms.value).toBe(
      'PC (Microsoft Windows), PlayStation 4, Xbox One, Nintendo Switch, PlayStation 5, Xbox Series X|S and 1 more',
    );
    expect(developer).toMatchObject({ label: 'Developer', value: 'CD Projekt RED' });
    expect(publisher).toMatchObject({
      label: 'Publisher',
      value: 'WB Games, Bandai Namco Entertainment and 1 more',
    });
    expect(themes.value).toBe('Action, Fantasy, Open world · Third person');
    expect(series).toMatchObject({ label: 'Series', value: 'The Witcher' });
    expect(description.label).toBe('Description');
  });

  it('never gives the title away in the description', () => {
    const description = texts(buildClues(answerGame)).find(
      (clue) => clue.label === 'Description',
    );

    expect(description?.value).not.toMatch(/witcher|wild hunt/i);
  });

  it('shows the series instead of a publisher that is the developer', () => {
    const clues = texts(
      buildClues({ ...answerGame, publishers: ['cd projekt red'] }),
    );

    expect(clues.map((clue) => clue.label)).not.toContain('Publisher');
    expect(clues[4]).toMatchObject({ label: 'Series', value: 'The Witcher' });
    // The series is not repeated; the slot falls back to the shape of the title.
    expect(clues.filter((clue) => clue.label === 'Series')).toHaveLength(1);
    expect(clues[6].label).toBe('Title length');
  });

  it('does not use a series that is named like the game, which would give the title away', () => {
    for (const name of ['Rage', 'Portal: Still Alive']) {
      const game = {
        ...answerGame,
        name,
        franchises: [name.split(':')[0]],
        summary: null,
      };
      const clues = texts(buildClues(game));

      expect(clues.map((clue) => clue.value)).not.toContain(name.split(':')[0]);
      expect(clues.map((clue) => clue.label)).not.toContain('Series');
      expect(clues).toHaveLength(8);
    }
  });

  it('keeps a series that only shares part of the title', () => {
    const clues = texts(
      buildClues({ ...answerGame, name: 'Commandos 2: Men of Courage', franchises: ['Commandos'] }),
    );

    expect(clues.find((clue) => clue.label === 'Series')?.value).toBe('Commandos');
  });

  it('fills every gap so the ladder is always complete and its clues distinct', () => {
    const bare = buildClues({
      ...answerGame,
      releaseDate: null,
      summary: null,
      publishers: [],
      themes: [],
      perspectives: [],
      franchises: [],
      genres: [],
      gameModes: [],
    });

    expect(bare).toHaveLength(CLUE_COUNT);
    const values = texts(bare).map((clue) => clue.value);
    expect(new Set(values).size).toBe(values.length);
  });

  it('describes the title shape for a one-word title', () => {
    const clues = texts(
      buildClues({ ...answerGame, name: 'Portal', summary: null, franchises: [] }),
    );

    expect(clues.map((clue) => clue.value)).toContain('The title has 1 word');
  });
});

describe('revealedClues', () => {
  const clues = buildClues(answerGame);

  it.each([
    [0, 1],
    [1, 2],
    [5, 6],
    [9, 10],
    [10, 11],
    [11, 11],
  ])('shows %i wrong guesses with %i clues', (guesses, shown) => {
    expect(revealedClues(clues, 'playing', guesses)).toHaveLength(shown);
  });

  it('reveals every clue once the puzzle is over', () => {
    expect(revealedClues(clues, 'won', 3)).toHaveLength(CLUE_COUNT);
    expect(revealedClues(clues, 'lost', MAX_GUESSES)).toHaveLength(CLUE_COUNT);
  });

  it('only ever returns the earliest clues', () => {
    expect(revealedClues(clues, 'playing', 2)).toEqual(clues.slice(0, 3));
  });
});
