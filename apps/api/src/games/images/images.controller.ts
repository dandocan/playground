import { Controller, Get, Inject, Param, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { Public } from '../../auth/public.decorator.js';
import { ImagesService } from './images.service.js';

// The same bytes for everyone with the same token, forever: the token is the puzzle and stage, and
// a puzzle's pictures never change. Sent only after the picture is ready.
const IMMUTABLE = 'public, max-age=31536000, s-maxage=31536000, immutable';

@Controller('games/images')
export class ImagesController {
  constructor(@Inject(ImagesService) private readonly images: ImagesService) {}

  // Open to everyone: the signed token in the path is the authorisation. The caching headers are
  // set here rather than with @Header, because Nest applies @Header before the handler runs, which
  // would also mark error responses as cacheable for a year.
  @Public()
  @Get(':token')
  async image(
    @Param('token') token: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const bytes = await this.images.render(token);
    response.set({
      'Content-Type': 'image/jpeg',
      'Cache-Control': IMMUTABLE,
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(bytes);
  }
}
