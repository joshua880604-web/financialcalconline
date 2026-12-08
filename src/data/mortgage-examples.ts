import { recastExampleInputs } from './recast-examples';
import { monthlyPayment } from '../lib/mortgage';
import { refinanceFeeWorksheet } from './refinance-fee-example';
import { refinanceOfferExampleFields } from './refinance-offer-examples';

export type ExampleInputs = Record<string, number | boolean | null>;

const currentLoan = { balance: 350000, rate: 6.5, years: 25, payment: null };
const extraBase = { ...currentLoan, extra: 0, annual: 0, annualMonth: 12, lump: 0, lumpMonth: 1, budgetOpen: false };
const onePayment = monthlyPayment(currentLoan.balance, currentLoan.rate, currentLoan.years * 12);

export const extraExampleInputs = {
  'monthly-100': { ...extraBase, extra: 100 },
  'monthly-200': { ...extraBase, extra: 200 },
  'monthly-500': { ...extraBase, extra: 500 },
  'spread-2400': { ...extraBase, extra: 200 },
  'annual-2400': { ...extraBase, annual: 2400 },
  'annual-2400-start': { ...extraBase, annual: 2400, annualMonth: 1 },
  'one-yearly-month-1': { ...extraBase, annual: onePayment, annualMonth: 1 },
  'one-yearly-month-12': { ...extraBase, annual: onePayment, annualMonth: 12 },
  'lump-now': { ...extraBase, lump: 10000, lumpMonth: 1 },
  'lump-later': { ...extraBase, lump: 10000, lumpMonth: 12 },
} satisfies Record<string, ExampleInputs>;

const refinanceBase = { ...currentLoan, newRate: 5.5, newYears: 25, fees: 6000, financeFees: false, holdYears: 5, budgetOpen: false };

export const refinanceExampleInputs = {
  'offers-points-3': { ...refinanceBase, ...refinanceOfferExampleFields['offers-points-3'] },
  'offers-points-5': { ...refinanceBase, ...refinanceOfferExampleFields['offers-points-5'] },
  'offers-credit-3': { ...refinanceBase, ...refinanceOfferExampleFields['offers-credit-3'] },
  'longer-term': { ...refinanceBase, years: 10, newRate: 6, newYears: 30 },
  'fees-upfront': { ...refinanceBase },
  'fees-financed': { ...refinanceBase, financeFees: true },
  'quote-costs': { ...refinanceBase, fees: refinanceFeeWorksheet.netCosts },
  'hold-3': { ...refinanceBase, newRate: 6, holdYears: 3 },
  'hold-5': { ...refinanceBase, newRate: 6, holdYears: 5 },
  'hold-10': { ...refinanceBase, newRate: 6, holdYears: 10 },
  'rate-quarter': { ...refinanceBase, newRate: 6.25 },
  'fees-3000': { ...refinanceBase, newRate: 6, fees: 3000, holdYears: 3 },
  'fees-9000': { ...refinanceBase, newRate: 6, fees: 9000, holdYears: 3 },
} satisfies Record<string, ExampleInputs>;

export const mortgageExampleInputs: Record<string, Record<string, ExampleInputs>> = {
  recast: recastExampleInputs,
  extra: extraExampleInputs,
  refinance: refinanceExampleInputs,
};
