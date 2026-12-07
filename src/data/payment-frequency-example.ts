// P&I-only arithmetic illustration, independent of the worked loan examples.
const monthlyPI = 2400;
export const paymentFrequencyExample = {
  monthlyPI,
  rows: [
    { label: 'Once each month', count: 12, amount: monthlyPI, equivalent: 12 },
    { label: 'Twice each month', count: 24, amount: monthlyPI / 2, equivalent: 12 },
    { label: 'Every two weeks, assuming 26 payments', count: 26, amount: monthlyPI / 2, equivalent: 13 },
  ],
};
