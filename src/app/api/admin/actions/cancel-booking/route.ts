import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bookings, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { conflict, handle, json, notFound, readJson } from '@/server/http';

const input = z.object({ bookingId: z.string().min(1) });

/** Cancel a reserved booking (checked-in guests are checked out instead) and release its room if it holds one. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const { bookingId } = input.parse(await readJson(req));

  await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== 'reserved') {
      throw conflict(
        booking.status === 'checked_in'
          ? 'This guest is already checked in. Check them out instead of cancelling.'
          : `This booking is already ${booking.status.replace('_', ' ')}.`
      );
    }

    await tx.update(bookings).set({ status: 'cancelled' }).where(eq(bookings.id, booking.id));
    if (booking.roomId) {
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, booking.roomId)).for('update');
      if (room?.currentBookingId === booking.id) {
        await tx.update(rooms).set({ status: 'available', currentBookingId: null }).where(eq(rooms.id, room.id));
      }
    }
  });

  return json({ ok: true });
});
