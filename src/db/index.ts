import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

/**
 * Single Postgres connection pool. Works with any Postgres via DATABASE_URL —
 * local Docker, Neon, Supabase, or a self-hosted server.
 * The pool is cached on globalThis so Next.js hot-reloading doesn't open a new one each edit.
 */
const globalForDb = globalThis as unknown as { __pgPool?: Pool };

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set. See .env.local.example.');
  }
  return new Pool({
    connectionString,
    // Keep this small: on serverless hosts every instance gets its own pool.
    max: process.env.NODE_ENV === 'production' ? 5 : 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

export const pool = globalForDb.__pgPool ?? createPool();
if (process.env.NODE_ENV !== 'production') globalForDb.__pgPool = pool;

export const db = drizzle(pool, { schema });
export type Db = typeof db;
