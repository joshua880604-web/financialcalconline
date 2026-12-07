import test from 'node:test';
import assert from 'node:assert/strict';
import { amortize, monthlyPayment, positionAt, refinanceSavings, breakEvenMonth, cashFlowBreakEvenMonth, compareCashBudget, minimumExtraMonthly, minimumRecastPrincipal } from '../src/lib/mortgage.ts';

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

test('yearly extras start in the selected month and repeat every twelve months', () => {
  const result = amortize({ balance: 60000, annualRate: 0, months: 60, extraYearly: 2000, annualStartMonth: 2 });
  assert.equal(result.rows[0].payment, 1000);
  assert.equal(result.rows[1].payment, 3000);
  assert.equal(result.rows[12].payment, 1000);
  assert.equal(result.rows[13].payment, 3000);
  assert.equal(result.rows[25].payment, 3000);
  assert.equal(result.paid, 60000);
  const delayed = amortize({ balance: 60000, annualRate: 6, months: 60, extraYearly: 2000, annualStartMonth: 25 });
  assert.equal(delayed.rows[12].payment, delayed.monthlyPayment);
  assert.equal(delayed.rows[24].payment, 3159.97);
});

test('monthly, yearly, and one-time payments combine once in the same month', () => {
  const loan = { balance: 60000, annualRate: 6, months: 60, extraMonthly: 100, extraYearly: 2000, annualStartMonth: 12, lumpSum: 5000, lumpMonth: 12 };
  const result = amortize(loan);
  assert.equal(result.rows[10].payment, result.monthlyPayment + 100);
  assert.equal(result.rows[11].payment, result.monthlyPayment + 7100);
  assert.equal(result.rows[23].payment, 3259.97);
  assert.ok(Math.abs(result.paid - result.interest - loan.balance) < 0.01);
});

test('oversized yearly payments stop at payoff and invalid recurring inputs fail', () => {
  const result = amortize({ balance: 1000, annualRate: 6, months: 12, extraYearly: 100000, annualStartMonth: 1 });
  assert.equal(result.rows.length, 1);
  assert.equal(result.paid, 1005);
  for (const annualStartMonth of [0, 601, 1.5, NaN]) {
    assert.throws(() => amortize({ balance: 1000, annualRate: 6, months: 12, annualStartMonth }), /payment months/);
  }
  assert.throws(() => amortize({ balance: 1000, annualRate: 6, months: 12, extraYearly: -1 }), /nonnegative/);
});

test('statement payments drive payoff and match the computed schedule when equal', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300 };
  const current = amortize(loan);
  assert.deepEqual(amortize({ ...loan, payment: current.monthlyPayment }), current);
  const faster = amortize({ ...loan, payment: 2600 });
  assert.ok(faster.rows.length < current.rows.length);
  const lower = amortize({ ...loan, payment: 2300 });
  assert.ok(lower.rows.length > current.rows.length);
  assert.throws(() => amortize({ ...loan, payment: 1900 }), /more than 50 years/);
});

test('cash-flow break-even uses actual cumulative payments when a loan ends early', () => {
  const current = amortize({ balance: 1000, annualRate: 0, months: 1 });
  const replacement = amortize({ balance: 1000, annualRate: 0, months: 36 });
  // Dividing $1,000 by the initial payment reduction incorrectly predicts month 2.
  assert.equal(Math.ceil(1000 / (current.monthlyPayment - replacement.monthlyPayment)), 2);
  assert.equal(cashFlowBreakEvenMonth(current, replacement, 1000), null);
  assert.equal(cashFlowBreakEvenMonth(current, replacement, 0), 0);
});

const budgetInput = {
  loan: { balance: 350000, annualRate: 6.5, months: 300 }, cashBudget: 50000, holdingMonths: 60,
  recastFee: 300, refinanceRate: 5.5, refinanceMonths: 300, refinanceFee: 6000,
};

test('all repayment alternatives spend the same cash and deduct fees from principal', () => {
  const options = compareCashBudget(budgetInput);
  assert.deepEqual(options.map(option => option.upfrontCash), [0, 50000, 50000, 50000]);
  assert.deepEqual(options.map(option => option.upfrontPrincipal), [0, 50000, 49700, 44000]);
  assert.deepEqual(options.map(option => option.upfrontFees), [0, 0, 300, 6000]);
  assert.equal(options[1].regularPayment, monthlyPayment(350000, 6.5, 300));
  assert.equal(options[2].regularPayment, monthlyPayment(300300, 6.5, 300));
  assert.equal(options[3].regularPayment, monthlyPayment(306000, 5.5, 300));
});

