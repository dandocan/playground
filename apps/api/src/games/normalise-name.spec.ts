import { normaliseName as normaliseInImporter } from '../../scripts/games-import/lib.mjs';
import { normaliseName } from './normalise-name.js';

// The importer writes search_name and the API normalises queries: the two must agree.
describe('normaliseName', () => {
  const samples = [
    'Pokémon Red & Blue: Special!',
    'Ōkami',
    'ＦＩＮＡＬ  FANTASY VII',
    'ドラゴンクエスト XI',
    'Half-Life 2',
    'Sid Meier’s Civilization® VI',
    'Pokémon',
    '  spaced   out  ',
    'Ведьмак 3',
    '',
  ];

  it.each(samples)('matches the importer for "%s"', (name) => {
    expect(normaliseName(name)).toBe(normaliseInImporter(name));
  });

  it('lets a typed query find an accented title', () => {
    expect(normaliseName('pokemon')).toBe(normaliseName('Pokémon'));
  });
});
