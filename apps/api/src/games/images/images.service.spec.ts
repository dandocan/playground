import { BadGatewayException, NotFoundException } from '@nestjs/common';
import sharp from 'sharp';
import { answerGame } from '../../../test/fixtures.js';
import type { GamesRepository } from '../games.repository.js';
import type { ImageFetcher } from './image-fetcher.js';
import { COVER_OUTPUT_WIDTH } from './image-processing.js';
import { ImageSigner } from './image-token.js';
import { ImagesService } from './images.service.js';
import { pickScreenshot } from './seed.js';

const puzzleId = '22222222-2222-4222-8222-222222222222';
const images = {
  coverUrl: answerGame.coverUrl,
  screenshotUrls: answerGame.screenshotUrls,
};

describe('ImagesService', () => {
  const signer = new ImageSigner();
  const repository = { getPuzzleImages: vi.fn() };
  const fetcher = { fetch: vi.fn() };
  let source: Buffer;
  let service: ImagesService;

  beforeAll(async () => {
    source = await sharp({
      create: { width: 1920, height: 1080, channels: 3, background: '#4488cc' },
    })
      .jpeg()
      .toBuffer();
  });

  beforeEach(() => {
    vi.stubEnv('BETTER_AUTH_SECRET', 'a-test-secret');
    repository.getPuzzleImages.mockReset().mockResolvedValue(images);
    fetcher.fetch.mockReset().mockResolvedValue(source);
    service = new ImagesService(
      signer,
      repository as unknown as GamesRepository,
      fetcher as unknown as ImageFetcher,
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const token = (stage: Parameters<ImageSigner['sign']>[1], id = puzzleId) =>
    signer.sign(id, stage);
  const widthOf = async (stage: Parameters<ImageSigner['sign']>[1]) =>
    (await sharp(await service.render(token(stage))).metadata()).width;

  it('turns a forged or malformed token into a plain 404 without touching anything', () => {
    expect(() => service.render('garbage')).toThrow(NotFoundException);
    expect(() => service.render(`${puzzleId}.cover.${'A'.repeat(43)}`)).toThrow(NotFoundException);
    expect(repository.getPuzzleImages).not.toHaveBeenCalled();
    expect(fetcher.fetch).not.toHaveBeenCalled();
  });

  it('prepares the cover from the cover picture', async () => {
    expect(await widthOf('cover')).toBe(COVER_OUTPUT_WIDTH);
    expect(fetcher.fetch).toHaveBeenCalledWith(answerGame.coverUrl);
  });

  it('prepares the crop and the full screenshot from the same seeded screenshot', async () => {
    const crop = await sharp(await service.render(token('screenshot-crop'))).metadata();
    const full = await sharp(await service.render(token('screenshot-full'))).metadata();

    const expected = pickScreenshot(answerGame.screenshotUrls, puzzleId);
    expect(fetcher.fetch.mock.calls.map(([url]) => url)).toEqual([expected, expected]);
    expect(crop.width).toBe(640);
    expect(full.width).toBe(1280);
    expect(crop.format).toBe('jpeg');
  });

  it('answers a repeated request from memory', async () => {
    await service.render(token('cover'));
    await service.render(token('cover'));

    expect(fetcher.fetch).toHaveBeenCalledTimes(1);
    expect(repository.getPuzzleImages).toHaveBeenCalledTimes(1);
  });

  it('does the work once when many requests arrive together', async () => {
    await Promise.all(Array.from({ length: 6 }, () => service.render(token('screenshot-full'))));

    expect(fetcher.fetch).toHaveBeenCalledTimes(1);
  });

  it('forgets the oldest pictures, not the newest', async () => {
    const ids = Array.from(
      { length: 26 },
      (_unused, index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    );
    for (const id of ids) await service.render(token('cover', id));
    fetcher.fetch.mockClear();

    await service.render(token('cover', ids[25]));
    expect(fetcher.fetch).not.toHaveBeenCalled();
    await service.render(token('cover', ids[0]));
    expect(fetcher.fetch).toHaveBeenCalledTimes(1);
  });

  it('answers 404 for an unknown puzzle', async () => {
    repository.getPuzzleImages.mockResolvedValue(null);

    await expect(service.render(token('cover'))).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each([
    ['cover', { ...images, coverUrl: null }],
    ['screenshot-crop', { ...images, screenshotUrls: [] }],
    ['screenshot-full', { ...images, screenshotUrls: [] }],
  ] as const)('answers 404 when the game has no source for %s', async (stage, row) => {
    repository.getPuzzleImages.mockResolvedValue(row);

    await expect(service.render(token(stage))).rejects.toBeInstanceOf(NotFoundException);
    expect(fetcher.fetch).not.toHaveBeenCalled();
  });

  it('answers 502 when the source picture cannot be downloaded, and tries again next time', async () => {
    fetcher.fetch.mockRejectedValueOnce(new Error('network down'));

    await expect(service.render(token('cover'))).rejects.toBeInstanceOf(BadGatewayException);
    expect(await widthOf('cover')).toBe(COVER_OUTPUT_WIDTH);
    expect(fetcher.fetch).toHaveBeenCalledTimes(2);
  });

  it('answers 502 when the source is not a usable image', async () => {
    fetcher.fetch.mockResolvedValue(Buffer.from('this is not a picture'));

    await expect(service.render(token('screenshot-crop'))).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('does not reveal the failure reason to the caller', async () => {
    fetcher.fetch.mockRejectedValue(new Error('secret internal detail'));

    const error = await service.render(token('cover')).catch((caught: Error) => caught);

    expect(JSON.stringify((error as BadGatewayException).getResponse())).not.toContain('secret');
  });
});
