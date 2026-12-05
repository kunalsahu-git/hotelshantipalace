import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);

export const badRequest = (error: string, extra?: Record<string, unknown>) =>
  NextResponse.json({ error, ...extra }, { status: 400 });

export const notFound = (error = 'Not found') => NextResponse.json({ error }, { status: 404 });

export const conflict = (error: string) => NextResponse.json({ error }, { status: 409 });

const humanize = (path: (string | number)[]) =>
  path
    .filter((p) => typeof p === 'string')
    .map((p) => String(p).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
    .join(' / ');

/** One zod issue as a sentence a staff member can act on, e.g. "tax rate must be at most 100". */
export function describeIssue(issue: ZodError['issues'][number]): string {
  const label = humanize(issue.path) || 'Input';
  switch (issue.code) {
    case 'invalid_type':
      return issue.received === 'undefined' ? `${label} is required` : `${label} must be a ${issue.expected}`;
    case 'too_small':
      if (issue.type === 'string') {
        return issue.minimum === 1 ? `${label} is required` : `${label} must be at least ${issue.minimum} characters`;
      }
      if (issue.type === 'array') return `${label} needs at least ${issue.minimum} item(s)`;
      return `${label} must be at least ${issue.minimum}`;
    case 'too_big':
      if (issue.type === 'string') return `${label} must be at most ${issue.maximum} characters`;
      if (issue.type === 'array') return `${label} can have at most ${issue.maximum} item(s)`;
      return `${label} must be at most ${issue.maximum}`;
    case 'invalid_enum_value':
      return `${label} must be one of: ${issue.options.join(', ')}`;
    case 'unrecognized_keys':
      return `${issue.keys.join(', ')} cannot be set here`;
    case 'invalid_string':
      return typeof issue.validation === 'string' ? `${label} is not a valid ${issue.validation}` : `${label} is invalid`;
    default:
      return issue.path.length > 0 ? `${label}: ${issue.message}` : issue.message;
  }
}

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
        const messages = err.issues.map(describeIssue);
        const shown = messages.slice(0, 3).join('; ').replace(/^./, (c) => c.toUpperCase());
        return NextResponse.json(
          {
            error: messages.length > 3 ? `${shown} (+${messages.length - 3} more)` : shown || 'Invalid input',
            issues: err.issues.map((i, n) => ({ path: i.path.join('.'), message: messages[n] })),
          },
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
