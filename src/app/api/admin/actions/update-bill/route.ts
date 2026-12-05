import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills, bookings } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { computeBill, settleBill } from '@/lib/billing';
import { conflict, handle, json, notFound, readJson } from '@/server/http';

const extraCharges = z
  .array(z.object({ name: z.string().trim().max(200), amount: z.coerce.number().min(0).max(10_000_000) }))
  .max(50);

const input = z.object({
  billId: z.string().min(1),
  extraCharges: extraCharges.default([]),
  discountType: z.enum(['none', 'percentage', 'fixed']).default('none'),
  discountValue: z.coerce.number().min(0).max(10_000_000).default(0),
  /** Present when the bill is being finalised at checkout. */
  finalize: z
    .object({
      paymentStatus: z.enum(['paid', 'partial']),
      paymentMethod: z.enum(['cash', 'card', 'upi', 'other']),
      amountNow: z.coerce.number().min(0).max(100_000_000).optional(),
    })
    .optional(),
});

/**
 * Edit a draft bill (extras and discount) and optionally finalise it. Room charges and the tax /
 * service rates stay exactly as the bill was created; totals are recalculated here, and the
 * payment amounts are worked out from the advance already received.
 */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const data = input.parse(await readJson(req));

  const result = await db.transaction(async (tx) => {
    const [bill] = await tx.select().from(bills).where(eq(bills.id, data.billId)).for('update');
    if (!bill) throw notFound('Bill not found');
    if (bill.isFinal !== false) throw conflict('Only draft bills can be edited.');
    if (bill.paymentStatus === 'void') throw conflict('This bill has been voided.');

    const extras = data.extraCharges.filter((e) => e.name && e.amount > 0);
    const math = computeBill({
      roomCharges: bill.roomCharges,
      extraCharges: extras,
      discountType: data.discountType,
      discountValue: data.discountValue,
      serviceChargeRate: bill.serviceChargeRate,
      taxRate: bill.taxRate,
    });

    const set: Partial<typeof bills.$inferInsert> = {
      extraCharges: extras,
      discountType: data.discountType === 'none' ? null : data.discountType,
      discountValue: data.discountType === 'none' ? null : data.discountValue,
      discountAmount: data.discountType === 'none' ? null : math.discountAmount,
      subtotal: math.subtotal,
      serviceChargeAmount: bill.serviceChargeRate ? math.serviceChargeAmount : null,
      taxAmount: math.taxAmount,
      totalAmount: math.totalAmount,
    };

    if (data.finalize) {
      const [booking] = await tx.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, bill.bookingId));
      if (booking?.status !== 'checked_out') throw conflict('Check the guest out before finalising the bill.');
      const settled = settleBill({
        totalAmount: math.totalAmount,
        advancePaid: bill.advancePaid ?? 0,
        paymentStatus: data.finalize.paymentStatus,
        amountNow: data.finalize.amountNow,
      });
      Object.assign(set, {
        isFinal: true,
        paymentStatus: settled.paymentStatus,
        paymentMethod: data.finalize.paymentMethod,
        paidAmount: settled.paidAmount,
        finalPaymentAmount: settled.finalPaymentAmount,
        checkoutPaidAt: new Date(),
      });
    } else {
      // Still a draft: keep "partial" while an advance is held, and reflect a fully-covered bill.
      const advance = bill.advancePaid ?? 0;
      if (advance > 0) set.paymentStatus = advance >= math.totalAmount ? 'paid' : 'partial';
    }

    await tx.update(bills).set(set).where(eq(bills.id, bill.id));
    return { totalAmount: math.totalAmount };
  });

  return json({ ok: true, ...result });
});
