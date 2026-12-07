export interface Loan {
  balance: number;
  annualRate: number;
  months: number;
  payment?: number;
  extraMonthly?: number;
  extraYearly?: number;
  annualStartMonth?: number;
  lumpSum?: number;
  lumpMonth?: number;
}

export interface PaymentRow {
  month: number;
  payment: number;
  principal: number;
  extraPrincipal: number;
  interest: number;
  balance: number;
  paid: number;
}

export interface Schedule {
  initialBalance: number;
  monthlyPayment: number;
  rows: PaymentRow[];
  interest: number;
  paid: number;
}

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export function monthlyPayment(balance: number, annualRate: number, months: number): number {
  if (!Number.isFinite(balance) || balance < 0 || !Number.isFinite(annualRate) || annualRate < 0 || !Number.isInteger(months) || months < 1 || months > 600) {
    throw new Error('Enter a valid balance, interest rate, and a remaining term of 1 to 600 months.');
  }
  if (balance === 0) return 0;
  if (annualRate === 0) return Math.max(0.01, cents(balance / months));
  const rate = annualRate / 1200;
  const payment = cents(balance * rate / -Math.expm1(-months * Math.log1p(rate)));
  // Cent rounding must still reduce principal at small balances or long terms.
  return Math.max(cents(cents(balance * rate) + 0.01), payment);
}

export interface RecastPaymentTarget {
  principalPayment: number;
  remainingBalance: number;
  monthlyPayment: number;
}

// Search whole-cent principal reductions using the same rounded payment as the
// main recast calculator. Keep a positive balance: a full payoff is not a recast.
export function minimumRecastPrincipal(loan: Pick<Loan, 'balance' | 'annualRate' | 'months'>, targetPayment: number): RecastPaymentTarget {
  const currentPayment = monthlyPayment(loan.balance, loan.annualRate, loan.months);
  if (loan.balance <= 0 || cents(loan.balance) !== loan.balance || !Number.isSafeInteger(Math.round(loan.balance * 100))) {
    throw new Error('Enter a positive loan balance in whole cents within the supported range.');
  }
  if (!Number.isFinite(targetPayment) || targetPayment < 0.01 || cents(targetPayment) !== targetPayment) {
    throw new Error('Enter a target principal-and-interest payment of at least $0.01, in whole cents.');
  }
  if (currentPayment <= targetPayment) return { principalPayment: 0, remainingBalance: loan.balance, monthlyPayment: currentPayment };
  const paymentFor = (principalCents: number) => monthlyPayment(loan.balance - principalCents / 100, loan.annualRate, loan.months);
  let lower = 0;
  let upper = Math.round(loan.balance * 100) - 1;
  while (lower < upper) {
    const middle = Math.floor((lower + upper) / 2);
    if (paymentFor(middle) <= targetPayment) upper = middle;
    else lower = middle + 1;
  }
  return { principalPayment: lower / 100, remainingBalance: cents(loan.balance - lower / 100), monthlyPayment: paymentFor(lower) };
}

