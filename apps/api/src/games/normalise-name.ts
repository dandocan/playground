// Must stay in step with normaliseName in scripts/games-import/lib.mjs: the importer writes
// game.search_name with that function, and the search endpoint normalises the query with this
// one. A test compares them. Only the Combining Diacritical Marks block is stripped (é, ö, ñ);
// other marks, such as the Japanese voiced-sound marks, change the letter and are kept.
export function normaliseName(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]+/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ')
    .trim();
}
