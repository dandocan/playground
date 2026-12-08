import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { ClueMasterService } from './clue-master.service.js';
import { GamesController } from './games.controller.js';
import { GamesRepository } from './games.repository.js';

@Module({
  imports: [DatabaseModule],
  controllers: [GamesController],
  providers: [GamesRepository, ClueMasterService],
})
export class GamesModule {}
