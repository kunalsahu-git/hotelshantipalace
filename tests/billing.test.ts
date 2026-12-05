import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balanceDue, collectedAmount, computeBill, settleBill, sumExtras } from '../src/lib/billing';

test('computeBill: discount, then service charge, then GST', () => {
  const m = computeBill({
    roomCharges: 2000,
    extraCharges: [{ amount: 500 }],
    discountType: 'percentage',
    discountValue: 10,
    serviceChargeRate: 10,
    taxRate: 12,
  });
  assert.equal(m.grossBeforeDiscount, 2500);
  assert.equal(m.discountAmount, 250);
  assert.equal(m.subtotal, 2250);
  assert.equal(m.serviceChargeAmount, 225);
  assert.equal(m.taxAmount, 297); // 12% of 2475
  assert.equal(m.totalAmount, 2250 + 225 + 297);
});

test('computeBill: string amounts (older drafts) are added, not concatenated', () => {
  assert.equal(sumExtras([{ amount: '50' }, { amount: 25 }]), 75);
  const m = computeBill({ roomCharges: 1000, extraCharges: [{ amount: '50' }], taxRate: 0 });
  assert.equal(m.totalAmount, 1050);
});

test('computeBill: discount can never exceed the bill or go negative', () => {
  const big = computeBill({ roomCharges: 1000, discountType: 'fixed', discountValue: 5000, taxRate: 12 });
  assert.equal(big.discountAmount, 1000);
  assert.equal(big.totalAmount, 0);
  const neg = computeBill({ roomCharges: 1000, discountType: 'fixed', discountValue: -50, taxRate: 0 });
  assert.equal(neg.discountAmount, 0);
  const pct = computeBill({ roomCharges: 1000, discountType: 'percentage', discountValue: 250, taxRate: 0 });
  assert.equal(pct.discountAmount, 1000);
});

test('settleBill: paying in full settles only the balance after the advance', () => {
  const s = settleBill({ totalAmount: 1000, advancePaid: 400, paymentStatus: 'paid' });
  assert.equal(s.finalPaymentAmount, 600);
  assert.equal(s.paidAmount, 1000);
  assert.equal(s.paymentStatus, 'paid');
  assert.equal(s.balanceDue, 0);
});

test('settleBill: partial is clamped to the balance and upgrades to paid when it covers it', () => {
  const part = settleBill({ totalAmount: 1000, advancePaid: 400, paymentStatus: 'partial', amountNow: 100 });
  assert.equal(part.paidAmount, 500);
  assert.equal(part.paymentStatus, 'partial');
  assert.equal(part.balanceDue, 500);
  const over = settleBill({ totalAmount: 1000, advancePaid: 400, paymentStatus: 'partial', amountNow: 9999 });
  assert.equal(over.finalPaymentAmount, 600);
  assert.equal(over.paymentStatus, 'paid');
});

test('settleBill: an advance larger than the total never produces a negative payment', () => {
  const s = settleBill({ totalAmount: 500, advancePaid: 800, paymentStatus: 'paid' });
  assert.equal(s.finalPaymentAmount, 0);
  assert.equal(s.balanceDue, 0);
});

test('collectedAmount / balanceDue ignore void bills and count partial payments', () => {
  assert.equal(collectedAmount({ paymentStatus: 'void', totalAmount: 100, paidAmount: 100 }), 0);
  assert.equal(collectedAmount({ paymentStatus: 'partial', totalAmount: 1000, paidAmount: 400 }), 400);
  assert.equal(collectedAmount({ paymentStatus: 'paid', totalAmount: 1000 }), 1000);
  assert.equal(balanceDue({ paymentStatus: 'partial', totalAmount: 1000, paidAmount: 400 }), 600);
  assert.equal(balanceDue({ paymentStatus: 'unpaid', totalAmount: 1000 }), 1000);
  assert.equal(balanceDue({ paymentStatus: 'void', totalAmount: 1000 }), 0);
});
