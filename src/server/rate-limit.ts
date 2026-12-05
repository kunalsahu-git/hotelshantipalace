import 'server-only';
import { NextResponse } from 'next/server';

/**
 * Small in-memory sliding-window limiter for public forms.
 *
 * Best effort only: state lives in one server instance, so on serverless hosts each instance
 * counts separately. It stops casual spam/bursts for free; for stronger protection put the host's
 * WAF / rate limiting (e.g. Cloudflare) in front.
 */
const hits = new Map<string, number[]>();
let lastSweep = 0;

/**
 * Caller's IP. Netlify sets `x-nf-client-connection-ip` itself (clients can't forge it). Otherwise
 * take the LAST x-forwarded-for entry — the one appended by our own proxy — because the first
 * entries are whatever the client chose to send.
 */
export function clientIp(req: Request): string {
  const nf = req.headers.get('x-nf-client-connection-ip')?.trim();
  if (nf) return nf;
  const fwd = req.headers.get('x-forwarded-for');
  const last = fwd?.split(',').at(-1)?.trim();
  return last || req.headers.get('x-real-ip')?.trim() || 'unknown';
}

/** Returns a 429 response if the caller is over the limit, otherwise null. */
export function rateLimit(req: Request, bucket: string, limit: number, windowMs: number) {
  const now = Date.now();
  const key = `${bucket}:${clientIp(req)}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);

  if (recent.length >= limit) {
    const retryAfter = Math.ceil((windowMs - (now - recent[0])) / 1000);
    return NextResponse.json(
      { error: 'Too many requests. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } }
    );
  }

  recent.push(now);
  hits.set(key, recent);

  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) if (v.every((t) => now - t > 3_600_000)) hits.delete(k);
  }
  return null;
}
