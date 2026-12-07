import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from './auth.guard.js';
import type { AuthService, SessionUser } from './auth.service.js';
import { OptionalAuth } from './optional-auth.decorator.js';
import { Public } from './public.decorator.js';

const user: SessionUser = {
  id: 'user-1',
  name: 'Test User',
  email: 'test@example.com',
  image: null,
  emailVerified: true,
};

class ProtectedController {
  handler() {}

  @Public()
  openHandler() {}

  @OptionalAuth()
  optionalHandler() {}
}

@Public()
class OpenController {
  handler() {}
}

function contextFor(
  controller: new () => object,
  handler: string,
  request: object,
): ExecutionContext {
  return {
    getHandler: () => (controller.prototype as Record<string, () => void>)[handler],
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('AuthGuard', () => {
  const getUser = vi.fn<AuthService['getUser']>();
  const guard = new AuthGuard(new Reflector(), { getUser } as unknown as AuthService);

  beforeEach(() => {
    getUser.mockReset();
  });

  it('lets @Public() handlers through without checking the session', async () => {
    const context = contextFor(ProtectedController, 'openHandler', { headers: {} });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('lets handlers of a @Public() controller through', async () => {
    const context = contextFor(OpenController, 'handler', { headers: {} });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(getUser).not.toHaveBeenCalled();
  });

  it('attaches the user and forwards the cookie when the session is valid', async () => {
    getUser.mockResolvedValue(user);
    const request: { headers: Record<string, string>; user?: SessionUser } = {
      headers: { cookie: 'better-auth.session_token=abc' },
    };

    await expect(
      guard.canActivate(contextFor(ProtectedController, 'handler', request)),
    ).resolves.toBe(true);

    expect(request.user).toEqual(user);
    expect(getUser.mock.calls[0][0].get('cookie')).toBe('better-auth.session_token=abc');
  });

  it('rejects requests without a valid session with 401', async () => {
    getUser.mockResolvedValue(null);
    const request: { headers: object; user?: SessionUser } = { headers: {} };

    await expect(
      guard.canActivate(contextFor(ProtectedController, 'handler', request)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });

  it('does not turn lookup failures into 401', async () => {
    getUser.mockRejectedValue(new Error('database unavailable'));

    await expect(
      guard.canActivate(contextFor(ProtectedController, 'handler', { headers: {} })),
    ).rejects.toThrow('database unavailable');
  });

  describe('@OptionalAuth()', () => {
    it('attaches the user when the session is valid', async () => {
      getUser.mockResolvedValue(user);
      const request: { headers: object; user?: SessionUser } = { headers: {} };

      await expect(
        guard.canActivate(contextFor(ProtectedController, 'optionalHandler', request)),
      ).resolves.toBe(true);
      expect(request.user).toEqual(user);
    });

    it('lets anonymous callers through without a user', async () => {
      getUser.mockResolvedValue(null);
      const request: { headers: object; user?: SessionUser } = { headers: {} };

      await expect(
        guard.canActivate(contextFor(ProtectedController, 'optionalHandler', request)),
      ).resolves.toBe(true);
      expect(request.user).toBeUndefined();
    });

    it('still surfaces lookup failures', async () => {
      getUser.mockRejectedValue(new Error('database unavailable'));

      await expect(
        guard.canActivate(
          contextFor(ProtectedController, 'optionalHandler', { headers: {} }),
        ),
      ).rejects.toThrow('database unavailable');
    });
  });
});
