import { Injectable } from '@nestjs/common';
import { betterAuth } from 'better-auth';
import { getSessionCookie } from 'better-auth/cookies';
import pg from 'pg';

// Only fields that are safe to attach to a request. The session token is never exposed.
export type SessionUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  emailVerified: boolean;
};

// Session validation only: the web app owns sign-in, sign-up and the /api/auth routes.
// Every option that affects how the session cookie is read (secret, base URL protocol,
// cookie names and prefix) must match apps/web/src/lib/auth.ts.
function createAuth() {
  const vercelUrl = process.env.VERCEL_URL;
  if (process.env.VERCEL_ENV === 'production' && !process.env.BETTER_AUTH_URL) {
    throw new Error('BETTER_AUTH_URL must be set for production deployments.');
  }
  const baseURL =
    process.env.BETTER_AUTH_URL ??
    (vercelUrl ? `https://${vercelUrl}` : 'http://localhost:3000');

  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
  });
  // Without a listener, an error on an idle connection crashes the process.
  pool.on('error', (error) =>
    console.error('Auth database pool error:', error.message),
  );

  return betterAuth({ baseURL, database: pool });
}

@Injectable()
export class AuthService {
  private auth?: ReturnType<typeof createAuth>;

  // Created on first use, so public routes keep working when auth is not configured.
  async getUser(headers: Headers): Promise<SessionUser | null> {
    // Anonymous requests never touch the database (and never wake the Neon compute).
    if (!getSessionCookie(headers)) return null;

    this.auth ??= createAuth();
    const session = await this.auth.api.getSession({ headers });
    if (!session) return null;
    const { id, name, email, image, emailVerified } = session.user;
    return { id, name, email, image, emailVerified };
  }
}
