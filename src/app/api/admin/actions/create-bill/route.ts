import { and, eq, ne } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills, bookings } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { computeBill } from '@/lib/billing';
import { conflict, handle, json, notFound, readJson } from '@/server/http';
import { bookingRoomCharges, currentRates } from '@/server/admin/shared';

const extraChargesInput = z
  .array(
    z.object({
      name: z.string().trim().min(1, 'Enter a description.').max(200),
      amount: z.coerce.number().min(0).max(10_000_000),
    })
  )
  .max(50);

const input = z.object({
  bookingId: z.string().min(1),
  extraCharges: extraChargesInput.default([]),
  discountType: z.enum(['none', 'percentage', 'fixed']).default('none'),
  discountValue: z.coerce.number().min(0).max(10_000_000).default(0),
});

/**
 * Generate a bill for a checked-in / checked-out booking. Every figure is worked out here from the
 * booking and Settings — the browser only sends the extras and the discount — so a bill can never
 * disagree with the stay. A booking can only have one live (non-void) bill.
 */
export const POST = handle(async (req: Request) => {
  const session = await requireAdmin();
  const data = input.parse(await readJson(req));
  const rates = await currentRates();

  const bill = await db.transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, data.bookingId)).for('update');
    if (!booking) throw notFound('Booking not found');
    if (booking.status !== 'checked_in' && booking.status !== 'checked_out') {
      throw conflict('Bills can only be generated for guests who have checked in.');
    }

    const [existing] = await tx
      .select({ id: bills.id })
      .from(bills)
      .where(and(eq(bills.bookingId, booking.id), ne(bills.paymentStatus, 'void')))
      .limit(1);
    if (existing) throw conflict('This booking already has a bill. Edit that one, or void it first.');

    const roomCharges = await bookingRoomCharges(booking);
    const math = computeBill({
      roomCharges,
      extraCharges: data.extraCharges,
      discountType: data.discountType,
      discountValue: data.discountValue,
      ...rates,
    });
    // An advance taken at check-in is already part of what the guest has paid.
    const advance = Math.min(booking.advancePaid ?? 0, math.totalAmount);
    const paymentStatus = advance > 0 ? (advance >= math.totalAmount ? 'paid' : 'partial') : 'unpaid';

    const [row] = await tx
      .insert(bills)
      .values({
        bookingId: booking.id,
        guestId: booking.guestId ?? '',
        guestName: booking.guestName,
        roomNumber: booking.roomNumber,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        numberOfNights: booking.numberOfNights,
        roomCharges,
        extraCharges: data.extraCharges.length ? data.extraCharges : null,
        taxRate: rates.taxRate,
        taxAmount: math.taxAmount,
        serviceChargeRate: rates.serviceChargeRate > 0 ? rates.serviceChargeRate : null,
        serviceChargeAmount: rates.serviceChargeRate > 0 ? math.serviceChargeAmount : null,
        discountType: data.discountType === 'none' ? null : data.discountType,
        discountValue: data.discountType === 'none' ? null : data.discountValue,
        discountAmount: data.discountType === 'none' ? null : math.discountAmount,
        subtotal: math.subtotal,
        totalAmount: math.totalAmount,
        paymentStatus,
        paidAmount: advance > 0 ? advance : null,
        advancePaid: advance > 0 ? advance : null,
        isFinal: true,
        generatedBy: session.user.name,
      })
      .returning({ id: bills.id });
    return row;
  });

  return json({ id: bill.id }, { status: 201 });
});
