import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { bills } from '@/db/schema';
import { handle, json, notFound } from '@/server/http';
import { getHotelSettings } from '@/server/hotel';

/**
 * Public: one invoice by its (unguessable) id, for shareable bill links.
 * Same exposure as the old `bills` public-get rule, minus internal booking/guest ids.
 */
export const GET = handle(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [row] = await db.select().from(bills).where(eq(bills.id, id)).limit(1);
  if (!row) return notFound('Invoice not found');

  const { bookingId: _bookingId, guestId: _guestId, ...bill } = row;
  const settings = await getHotelSettings();
  return json({ bill, settings }, { headers: { 'Cache-Control': 'no-store' } });
});
