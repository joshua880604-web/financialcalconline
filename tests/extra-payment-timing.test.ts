import test from 'node:test';
import assert from 'node:assert/strict';
import { compareAnnualPaymentTiming, sameTimingExtras, maxTimingBudget } from '../src/lib/extra-payment-timing.ts';

const loan = { balance: 350000, annualRate: 6.5, months: 300 };

test('same annual allowance exposes independently verified interest, payoff and cash-pressure tradeoffs', () => {
  const plans = compareAnnualPaymentTiming(loan, 2400);
  assert.deepEqual(plans.map(p => [p.id, p.schedule.interest, p.schedule.rows.length, p.interestSaved, p.funding.largestPayment, p.funding.extraThroughPayoff]), [
    ['current', 358965.32, 300, 0, 2363.23, 0],
    ['monthly', 288495.80, 250, 70469.52, 2563.23, 49800],
    ['year-start', 285347.24, 248, 73618.08, 4763.23, 50400],
    ['year-end', 291610.83, 252, 67354.49, 4763.23, 48000],
  ]);
  for (const plan of plans.slice(1)) {
    assert.equal(plan.funding.payments, 30758.76);
    assert.equal(plan.funding.extraPrincipal, 2400);
  }
  assert.equal(plans[2].funding.largestMonth, 1);
  assert.equal(plans[3].funding.largestMonth, 12);
});

test('monthly distribution preserves the annual budget to the cent with a twelfth-month remainder', () => {
  for (const [budget, monthly, remainder] of [[2400.01, 200, .01], [100, 8.33, .04], [.01, 0, .01]]) {
    const plans = compareAnnualPaymentTiming(loan, budget);
    assert.equal(plans[1].extras.extraMonthly, monthly);
    assert.equal(plans[1].extras.extraYearly, remainder);
    assert.equal(plans[1].extras.annualStartMonth, 12);
    assert.equal(plans[1].funding.extraPrincipal, budget);
    assert.equal(plans[2].funding.extraPrincipal, budget);
    assert.equal(plans[3].funding.extraPrincipal, budget);
  }
});

test('preview budgets replace existing extras and leave the supplied loan object unchanged', () => {
  const entered = { ...loan, extraMonthly: 900, extraYearly: 8000, annualStartMonth: 7, lumpSum: 30000, lumpMonth: 3 };
  const saved = { ...entered };
  assert.deepEqual(compareAnnualPaymentTiming(entered, 2400), compareAnnualPaymentTiming(loan, 2400));
  assert.deepEqual(entered, saved);
});

test('zero budget produces no fictitious savings or additional principal', () => {
  const plans = compareAnnualPaymentTiming(loan, 0);
  for (const p of plans) {
    assert.equal(p.interestSaved, 0); assert.equal(p.monthsSaved, 0); assert.equal(p.funding.extraThroughPayoff, 0);
    assert.deepEqual(p.schedule, plans[0].schedule);
  }
});

test('short zero-interest loans cap extras at payoff and exclude payments scheduled after payoff', () => {
  const plans = compareAnnualPaymentTiming({ balance: 100, annualRate: 0, months: 2 }, 1200);
  assert.deepEqual(plans.map(p => [p.schedule.rows.length, p.funding.payments, p.funding.extraThroughPayoff]), [[2, 100, 0], [1, 100, 50], [1, 100, 50], [2, 100, 0]]);
  for (const p of plans) { assert.equal(p.schedule.interest, 0); assert.equal(p.schedule.rows.at(-1)?.balance, 0); }
});

test('statement P&I drives the same underlying loan and rejects a payment that cannot amortize', () => {
  const plans = compareAnnualPaymentTiming({ balance: 287654.32, annualRate: 5.75, months: 600, payment: 1950 }, 2400);
  assert.ok(plans.every(p => p.schedule.monthlyPayment === 1950));
  assert.equal(plans[0].schedule.rows[0].balance, 287082.66);
  assert.equal(plans[2].schedule.rows[0].balance, 284682.66);
  assert.throws(() => compareAnnualPaymentTiming({ ...loan, payment: 100 }, 2400));
});

test('invalid annual budgets fail before a calculation can be applied or shared', () => {
  for (const budget of [-1, .001, 100.123, NaN, Infinity, maxTimingBudget + .01]) assert.throws(() => compareAnnualPaymentTiming(loan, budget));
  assert.equal(compareAnnualPaymentTiming(loan, maxTimingBudget)[1].extras.extraMonthly, 1000000);
});

test('an applied arrangement ignores inactive dates but distinguishes any actual extra cashflow', () => {
  const monthly = compareAnnualPaymentTiming(loan, 2400)[1].extras;
  assert.equal(sameTimingExtras(monthly, { ...monthly, annualStartMonth: 7, lumpMonth: 33 }), true);
  assert.equal(sameTimingExtras(monthly, { ...monthly, lumpSum: 1 }), false);
  const annual = compareAnnualPaymentTiming(loan, 2400)[2].extras;
  assert.equal(sameTimingExtras(annual, { ...annual, annualStartMonth: 12 }), false);
});
