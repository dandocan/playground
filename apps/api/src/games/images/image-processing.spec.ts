import sharp from 'sharp';
import {
  blurCover,
  candidateRegions,
  COVER_OUTPUT_WIDTH,
  CROP_OUTPUT_WIDTH,
  cropScreenshot,
  FULL_OUTPUT_WIDTH,
  type Region,
} from './image-processing.js';
import { pickScreenshot, seededNumbers } from './seed.js';

const puzzleId = '22222222-2222-4222-8222-222222222222';

type Pixel = [number, number, number];

// A frame built from a function of the pixel position, as JPEG-able raw RGB.
async function frame(
  width: number,
  height: number,
  colour: (x: number, y: number) => Pixel,
  format: 'jpeg' | 'png' = 'png',
): Promise<Buffer> {
  const raw = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      raw.set(colour(x, y), (y * width + x) * 3);
    }
  }
  return sharp(raw, { raw: { width, height, channels: 3 } })[format]().toBuffer();
}

const decode = (image: Buffer) =>
  sharp(image).raw().toBuffer({ resolveWithObject: true });
const pixelAt = (data: Buffer, width: number, x: number, y: number) => [
  data[(y * width + x) * 3],
  data[(y * width + x) * 3 + 1],
  data[(y * width + x) * 3 + 2],
];

describe('seededNumbers', () => {
  it('repeats for the same puzzle and purpose and differs otherwise', () => {
    expect(seededNumbers(puzzleId, 'crop', 12)).toEqual(seededNumbers(puzzleId, 'crop', 12));
    expect(seededNumbers(puzzleId, 'crop', 3)).not.toEqual(seededNumbers(puzzleId, 'shot', 3));
    expect(seededNumbers(puzzleId, 'crop', 3)).not.toEqual(
      seededNumbers('33333333-3333-4333-8333-333333333333', 'crop', 3),
    );
  });

  it('returns the requested count, all in [0, 1)', () => {
    const numbers = seededNumbers(puzzleId, 'crop', 25);

    expect(numbers).toHaveLength(25);
    expect(numbers.every((n) => n >= 0 && n < 1)).toBe(true);
  });
});

describe('pickScreenshot', () => {
  const urls = ['a', 'b', 'c', 'd', 'e'];

  it('is repeatable and stays within the list', () => {
    expect(pickScreenshot(urls, puzzleId)).toBe(pickScreenshot(urls, puzzleId));
    expect(urls).toContain(pickScreenshot(urls, puzzleId));
  });

  it('uses different screenshots on different days', () => {
    const picked = new Set(
      Array.from({ length: 40 }, (_unused, index) =>
        pickScreenshot(urls, `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`),
      ),
    );

    expect(picked.size).toBeGreaterThan(2);
  });

  it('has nothing to pick from an empty list', () => {
    expect(pickScreenshot([], puzzleId)).toBeUndefined();
  });
});

describe('blurCover', () => {
  it('keeps the shape of the cover but nothing of its detail', async () => {
    // A 1-pixel checkerboard is the finest detail there is.
    const input = await frame(600, 800, (x, y) => ((x + y) % 2 ? [0, 0, 0] : [255, 255, 255]));

    const output = await blurCover(input);
    const { data, info } = await decode(output);
    const { channels } = await sharp(output).greyscale().stats();

    expect(info.width).toBe(COVER_OUTPUT_WIDTH);
    expect(info.height).toBe(Math.round((COVER_OUTPUT_WIDTH * 800) / 600));
    expect(channels[0].stdev).toBeLessThan(8);
    expect(data.length).toBeGreaterThan(0);
  });

  it('keeps broad colours where they were', async () => {
    const input = await frame(600, 800, (x) => (x < 300 ? [230, 20, 20] : [20, 20, 230]), 'jpeg');

    const { data, info } = await decode(await blurCover(input));
    const [leftRed, , leftBlue] = pixelAt(data, info.width, 20, info.height / 2);
    const [rightRed, , rightBlue] = pixelAt(data, info.width, info.width - 20, info.height / 2);

    expect(leftRed).toBeGreaterThan(leftBlue);
    expect(rightBlue).toBeGreaterThan(rightRed);
  });

  it('produces a JPEG', async () => {
    const input = await frame(300, 400, () => [100, 150, 200]);

    expect((await sharp(await blurCover(input)).metadata()).format).toBe('jpeg');
  });

  it('rejects something that is not an image', async () => {
    await expect(blurCover(Buffer.from('not an image at all'))).rejects.toThrow();
  });
});

