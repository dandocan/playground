import { createHash } from 'node:crypto';

// Repeatable "random" numbers in [0, 1) for a puzzle, so that everything chosen for it (which
// screenshot, where to crop) is the same for every player, on every server, on every request.
export function seededNumbers(puzzleId: string, purpose: string, count: number): number[] {
  const numbers: number[] = [];
  for (let block = 0; numbers.length < count; block++) {
    const digest = createHash('sha256').update(`${puzzleId}:${purpose}:${block}`).digest();
    for (let offset = 0; offset + 4 <= digest.length && numbers.length < count; offset += 4) {
      numbers.push(digest.readUInt32BE(offset) / 2 ** 32);
    }
  }
  return numbers;
}

// The screenshot a puzzle uses for both its cropped and its full picture.
export function pickScreenshot(urls: string[], puzzleId: string): string | undefined {
  if (urls.length === 0) return undefined;
  const [random] = seededNumbers(puzzleId, 'screenshot', 1);
  return urls[Math.floor(random * urls.length)];
}
