import { extraExampleInputs } from './mortgage-examples';
import { extraWorkedExample } from '../lib/worked-examples';
import { money } from '../lib/format';
import { minimumExtraMonthly } from '../lib/mortgage';
const monthly200 = extraWorkedExample(extraExampleInputs['monthly-200']);
const oneYearlyPayment = extraWorkedExample(extraExampleInputs['one-yearly-month-12']);
const tenYearGoal = minimumExtraMonthly({ balance: 350000, annualRate: 6.5, months: 300 }, 120);
export const extraUpdatedOn = '2026-12-04';

export const extraSources = [
  {
    id: 'fannie', name: 'Fannie Mae', title: 'Processing Additional Principal Payments, C-1.2-01',
    url: 'https://servicing-guide.fanniemae.com/svc/c-1.2-01/processing-additional-principal-payments',
    scope: 'Explains principal curtailments for loans governed by this guide. Its instructions distinguish current loans from delinquent loans; they are not a universal servicing policy for all mortgages.',
  },
  {
    id: 'penalty', name: 'Consumer Financial Protection Bureau', title: 'What is a prepayment penalty?',
    url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-a-prepayment-penalty-en-1957/',
    scope: 'Explains that some loans have early-payoff penalties, including possible charges for a large principal reduction. Small extra-principal payments do not normally trigger one, but the loan’s terms must be checked.',
  },
  {
    id: 'payment', name: 'Consumer Financial Protection Bureau', title: 'Principal and interest payment versus total monthly payment',
    url: 'https://www.consumerfinance.gov/ask-cfpb/on-a-mortgage-whats-the-difference-between-my-principal-and-interest-payment-and-my-total-monthly-payment-en-1941/',
    scope: 'Supports separating principal and interest from mortgage insurance and escrow-related costs when entering a statement payment.',
  },
  {
    id: 'rate', name: 'Consumer Financial Protection Bureau', title: 'Mortgage interest rate versus APR',
    url: 'https://www.consumerfinance.gov/ask-cfpb/what-is-the-difference-between-a-mortgage-interest-rate-and-an-apr-en-135/',
    scope: 'Explains why the contractual rate, rather than an APR that includes other costs, is used to calculate monthly loan interest.',
  },
];

export const extraFaqs = [
  {
    q: 'How much does one extra mortgage payment per year save?',
    related: { href: '#extra-one-payment-year', label: 'Load and compare the yearly-payment examples' },
    a: `The amount saved depends on your loan and when the extra is applied. For our hypothetical $350,000 balance at 6.5% with 25 years left, paying an extra ${money(oneYearlyPayment.current.monthlyPayment, 2)} in month 12 and every 12 months afterward shortens payoff by ${oneYearlyPayment.monthsSaved} months and saves ${money(oneYearlyPayment.interestSaved, 2)} in future interest. The example uses principal and interest only, with no monthly or one-time extras. Load it to inspect the schedule or change the first payment month.`,
  },
  {
    q: 'How do I read an amortization schedule with extra payments?',
    related: { href: '#extra-amortization', label: 'Follow the worked amortization table' },
    a: 'Each row shows a payment month. Payment includes scheduled principal and interest plus any extras due that month. Interest is the charge for that month, principal is the payment minus interest, and balance is the principal still owed after the payment. The final payment is capped at the amount needed to finish the loan. The worked schedule example explains months 1, 12, and the final month; load that example to compare it with the full table and CSV.',
  },
  {
    q: 'How much extra do I need to pay off my mortgage in 10 years?',
    related: { href: '#extra-payoff-target', label: 'Calculate the extra for your payoff target' },
    a: `Open Find extra for a payoff target and choose 10 years. It calculates the minimum modeled monthly extra, retaining your yearly and one-time payment inputs. For the hypothetical $350,000 balance at 6.5% with 25 years left and no other extras, the result is ${money(tenYearGoal.extraMonthly, 2)} extra per month above ${money(tenYearGoal.schedule.monthlyPayment, 2)} scheduled P&I. Review the preview, then click Use this monthly extra to replace your current monthly-extra amount.`,
  },
  {
    q: 'What happens if I pay $200 extra on my mortgage each month?',
    related: { href: '#extra-example-monthly', label: 'Compare the monthly-extra examples' },
    a: `It depends on your balance, rate, and current payment. In our hypothetical $350,000 loan at 6.5% with 25 years remaining, $200 extra each month reduces the modeled payoff from ${monthly200.current.rows.length} to ${monthly200.plan.rows.length} months and saves ${money(monthly200.interestSaved, 2)} in future interest. Load the monthly-$200 example to inspect the full schedule.`,
  },
  {
    q: 'How do I model one or two extra mortgage payments a year?',
    a: 'The yearly presets fill the annual extra with one or two current monthly principal-and-interest payments. Choose when the first yearly payment occurs. It repeats every 12 months and adds to any monthly or one-time extras. The preset captures the payment amount when clicked; reapply it if that payment changes.',
  },
  {
    q: 'Is it better to pay extra monthly or once a year?',
    related: { href: '#extra-example-yearly', label: 'Compare monthly and yearly payment timing' },
    a: 'Compare the same annual extra amount and the actual timing. In the monthly-interest model, $200 paid each month reduces principal earlier than $2,400 paid at the end of each year, so it saves more interest. A yearly payment at the beginning of the year is a different timing comparison. Cash availability, other debt, and investment returns are outside this calculation.',
  },
  {
    q: 'Should I designate an extra payment as principal or escrow?',
    a: 'For this repayment plan, ask your servicer how to designate the additional amount as principal. Adding money to an escrow reserve is different from reducing loan principal. Confirm the balance reduction on a subsequent statement. Fannie Mae’s guide describes how identified principal curtailments are handled for loans governed by that guide.',
    source: 'fannie',
  },
  {
    q: 'Do extra payments lower my required monthly mortgage payment?',
    a: 'The extra-payment model keeps the scheduled principal-and-interest payment and projects an earlier payoff. A servicer-approved recast is a separate process for recalculating the required payment after a principal reduction. Use the recast page when lowering the contractual payment is the goal.',
  },
  {
    q: 'Can I choose the month for a one-time extra payment?',
    a: 'Yes. Month 1 is the next scheduled payment. The chosen lump sum is added in that month after its monthly interest is calculated. An annual extra also starts in its selected month and then repeats every 12 months. Amounts combine when their months coincide, and the last payment is capped at the remaining balance plus that month’s interest.',
  },
  {
    q: 'Could my lender charge a prepayment penalty?',
    a: 'Check your loan documents and ask your servicer. CFPB explains that some mortgages have prepayment penalties, especially around an early payoff or a large principal payment. The calculator excludes these penalties, so add them to a separate cash-cost assessment if they apply to your loan.',
    source: 'penalty',
  },
  {
    q: 'Can I enter the payment from my statement instead of a remaining term?',
    a: 'Yes. Open Use my statement payment and enter principal and interest only. For the main extra-payment plan, the remaining term may then be left blank; the payment drives the projected payoff, within the model’s 600-month limit. The separate cash-budget comparison still requires a contractual remaining term for its recast option.',
    source: 'payment',
  },
];
