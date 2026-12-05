import * as z from 'zod';
import { db } from '@/db';
import { handle, json, badRequest } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { checkAvailability } from '@/server/availability';
import { isoDay } from '@/server/validators';

const query = z
  .object({
    categoryId: z.string().trim().min(1).max(100),
    checkIn: isoDay,
    checkOut: isoDay,
    rooms: z.coerce.number().int().min(1).max(10).default(1),
  })
  .refine((d) => d.checkIn < d.checkOut, { message: 'Check-out must be after check-in', path: ['checkOut'] });

/** Public: are `rooms` rooms of a category free for the dates? -> { ok, available, requested } */
export const GET = handle(async (req: Request) => {
  const limited = rateLimit(req, 'availability', 60, 60_000);
  if (limited) return limited;

  const sp = new URL(req.url).searchParams;
  const parsed = query.safeParse({
    categoryId: sp.get('categoryId') ?? '',
    checkIn: sp.get('checkIn') ?? '',
    checkOut: sp.get('checkOut') ?? '',
    rooms: sp.get('rooms') ?? undefined,
  });
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid input');

  const result = await checkAvailability(db, parsed.data);
  return json(result, { headers: { 'Cache-Control': 'no-store' } });
});
