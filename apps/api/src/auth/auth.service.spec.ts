import { AuthService } from './auth.service.js';

const { getSession, betterAuth } = vi.hoisted(() => {
  const getSession = vi.fn();
  return { getSession, betterAuth: vi.fn(() => ({ api: { getSession } })) };
});

vi.mock('better-auth', () => ({ betterAuth }));

const withSessionCookie = () =>
  new Headers({ cookie: 'better-auth.session_token=abc.def' });

describe('AuthService', () => {
  beforeEach(() => {
    vi.stubEnv('VERCEL_ENV', undefined);
    vi.stubEnv('BETTER_AUTH_URL', 'https://app.example.com');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('returns null without a session cookie and never touches auth', async () => {
    await expect(new AuthService().getUser(new Headers())).resolves.toBeNull();

    expect(betterAuth).not.toHaveBeenCalled();
    expect(getSession).not.toHaveBeenCalled();
  });

  it('returns null when the session is not valid', async () => {
    getSession.mockResolvedValue(null);

    await expect(
      new AuthService().getUser(withSessionCookie()),
    ).resolves.toBeNull();
  });

  it('returns only safe user fields and never the session token', async () => {
    getSession.mockResolvedValue({
      session: { token: 'secret-token', userId: 'user-1' },
      user: {
        id: 'user-1',
        name: 'Test User',
        email: 'test@example.com',
        image: null,
        emailVerified: true,
        createdAt: new Date(),
      },
    });
    const headers = withSessionCookie();

    const user = await new AuthService().getUser(headers);

    expect(user).toEqual({
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
      image: null,
      emailVerified: true,
    });
    expect(JSON.stringify(user)).not.toContain('secret-token');
    expect(getSession).toHaveBeenCalledWith({ headers });
  });

  it('creates the auth instance once, with the configured base URL', async () => {
    getSession.mockResolvedValue(null);
    const service = new AuthService();

    await service.getUser(withSessionCookie());
    await service.getUser(withSessionCookie());

    expect(betterAuth).toHaveBeenCalledTimes(1);
    expect(betterAuth).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: 'https://app.example.com' }),
    );
  });

  it('refuses to run in Vercel production without BETTER_AUTH_URL', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.stubEnv('BETTER_AUTH_URL', '');

    await expect(
      new AuthService().getUser(withSessionCookie()),
    ).rejects.toThrow('BETTER_AUTH_URL must be set');
  });
});
