import { eq } from 'drizzle-orm';
import * as z from 'zod';
import { db } from '@/db';
import { bills } from '@/db/schema';
import { requireAdmin } from '@/lib/auth-server';
import { badRequest, conflict, handle, json, notFound, readJson } from '@/server/http';

const input = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('pay'),
    billId: z.string().min(1),
    paymentStatus: z.enum(['paid', 'partial']),
    paymentMethod: z.enum(['cash', 'card', 'upi', 'other']),
    /** For a partial payment: the total received so far, advance included. */
    paidAmount: z.coerce.number().min(0).max(100_000_000).optional(),
  }),
  z.object({ action: z.literal('void'), billId: z.string().min(1) }),
]);

/** Record a payment on a finalised bill, or void a bill. Amounts are validated against the bill. */
export const POST = handle(async (req: Request) => {
  await requireAdmin();
  const data = input.parse(await readJson(req));

  await db.transaction(async (tx) => {
    const [bill] = await tx.select().from(bills).where(eq(bills.id, data.billId)).for('update');
    if (!bill) throw notFound('Bill not found');
    if (bill.paymentStatus === 'void') throw conflict('This bill has already been voided.');

    if (data.action === 'void') {
      await tx.update(bills).set({ paymentStatus: 'void' }).where(eq(bills.id, bill.id));
      return;
    }

    if (bill.isFinal === false) {
      throw conflict('This is a draft bill. Finalise it from the Edit screen after check-out.');
    }
    if (bill.paymentStatus === 'paid') throw conflict('This bill is already paid.');

    let paidAmount: number;
    if (data.paymentStatus === 'paid') {
      paidAmount = bill.totalAmount;
    } else {
      const amount = data.paidAmount ?? 0;
      if (amount <= 0) throw badRequest('Enter the amount paid.');
      if (amount < (bill.paidAmount ?? 0)) throw badRequest('That is less than what has already been recorded.');
      paidAmount = Math.min(amount, bill.totalAmount);
    }

    await tx
      .update(bills)
      .set({
        paidAmount,
        paymentMethod: data.paymentMethod,
        paymentStatus: paidAmount >= bill.totalAmount ? 'paid' : 'partial',
      })
      .where(eq(bills.id, bill.id));
  });

  return json({ ok: true });
});
