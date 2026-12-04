import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { bookings, guests } from '@/db/schema';

export type BookingRow = typeof bookings.$inferSelect;

export async function findBooking(bookingId: string) {
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  return booking ?? null;
}

/** Statuses for which the guest can still upload ID documents. */
export const CHECKIN_OPEN_STATUSES = ['reserved', 'checked_in'] as const;

/** Returns the booking's guest, creating and linking a guest profile if the booking has none yet. */
export async function ensureGuest(booking: BookingRow) {
  if (booking.guestId) {
    const [existing] = await db.select().from(guests).where(eq(guests.id, booking.guestId)).limit(1);
    if (existing) return existing;
  }

  return db.transaction(async (tx) => {
    const [guest] = await tx
      .insert(guests)
      .values({
        name: booking.guestName,
        email: booking.guestEmail,
        phone: booking.guestPhone,
        source: booking.source === 'admin' ? 'walkin' : 'website',
      })
      .returning();
    await tx.update(bookings).set({ guestId: guest.id }).where(eq(bookings.id, booking.id));
    return guest;
  });
}
