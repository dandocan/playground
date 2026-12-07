import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { fromNodeHeaders } from 'better-auth/node';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './current-user.decorator.js';
import { IS_OPTIONAL_AUTH_KEY } from './optional-auth.decorator.js';
import { IS_PUBLIC_KEY } from './public.decorator.js';

@Injectable()
export class AuthGuard implements CanActivate {
  // Explicit @Inject: `vercel dev` does not emit decorator metadata.
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_PUBLIC_KEY,
      targets,
    );
    if (isPublic) return true;
    const isOptional = this.reflector.getAllAndOverride<boolean | undefined>(
      IS_OPTIONAL_AUTH_KEY,
      targets,
    );

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.auth.getUser(fromNodeHeaders(request.headers));
    if (user) {
      request.user = user;
    } else if (!isOptional) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
