import { AuthService } from '../src/auth/auth.service.js';

// Needs a Postgres database that already has the Better Auth schema (`pnpm db:migrate`).
// Opt in with TEST_DATABASE_URL: the test only creates and removes its own user, but
// point it at a throwaway database all the same. Without it the suite is skipped.
const databaseUrl = process.env.TEST_DATABASE_URL;

const password = 'correct horse battery staple';

type WebAuth = typeof import('../../web/src/lib/auth.js').auth;

// The web app configures Better Auth at import time, so each origin needs a fresh module.
async function loadWebAuth(baseUrl: string): Promise<WebAuth> {
  vi.resetModules();
  vi.stubEnv('DATABASE_URL', databaseUrl);
  vi.stubEnv('BETTER_AUTH_SECRET', 'integration-test-secret-0123456789abcdef');
  vi.stubEnv('BETTER_AUTH_URL', baseUrl);
  const globalForPool = globalThis as { authPool?: { end(): Promise<void> } };
  await globalForPool.authPool?.end();
  delete globalForPool.authPool;
  return (await import('../../web/src/lib/auth.js')).auth;
}

function cookieHeader(headers: Headers) {
  return headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .filter((pair) => !pair.endsWith('='))
    .join('; ');
}

describe.skipIf(!databaseUrl).each([
  ['https', 'https://auth-test.example', '__Secure-better-auth.session_token'],
  ['http', 'http://localhost:3000', 'better-auth.session_token'],
])('session issued by the web app (%s)', (_name, baseUrl, cookieName) => {
  let auth: WebAuth;
  let userId: string;
  let cookie: string;
  const email = `session-${crypto.randomUUID()}@example.test`;
  const service = new AuthService();

  beforeAll(async () => {
    auth = await loadWebAuth(baseUrl);
    const ctx = await auth.$context;
    // Sign-up sends a verification email, so seed an already verified user instead.
    const user = await ctx.internalAdapter.createUser({
      email,
      name: 'Session Test',
      emailVerified: true,
    });
    userId = user.id;
    await ctx.internalAdapter.linkAccount({
      userId,
      providerId: 'credential',
      accountId: userId,
      password: await ctx.password.hash(password),
    });
    const { headers } = await auth.api.signInEmail({
      body: { email, password },
      returnHeaders: true,
    });
    cookie = cookieHeader(headers);
  });

  afterAll(async () => {
    const ctx = await auth.$context;
    await ctx.internalAdapter.deleteUser(userId);
    vi.unstubAllEnvs();
  });

  it('uses the cookie name the API expects', () => {
    expect(cookie).toContain(`${cookieName}=`);
  });

  it('is accepted by the API and resolves to the same user', async () => {
    const user = await service.getUser(new Headers({ cookie }));

    expect(user).toMatchObject({ id: userId, email, emailVerified: true });
  });

  it('is rejected when the signature is tampered with', async () => {
    const tampered = cookie.replace(/.$/, (char) => (char === 'a' ? 'b' : 'a'));

    expect(await service.getUser(new Headers({ cookie: tampered }))).toBeNull();
  });

  it('is rejected once the user signs out', async () => {
    await auth.api.signOut({ headers: new Headers({ cookie }) });

    expect(await service.getUser(new Headers({ cookie }))).toBeNull();
  });
});
