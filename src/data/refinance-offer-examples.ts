import type { RefinanceOffer } from '../lib/refinance-offers';

export const offerExampleLoan = { balance: 350000, annualRate: 6.5, months: 300 };
export const refinanceOfferExamples = {
  points: { annualRate: 5.5, months: 300, charges: 7000, credit: 0, financeFees: false },
  noPoints: { annualRate: 5.75, months: 300, charges: 3500, credit: 0, financeFees: false },
  credit: { annualRate: 6, months: 300, charges: 3500, credit: 3500, financeFees: false },
} satisfies Record<string, RefinanceOffer>;

const fields = (prefix: 'a' | 'b', offer: RefinanceOffer): Record<string, number | boolean> => ({
  [`offer${prefix}Rate`]: offer.annualRate, [`offer${prefix}Years`]: offer.months / 12,
  [`offer${prefix}Charges`]: offer.charges, [`offer${prefix}Credit`]: offer.credit, [`offer${prefix}Financed`]: offer.financeFees,
});
const pair = (holdingYears: number, a: RefinanceOffer, b: RefinanceOffer) => ({
  balance: offerExampleLoan.balance, rate: offerExampleLoan.annualRate, years: offerExampleLoan.months / 12, payment: null,
  newRate: a.annualRate, newYears: a.months / 12, fees: a.charges - a.credit, financeFees: a.financeFees,
  holdYears: holdingYears, budgetOpen: false, offersOpen: true, ...fields('a', a), ...fields('b', b),
});
export const refinanceOfferExampleFields = {
  'offers-points-3': pair(3, refinanceOfferExamples.points, refinanceOfferExamples.noPoints),
  'offers-points-5': pair(5, refinanceOfferExamples.points, refinanceOfferExamples.noPoints),
  'offers-credit-3': pair(3, refinanceOfferExamples.noPoints, refinanceOfferExamples.credit),
};
