import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { isUuid } from '../cookies.js';
import type { ImageStage } from '../types.js';

export const IMAGE_STAGES: readonly ImageStage[] = [
  'cover',
  'screenshot-crop',
  'screenshot-full',
];

// Where the browser reaches the image route: the web app's same-origin proxy prefix plus the
// API route. The API hands out ready-to-use paths so the client never builds them itself.
export const IMAGE_URL_PREFIX = '/api/games/images';

const KEY_LABEL = 'clue-master-images:v1';
const DEVELOPMENT_SECRET = 'development-only-image-secret';

// The signing key comes from the same secret as the sessions, so there is nothing new to manage.
// Outside a deployment a fixed key keeps local development working without any setup.
export function resolveImageSecret(env: NodeJS.ProcessEnv = process.env): string {
  if (env.BETTER_AUTH_SECRET) return env.BETTER_AUTH_SECRET;
  if (env.VERCEL_ENV || env.NODE_ENV === 'production') {
    throw new Error('BETTER_AUTH_SECRET must be set to sign game image URLs.');
  }
  return DEVELOPMENT_SECRET;
}

const sign = (secret: string, puzzleId: string, stage: ImageStage) => {
  const key = createHmac('sha256', secret).update(KEY_LABEL).digest();
  return createHmac('sha256', key).update(`${puzzleId}.${stage}`).digest('base64url');
};

// Tokens look like `<puzzle id>.<stage>.<signature>`. The signature is the only thing that stops
// a player requesting a picture they have not unlocked, so a URL is only ever put in a response
// for a clue the player has earned. The same token is issued to everyone for a given puzzle and
// stage, which lets a CDN share one processed copy between all players.
@Injectable()
export class ImageSigner {
  sign(puzzleId: string, stage: ImageStage): string {
    return `${puzzleId}.${stage}.${sign(resolveImageSecret(), puzzleId, stage)}`;
  }

  url(puzzleId: string, stage: ImageStage): string {
    return `${IMAGE_URL_PREFIX}/${this.sign(puzzleId, stage)}`;
  }

  // The puzzle and stage a token was issued for, or null if it is malformed or forged.
  verify(token: string): { puzzleId: string; stage: ImageStage } | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [puzzleId, stage, signature] = parts;
    if (!isUuid(puzzleId) || !IMAGE_STAGES.includes(stage as ImageStage)) return null;

    const expected = Buffer.from(sign(resolveImageSecret(), puzzleId, stage as ImageStage));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    return { puzzleId, stage: stage as ImageStage };
  }
}
