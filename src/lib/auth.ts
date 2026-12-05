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
const splitList = (v?: string) =>
  (v ?? '')
    .split(',')
    .map((x) => x.trim().replace(/\/$/, ''))
    .filter(Boolean);

const baseURL = process.env.BETTER_AUTH_URL?.trim().replace(/\/$/, '') || undefined;
// Origins allowed to call the auth endpoints (CSRF/origin check): the site itself plus any extras,
// e.g. a Netlify deploy-preview or www/non-www alias, via BETTER_AUTH_TRUSTED_ORIGINS="https://a.com,https://b.com".
const trustedOrigins = [...new Set([...(baseURL ? [baseURL] : []), ...splitList(process.env.BETTER_AUTH_TRUSTED_ORIGINS)])];

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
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
  // Brute-force protection for the login endpoint. Counters live in memory, i.e. per server
  // instance (best effort on serverless). Storing them in Postgres (`storage: 'database'`) needs a
  // `rateLimit` table + migration, so that is left as a deliberate follow-up.
  rateLimit: {
    enabled: true,
    storage: 'memory',
    window: 60,
    max: 60,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
    },
  },
  advanced: {
    // Netlify sets x-nf-client-connection-ip itself; fall back to the standard forwarded header.
    ipAddress: { ipAddressHeaders: ['x-nf-client-connection-ip', 'x-forwarded-for'] },
    // Required for the Postgres-backed ids we use elsewhere; keeps ids as plain text.
    database: { generateId: () => crypto.randomUUID() },
  },
  // nextCookies must be last: lets server actions set the session cookie.
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
