import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRefinanceOffers, netTransactionCosts } from '../src/lib/refinance-offers.ts';
import { amortize, positionAt } from '../src/lib/mortgage.ts';

const loan = { balance: 350000, annualRate: 6.5, months: 300 };
const a = { annualRate: 5.5, months: 300, charges: 7000, credit: 0, financeFees: false };
const b = { annualRate: 5.75, months: 300, charges: 3500, credit: 0, financeFees: false };
const creditOffer = { annualRate: 6, months: 300, charges: 3500, credit: 3500, financeFees: false };

test('two-offer costs match independently checked three- and five-year results', () => {
  const three = compareRefinanceOffers(loan, a, b, 36);
  assert.equal(three.a.schedule.monthlyPayment, 2149.31);
  assert.equal(three.b.schedule.monthlyPayment, 2201.87);
  assert.equal(three.current.totalCost, 416552.57);
  assert.equal(three.a.totalCost, 413090.96);
  assert.equal(three.b.totalCost, 412201.25);
  assert.equal(three.savingsAvsB, -889.71);
  const five = compareRefinanceOffers(loan, a, b, 60);
  assert.equal(five.a.totalCost, 448408.70);
  assert.equal(five.b.totalCost, 449232.08);
  assert.equal(five.savingsAvsB, 823.38);
  assert.equal(five.a.savingsVsCurrent, 10352.32);
});

test('A versus B cost and cash-flow break-even are separate from either offer versus current', () => {
  const result = compareRefinanceOffers(loan, a, b, 60);
  assert.equal(result.pairCostBreakEven, 49);
  assert.equal(result.pairCashBreakEven, 67);
  assert.equal(result.a.costBreakEven, 25);
  assert.equal(result.b.costBreakEven, 17);
  const p = (s: typeof result.a.schedule, m: number) => positionAt(s, m);
  const cost = (s: typeof result.a, m: number) => s.upfrontFees + p(s.schedule, m).paid + p(s.schedule, m).balance;
  assert.ok(cost(result.a, 48) > cost(result.b, 48));
  assert.ok(cost(result.a, 49) <= cost(result.b, 49));
  assert.ok(p(result.b.schedule, 66).paid - p(result.a.schedule, 66).paid < 3500);
  assert.ok(p(result.b.schedule, 67).paid - p(result.a.schedule, 67).paid >= 3500);
});

test('every combination of cash-paid and financed fees counts net charges once', () => {
  for (const financeA of [false, true]) for (const financeB of [false, true]) {
    const result = compareRefinanceOffers(loan, { ...a, credit: 1400, financeFees: financeA }, { ...b, credit: 500, financeFees: financeB }, 60);
    for (const [position, net, financed] of [[result.a, 5600, financeA], [result.b, 3000, financeB]] as const) {
      assert.equal(position.netFees, net);
      assert.equal(position.upfrontFees, financed ? 0 : net);
      assert.equal(position.schedule.initialBalance, loan.balance + (financed ? net : 0));
      const check = amortize({ balance: loan.balance + (financed ? net : 0), annualRate: position.id === 'a' ? a.annualRate : b.annualRate, months: 300 });
      const point = positionAt(check, 60);
      assert.equal(position.paymentsMade, point.paid); assert.equal(position.remainingBalance, point.balance);
      assert.ok(Math.abs(position.totalCost - point.paid - point.balance - (financed ? 0 : net)) < 0.001);
    }
  }
});

test('an applicable credit offsets charges without producing cash back or changing principal', () => {
  const result = compareRefinanceOffers(loan, b, creditOffer, 36);
  assert.equal(result.b.netFees, 0); assert.equal(result.b.upfrontFees, 0);
  assert.equal(result.b.schedule.initialBalance, 350000);
  assert.equal(result.b.totalCost, 411315.09);
  assert.equal(result.savingsAvsB, -886.16);
  assert.equal(netTransactionCosts(0.3, 0.1), 0.2);
  assert.throws(() => netTransactionCosts(3500, 3500.01), /exceeds/);
});

