import 'server-only';

/**
 * Optional e-mail notifications through the Resend REST API. Completely silent unless
 * RESEND_API_KEY and NOTIFY_FROM are set (staff mails also need NOTIFY_TO, a comma-separated list).
 * Never throws and never blocks a request for more than a few seconds.
 */
const TIMEOUT_MS = 4000;

async function send(to: string[], subject: string, text: string) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.NOTIFY_FROM?.trim();
  if (!apiKey || !from || to.length === 0) return;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to, subject, text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) console.error('[notify] Resend responded', res.status);
  } catch (err) {
    console.error('[notify] failed to send e-mail:', err instanceof Error ? err.message : err);
  }
}

/** E-mail the hotel staff (NOTIFY_TO). */
export function notifyStaff(subject: string, text: string) {
  const to = (process.env.NOTIFY_TO ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return send(to, subject, text);
}

/** E-mail a guest. */
export function notifyGuest(to: string, subject: string, text: string) {
  const addr = to?.trim();
  return addr ? send([addr], subject, text) : Promise.resolve();
}
