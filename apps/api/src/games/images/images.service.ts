import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { GamesRepository } from '../games.repository.js';
import { ImageFetcher } from './image-fetcher.js';
import { blurCover, cropScreenshot, fullScreenshot } from './image-processing.js';
import { ImageSigner } from './image-token.js';
import { pickScreenshot } from './seed.js';

// Processed pictures kept in memory, so a server that has just handled a request does not repeat
// the download and image work for the next one. A CDN in front does most of the sharing; this
// covers the first requests and local development.
const MAX_CACHED = 24;

@Injectable()
export class ImagesService {
  private readonly logger = new Logger(ImagesService.name);
  private readonly cache = new Map<string, Promise<Buffer>>();

  // Explicit @Inject: `vercel dev` does not emit decorator metadata.
  constructor(
    @Inject(ImageSigner) private readonly signer: ImageSigner,
    @Inject(GamesRepository) private readonly games: GamesRepository,
    @Inject(ImageFetcher) private readonly fetcher: ImageFetcher,
  ) {}

  // The processed JPEG for a signed token. Anything that is not a valid token is a plain 404, so
  // nothing is revealed about which puzzles or stages exist.
  render(token: string): Promise<Buffer> {
    const parsed = this.signer.verify(token);
    if (!parsed) throw new NotFoundException();

    const key = `${parsed.puzzleId}:${parsed.stage}`;
    const cached = this.cache.get(key);
    if (cached) return cached;

    const pending = this.produce(parsed.puzzleId, parsed.stage);
    this.cache.set(key, pending);
    // Failures are not remembered, and the oldest entry makes room for a new one.
    pending.catch(() => this.cache.delete(key));
    if (this.cache.size > MAX_CACHED) {
      this.cache.delete(this.cache.keys().next().value as string);
    }
    return pending;
  }

  private async produce(
    puzzleId: string,
    stage: 'cover' | 'screenshot-crop' | 'screenshot-full',
  ): Promise<Buffer> {
    const images = await this.games.getPuzzleImages(puzzleId);
    const source =
      stage === 'cover'
        ? images?.coverUrl
        : pickScreenshot(images?.screenshotUrls ?? [], puzzleId);
    if (!source) throw new NotFoundException();

    try {
      const original = await this.fetcher.fetch(source);
      if (stage === 'cover') return await blurCover(original);
      if (stage === 'screenshot-crop') return (await cropScreenshot(original, puzzleId)).image;
      return await fullScreenshot(original);
    } catch (error) {
      this.logger.error(`Could not prepare the ${stage} picture: ${(error as Error).message}`);
      throw new BadGatewayException('The picture is unavailable.');
    }
  }
}
