import { inArray } from 'drizzle-orm';
import { db } from '@/db';
import { bills } from '@/db/schema';
import { badRequest, handle, json } from '@/server/http';
import { getHotelSettings } from '@/server/hotel';
import { requireAdmin } from '@/lib/auth-server';
import { billIdsInput } from '@/server/validators';

/** Admin only: several invoices at once (bulk print). */
export const GET = handle(async (req: Request) => {
  await requireAdmin();

  const ids = (new URL(req.url).searchParams.get('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const parsed = billIdsInput.safeParse(ids);
  if (!parsed.success) return badRequest('Provide between 1 and 100 bill ids.');

  const rows = await db.select().from(bills).where(inArray(bills.id, parsed.data));
  const settings = await getHotelSettings();
  // Keep the order the caller asked for.
  const order = new Map(parsed.data.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  return json({ bills: rows, settings }, { headers: { 'Cache-Control': 'no-store' } });
});
