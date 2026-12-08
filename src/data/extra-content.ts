import { mortgageSources } from './mortgage-sources';
import { extraExampleInputs } from './mortgage-examples';
import { extraWorkedExample } from '../lib/worked-examples';
import { money } from '../lib/format';
import { minimumExtraMonthly } from '../lib/mortgage';
const monthly200 = extraWorkedExample(extraExampleInputs['monthly-200']);
const oneYearlyPayment = extraWorkedExample(extraExampleInputs['one-yearly-month-12']);
const tenYearGoal = minimumExtraMonthly({ balance: 350000, annualRate: 6.5, months: 300 }, 120);
export const extraUpdatedOn = '2026-12-08';

export const extraSources = [
  mortgageSources.fannie, mortgageSources.penalty, mortgageSources.payment, mortgageSources.rate,
  mortgageSources.biweekly, mortgageSources.partial,
];

export const extraFaqs = [
  {
    q: 'Are biweekly payments the same as paying twice a month?',
    related: { href: '#extra-biweekly-timing', label: 'Compare monthly, twice-monthly and biweekly counts' },
    a: 'Twice a month produces 24 payments a year; every two weeks is a different calendar. With 26 half-size payments in a year, the total equals 13 full monthly payments rather than 12. Confirm the actual dates, fees and principal-posting arrangements. Annual totals alone do not establish the interest saved.',
    source: 'biweekly-payments',
  },
  {
    q: 'Does the yearly extra exactly reproduce a biweekly mortgage plan?',
    related: { href: '#extra-biweekly-timing', label: 'Check the frequency and posting assumptions' },
    a: 'The yearly preset supplies an extra payment amount on a chosen month in this monthly-interest model. An actual biweekly plan can post money on different dates, retain accepted partial payments or add fees. The tool does not reproduce its daily-interest calendar or processing rules. Ask your servicer how the required full payment and any extras will be credited.',
    source: 'partial-payment',
  },
  {
    q: 'How much does one extra mortgage payment per year save?',
    related: { href: '#extra-one-payment-year', label: 'Load and compare the yearly-payment examples' },
    a: `The amount saved depends on your loan and when the extra is applied. For our hypothetical $350,000 balance at 6.5% with 25 years left, paying an extra ${money(oneYearlyPayment.current.monthlyPayment, 2)} in month 12 and every 12 months afterward shortens payoff by ${oneYearlyPayment.monthsSaved} months and saves ${money(oneYearlyPayment.interestSaved, 2)} in future interest. The example uses principal and interest only, with no monthly or one-time extras. Load it to inspect the schedule or change the first payment month.`,
  },
  {
    q: 'How do I read an amortization schedule with extra payments?',
    related: { href: '#extra-amortization', label: 'Follow the worked amortization table' },
    a: 'Each row shows a payment month. Payment includes scheduled principal and interest plus extras used that month. Principal is payment minus interest, and balance is the principal still owed after payment. Extra principal included identifies the part funded by extras; it is already in payment and principal, so do not add it again. The last payment is capped. The worked example explains months 1, 12 and the final month; the full table and CSV use the same columns.',
  },
  {
    q: 'How much extra do I need to pay off my mortgage in 10 years?',
    related: { href: '#extra-payoff-target', label: 'Calculate the extra for your payoff target' },
    a: `Open Find extra for a payoff target and choose 10 years. It calculates the minimum modeled monthly extra, retaining your yearly and one-time payment inputs. For the hypothetical $350,000 balance at 6.5% with 25 years left and no other extras, the result is ${money(tenYearGoal.extraMonthly, 2)} extra per month above ${money(tenYearGoal.schedule.monthlyPayment, 2)} scheduled P&I. Compare your entered plan with the target preview to see the change in regular monthly amount, payoff time and future interest. Use this monthly extra replaces the current monthly extra rather than adding to it, and Restore previous inputs returns to the saved plan.`,
  },
  {
    q: 'Why can the target monthly extra be lower than the amount I already pay?',
    related: { href: '#extra-payoff-target', label: 'Compare your current plan with the target preview' },
    a: 'The helper finds the smallest modeled monthly extra that reaches the requested period while retaining your yearly and one-time entries. Your current plan might already finish sooner. Reducing the monthly extra can lower the recurring commitment while extending payoff and increasing future interest; the preview shows those changes before you apply. The required P&I stays in place. If the monthly amount already matches, there is nothing to apply.',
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
    related: { href: '#extra-payment-timing', label: 'Compare your annual budget at three payment timings' },
    a: 'It depends on when the yearly amount is available and paid. Compare monthly extras with a yearly amount first paid in month 1 or month 12 using the same annual plan. In the monthly-interest model, spreading $2,400 across the year saves more interest than waiting until month 12; having $2,400 available for month 1 each year reduces principal earlier again. The timing comparison also shows first-year payments, the largest payment and actual extra principal through payoff. The annual budget repeats until payoff; it is not one single cash amount used only once. Cash reserves, other debt and investment returns are outside the calculation.',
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
    related: { href: '#extra-payment-funding', label: 'Check cash timing and the extra principal used' },
    a: 'Yes. Month 1 is the next scheduled payment. The lump sum is added in its selected month after monthly interest is calculated. Annual extras start in the selected month and repeat every 12 months. Extras combine when their months coincide. The final payment is capped, so an entered extra may be used only partly or not at all; amounts scheduled after payoff are not used. Cash timing shows the first 12 payment months’ total, the largest payment and its first occurrence, and the extra principal included through payoff.',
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
