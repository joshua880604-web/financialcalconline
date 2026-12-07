import { amortize, breakEvenMonth, cashFlowBreakEvenMonth, positionAt } from './mortgage.ts';
import type { Loan, Schedule } from './mortgage';

export interface RefinanceOffer {
  annualRate: number;
  months: number;
  charges: number;
  credit: number;
  financeFees: boolean;
}

export interface OfferPosition {
  id: 'current' | 'a' | 'b';
  schedule: Schedule;
  netFees: number;
  upfrontFees: number;
  paymentsMade: number;
  remainingBalance: number;
  totalCost: number;
  savingsVsCurrent: number;
  costBreakEven: number | null;
  cashBreakEven: number | null;
}

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function netTransactionCosts(charges: number, credit: number): number {
  if (![charges, credit].every(n => Number.isFinite(n) && n >= 0 && cents(n) === n && Number.isSafeInteger(Math.round(n * 100)))) {
    throw new Error('Enter charges and applicable lender credits as nonnegative dollar amounts with at most two decimal places.');
  }
  if (credit > charges) throw new Error('The lender credit exceeds the entered transaction charges. Confirm its allocation on the quote; this model does not treat the excess as cash back.');
  return cents(charges - credit);
}

export function compareRefinanceOffers(loan: Loan, offerA: RefinanceOffer, offerB: RefinanceOffer, holdingMonths: number) {
  if (!Number.isFinite(loan.balance) || loan.balance <= 0 || cents(loan.balance) !== loan.balance || !Number.isSafeInteger(Math.round(loan.balance * 100))) throw new Error('Enter a positive current-loan balance in whole cents.');
  if (!Number.isInteger(holdingMonths) || holdingMonths < 1 || holdingMonths > 600) throw new Error('Choose a holding period of 1 to 600 months.');
  const current = amortize({ balance: loan.balance, annualRate: loan.annualRate, months: loan.months, payment: loan.payment });
  const reference = positionAt(current, holdingMonths);
  const baselineCost = cents(reference.paid + reference.balance);
  const build = (id: 'a' | 'b', offer: RefinanceOffer): OfferPosition => {
    const netFees = netTransactionCosts(offer.charges, offer.credit);
    if (typeof offer.financeFees !== 'boolean') throw new Error('Choose whether the net transaction costs are paid in cash or added to the new loan.');
    const upfrontFees = offer.financeFees ? 0 : netFees;
    const schedule = amortize({ balance: cents(loan.balance + (offer.financeFees ? netFees : 0)), annualRate: offer.annualRate, months: offer.months });
    const p = positionAt(schedule, holdingMonths);
    const totalCost = cents(upfrontFees + p.paid + p.balance);
    return { id, schedule, netFees, upfrontFees, paymentsMade: p.paid, remainingBalance: p.balance, totalCost, savingsVsCurrent: cents(baselineCost - totalCost), costBreakEven: breakEvenMonth(current, schedule, upfrontFees), cashBreakEven: cashFlowBreakEvenMonth(current, schedule, upfrontFees) };
  };
  const a = build('a', offerA);
  const b = build('b', offerB);
  const upfrontDifference = cents(a.upfrontFees - b.upfrontFees);
  // A lower upfront cost can already cover a higher first payment at month zero.
  const firstPaymentDifference = cents(positionAt(b.schedule, 1).paid - positionAt(a.schedule, 1).paid);
  const pairCashBreakEven = upfrontDifference < 0 && firstPaymentDifference >= upfrontDifference ? 0 : cashFlowBreakEvenMonth(b.schedule, a.schedule, upfrontDifference);
  const currentPosition: OfferPosition = { id: 'current', schedule: current, netFees: 0, upfrontFees: 0, paymentsMade: reference.paid, remainingBalance: reference.balance, totalCost: baselineCost, savingsVsCurrent: 0, costBreakEven: null, cashBreakEven: null };
  return {
    current: currentPosition, a, b, holdingMonths,
    // Positive means A costs less than B at this date, including remaining debt.
    savingsAvsB: cents(b.totalCost - a.totalCost),
    pairCostBreakEven: breakEvenMonth(b.schedule, a.schedule, upfrontDifference), pairCashBreakEven,
  };
}

export type OfferComparison = ReturnType<typeof compareRefinanceOffers>;

// Reuse the exact schedules and fee treatment from the selected-date comparison.
// The selected date is retained alongside fixed checkpoints, including custom months.
export function refinanceOfferTimeline(comparison: OfferComparison, checkpoints: number[] = [12, 36, 60, 120]) {
  const periods = [...new Set([...checkpoints, comparison.holdingMonths])].sort((a, b) => a - b);
  if (periods.some(month => !Number.isInteger(month) || month < 1 || month > 600)) {
    throw new Error('Choose timeline checkpoints of 1 to 600 whole months.');
  }
  return periods.map(months => {
    const costs = [comparison.current, comparison.a, comparison.b].map(option => {
      const position = positionAt(option.schedule, months);
      return { id: option.id, totalCost: cents(option.upfrontFees + position.paid + position.balance) };
    });
    const lowest = Math.min(...costs.map(option => option.totalCost));
    return { months, costs, lowestCostIds: costs.filter(option => option.totalCost === lowest).map(option => option.id) };
  });
}
