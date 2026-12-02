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
} satisfies Record<string, Record<string, number | boolean | null>>;

export type RecastExampleId = keyof typeof recastExampleInputs;
