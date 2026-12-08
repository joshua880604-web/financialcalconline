import { amortize } from './mortgage.ts';
import type { Loan, Schedule } from './mortgage.ts';
import { paymentFunding } from './payment-funding.ts';

export type TimingId = 'current' | 'monthly' | 'year-start' | 'year-end';
export interface TimingExtras {
  extraMonthly: number;
  extraYearly: number;
  annualStartMonth: number;
  lumpSum: number;
  lumpMonth: number;
}
export interface TimingPlan {
  id: TimingId;
  extras: TimingExtras;
  schedule: Schedule;
  funding: ReturnType<typeof paymentFunding>;
  interestSaved: number;
  monthsSaved: number;
}

const cents = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;
export const maxTimingBudget = 12000000;

// Strip any existing extras. Each preview uses the same loan and its own
// annual allowance, rather than adding that allowance to the entered plan.
export function compareAnnualPaymentTiming(loan: Pick<Loan, 'balance' | 'annualRate' | 'months' | 'payment'>, annualBudget: number): TimingPlan[] {
  if (!Number.isFinite(annualBudget) || annualBudget < 0 || annualBudget > maxTimingBudget || cents(annualBudget) !== annualBudget) {
    throw new Error('Enter an annual extra budget from $0 to $12,000,000, with no more than two decimal places.');
  }
  const { balance, annualRate, months, payment } = loan;
  const base = { balance, annualRate, months, payment };
  const annualCents = Math.round(annualBudget * 100);
  const monthlyCents = Math.floor(annualCents / 12);
  const remainder = (annualCents - monthlyCents * 12) / 100;
  const none = { extraMonthly: 0, extraYearly: 0, annualStartMonth: 12, lumpSum: 0, lumpMonth: 1 };
  const current = amortize(base);
  const settings: [TimingId, TimingExtras][] = [
    ['current', none],
    ['monthly', { ...none, extraMonthly: monthlyCents / 100, extraYearly: remainder }],
    ['year-start', { ...none, extraYearly: annualBudget, annualStartMonth: 1 }],
    ['year-end', { ...none, extraYearly: annualBudget }],
  ];
  return settings.map(([id, extras]) => {
    const schedule = id === 'current' ? current : amortize({ ...base, ...extras });
    return { id, extras, schedule, funding: paymentFunding(schedule), interestSaved: cents(current.interest - schedule.interest), monthsSaved: current.rows.length - schedule.rows.length };
  });
}

export function sameTimingExtras(first: TimingExtras, second: TimingExtras): boolean {
  return first.extraMonthly === second.extraMonthly && first.extraYearly === second.extraYearly && first.lumpSum === second.lumpSum
    && (!first.extraYearly || first.annualStartMonth === second.annualStartMonth)
    && (!first.lumpSum || first.lumpMonth === second.lumpMonth);
}