test('budget results include payments and remaining debt on the same date', () => {
  const options = compareCashBudget(budgetInput);
  const schedules = [
    amortize(budgetInput.loan),
    amortize({ balance: 300000, annualRate: 6.5, months: 300, payment: monthlyPayment(350000, 6.5, 300) }),
    amortize({ balance: 300300, annualRate: 6.5, months: 300 }),
    amortize({ balance: 306000, annualRate: 5.5, months: 300 }),
  ];
  const baselineCost = options[0].totalCost;
  options.forEach((option, index) => {
    const expected = positionAt(schedules[index], 60);
    assert.equal(option.paymentsMade, expected.paid);
    assert.equal(option.remainingBalance, expected.balance);
    assert.ok(Math.abs(option.totalCost - option.upfrontCash - expected.paid - expected.balance) < 0.01);
    assert.ok(Math.abs(option.savings - baselineCost + option.totalCost) < 0.01);
  });
});

test('zero-rate budget comparison counts neither retained cash nor fees twice', () => {
  const options = compareCashBudget({ ...budgetInput, loan: { balance: 100000, annualRate: 0, months: 120 }, cashBudget: 20000, recastFee: 300, refinanceRate: 0, refinanceMonths: 240, refinanceFee: 6000 });
  assert.deepEqual(options.map(option => option.totalCost), [100000, 100000, 100300, 106000]);
  assert.deepEqual(options.map(option => option.savings), [0, 0, -300, -6000]);
});

test('post-recast extras and custom current payments are reflected in budget results', () => {
  const options = compareCashBudget({ ...budgetInput, loan: { ...budgetInput.loan, payment: 2700 }, recastExtraMonthly: 400 });
  const ordinary = compareCashBudget({ ...budgetInput, loan: { ...budgetInput.loan, payment: 2700 } });
  assert.equal(options[0].regularPayment, 2700);
  assert.equal(options[1].regularPayment, 2700);
  assert.equal(options[2].regularPayment, ordinary[2].regularPayment + 400);
  assert.ok(options[2].remainingBalance < ordinary[2].remainingBalance);
  assert.ok(options[2].savings > ordinary[2].savings);
});

test('budget comparison stops loan payments after payoff even with a longer horizon', () => {
  const options = compareCashBudget({ ...budgetInput, holdingMonths: 600 });
  assert.ok(options.every(option => option.remainingBalance === 0));
  const expected = amortize({ balance: 306000, annualRate: 5.5, months: 300 });
  assert.equal(options[3].paymentsMade, expected.paid);
});

test('budget inputs reject insufficient cash, full payoffs, and invalid horizons', () => {
  assert.throws(() => compareCashBudget({ ...budgetInput, cashBudget: 500 }), /cover both/);
  assert.throws(() => compareCashBudget({ ...budgetInput, cashBudget: 350000 }), /smaller than/);
  assert.throws(() => compareCashBudget({ ...budgetInput, holdingMonths: 0 }), /holding period/);
  assert.throws(() => compareCashBudget({ ...budgetInput, holdingMonths: 60.5 }), /holding period/);
  assert.throws(() => compareCashBudget({ ...budgetInput, recastFee: -100 }), /nonnegative/);
  assert.throws(() => compareCashBudget({ ...budgetInput, recastFee: -0.001 }), /nonnegative/);
  assert.throws(() => compareCashBudget({ ...budgetInput, cashBudget: NaN }), /nonnegative/);
});

test('target payoff finds the minimum cent that repays by the target month', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300 };
  const goal = minimumExtraMonthly(loan, 120);
  assert.ok(goal.extraMonthly > 0);
  assert.equal(goal.schedule.rows.length, 120);
  assert.ok(amortize({ ...loan, extraMonthly: goal.extraMonthly - 0.01 }).rows.length > 120);
});

