export const PLACEHOLDER = '█████';

// Words that are too generic to hide even when they appear in the title.
const COMMON_WORDS = new Set([
  'with',
  'from',
  'into',
  'that',
  'this',
  'game',
  'games',
  'part',
  'edition',
  'chapter',
  'volume',
]);

const MAX_LENGTH = 320;
const MAX_SENTENCES = 3;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Phrases that would give the title away, longest first so that the full title is hidden as
// one block: the title itself, the part before a subtitle, without a leading "The", alternative
// names, and each distinctive word of the title on its own.
function phrases(name: string, altNames: string[]): string[] {
  const found = new Set<string>();
  const add = (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length >= 3) found.add(trimmed);
  };

  add(name);
  add(name.split(/\s*[:\u2013\u2014-]\s+/)[0] ?? '');
  for (const variant of [...found]) add(variant.replace(/^the\s+/i, ''));
  for (const alt of altNames) if (alt.length >= 4) add(alt);
  for (const word of name.split(/[^\p{L}\p{N}]+/u)) {
    if (word.length >= 4 && !COMMON_WORDS.has(word.toLowerCase())) add(word);
  }
  return [...found].sort((a, b) => b.length - a.length);
}

// Hides the game's title in its own description and shortens it to a few sentences.
// Every hidden run becomes the same fixed-length block, so the title's length is not revealed.
export function redactSummary(
  summary: string,
  name: string,
  altNames: string[] = [],
): string {
  const list = phrases(name, altNames);
  let text = summary.replace(/\s+/g, ' ').trim();

  if (list.length > 0) {
    const pattern = new RegExp(
      `(?<![\\p{L}\\p{N}])(?:${list.map(escape).join('|')})(?![\\p{L}\\p{N}])`,
      'giu',
    );
    text = text.replace(pattern, PLACEHOLDER);
    // Neighbouring hidden words ("█████ █████") read better as one block.
    text = text.replace(
      new RegExp(
        `${PLACEHOLDER}(?:[\\s:,\\-\\u2013\\u2014]+${PLACEHOLDER})+`,
        'gu',
      ),
      PLACEHOLDER,
    );
  }

  const sentences = text.split(/(?<=[.!?])\s+/).slice(0, MAX_SENTENCES);
  let excerpt = sentences.join(' ');
  if (excerpt.length > MAX_LENGTH) {
    const cut = excerpt.slice(0, MAX_LENGTH);
    excerpt = `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).trimEnd()}…`;
  }
  return excerpt;
}
