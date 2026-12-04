import 'server-only';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';

/** Current session, or null if signed out. Use in route handlers and server components. */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

/**
 * Guard for admin-only API routes / server actions.
 * Sign-up is disabled, so any signed-in user is a staff admin.
 * Throws a Response so route handlers can `catch` and return it.
 */
export async function requireAdmin() {
  const session = await getSession();
  if (!session) {
    throw new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  }
  return session;
}