test('different new terms and statement P&I retain the same current-loan reference', () => {
  const input = { ...loan, months: 600, payment: 2700 };
  const offer = { ...a, months: 120 };
  const result = compareRefinanceOffers(input, offer, { ...b, months: 360 }, 84);
  assert.equal(result.current.schedule.monthlyPayment, 2700);
  assert.deepEqual(result.current.schedule, amortize(input));
  assert.equal(result.a.schedule.monthlyPayment, amortize({ balance: 350000, annualRate: 5.5, months: 120 }).monthlyPayment);
  assert.equal(result.b.schedule.monthlyPayment, amortize({ balance: 350000, annualRate: 5.75, months: 360 }).monthlyPayment);
  const swap = compareRefinanceOffers(input, { ...b, months: 360 }, offer, 84);
  assert.equal(result.savingsAvsB, -swap.savingsAvsB);
});

test('payments stop after payoff and zero-rate costs consist only of principal and net fees', () => {
  const zero = { balance: 100000, annualRate: 0, months: 120 };
  const offer = { annualRate: 0, months: 240, charges: 3000, credit: 1000, financeFees: false };
  const result = compareRefinanceOffers(zero, offer, { ...offer, months: 360, financeFees: true }, 600);
  assert.equal(result.current.totalCost, 100000);
  assert.equal(result.a.totalCost, 102000); assert.equal(result.b.totalCost, 102000);
  assert.equal(result.a.remainingBalance, 0); assert.equal(result.b.remainingBalance, 0);
  assert.equal(result.a.paymentsMade, 100000); assert.equal(result.b.paymentsMade, 102000);
  assert.equal(result.savingsAvsB, 0);
});

test('identical quotes tie and first break-even does not promise future savings', () => {
  const same = compareRefinanceOffers(loan, a, a, 36);
  assert.equal(same.savingsAvsB, 0); assert.equal(same.pairCostBreakEven, 0); assert.equal(same.pairCashBreakEven, 0);
  const lowerRateLonger = { annualRate: 3, months: 360, charges: 0, credit: 0, financeFees: false };
  const higherRateShorter = { ...lowerRateLonger, annualRate: 5, months: 120 };
  const early = compareRefinanceOffers({ balance: 100000, annualRate: 6, months: 360 }, lowerRateLonger, higherRateShorter, 12);
  const later = compareRefinanceOffers({ balance: 100000, annualRate: 6, months: 360 }, lowerRateLonger, higherRateShorter, 600);
  assert.equal(early.pairCostBreakEven, 0); assert.ok(early.savingsAvsB > 0); assert.ok(later.savingsAvsB < 0);
});

test('a lower upfront fee can cover the first higher payment immediately, with or without a later crossing', () => {
  const result = compareRefinanceOffers(loan, creditOffer, b, 36);
  assert.equal(result.pairCostBreakEven, 0); assert.equal(result.pairCashBreakEven, 0);
  const small = { annualRate: 25, months: 12, charges: 0, credit: 0, financeFees: false };
  const other = { ...small, annualRate: 0, charges: 0.01 };
  const notCovered = compareRefinanceOffers({ balance: 1000, annualRate: 0, months: 12 }, small, other, 12);
  assert.equal(notCovered.pairCostBreakEven, null); assert.equal(notCovered.pairCashBreakEven, null);
});

test('invalid costs, fee choices, holding dates and loan inputs fail explicitly', () => {
  for (const amount of [-1, NaN, Infinity, 0.001, 1e100]) {
    assert.throws(() => netTransactionCosts(amount, 0)); assert.throws(() => netTransactionCosts(7000, amount));
  }
  for (const holding of [0, 601, 1.5, NaN]) assert.throws(() => compareRefinanceOffers(loan, a, b, holding), /holding period/);
  for (const balance of [0, -1, NaN, Infinity, 1.001]) assert.throws(() => compareRefinanceOffers({ ...loan, balance }, a, b, 60), /current-loan balance/);
  assert.throws(() => compareRefinanceOffers(loan, { ...a, financeFees: undefined as unknown as boolean }, b, 60), /paid in cash/);
  assert.throws(() => compareRefinanceOffers(loan, { ...a, annualRate: -1 }, b, 60));
  assert.throws(() => compareRefinanceOffers(loan, { ...a, months: 601 }, b, 60));
  assert.throws(() => compareRefinanceOffers({ ...loan, payment: 1 }, a, b, 60), /reduce the balance/);
});
