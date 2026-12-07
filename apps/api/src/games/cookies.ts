export const ANON_COOKIE = 'cm_anon';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);

export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) {
      return part.slice(index + 1).trim();
    }
  }
  return undefined;
}

// The anonymous player id, if the browser has a valid one.
export function readAnonId(cookieHeader: string | undefined): string | undefined {
  const value = readCookie(cookieHeader, ANON_COOKIE);
  return isUuid(value) ? value : undefined;
}

// Over https (any Vercel deployment, or a base URL that says so) the cookie is also Secure.
export function isSecureDeployment(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.VERCEL) || (env.BETTER_AUTH_URL ?? '').startsWith('https:');
}

export function anonCookieOptions(secure: boolean) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
    maxAge: ONE_YEAR_SECONDS * 1000,
  };
}
