import type { ExampleInputs } from '../data/mortgage-examples';
import { amortize, breakEvenMonth, cashFlowBreakEvenMonth, positionAt, refinanceSavings } from './mortgage';

const amount = (input: ExampleInputs, name: string, fallback = 0) => Number(input[name] ?? fallback);
const loanFrom = (input: ExampleInputs) => ({
  balance: amount(input, 'balance'), annualRate: amount(input, 'rate'), months: Math.round(amount(input, 'years') * 12),
  payment: input.payment === null || input.payment === undefined ? undefined : amount(input, 'payment'),
});

export function extraWorkedExample(input: ExampleInputs) {
  const loan = loanFrom(input);
  const current = amortize(loan);
  const plan = amortize({ ...loan, extraMonthly: amount(input, 'extra'), extraYearly: amount(input, 'annual'), annualStartMonth: amount(input, 'annualMonth', 12), lumpSum: amount(input, 'lump'), lumpMonth: amount(input, 'lumpMonth', 1) });
  return { current, plan, interestSaved: Math.round((current.interest - plan.interest) * 100) / 100, monthsSaved: current.rows.length - plan.rows.length };
}

export function refinanceWorkedExample(input: ExampleInputs) {
  const loan = loanFrom(input);
  const current = amortize(loan);
  const fees = amount(input, 'fees');
  const financed = input.financeFees === true;
  const upfront = financed ? 0 : fees;
  const plan = amortize({ balance: loan.balance + (financed ? fees : 0), annualRate: amount(input, 'newRate'), months: Math.round(amount(input, 'newYears') * 12) });
  const holdingMonths = Math.round(amount(input, 'holdYears') * 12);
  const oldPosition = positionAt(current, holdingMonths);
  const newPosition = positionAt(plan, holdingMonths);
  return {
    current, plan, upfront, holdingMonths, oldPosition, newPosition,
    savings: refinanceSavings(current, plan, upfront, holdingMonths),
    costBreakEven: breakEvenMonth(current, plan, upfront), cashBreakEven: cashFlowBreakEvenMonth(current, plan, upfront),
    currentCost: Math.round((oldPosition.paid + oldPosition.balance) * 100) / 100,
    newCost: Math.round((upfront + newPosition.paid + newPosition.balance) * 100) / 100,
  };
}