export function amortize(loan: Loan): Schedule {
  const standardPayment = monthlyPayment(loan.balance, loan.annualRate, loan.months);
  const scheduledPayment = loan.payment ?? standardPayment;
  const extra = loan.extraMonthly ?? 0;
  const yearly = loan.extraYearly ?? 0;
  const annualStart = loan.annualStartMonth ?? 12;
  const lump = loan.lumpSum ?? 0;
  const lumpMonth = loan.lumpMonth ?? 1;
  if (![scheduledPayment, extra, yearly, lump].every(Number.isFinite) || scheduledPayment < 0 || extra < 0 || yearly < 0 || lump < 0) {
    throw new Error('Payment amounts must be finite, nonnegative numbers.');
  }
  if (![lumpMonth, annualStart].every(month => Number.isInteger(month) && month >= 1 && month <= 600)) {
    throw new Error('Choose payment months between 1 and 600.');
  }
  const rows: PaymentRow[] = [];
  let balance = cents(loan.balance);
  let paid = 0;
  let totalInterest = 0;
  for (let month = 1; balance > 0 && month <= 600; month++) {
    const interest = cents(balance * loan.annualRate / 1200);
    const additional = month === lumpMonth ? lump : 0;
    const annualPayment = month >= annualStart && (month - annualStart) % 12 === 0 ? yearly : 0;
    let payment = Math.min(cents(scheduledPayment + extra + additional + annualPayment), cents(balance + interest));
    // Close tiny residuals caused by rounding the regular payment to cents.
    if (month === loan.months && scheduledPayment === standardPayment) {
      payment = cents(balance + interest);
    }
    if (payment <= interest && balance > 0) {
      throw new Error('The monthly principal-and-interest payment must cover interest and reduce the balance.');
    }
    const principal = cents(payment - interest);
    // Trace only extra principal used in this payment. Do not count unused
    // planned extras, interest funded by extras, or a final rounding adjustment.
    const extraPrincipal = Math.min(cents(extra + additional + annualPayment), principal, Math.max(0, cents(payment - Math.max(scheduledPayment, interest))));
    balance = Math.max(0, cents(balance - principal));
    paid = cents(paid + payment);
    totalInterest = cents(totalInterest + interest);
    rows.push({ month, payment, principal, extraPrincipal, interest, balance, paid });
  }
  if (balance > 0) throw new Error('This payment would take more than 50 years to repay the loan. Increase the payment.');
  return { initialBalance: loan.balance, monthlyPayment: scheduledPayment, rows, interest: totalInterest, paid };
}

export interface PayoffGoal {
  extraMonthly: number;
  schedule: Schedule;
}

// Find the smallest whole-cent monthly extra that meets the target, retaining
// the loan's yearly and one-time extras and the same monthly rounding rules.
export function minimumExtraMonthly(loan: Omit<Loan, 'extraMonthly'>, targetMonths: number, maxExtraMonthly = 1000000): PayoffGoal {
  if (!Number.isInteger(targetMonths) || targetMonths < 1 || targetMonths > 600) {
    throw new Error('Choose a payoff target between 1 and 600 whole months.');
  }
  if (!Number.isFinite(maxExtraMonthly) || maxExtraMonthly < 0 || !Number.isSafeInteger(Math.floor(maxExtraMonthly * 100))) {
    throw new Error('Use a finite, nonnegative monthly-extra limit.');
  }
  const withoutMonthlyExtra = amortize({ ...loan, extraMonthly: 0 });
  if (withoutMonthlyExtra.rows.length <= targetMonths) return { extraMonthly: 0, schedule: withoutMonthlyExtra };

  const scheduleFor = (extraCents: number) => amortize({ ...loan, extraMonthly: extraCents / 100 });
  let lower = 0;
  let upper = Math.min(Math.ceil(loan.balance * 100), Math.floor(maxExtraMonthly * 100));
  if (scheduleFor(upper).rows.length > targetMonths) {
    throw new Error('This target needs more than the supported monthly extra. Choose a longer period or adjust your one-time or yearly payments.');
  }
  while (lower < upper) {
    const middle = Math.floor((lower + upper) / 2);
    if (scheduleFor(middle).rows.length <= targetMonths) upper = middle;
    else lower = middle + 1;
  }
  return { extraMonthly: lower / 100, schedule: scheduleFor(lower) };
}

export function positionAt(schedule: Schedule, month: number): { paid: number; balance: number } {
  if (month <= 0) return { paid: 0, balance: schedule.initialBalance };
  const row = schedule.rows[Math.min(month, schedule.rows.length) - 1];
  return row ? { paid: row.paid, balance: row.balance } : { paid: 0, balance: 0 };
}

export function refinanceSavings(current: Schedule, replacement: Schedule, upfrontFees: number, month: number): number {
  const oldPosition = positionAt(current, month);
  const newPosition = positionAt(replacement, month);
  return cents(oldPosition.paid + oldPosition.balance - newPosition.paid - newPosition.balance - upfrontFees);
}

export function breakEvenMonth(current: Schedule, replacement: Schedule, upfrontFees: number): number | null {
  const horizon = Math.max(current.rows.length, replacement.rows.length);
  if (refinanceSavings(current, replacement, upfrontFees, 0) >= 0 && refinanceSavings(current, replacement, upfrontFees, 1) >= 0) return 0;
  for (let month = 1; month <= horizon; month++) {
    if (refinanceSavings(current, replacement, upfrontFees, month) >= 0) return month;
  }
  return null;
}