describe('candidateRegions', () => {
  it('is repeatable for a puzzle and different between puzzles', () => {
    const regions = candidateRegions(1920, 1080, puzzleId);

    expect(candidateRegions(1920, 1080, puzzleId)).toEqual(regions);
    expect(candidateRegions(1920, 1080, '33333333-3333-4333-8333-333333333333')).not.toEqual(
      regions,
    );
  });

  it.each([
    [1920, 1080],
    [1280, 720],
    [800, 600],
    [3840, 2160],
  ])('shows about 30%% of a %ix%i frame, always inside it', (width, height) => {
    for (let id = 0; id < 50; id++) {
      const uuid = `00000000-0000-4000-8000-${String(id).padStart(12, '0')}`;
      for (const region of candidateRegions(width, height, uuid)) {
        expect(region.left).toBeGreaterThanOrEqual(0);
        expect(region.top).toBeGreaterThanOrEqual(0);
        expect(region.left + region.width).toBeLessThanOrEqual(width);
        expect(region.top + region.height).toBeLessThanOrEqual(height);
        expect((region.width * region.height) / (width * height)).toBeCloseTo(0.3, 1);
      }
    }
  });

  it('offers several different windows', () => {
    const regions = candidateRegions(1920, 1080, puzzleId);

    expect(regions).toHaveLength(6);
    expect(new Set(regions.map((r) => `${r.left},${r.top}`)).size).toBeGreaterThan(3);
  });
});

describe('cropScreenshot', () => {
  it('returns a window of the frame at the output size, not the whole picture', async () => {
    const input = await frame(1920, 1080, (x, y) => [x % 256, y % 256, 128], 'jpeg');

    const { image, region } = await cropScreenshot(input, puzzleId);
    const meta = await sharp(image).metadata();

    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(CROP_OUTPUT_WIDTH);
    expect(meta.height).toBe(Math.round((CROP_OUTPUT_WIDTH * region.height) / region.width));
    expect((region.width * region.height) / (1920 * 1080)).toBeCloseTo(0.3, 1);
  });

  it('gives the same crop every time for a puzzle', async () => {
    const input = await frame(960, 540, (x, y) => [(x * 7) % 256, (y * 5) % 256, (x + y) % 256]);

    const first = await cropScreenshot(input, puzzleId);
    const second = await cropScreenshot(input, puzzleId);

    expect(second.region).toEqual(first.region);
    expect(second.image.equals(first.image)).toBe(true);
  });

  it('does not enlarge a small screenshot', async () => {
    const input = await frame(480, 270, (x) => [x % 256, 100, 100]);

    expect((await sharp((await cropScreenshot(input, puzzleId)).image).metadata()).width).toBe(
      Math.round(480 * 0.55),
    );
  });

  describe('prefers the candidate with the most detail', () => {
    const width = 960;
    const height = 540;
    const regions: Region[] = candidateRegions(width, height, puzzleId);

    // Flat grey everywhere except one candidate window, filled with bold vertical bands.
    // A window that only partly overlaps the bands has less contrast than one fully covering them.
    it.each(regions.map((region, index) => [index, region] as const))(
      'picks candidate %i when it is the only one with detail',
      async (_index, target) => {
        const input = await frame(width, height, (x, y) => {
          const inside =
            x >= target.left &&
            x < target.left + target.width &&
            y >= target.top &&
            y < target.top + target.height;
          if (!inside) return [128, 128, 128];
          return Math.floor((x - target.left) / 50) % 2 ? [0, 0, 0] : [255, 255, 255];
        });

        const { region } = await cropScreenshot(input, puzzleId);

        expect(region).toEqual(target);
      },
    );
  });

  it('rejects something that is not an image', async () => {
    await expect(cropScreenshot(Buffer.from('nope'), puzzleId)).rejects.toThrow();
  });
});

describe('fullScreenshot', async () => {
  const { fullScreenshot } = await import('./image-processing.js');

  it('shrinks a large screenshot to the output width, keeping its shape', async () => {
    const input = await frame(1920, 1080, (x) => [x % 256, 50, 50], 'jpeg');

    const meta = await sharp(await fullScreenshot(input)).metadata();

    expect(meta).toMatchObject({ format: 'jpeg', width: FULL_OUTPUT_WIDTH, height: 720 });
  });

  it('does not enlarge a small one', async () => {
    const input = await frame(640, 360, () => [10, 20, 30]);

    expect((await sharp(await fullScreenshot(input)).metadata()).width).toBe(640);
  });
});
