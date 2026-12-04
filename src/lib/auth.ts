import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { db } from '@/db';
import * as schema from '@/db/schema';

/**
 * Admin authentication (Better Auth, stored in our own Postgres).
 *
 * Public sign-up is disabled: the only way to get an account is `npm run admin:create`,
 * so every account that exists is a hotel staff/admin account.
 */
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh once a day
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  advanced: {
    // Required for the Postgres-backed ids we use elsewhere; keeps ids as plain text.
    database: { generateId: () => crypto.randomUUID() },
  },
  // nextCookies must be last: lets server actions set the session cookie.
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
