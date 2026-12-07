import { PLACEHOLDER, redactSummary } from './redact-summary.js';

describe('redactSummary', () => {
  it('hides the full title as one block', () => {
    const result = redactSummary(
      'The Witcher 3: Wild Hunt is an open-world game.',
      'The Witcher 3: Wild Hunt',
    );

    expect(result).toBe(`${PLACEHOLDER} is an open-world game.`);
  });

  it('hides the main title, the subtitle words and a title without "The"', () => {
    const result = redactSummary(
      'Witcher 3 follows Geralt. In The Witcher, the wild ones return. A Wild Hunt begins.',
      'The Witcher 3: Wild Hunt',
    );

    expect(result).not.toMatch(/witcher/i);
    expect(result).not.toMatch(/wild/i);
    expect(result).not.toMatch(/hunt/i);
    expect(result).toContain('Geralt');
  });

  it('hides each distinctive word of the title wherever it appears', () => {
    const result = redactSummary(
      'Use the portal gun to solve puzzles. Portal is a puzzle game.',
      'Portal 2',
    );

    expect(result).toBe(`Use the ${PLACEHOLDER} gun to solve puzzles. ${PLACEHOLDER} is a puzzle game.`);
  });

  it('matches case-insensitively and only on whole words', () => {
    const result = redactSummary('PORTALS and portal and deportal.', 'Portal');

    expect(result).toBe(`PORTALS and ${PLACEHOLDER} and deportal.`);
  });

  it('keeps generic words such as "game" even when they are in the title', () => {
    const result = redactSummary('A game about a game of games.', 'Game of Games');

    expect(result).toContain('game');
  });

  it('hides alternative names', () => {
    const result = redactSummary('Known in Japan as Pocket Monsters.', 'Pokémon Red', [
      'Pocket Monsters',
    ]);

    expect(result).toBe(`Known in Japan as ${PLACEHOLDER}.`);
  });

  it('copes with titles that contain regular-expression characters', () => {
    const result = redactSummary('Is it Q.U.B.E. (really)? Yes.', 'Q.U.B.E. (really)?');

    expect(result).toContain(PLACEHOLDER);
  });

  it('keeps the first three sentences', () => {
    const result = redactSummary('One. Two. Three. Four. Five.', 'Unrelated Title');

    expect(result).toBe('One. Two. Three.');
  });

  it('shortens a very long sentence at a word boundary', () => {
    const result = redactSummary(`${'word '.repeat(200)}end.`, 'Unrelated Title');

    expect(result.length).toBeLessThanOrEqual(321);
    expect(result.endsWith('…')).toBe(true);
  });
});
