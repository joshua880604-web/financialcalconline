// Shared by the worked examples and their calculator actions.
// These are hypothetical inputs, not borrower records or lender quotes.
const baseInputs = {
  balance: 350000, rate: 6.5, years: 25, payment: null,
  lump: 50000, fees: 300, recastExtra: 0,
  cashBudget: 50000, budgetYears: 5, budgetRate: 5.5, budgetTerm: 25, budgetFees: 6000,
};

export const recastExampleInputs = {
  'lower-payment': { ...baseInputs, budgetOpen: false },
  'keep-paying': { ...baseInputs, recastExtra: 337.61, budgetOpen: false },
  'same-budget': { ...baseInputs, budgetOpen: true },
  'target-2200': { ...baseInputs, lump: 24174.08, budgetOpen: false },
  'target-2000': { ...baseInputs, lump: 53794.62, budgetOpen: false },
  'target-1800': { ...baseInputs, lump: 83415.15, budgetOpen: false },
} satisfies Record<string, Record<string, number | boolean | null>>;

// Inverse-annuity illustrations, rounded upward to cents and checked independently.
// These are formula estimates, not lender minimums or a minimum-cent search.
export const recastPaymentTargets = [
  { id: 'target-2200', targetPayment: 2200 },
  { id: 'target-2000', targetPayment: 2000 },
  { id: 'target-1800', targetPayment: 1800 },
] as const;

export type RecastExampleId = keyof typeof recastExampleInputs;
