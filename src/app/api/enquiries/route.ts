import { db } from '@/db';
import { enquiries } from '@/db/schema';
import { handle, json, readJson } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { enquiryInput } from '@/server/validators';

/** Public: contact-form enquiry (replaces the old open `enquiries` create rule). */
export const POST = handle(async (req: Request) => {
  const limited = rateLimit(req, 'enquiry', 5, 10 * 60_000);
  if (limited) return limited;

  const raw = (await readJson(req)) as Record<string, unknown>;
  if (typeof raw?.website === 'string' && raw.website.length > 0) {
    return json({ ok: true }, { status: 201 }); // honeypot
  }

  const input = enquiryInput.parse(raw);
  await db.insert(enquiries).values({
    name: input.name,
    email: input.email,
    phone: input.phone || null,
    message: input.message,
    status: 'new',
  });

  return json({ ok: true }, { status: 201 });
});
