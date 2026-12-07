import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/current-user.decorator.js';
import { OptionalAuth } from '../auth/optional-auth.decorator.js';
import { Public } from '../auth/public.decorator.js';
import { ClueMasterService } from './clue-master.service.js';
import {
  ANON_COOKIE,
  anonCookieOptions,
  isSecureDeployment,
  readAnonId,
} from './cookies.js';
import { parseGuessBody } from './guess-body.js';
import type { Player } from './types.js';

const MAX_QUERY_LENGTH = 80;
// Per-player answers must never be cached by a CDN or the browser.
const PRIVATE = 'private, no-store';

@Controller('games')
export class GamesController {
  constructor(
    @Inject(ClueMasterService) private readonly clueMaster: ClueMasterService,
  ) {}

  // Who is playing: the signed-in user, or the anonymous browser id from the cookie. When a
  // signed-in user still carries an anonymous id, its attempts move to the account first.
  // A new anonymous id (and its cookie) is only created when `create` is set, i.e. on a guess.
  private async resolvePlayer(
    request: AuthenticatedRequest,
    response: Response,
    create = false,
  ): Promise<Player> {
    const secure = isSecureDeployment();
    const anonId = readAnonId(request.headers.cookie);

    if (request.user) {
      if (anonId) {
        await this.clueMaster.claimAnonymous(request.user.id, anonId);
        response.clearCookie(ANON_COOKIE, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          secure,
        });
      }
      return { kind: 'user', id: request.user.id };
    }
    if (anonId) return { kind: 'anon', id: anonId };
    if (!create) return { kind: 'none' };

    const id = randomUUID();
    response.cookie(ANON_COOKIE, id, anonCookieOptions(secure));
    return { kind: 'anon', id };
  }

  // Autocomplete for the guess box. Identical for everyone, so it may be cached briefly.
  @Public()
  @Get('search')
  @Header('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300')
  search(@Query('q') q: unknown) {
    const query = typeof q === 'string' ? q.slice(0, MAX_QUERY_LENGTH) : '';
    return this.clueMaster.search(query);
  }

  @OptionalAuth()
  @Get('clue-master/today')
  @Header('Cache-Control', PRIVATE)
  async today(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.clueMaster.getToday(await this.resolvePlayer(request, response));
  }

  @OptionalAuth()
  @Post('clue-master/today/guess')
  @HttpCode(200)
  @Header('Cache-Control', PRIVATE)
  async guess(
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const input = parseGuessBody(body);
    const player = await this.resolvePlayer(request, response, true);
    return this.clueMaster.submitGuess(
      player as Exclude<Player, { kind: 'none' }>,
      input,
    );
  }

  @OptionalAuth()
  @Get('clue-master/stats')
  @Header('Cache-Control', PRIVATE)
  async stats(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.clueMaster.getStats(await this.resolvePlayer(request, response));
  }
}
