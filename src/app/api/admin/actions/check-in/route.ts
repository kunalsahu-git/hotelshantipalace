import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills, bookings, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { conflict, handle, json, notFound, readJson } from '@/server/http';
import { currentTaxRate, findCategory, moneyRound } from '@/server/admin/shared';

const input = z.object({
  bookingId: z.string().min(1),
  roomId: z.string().min(1),
  paymentType: z.enum(['advance', 'paylater']),
  advanceAmount: z.number().min(0).max(10_000_000).optional(),
});

/**
 * Check a guest into a room, atomically. Rows are locked so two staff members can't put different
 * guests in the same room. A draft bill is created when an advance was collected.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireAdmin();
  const { bookingId, roomId, paymentType, advanceAmount } = input.parse(await readJson(req));
  const advance = paymentType === 'advance' && advanceAmount ? advanceAmount : 0;
  const taxRate = advance > 0 ? await currentTaxRate() : 0;

  const result = await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== 'reserved') throw conflict(`This booking is already ${booking.status.replace('_', ' ')}.`);

    const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId)).for('update');
    if (!room || !room.isActive) throw notFound('Room not found');
    if (room.status === 'occupied' || room.status === 'maintenance') {
      throw conflict(`Room ${room.roomNumber} is ${room.status}. Please choose another room.`);
    }

    await tx
      .update(bookings)
      .set({ status: 'checked_in', roomId: room.id, roomNumber: room.roomNumber, paymentType, advancePaid: advance })
      .where(eq(bookings.id, booking.id));
    await tx.update(rooms).set({ status: 'occupied', currentBookingId: booking.id }).where(eq(rooms.id, room.id));

    let draftBillId: string | null = null;
    if (advance > 0) {
      const category = await findCategory(room.categoryId);
      const roomCharges = category ? booking.numberOfNights * category.basePrice : 0;
      const taxAmount = moneyRound((roomCharges * taxRate) / 100);
      const [bill] = await tx
        .insert(bills)
        .values({
          bookingId: booking.id,
          guestId: booking.guestId ?? '',
          guestName: booking.guestName,
          roomNumber: room.roomNumber,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          numberOfNights: booking.numberOfNights,
          roomCharges,
          taxRate,
          taxAmount,
          subtotal: roomCharges,
          totalAmount: roomCharges + taxAmount,
          paymentStatus: 'partial',
          paidAmount: advance,
          advancePaid: advance,
          isFinal: false,
          generatedBy: session.user.name,
        })
        .returning({ id: bills.id });
      draftBillId = bill.id;
    }

    return { roomNumber: room.roomNumber, draftBillId };
  });

  return json({ ok: true, ...result });
});
