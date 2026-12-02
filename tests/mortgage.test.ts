import test from 'node:test';
import assert from 'node:assert/strict';
import { amortize, monthlyPayment, positionAt, refinanceSavings, breakEvenMonth } from '../src/lib/mortgage.ts';

test('standard fixed-rate payment matches the independent annuity formula', () => {
  const rate = 0.065 / 12;
  const expected = Math.round(350000 * rate * Math.pow(1 + rate, 300) / (Math.pow(1 + rate, 300) - 1) * 100) / 100;
  assert.equal(monthlyPayment(350000, 6.5, 300), expected);
});

test('zero-rate loans amortize exactly, including the final rounding adjustment', () => {
  const result = amortize({ balance: 100000, annualRate: 0, months: 360 });
  assert.equal(result.rows.length, 360);
  assert.equal(result.interest, 0);
  assert.equal(result.paid, 100000);
  assert.equal(result.rows.at(-1)?.balance, 0);
});

test('every scheduled payment preserves principal and interest accounting', () => {
  const result = amortize({ balance: 350000, annualRate: 6.5, months: 300 });
  assert.equal(result.rows.length, 300);
  assert.equal(result.rows.at(-1)?.balance, 0);
  const principal = result.rows.reduce((total, row) => total + row.principal, 0);
  assert.ok(Math.abs(principal - 350000) < 0.01);
  assert.ok(Math.abs(result.paid - result.interest - 350000) < 0.01);
});

test('recast lowers the payment, while maintaining the old payment shortens the term', () => {
  const original = monthlyPayment(350000, 6.5, 300);
  const recast = amortize({ balance: 300000, annualRate: 6.5, months: 300 });
  const keep = amortize({ balance: 300000, annualRate: 6.5, months: 300, payment: original });
  assert.ok(recast.monthlyPayment < original);
  assert.equal(recast.rows.length, 300);
  assert.ok(keep.rows.length < recast.rows.length);
  assert.ok(keep.interest < recast.interest);
});

test('monthly and delayed lump-sum payments combine and are capped at payoff', () => {
  const current = amortize({ balance: 100000, annualRate: 6, months: 120 });
  const extra = amortize({ balance: 100000, annualRate: 6, months: 120, extraMonthly: 200, lumpSum: 10000, lumpMonth: 12 });
  assert.ok(extra.rows.length < current.rows.length);
  assert.ok(extra.interest < current.interest);
  assert.ok(extra.rows[11].principal > 10000);
  const paidOff = amortize({ balance: 100000, annualRate: 6, months: 120, lumpSum: 200000 });
  assert.equal(paidOff.rows.length, 1);
  assert.equal(paidOff.paid, 100500);
});

test('refinance fees are counted once, including when added to the new principal', () => {
  const current = amortize({ balance: 100000, annualRate: 6, months: 120 });
  const financed = amortize({ balance: 106000, annualRate: 6, months: 120 });
  const cash = amortize({ balance: 100000, annualRate: 6, months: 120 });
  assert.equal(refinanceSavings(current, financed, 0, 0), -6000);
  assert.equal(refinanceSavings(current, cash, 6000, 60), -6000);
  assert.ok(refinanceSavings(current, financed, 0, 120) < -6000);
  assert.equal(breakEvenMonth(current, financed, 0), null);
});

test('holding-period comparisons include balances and do not assume equal terms', () => {
  const current = amortize({ balance: 350000, annualRate: 6.5, months: 300 });
  const replacement = amortize({ balance: 350000, annualRate: 5.5, months: 360 });
  const month = 60;
  const oldPosition = positionAt(current, month);
  const newPosition = positionAt(replacement, month);
  const expected = oldPosition.paid + oldPosition.balance - newPosition.paid - newPosition.balance - 6000;
  assert.ok(Math.abs(refinanceSavings(current, replacement, 6000, month) - expected) < 0.01);
  assert.deepEqual(positionAt(current, 600), { paid: current.paid, balance: 0 });
});

test('invalid terms and nonamortizing custom payments produce actionable errors', () => {
  assert.throws(() => monthlyPayment(350000, 6, 0));
  assert.throws(() => monthlyPayment(NaN, 6, 300));
  assert.throws(() => amortize({ balance: 350000, annualRate: 6, months: 300, payment: 100 }), /cover interest/);
});

test('supported balance, rate, and term boundaries produce positive amortization', () => {
  for (const balance of [1, 10000, 50000000]) {
    for (const annualRate of [0, 1, 6.5, 25]) {
      for (const months of [1, 12, 300, 600]) {
        const result = amortize({ balance, annualRate, months });
        assert.equal(result.rows.at(-1)?.balance, 0);
        assert.ok(result.rows.length <= months);
        assert.ok(result.rows.every(row => row.principal > 0));
      }
    }
  }
});

test('a fee-free higher-rate refinance never reports immediate cost savings', () => {
  const current = amortize({ balance: 100000, annualRate: 6, months: 120 });
  const replacement = amortize({ balance: 100000, annualRate: 7, months: 120 });
  assert.equal(breakEvenMonth(current, replacement, 0), null);
});
