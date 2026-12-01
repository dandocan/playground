import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { SessionUser } from './auth.service.js';

export type AuthenticatedRequest = Request & { user?: SessionUser };

// The signed-in user attached by AuthGuard. Only available on non-@Public() routes.
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SessionUser | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
