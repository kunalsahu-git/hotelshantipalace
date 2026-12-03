import { and, eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills, bookings, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, conflict, handle, json, notFound, readJson } from '@/server/http';
import { currentTaxRate, findCategory, moneyRound } from '@/server/admin/shared';
import { isoDay } from '@/server/validators';
import { nightsBetween } from '@/server/hotel';

const input = z.object({ bookingId: z.string().min(1), newCheckOut: isoDay });

/** Extend a stay: updates the booking and recalculates its draft bill, if any. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const { bookingId, newCheckOut } = input.parse(await readJson(req));
  const taxRate = await currentTaxRate();

  await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== 'reserved' && booking.status !== 'checked_in') {
      throw conflict('Only active bookings can be extended.');
    }
    if (newCheckOut <= booking.checkOut) throw badRequest('New check-out must be after the current check-out.');

    const totalNights = nightsBetween(booking.checkIn, newCheckOut);
    const perNight = booking.numberOfNights > 0 ? (booking.totalPrice ?? 0) / booking.numberOfNights : 0;
    await tx
      .update(bookings)
      .set({ checkOut: newCheckOut, numberOfNights: totalNights, totalPrice: Math.round(perNight * totalNights) })
      .where(eq(bookings.id, booking.id));

    const [draft] = await tx
      .select()
      .from(bills)
      .where(and(eq(bills.bookingId, booking.id), eq(bills.isFinal, false)))
      .limit(1);
    if (!draft) return;

    // The room's category sets the rate; fall back to the booking's category.
    let categoryId = booking.categoryId;
    if (booking.roomId) {
      const [room] = await tx.select({ categoryId: rooms.categoryId }).from(rooms).where(eq(rooms.id, booking.roomId));
      if (room) categoryId = room.categoryId;
    }
    const category = await findCategory(categoryId);
    const roomCharges = category ? totalNights * category.basePrice : 0;
    const extras = (draft.extraCharges ?? []).reduce((sum, e) => sum + (e.amount || 0), 0);
    const subtotal = roomCharges + extras - (draft.discountAmount ?? 0);
    const taxAmount = moneyRound((subtotal * taxRate) / 100);

    await tx
      .update(bills)
      .set({ checkOut: newCheckOut, numberOfNights: totalNights, roomCharges, subtotal, taxAmount, totalAmount: subtotal + taxAmount })
      .where(eq(bills.id, draft.id));
  });

  return json({ ok: true });
});
