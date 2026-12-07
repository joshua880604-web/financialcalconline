interface ComparisonColumn {
  name: string;
  url?: string;
}

interface ComparisonRow {
  feature: string;
  values: [string, string, string];
}

interface CalculatorComparison {
  title: string;
  description: string;
  columns: [ComparisonColumn, ComparisonColumn, ComparisonColumn];
  rows: ComparisonRow[];
}

export const calculatorComparisons: Record<'recast' | 'extra' | 'refinance', CalculatorComparison> = {
  recast: {
    title: 'Compare mortgage recast calculators',
    description: 'Choose a starting point based on the loan details you have and the repayment options you want to compare.',
    columns: [
      { name: 'Financial Calc' },
      { name: 'The Truth About Mortgage', url: 'https://www.thetruthaboutmortgage.com/mortgage-recast-calculator/' },
      { name: 'RecastMyMortgage', url: 'https://www.recastmymortgage.com/' },
    ],
    rows: [
      {
        feature: 'Starting loan details',
        values: ['Current balance, rate, remaining term, and optional statement P&I', 'Original loan amount, rate, term, and start date', 'Current balance, rate, and remaining years and months'],
      },
      {
        feature: 'After the lump-sum payment',
        values: ['Compare keeping the payment, recasting, and adding extra after recast', 'Compare recasting with keeping the original payment', 'Recast with an optional extra monthly payment'],
      },
      {
        feature: 'Recast fee',
        values: ['Separate fee input', 'No fee input shown in the reviewed form', 'Separate fee input'],
      },
      {
        feature: 'Results and repayment detail',
        values: ['Three scenarios, monthly schedule, CSV, and a separate same-cash-budget comparison with refinancing', 'Original, recast, and principal-paydown payment and interest comparisons', 'Before-and-after results, amortization schedule, and CSV download'],
      },
    ],
  },
  extra: {
    title: 'Compare extra-payment mortgage calculators',
    description: 'The starting inputs and payment frequencies below help you choose a calculator that matches your repayment plan.',
    columns: [
      { name: 'Financial Calc' },
      { name: 'Calculator.net', url: 'https://www.calculator.net/mortgage-payoff-calculator.html' },
      { name: 'MortgageCalculator.org', url: 'https://www.mortgagecalculator.org/calculators/what-if-i-pay-more-calculator.php' },
    ],
    rows: [
      {
        feature: 'Starting loan details',
        values: ['Current balance and rate, plus remaining term or statement P&I', 'Original loan details, or current balance, rate, and monthly payment', 'Home price, down payment, loan amount, rate, and term'],
      },
      {
        feature: 'Recurring extra payments',
        values: ['Monthly and yearly; choose the first yearly payment month; one- or two-payment yearly presets', 'Monthly and yearly inputs', 'Monthly'],
      },
      {
        feature: 'One-time payment',
        values: ['Choose the amount and future payment month', 'One-time amount; no month selector shown in the reviewed form', 'Initial lump-sum payment'],
      },
      {
        feature: 'Repayment detail',
        values: ['Monthly schedule, CSV, and a minimum monthly-extra calculation for a target payoff period', 'On-page amortization table', 'Optional schedule table'],
      },
    ],
  },
  refinance: {
    title: 'Compare refinance calculators',
    description: 'Check how each tool handles your existing loan, closing costs, and the timeline for a refinancing decision.',
    columns: [
      { name: 'Financial Calc' },
      { name: 'Calculator.net', url: 'https://www.calculator.net/refinance-calculator.html' },
      { name: 'MortgageCalculator.org', url: 'https://www.mortgagecalculator.org/calcs/refinance-breakeven.php' },
    ],
    rows: [
      {
        feature: 'Starting loan details',
        values: ['Current balance and rate, plus remaining term or statement P&I', 'Remaining balance and monthly payment, or original loan details', 'Remaining balance, remaining months, and current rate'],
      },
      {
        feature: 'Closing-cost inputs',
        values: ['Net transaction costs in the main offer; separate charges and lender credit in the A/B comparison', 'Points plus costs and fees', 'Discount points, origination points, and other closing costs'],
      },
      {
        feature: 'Financing closing costs',
        values: ['Switch between paying costs upfront and adding them to the loan', 'No separate cost-financing switch shown in the reviewed form', 'Financing choices for the individual cost categories'],
      },
      {
        feature: 'Holding-period input',
        values: ['Compare the current loan and two offers at the same chosen holding date', 'No holding-period field shown in the reviewed form', 'No holding-period field shown in the reviewed form'],
      },
      {
        feature: 'Refinance options',
        values: ['Rate-and-term refinancing', 'Cash-out amount input included', 'Rate-and-term refinancing'],
      },
    ],
  },
};
