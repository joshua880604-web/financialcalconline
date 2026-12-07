import test from 'node:test';
import assert from 'node:assert/strict';
import { amortize } from '../src/lib/mortgage.ts';
import { paymentFunding } from '../src/lib/payment-funding.ts';

test('default extra plan identifies cash needed and extras actually used through payoff', () => {
  const plan = amortize({ balance: 350000, annualRate: 6.5, months: 300, extraMonthly: 200 });
  assert.deepEqual(paymentFunding(plan), { paymentMonths: 12, payments: 30758.76, extraPrincipal: 2400, largestPayment: 2563.23, largestMonth: 1, extraThroughPayoff: 49800 });
  assert.equal(plan.rows.at(-1)?.extraPrincipal, 0);
  assert.equal(plan.rows.length, 250);
  assert.equal(plan.interest, 288495.80);
});

test('monthly, annual and lump extras combine in their payment month, without double counting principal', () => {
  const plan = amortize({ balance: 350000, annualRate: 6.5, months: 300, extraMonthly: 200, extraYearly: 1200, annualStartMonth: 6, lumpSum: 10000, lumpMonth: 6 });
  const funding = paymentFunding(plan);
  assert.equal(funding.payments, 41958.76);
  assert.equal(funding.extraPrincipal, 13600);
  assert.equal(funding.largestPayment, 13763.23);
  assert.equal(funding.largestMonth, 6);
  assert.equal(plan.rows[5].extraPrincipal, 11400);
  for (const row of plan.rows) {
    assert.ok(row.extraPrincipal >= 0 && row.extraPrincipal <= row.principal);
    assert.equal(Math.round((row.principal + row.interest) * 100), Math.round(row.payment * 100));
  }
});

test('oversized coincident extras are capped and cash summary stops at early payoff', () => {
  const plan = amortize({ balance: 1000, annualRate: 0, months: 10, extraYearly: 5000, annualStartMonth: 3, lumpSum: 10000, lumpMonth: 3 });
  assert.deepEqual(plan.rows.map(row => [row.payment, row.extraPrincipal]), [[100, 0], [100, 0], [800, 700]]);
  assert.deepEqual(paymentFunding(plan), { paymentMonths: 3, payments: 1000, extraPrincipal: 700, largestPayment: 800, largestMonth: 3, extraThroughPayoff: 700 });
});

test('extras after payoff and final rounding residual are not counted as extra principal', () => {
  const plan = amortize({ balance: 1000, annualRate: 0, months: 3, extraYearly: 9000, annualStartMonth: 12, lumpSum: 8000, lumpMonth: 6 });
  assert.equal(plan.rows.at(-1)?.payment, 333.34);
  assert.equal(paymentFunding(plan).extraThroughPayoff, 0);
  assert.equal(paymentFunding(plan).payments, 1000);
  assert.ok(plan.rows.every(row => row.extraPrincipal === 0));
});

test('statement-driven schedule does not treat interest funded by extras as extra principal', () => {
  const plan = amortize({ balance: 12000, annualRate: 12, months: 120, payment: 100, extraMonthly: 200 });
  assert.equal(plan.rows[0].payment, 300);
  assert.equal(plan.rows[0].interest, 120);
  assert.equal(plan.rows[0].extraPrincipal, 180);
  assert.ok(plan.rows.every(row => row.extraPrincipal <= row.principal));
});

test('zero-balance schedule has no funding requirement or peak month', () => {
  assert.deepEqual(paymentFunding(amortize({ balance: 0, annualRate: 0, months: 12 })), { paymentMonths: 0, payments: 0, extraPrincipal: 0, largestPayment: 0, largestMonth: null, extraThroughPayoff: 0 });
});