export function cashFlowBreakEvenMonth(current: Schedule, replacement: Schedule, upfrontFees: number): number | null {
  if (upfrontFees === 0 && positionAt(current, 1).paid >= positionAt(replacement, 1).paid) return 0;
  const horizon = Math.max(current.rows.length, replacement.rows.length);
  for (let month = 1; month <= horizon; month++) {
    if (cents(positionAt(current, month).paid - positionAt(replacement, month).paid) >= upfrontFees) return month;
  }
  return null;
}

export interface CashBudgetInput {
  loan: Loan;
  cashBudget: number;
  holdingMonths: number;
  recastFee: number;
  recastExtraMonthly?: number;
  refinanceRate: number;
  refinanceMonths: number;
  refinanceFee: number;
}

export interface CashBudgetScenario {
  id: 'current' | 'principal' | 'recast' | 'refinance';
  upfrontPrincipal: number;
  upfrontFees: number;
  upfrontCash: number;
  regularPayment: number;
  paymentsMade: number;
  remainingBalance: number;
  totalCost: number;
  savings: number;
}

export function compareCashBudget(input: CashBudgetInput): CashBudgetScenario[] {
  const { loan, holdingMonths, refinanceMonths, refinanceRate } = input;
  const cashBudget = cents(input.cashBudget);
  const recastFee = cents(input.recastFee);
  const refinanceFee = cents(input.refinanceFee);
  const recastExtra = input.recastExtraMonthly ?? 0;
  if (![input.cashBudget, input.recastFee, input.refinanceFee, recastExtra].every(amount => Number.isFinite(amount) && amount >= 0)) {
    throw new Error('Use nonnegative cash-budget, fee, and extra-payment amounts.');
  }
  if (cashBudget >= loan.balance) throw new Error('Use a cash budget smaller than the loan balance to compare all three repayment options.');
  if (cashBudget < Math.max(recastFee, refinanceFee)) throw new Error('The cash budget must cover both the recast fee and the refinance fee. Increase the budget or adjust the fees.');
  if (!Number.isInteger(holdingMonths) || holdingMonths < 1 || holdingMonths > 600) throw new Error('Choose a holding period of 1 to 600 months.');

  const current = amortize({ balance: loan.balance, annualRate: loan.annualRate, months: loan.months, payment: loan.payment });
  const baseline = positionAt(current, holdingMonths);
  const baselineCost = cents(baseline.paid + baseline.balance);
  const options: { id: CashBudgetScenario['id']; principal: number; fees: number; extra: number; schedule: Schedule }[] = [
    { id: 'current', principal: 0, fees: 0, extra: 0, schedule: current },
    { id: 'principal', principal: cashBudget, fees: 0, extra: 0, schedule: amortize({ balance: cents(loan.balance - cashBudget), annualRate: loan.annualRate, months: loan.months, payment: current.monthlyPayment }) },
    { id: 'recast', principal: cents(cashBudget - recastFee), fees: recastFee, extra: recastExtra, schedule: amortize({ balance: cents(loan.balance - cashBudget + recastFee), annualRate: loan.annualRate, months: loan.months, extraMonthly: recastExtra }) },
    { id: 'refinance', principal: cents(cashBudget - refinanceFee), fees: refinanceFee, extra: 0, schedule: amortize({ balance: cents(loan.balance - cashBudget + refinanceFee), annualRate: refinanceRate, months: refinanceMonths }) },
  ];
  return options.map(option => {
    const position = positionAt(option.schedule, holdingMonths);
    const upfrontCash = cents(option.principal + option.fees);
    const totalCost = cents(upfrontCash + position.paid + position.balance);
    return {
      id: option.id,
      upfrontPrincipal: option.principal,
      upfrontFees: option.fees,
      upfrontCash,
      regularPayment: cents(option.schedule.monthlyPayment + option.extra),
      paymentsMade: position.paid,
      remainingBalance: position.balance,
      totalCost,
      savings: cents(baselineCost - totalCost),
    };
  });
}
