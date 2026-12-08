import { BadRequestException } from '@nestjs/common';
import { MAX_GUESSES } from './clues.js';
import { isUuid } from './cookies.js';
import type { GuessInput } from './types.js';

// Validates the body of POST /games/clue-master/today/guess:
//   { position: 3, gameId: "<uuid>" }   or   { position: 3, skip: true }
export function parseGuessBody(body: unknown): GuessInput {
  if (typeof body !== 'object' || body === null) {
    throw new BadRequestException('Send a JSON body.');
  }
  const { position, gameId, skip } = body as Record<string, unknown>;

  if (
    typeof position !== 'number' ||
    !Number.isInteger(position) ||
    position < 1 ||
    position > MAX_GUESSES
  ) {
    throw new BadRequestException(
      `position must be a whole number from 1 to ${MAX_GUESSES}.`,
    );
  }
  if (skip === true) {
    if (gameId !== undefined && gameId !== null) {
      throw new BadRequestException('Send either gameId or skip, not both.');
    }
    return { position, gameId: null };
  }
  if (!isUuid(gameId)) {
    throw new BadRequestException('gameId must be a game id, or send skip: true.');
  }
  return { position, gameId };
}
