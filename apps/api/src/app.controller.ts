import { Controller, Get, Inject } from '@nestjs/common';
import { AppService } from './app.service.js';
import type { SessionUser } from './auth/auth.service.js';
import { CurrentUser } from './auth/current-user.decorator.js';
import { Public } from './auth/public.decorator.js';

@Controller()
export class AppController {
  constructor(@Inject(AppService) private readonly appService: AppService) {}

  @Public()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('me')
  getMe(@CurrentUser() user: SessionUser): SessionUser {
    return user;
  }
}
