import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);

export const badRequest = (error: string, extra?: Record<string, unknown>) =>
  NextResponse.json({ error, ...extra }, { status: 400 });

export const notFound = (error = 'Not found') => NextResponse.json({ error }, { status: 404 });

export const conflict = (error: string) => NextResponse.json({ error }, { status: 409 });

/**
 * Wraps a route handler: maps validation errors to 400, passes through thrown `Response`s
 * (e.g. from requireAdmin), and hides internals on unexpected errors.
 */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof Response) return err;
      if (err instanceof ZodError) {
        return NextResponse.json(
          { error: 'Invalid input', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) },
          { status: 400 }
        );
      }
      // Postgres constraint errors (Drizzle wraps the driver error in `cause`).
      const pg = ((err as { cause?: { code?: string } }).cause ?? err) as { code?: string };
      if (pg.code === '23505') return conflict('That already exists (duplicate value).');
      if (pg.code === '23503') return conflict('This is still in use by other records, so it cannot be changed or removed.');
      console.error('[api] unexpected error:', err);
      return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
    }
  };
}

/** Reads a JSON body with a size cap. Throws a 4xx Response on bad input. */
export async function readJson(req: Request, maxBytes = 32_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > maxBytes) throw badRequest('Request too large');
  try {
    return JSON.parse(text);
  } catch {
    throw badRequest('Invalid JSON');
  }
}