test('target payoff retains monthly statement payments and supports a month-specific target', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 600, payment: 2500 };
  const goal = minimumExtraMonthly(loan, 126);
  assert.equal(goal.schedule.monthlyPayment, 2500);
  assert.equal(goal.schedule.rows.length, 126);
  assert.ok(amortize({ ...loan, extraMonthly: goal.extraMonthly - 0.01 }).rows.length > 126);
});

test('target payoff retains recurring annual and delayed one-time payments', () => {
  const plain = { balance: 350000, annualRate: 6.5, months: 300 };
  const loan = { ...plain, extraYearly: 5000, annualStartMonth: 12, lumpSum: 10000, lumpMonth: 6 };
  const goal = minimumExtraMonthly(loan, 120);
  assert.ok(goal.extraMonthly < minimumExtraMonthly(plain, 120).extraMonthly);
  assert.equal(goal.schedule.rows.length, 120);
  assert.ok(amortize({ ...loan, extraMonthly: goal.extraMonthly - 0.01 }).rows.length > 120);
  assert.equal(goal.schedule.rows[5].payment, Math.round((goal.schedule.monthlyPayment + goal.extraMonthly + 10000) * 100) / 100);
});

test('extras scheduled after a payoff target do not fund an earlier goal', () => {
  const plain = { balance: 350000, annualRate: 6.5, months: 300 };
  const later = { ...plain, extraYearly: 50000, annualStartMonth: 121, lumpSum: 100000, lumpMonth: 121 };
  assert.equal(minimumExtraMonthly(later, 120).extraMonthly, minimumExtraMonthly(plain, 120).extraMonthly);
});

test('zero monthly extra is returned if existing yearly and one-time plans already meet the goal', () => {
  const loan = { balance: 100000, annualRate: 6, months: 120, lumpSum: 50000, lumpMonth: 1 };
  const goal = minimumExtraMonthly(loan, 120);
  assert.equal(goal.extraMonthly, 0);
  assert.deepEqual(goal.schedule, amortize(loan));
  assert.ok(goal.schedule.rows.length < 120);
});

test('a target at or after the current payoff does not lower the contractual payment', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300 };
  for (const target of [300, 360, 600]) {
    const goal = minimumExtraMonthly(loan, target);
    assert.equal(goal.extraMonthly, 0);
    assert.equal(goal.schedule.monthlyPayment, monthlyPayment(350000, 6.5, 300));
  }
});

test('zero-interest and one-month goals preserve accounting and cap the final payment', () => {
  const loan = { balance: 1000, annualRate: 0, months: 12 };
  const goal = minimumExtraMonthly(loan, 3);
  assert.equal(goal.extraMonthly, 250.01);
  assert.equal(goal.schedule.rows.length, 3);
  assert.equal(goal.schedule.paid, 1000);
  const one = minimumExtraMonthly({ balance: 100000, annualRate: 6, months: 120 }, 1);
  assert.equal(one.schedule.rows.length, 1);
  assert.equal(one.schedule.paid, 100500);
});

test('target payoff rejects invalid targets and reports an insufficient extra-payment limit', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300 };
  for (const target of [0, 601, 1.5, NaN, Infinity]) assert.throws(() => minimumExtraMonthly(loan, target), /payoff target/);
  for (const limit of [-1, NaN, Infinity]) assert.throws(() => minimumExtraMonthly(loan, 120, limit), /monthly-extra limit/);
  assert.throws(() => minimumExtraMonthly(loan, 120, 100), /Choose a longer period/);
  assert.equal(minimumExtraMonthly(loan, 300, 0).extraMonthly, 0);
});

test('target payoff supports small balances and the maximum input balance', () => {
  for (const loan of [{ balance: 1, annualRate: 0, months: 600 }, { balance: 50000000, annualRate: 25, months: 600 }]) {
    const goal = minimumExtraMonthly(loan, 60);
    assert.ok(goal.schedule.rows.length <= 60);
    assert.equal(goal.schedule.rows.at(-1)?.balance, 0);
    if (goal.extraMonthly > 0) assert.ok(amortize({ ...loan, extraMonthly: goal.extraMonthly - 0.01 }).rows.length > 60);
  }
});

