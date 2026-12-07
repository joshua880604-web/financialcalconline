export interface MortgageSource {
  id: string;
  name: string;
  title: string;
  url: string;
  scope: string;
  checkedOn: string;
}

// Record an actual source check here. Content edits must not advance these dates.
export const mortgageSources: Record<'fannie' | 'chase' | 'payment' | 'rate' | 'penalty' | 'estimate' | 'points' | 'biweekly' | 'partial', MortgageSource> = {
  fannie: {
    id: 'fannie', name: 'Fannie Mae', title: 'Processing Additional Principal Payments, C-1.2-01',
    url: 'https://servicing-guide.fanniemae.com/svc/c-1.2-01/processing-additional-principal-payments',
    scope: 'Servicing guidance for loans governed by this Fannie Mae guide. Distinguishes principal curtailments on current and delinquent loans and describes a requested re-amortization. It does not establish eligibility for every mortgage.',
    checkedOn: '2026-12-04',
  },
  chase: {
    id: 'chase', name: 'Chase', title: 'Recast your mortgage loan',
    url: 'https://www.chase.com/personal/mortgage/recast',
    scope: 'One servicer’s published recast program. Covers eligibility exclusions, its minimum-principal policy, credit checks, appraisal requirements, and additional principal payments. These terms apply to that program and can change.',
    checkedOn: '2026-12-04',
  },
  payment: {
    id: 'payment', name: 'Consumer Financial Protection Bureau', title: 'Principal and interest payment versus total monthly payment',
    url: 'https://www.consumerfinance.gov/ask-cfpb/on-a-mortgage-whats-the-difference-between-my-principal-and-interest-payment-and-my-total-monthly-payment-en-1941/',
    scope: 'Explains the difference between principal and interest and the total monthly bill, including mortgage insurance and escrow-related charges. Supports using P&I separately in the calculator.',
    checkedOn: '2026-12-04',
  },
  rate: {
    id: 'rate', name: 'Consumer Financial Protection Bureau', title: 'Mortgage interest rate versus APR',
    url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-the-difference-between-a-mortgage-interest-rate-and-an-apr-en-135/',
    scope: 'Distinguishes the contractual interest rate from APR, which includes other borrowing costs. The calculator uses the interest rate and enters transaction costs separately.',
    checkedOn: '2026-12-04',
  },
  penalty: {
    id: 'penalty', name: 'Consumer Financial Protection Bureau', title: 'What is a prepayment penalty?',
    url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-a-prepayment-penalty-en-1957/',
    scope: 'Explains potential early-payoff charges and large principal payments. Small extra-principal payments do not normally trigger a penalty, but borrowers should check their loan terms. The calculator excludes these charges.',
    checkedOn: '2026-12-04',
  },
  estimate: {
    id: 'estimate', name: 'Consumer Financial Protection Bureau', title: 'Loan Estimate Explainer',
    url: 'https://www.consumerfinance.gov/owning-a-home/loan-estimate/',
    scope: 'Identifies the loan amount, rate, term, projected payments, points, lender credits, closing costs, and cash to close. Helps identify comparison inputs; it does not guarantee eligibility or final terms.',
    checkedOn: '2026-12-07',
  },
  points: {
    id: 'points', name: 'Consumer Financial Protection Bureau', title: 'How should I use lender credits and points?',
    url: 'https://www.consumerfinance.gov/ask-cfpb/how-should-i-use-lender-credits-and-points-also-called-discount-points-en-136/',
    scope: 'Explains the trade-off between upfront points, lender credits, and interest rates, including how the time a borrower keeps the loan affects the comparison.',
    checkedOn: '2026-12-07',
  },
  biweekly: {
    id: 'biweekly-payments', name: 'Chase', title: 'Monthly vs biweekly mortgage payments',
    url: 'https://www.chase.com/personal/mortgage/education/financing-a-home/monthly-vs-biweekly-mortgage-payments',
    scope: 'Educational comparison of monthly and biweekly payments, yearly payment counts, possible plan fees, and alternatives. It does not establish the posting rules or terms of every servicer’s plan.',
    checkedOn: '2026-12-07',
  },
  partial: {
    id: 'partial-payment', name: 'Consumer Financial Protection Bureau', title: 'Regulation Z § 1026.36(c)(1)(ii): partial payments',
    url: 'https://www.consumerfinance.gov/rules-policy/regulations/1026/36/#c-1-ii',
    scope: 'For applicable mortgage servicing, describes duties when a servicer retains a partial payment in a suspense or unapplied-funds account. Supports checking actual crediting and posting arrangements; it does not promise acceptance of a particular biweekly plan.',
    checkedOn: '2026-12-07',
  },
};
