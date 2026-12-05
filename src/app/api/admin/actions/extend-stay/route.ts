import { and, eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills, bookings } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, conflict, handle, json, notFound, readJson } from '@/server/http';
import { bookingRoomCharges } from '@/server/admin/shared';
import { computeBill } from '@/lib/billing';
import { isoDay } from '@/server/validators';
import { nightsBetween } from '@/server/hotel';

const input = z.object({ bookingId: z.string().min(1), newCheckOut: isoDay });

/** Extend a stay: updates the booking and recalculates its draft bill, if any. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const { bookingId, newCheckOut } = input.parse(await readJson(req));

  await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== 'reserved' && booking.status !== 'checked_in') {
      throw conflict('Only active bookings can be extended.');
    }
    if (newCheckOut <= booking.checkOut) throw badRequest('New check-out must be after the current check-out.');

    const totalNights = nightsBetween(booking.checkIn, newCheckOut);
    // Keep the quoted nightly rate (per night, across all rooms) and apply it to the longer stay.
    const quoted = await bookingRoomCharges(booking);
    const perNight = booking.numberOfNights > 0 ? quoted / booking.numberOfNights : 0;
    const newTotal = Math.round(perNight * totalNights);
    await tx
      .update(bookings)
      .set({ checkOut: newCheckOut, numberOfNights: totalNights, totalPrice: newTotal })
      .where(eq(bookings.id, booking.id));

    const [draft] = await tx
      .select()
      .from(bills)
      .where(and(eq(bills.bookingId, booking.id), eq(bills.isFinal, false)))
      .limit(1);
    if (!draft) return;

    // Recalculate with the rates the bill was created with (so its tax labels stay truthful) and
    // re-apply its discount rule — a percentage discount follows the new total.
    const math = computeBill({
      roomCharges: newTotal,
      extraCharges: draft.extraCharges,
      discountType: draft.discountType ?? 'none',
      discountValue: draft.discountValue,
      serviceChargeRate: draft.serviceChargeRate,
      taxRate: draft.taxRate,
    });

    await tx
      .update(bills)
      .set({
        checkOut: newCheckOut,
        numberOfNights: totalNights,
        roomCharges: newTotal,
        discountAmount: draft.discountType ? math.discountAmount : draft.discountAmount,
        subtotal: math.subtotal,
        serviceChargeAmount: draft.serviceChargeRate ? math.serviceChargeAmount : draft.serviceChargeAmount,
        taxAmount: math.taxAmount,
        totalAmount: math.totalAmount,
      })
      .where(eq(bills.id, draft.id));
  });

  return json({ ok: true });
});