test('recast target meets the rounded required payment and one cent less fails', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300 };
  for (const target of [2200, 2000, 1800, 0.01]) {
    const result = minimumRecastPrincipal(loan, target);
    assert.ok(result.monthlyPayment <= target);
    assert.equal(result.monthlyPayment, monthlyPayment(loan.balance - result.principalPayment, loan.annualRate, loan.months));
    assert.ok(monthlyPayment(loan.balance - (result.principalPayment - 0.01), loan.annualRate, loan.months) > target);
    assert.ok(result.remainingBalance > 0);
  }
  // Independently inverted rounded-payment threshold gives the same whole cents.
  const r = 0.065 / 12;
  const thresholdBalance = (2000 + 0.005) * (1 - Math.pow(1 + r, -300)) / r;
  const independentPrincipal = Math.ceil((loan.balance - thresholdBalance) * 100) / 100;
  assert.equal(minimumRecastPrincipal(loan, 2000).principalPayment, independentPrincipal);
  assert.equal(independentPrincipal, 53793.88);
});

test('recast target returns zero when the current modeled required payment meets it', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300 };
  for (const target of [2363.23, 2500]) {
    assert.deepEqual(minimumRecastPrincipal(loan, target), { principalPayment: 0, remainingBalance: 350000, monthlyPayment: 2363.23 });
  }
});

test('recast target uses the contractual term even when a statement payment is present', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300, payment: 2700 };
  assert.deepEqual(minimumRecastPrincipal(loan, 2000), minimumRecastPrincipal({ ...loan, payment: 2400 }, 2000));
});

test('zero-rate recast targets retain positive debt and rounded-payment accounting', () => {
  const loan = { balance: 1000, annualRate: 0, months: 100 };
  const target = minimumRecastPrincipal(loan, 5);
  assert.equal(target.principalPayment, 499.51);
  assert.equal(target.monthlyPayment, 5);
  assert.equal(monthlyPayment(loan.balance - (target.principalPayment - 0.01), 0, 100), 5.01);
  const schedule = amortize({ ...loan, balance: target.remainingBalance });
  assert.equal(schedule.rows.at(-1)?.balance, 0);
  assert.equal(schedule.interest, 0);
  assert.equal(schedule.paid, 500.49);
});

test('recast target agrees with exhaustive cent enumeration at small balances', () => {
  for (const rate of [0, 6.5, 25]) for (const months of [1, 12, 600]) for (const target of [0.01, 0.02, 0.05, 0.5]) {
    const loan = { balance: 1, annualRate: rate, months };
    const expected = Array.from({ length: 100 }, (_, cents) => cents).find(principal => monthlyPayment(1 - principal / 100, rate, months) <= target)!;
    assert.equal(minimumRecastPrincipal(loan, target).principalPayment, expected / 100);
  }
});

test('recast target handles maximum input balance, fractional years and nearly full payoff', () => {
  for (const loan of [{ balance: 50000000, annualRate: 25, months: 600 }, { balance: 287654.32, annualRate: 5.75, months: 234 }, { balance: 1, annualRate: 25, months: 1 }]) {
    for (const target of [0.01, 1200]) {
      const result = minimumRecastPrincipal(loan, target);
      assert.ok(result.monthlyPayment <= target);
      assert.ok(result.principalPayment < loan.balance && result.remainingBalance > 0);
      if (result.principalPayment > 0) {
        const oneCentLess = (Math.round(result.principalPayment * 100) - 1) / 100;
        assert.ok(monthlyPayment(loan.balance - oneCentLess, loan.annualRate, loan.months) > target);
      }
    }
  }
});

test('recast target rejects invalid payments, balances, rates and terms', () => {
  const loan = { balance: 350000, annualRate: 6.5, months: 300 };
  for (const target of [0, -1, 0.001, 2000.001, NaN, Infinity]) assert.throws(() => minimumRecastPrincipal(loan, target), /target principal-and-interest/);
  for (const balance of [0, -1, 1.001, NaN, Infinity, 1e15]) assert.throws(() => minimumRecastPrincipal({ ...loan, balance }, 2000));
  for (const months of [0, 601, 1.5, NaN]) assert.throws(() => minimumRecastPrincipal({ ...loan, months }, 2000));
  for (const annualRate of [-1, NaN, Infinity]) assert.throws(() => minimumRecastPrincipal({ ...loan, annualRate }, 2000));
});
