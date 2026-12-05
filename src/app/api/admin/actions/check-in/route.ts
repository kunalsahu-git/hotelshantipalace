import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills, bookings, rooms } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, conflict, handle, json, notFound, readJson } from '@/server/http';
import { bookingRoomCharges, currentRates } from '@/server/admin/shared';
import { computeBill } from '@/lib/billing';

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
  const rates = advance > 0 ? await currentRates() : { taxRate: 0, serviceChargeRate: 0 };

  const result = await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update');
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== 'reserved') throw conflict(`This booking is already ${booking.status.replace('_', ' ')}.`);

    const [room] = await tx.select().from(rooms).where(eq(rooms.id, roomId)).for('update');
    if (!room || !room.isActive) throw notFound('Room not found');
    if (room.status === 'occupied' || room.status === 'maintenance') {
      throw conflict(`Room ${room.roomNumber} is ${room.status}. Please choose another room.`);
    }

    // The draft bill starts from the price quoted at booking time (all rooms, all nights).
    const roomCharges = advance > 0 ? await bookingRoomCharges(booking) : 0;
    const math = computeBill({ roomCharges, ...rates });
    if (advance > math.totalAmount) {
      throw badRequest(`Advance (₹${advance}) can't be more than the bill total (₹${math.totalAmount}).`);
    }

    await tx
      .update(bookings)
      .set({ status: 'checked_in', roomId: room.id, roomNumber: room.roomNumber, paymentType, advancePaid: advance })
      .where(eq(bookings.id, booking.id));
    await tx.update(rooms).set({ status: 'occupied', currentBookingId: booking.id }).where(eq(rooms.id, room.id));

    let draftBillId: string | null = null;
    if (advance > 0) {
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
          taxRate: rates.taxRate,
          taxAmount: math.taxAmount,
          serviceChargeRate: rates.serviceChargeRate > 0 ? rates.serviceChargeRate : null,
          serviceChargeAmount: rates.serviceChargeRate > 0 ? math.serviceChargeAmount : null,
          subtotal: math.subtotal,
          totalAmount: math.totalAmount,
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
