export interface Loan {
  balance: number;
  annualRate: number;
  months: number;
  payment?: number;
  extraMonthly?: number;
  lumpSum?: number;
  lumpMonth?: number;
}

export interface PaymentRow {
  month: number;
  payment: number;
  principal: number;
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

export function amortize(loan: Loan): Schedule {
  const scheduledPayment = loan.payment ?? monthlyPayment(loan.balance, loan.annualRate, loan.months);
  const extra = loan.extraMonthly ?? 0;
  const lump = loan.lumpSum ?? 0;
  const lumpMonth = loan.lumpMonth ?? 1;
  monthlyPayment(loan.balance, loan.annualRate, loan.months);
  if (![scheduledPayment, extra, lump].every(Number.isFinite) || scheduledPayment < 0 || extra < 0 || lump < 0 || !Number.isInteger(lumpMonth) || lumpMonth < 1 || lumpMonth > 600) {
    throw new Error('Use positive payments and a lump-sum month between 1 and 600.');
  }
  const rows: PaymentRow[] = [];
  let balance = cents(loan.balance);
  let paid = 0;
  let totalInterest = 0;
  for (let month = 1; balance > 0 && month <= 601; month++) {
    const interest = cents(balance * loan.annualRate / 1200);
    const additional = month === lumpMonth ? lump : 0;
    let payment = Math.min(cents(scheduledPayment + extra + additional), cents(balance + interest));
    // Close tiny residuals caused by rounding the regular payment to cents.
    if (month === loan.months && loan.payment === undefined) {
      payment = cents(balance + interest);
    }
    if (payment <= interest && balance > 0) {
      throw new Error('The monthly principal-and-interest payment must cover interest and reduce the balance.');
    }
    const principal = cents(payment - interest);
    balance = Math.max(0, cents(balance - principal));
    paid = cents(paid + payment);
    totalInterest = cents(totalInterest + interest);
    rows.push({ month, payment, principal, interest, balance, paid });
  }
  if (balance > 0) throw new Error('This payment would take more than 50 years to repay the loan. Increase the payment.');
  return { initialBalance: loan.balance, monthlyPayment: scheduledPayment, rows, interest: totalInterest, paid };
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
