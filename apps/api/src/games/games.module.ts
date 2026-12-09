import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { ClueMasterService } from './clue-master.service.js';
import { GamesController } from './games.controller.js';
import { GamesRepository } from './games.repository.js';
import { ImageFetcher } from './images/image-fetcher.js';
import { ImageSigner } from './images/image-token.js';
import { ImagesController } from './images/images.controller.js';
import { ImagesService } from './images/images.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [GamesController, ImagesController],
  providers: [
    GamesRepository,
    ClueMasterService,
    ImageSigner,
    ImageFetcher,
    ImagesService,
  ],
})
export class GamesModule {}
