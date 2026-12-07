import { mortgageSources } from './mortgage-sources';
import { refinanceExampleInputs } from './mortgage-examples';
import { refinanceWorkedExample } from '../lib/worked-examples';
import { money } from '../lib/format';
import { refinanceFeeWorksheet } from './refinance-fee-example';
const holding3 = refinanceWorkedExample(refinanceExampleInputs['hold-3']);
const holding5 = refinanceWorkedExample(refinanceExampleInputs['hold-5']);
const longer = refinanceWorkedExample(refinanceExampleInputs['longer-term']);
export const refinanceUpdatedOn = '2026-12-07';

export const refinanceSources = [
  mortgageSources.estimate, mortgageSources.points, mortgageSources.rate, mortgageSources.penalty,
];

export const refinanceFaqs = [
  {
    q: 'How much do mortgage rates need to drop to make refinancing worthwhile?',
    related: { href: '#refinance-rate-drop', label: 'Compare the rate and fee scenarios' },
    a: `There is no single threshold for every loan. Include the balance, new term, transaction costs, and how long you will keep it. In our hypothetical $350,000 loan at 6.5% with 25 years left, a new 25-year loan at 6% with $6,000 in upfront fees has ${money(Math.abs(holding3.savings), 2)} more nominal cost after three years, but ${money(holding5.savings, 2)} savings after five years. Use actual written offers and compare their costs on the same holding date.`,
  },
  {
    q: 'How do I calculate mortgage refinance break-even?',
    related: { href: '#refinance-break-even-steps', label: 'Follow the break-even calculation step by step' },
    a: 'Cash-flow break-even finds when cumulative payment savings cover upfront fees. Cost break-even also compares the remaining debt. The calculator follows both loans month by month, including their payoff dates. Check the net savings at your own holding period as well as the first break-even month.',
  },
  {
    q: 'Is refinancing worth it if I plan to move in three years?',
    related: { href: '#refinance-example-holding', label: 'Compare three-, five-, and ten-year holding periods' },
    a: `Use three years as the holding period and include the actual rate, new term, and transaction costs. The hypothetical 6% offer in our holding-period example has a ${money(Math.abs(holding3.savings), 2)} additional nominal cost after three years and ${money(holding5.savings, 2)} savings after five years. Different quotes can produce different outcomes.`,
  },
  {
    q: 'Does a lower monthly payment mean refinancing saves money?',
    related: { href: '#refinance-example-term', label: 'Inspect the longer-term loan example' },
    a: `A longer new term can lower the payment while leaving much more debt outstanding. Our 10-years-left versus new-30-year example lowers monthly P&I but adds ${money(Math.abs(longer.savings), 2)} to the modeled five-year cost. Compare payments, upfront fees, and remaining balance on the same date.`,
  },
  {
    q: 'What happens when I roll closing costs into the new loan?',
    related: { href: '#refinance-example-fees', label: 'Compare upfront and financed closing costs' },
    a: 'The entered fees increase the new starting balance and accrue interest. They are counted through the new loan’s payments and remaining principal, rather than charged again as upfront cash. Zero upfront fees can mean immediate cash-flow break-even while cost break-even still takes time or never occurs.',
  },
  {
    q: 'Which closing costs should I enter?',
    related: { href: '#refinance-fee-worksheet', label: 'Map an itemized quote to the input' },
    a: 'Use the nonnegative transaction costs you will bear after applicable lender credits, including points and relevant lender or third-party charges. Separate new escrow reserves and prepaid ongoing taxes or insurance from the refinancing-cost comparison. The model excludes daily-interest adjustments and prepayment penalties; review those separately. Your total cash to close can therefore differ from the fees input.',
    source: 'estimate',
  },
  {
    q: 'Why is cash to close different from the transaction-cost input?',
    related: { href: '#refinance-fee-worksheet', label: 'Inspect the fee and cash worksheet' },
    a: `Cash required at closing can include escrow, prepaids, payoff adjustments and other amounts outside this model’s transaction-cost comparison. In our hypothetical cash-paid worksheet, charges less applicable lender credit produce a ${money(refinanceFeeWorksheet.netCosts)} cost input, while separate cash items bring the illustrated funding need to ${money(refinanceFeeWorksheet.cashToClose)} under its stated assumptions. An old-escrow refund arriving later is separate and is not deducted again from the fee input.`,
    source: 'estimate',
  },
  {
    q: 'Is a no-cost refinance free?',
    a: 'Read the quote’s rate, fees, and lender-credit terms. CFPB describes how lender credits can reduce upfront costs in exchange for a higher rate. Financing costs instead adds them to the debt. Enter the actual offered rate and applicable costs; a low upfront payment alone does not establish lower total cost.',
    source: 'points',
  },
  {
    q: 'Should I enter the interest rate or APR?',
    a: 'Enter the contractual interest rate and list the transaction costs separately. APR includes additional borrowing costs and is not the rate used to accrue monthly interest in this model. Entering APR while also adding the same fees would mix the two measures.',
    source: 'rate',
  },
  {
    q: 'Does this calculator support cash-out or adjustable-rate refinancing?',
    a: 'The model compares fixed-rate, fully amortizing rate-and-term loans. Cash-out proceeds and adjustable future rates need a different cash-flow model. It also excludes escrow, mortgage insurance changes, tax deductions, investment returns, and daily-interest payoff adjustments.',
  },
];
