import { and, eq, sql } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills, bookings, guests, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { conflict, handle, json, notFound, readJson } from '@/server/http';

const input = z.object({ bookingId: z.string().min(1) });

/** Check a guest out: booking closed, room marked dirty, guest's stay count incremented — atomically. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const { bookingId } = input.parse(await readJson(req));

  const hasDraftBill = await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== 'checked_in') throw conflict('Only checked-in guests can be checked out.');

    await tx.update(bookings).set({ status: 'checked_out' }).where(eq(bookings.id, booking.id));
    if (booking.roomId) {
      // Release the room only if it still points at this booking (it may have been reassigned).
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, booking.roomId)).for('update');
      if (room?.currentBookingId === booking.id) {
        await tx
          .update(rooms)
          .set({ status: 'dirty', housekeepingStatus: 'dirty', currentBookingId: null })
          .where(eq(rooms.id, room.id));
      }
    }
    if (booking.guestId) {
      await tx
        .update(guests)
        .set({ totalStays: sql`${guests.totalStays} + 1` })
        .where(eq(guests.id, booking.guestId));
    }

    const [draft] = await tx
      .select({ id: bills.id })
      .from(bills)
      .where(and(eq(bills.bookingId, booking.id), eq(bills.isFinal, false)))
      .limit(1);
    return !!draft;
  });

  return json({ ok: true, hasDraftBill });
});
