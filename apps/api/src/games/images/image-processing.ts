import { seededNumbers } from './seed.js';

export type Region = { left: number; top: number; width: number; height: number };

// Cover: shrunk to a handful of pixels, then enlarged and blurred. Throwing the detail away on
// the server (instead of hiding it with CSS) means there is nothing to recover in the browser,
// and the enlarge-then-blur step cannot be undone like a plain blur can.
export const COVER_PIXELS = 12;
export const COVER_OUTPUT_WIDTH = 264;
export const COVER_BLUR = 5;

// Screenshot crop: each side of the window is this share of the frame, so it shows about 30% of
// the picture (0.55 x 0.55).
export const CROP_SIDE = 0.55;
export const CROP_OUTPUT_WIDTH = 640;
const CROP_CANDIDATES = 6;

export const FULL_OUTPUT_WIDTH = 1280;

const INPUT_OPTIONS = { failOn: 'error', limitInputPixels: 40_000_000 } as const;

// sharp is loaded when first needed, so a machine where its native part cannot load only loses
// the pictures, not the whole API.
async function loadSharp() {
  return (await import('sharp')).default;
}

export async function blurCover(input: Buffer): Promise<Buffer> {
  const sharp = await loadSharp();
  const small = await sharp(input, INPUT_OPTIONS)
    .rotate()
    .resize({ width: COVER_PIXELS })
    .png()
    .toBuffer();
  return sharp(small)
    .resize({ width: COVER_OUTPUT_WIDTH, kernel: 'cubic' })
    .blur(COVER_BLUR)
    .jpeg({ quality: 70 })
    .toBuffer();
}

// Candidate crop windows for a frame of the given size, the same for every call with the same
// puzzle. Pure, so it can be tested without any image.
export function candidateRegions(
  width: number,
  height: number,
  puzzleId: string,
  count = CROP_CANDIDATES,
): Region[] {
  const cropWidth = Math.round(width * CROP_SIDE);
  const cropHeight = Math.round(height * CROP_SIDE);
  const random = seededNumbers(puzzleId, 'crop', count * 2);
  return Array.from({ length: count }, (_unused, index) => ({
    left: Math.floor(random[index * 2] * (width - cropWidth + 1)),
    top: Math.floor(random[index * 2 + 1] * (height - cropHeight + 1)),
    width: cropWidth,
    height: cropHeight,
  }));
}

// How much contrast a greyscale sample has: flat areas score low, busy ones high.
function standardDeviation(values: Uint8Array): number {
  let sum = 0;
  for (const value of values) sum += value;
  const mean = sum / values.length;
  let squares = 0;
  for (const value of values) squares += (value - mean) ** 2;
  return Math.sqrt(squares / values.length);
}

// A window of the screenshot at a seeded position. Among a few seeded candidates it takes the one
// with the most going on, so the clue is never a plain sky or a black corner.
export async function cropScreenshot(
  input: Buffer,
  puzzleId: string,
): Promise<{ image: Buffer; region: Region }> {
  const sharp = await loadSharp();
  const { data, info } = await sharp(input, INPUT_OPTIONS)
    .rotate()
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const frame = () =>
    sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } });

  let best: { region: Region; detail: number } | undefined;
  for (const region of candidateRegions(info.width, info.height, puzzleId)) {
    // Not sharp's stats(): it measures the original input and ignores the extract step.
    const sample = await frame()
      .extract(region)
      .resize({ width: 64 })
      .greyscale()
      .raw()
      .toBuffer();
    const detail = standardDeviation(sample);
    if (!best || detail > best.detail) best = { region, detail };
  }
  const region = (best as { region: Region }).region;

  const image = await frame()
    .extract(region)
    .resize({ width: CROP_OUTPUT_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: 75 })
    .toBuffer();
  return { image, region };
}

export async function fullScreenshot(input: Buffer): Promise<Buffer> {
  const sharp = await loadSharp();
  return sharp(input, INPUT_OPTIONS)
    .rotate()
    .resize({ width: FULL_OUTPUT_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
}
