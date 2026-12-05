/**
 * Bill arithmetic, shared by the server (which stores the numbers) and the admin screens (which
 * preview them), so both always agree. Pure functions only — no imports, safe on either side.
 *
 * Order of operations (matches the printed invoice):
 *   room charges + extras  →  minus discount  →  subtotal
 *   subtotal + service charge  →  GST on that  →  total
 * Amounts are whole rupees.
 */

export type DiscountType = 'none' | 'percentage' | 'fixed';
export type ExtraCharge = { name: string; amount: number };

export type BillMath = {
  extraTotal: number;
  grossBeforeDiscount: number;
  discountAmount: number;
  subtotal: number;
  serviceChargeAmount: number;
  taxAmount: number;
  totalAmount: number;
};

const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
};
const money = (n: number) => Math.round(n);

/** Sum of extra-charge amounts. Tolerates string amounts (older drafts saved them as text). */
export function sumExtras(extras: ReadonlyArray<{ amount: unknown }> | null | undefined): number {
  return (extras ?? []).reduce((sum, e) => sum + Math.max(0, num(e.amount)), 0);
}

export function computeBill(input: {
  roomCharges: number;
  extraCharges?: ReadonlyArray<{ amount: unknown }> | null;
  discountType?: DiscountType | null;
  discountValue?: number | null;
  serviceChargeRate?: number | null;
  taxRate: number;
}): BillMath {
  const roomCharges = Math.max(0, num(input.roomCharges));
  const extraTotal = money(sumExtras(input.extraCharges));
  const grossBeforeDiscount = roomCharges + extraTotal;

  const value = Math.max(0, num(input.discountValue));
  let discountAmount = 0;
  if (input.discountType === 'percentage') discountAmount = money((grossBeforeDiscount * Math.min(value, 100)) / 100);
  else if (input.discountType === 'fixed') discountAmount = money(value);
  discountAmount = Math.min(discountAmount, grossBeforeDiscount); // a discount can't make the bill negative

  const subtotal = grossBeforeDiscount - discountAmount;
  const serviceRate = Math.max(0, num(input.serviceChargeRate));
  const serviceChargeAmount = serviceRate > 0 ? money((subtotal * serviceRate) / 100) : 0;
  const taxAmount = money(((subtotal + serviceChargeAmount) * Math.max(0, num(input.taxRate))) / 100);

  return {
    extraTotal,
    grossBeforeDiscount,
    discountAmount,
    subtotal,
    serviceChargeAmount,
    taxAmount,
    totalAmount: subtotal + serviceChargeAmount + taxAmount,
  };
}

/**
 * Amounts to store when a bill is finalised at checkout.
 *  - `paid`    → the whole remaining balance is settled now.
 *  - `partial` → `amountNow` is collected now (never more than the balance).
 * `paidAmount` is the total received over the whole stay (advance + this payment).
 */
export function settleBill(input: {
  totalAmount: number;
  advancePaid: number;
  paymentStatus: 'paid' | 'partial';
  amountNow?: number;
}) {
  const advance = Math.max(0, num(input.advancePaid));
  const balance = Math.max(0, input.totalAmount - advance);
  const finalPaymentAmount =
    input.paymentStatus === 'paid' ? balance : Math.min(balance, Math.max(0, num(input.amountNow)));
  const paidAmount = advance + finalPaymentAmount;
  // A "partial" payment that covers everything is a full payment.
  const paymentStatus: 'paid' | 'partial' = paidAmount >= input.totalAmount ? 'paid' : 'partial';
  return { finalPaymentAmount, paidAmount, paymentStatus, balanceDue: Math.max(0, input.totalAmount - paidAmount) };
}

type PaidBill = {
  paymentStatus: 'unpaid' | 'paid' | 'partial' | 'void';
  totalAmount: number;
  paidAmount?: number | null;
};

/** Money actually received against a bill (void bills count as nothing). */
export function collectedAmount(bill: PaidBill): number {
  if (bill.paymentStatus === 'void') return 0;
  if (bill.paymentStatus === 'paid') return bill.paidAmount ?? bill.totalAmount;
  if (bill.paymentStatus === 'partial') return bill.paidAmount ?? 0;
  return 0;
}

/** What is still owed on a bill (void bills owe nothing). */
export function balanceDue(bill: PaidBill): number {
  if (bill.paymentStatus === 'void') return 0;
  return Math.max(0, bill.totalAmount - collectedAmount(bill));
}
