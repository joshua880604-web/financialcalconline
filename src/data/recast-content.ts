import { mortgageSources } from './mortgage-sources';
import { recastExampleInputs } from './recast-examples';
import { money } from '../lib/format';
const targetExample = recastExampleInputs['target-2000'];
export const recastUpdatedOn = '2026-12-08';

export const recastSources = [
  mortgageSources.fannie, mortgageSources.chase,
  { ...mortgageSources.payment, id: 'cfpb-payment' },
  { ...mortgageSources.rate, id: 'cfpb-rate' },
];

export const recastFaqs = [
  {
    q: 'Can I estimate the principal needed for a target recast payment?',
    related: { href: '#recast-payment-target', label: 'Find principal for your own payment target' },
    a: `Yes. Enter your loan above, then open Find principal for my target payment. Compare your entered plan with the target preview: principal reduction, required P&I, planned P&I plus monthly extras, and cash including the fee. Apply replaces the one-time principal amount; an amount already in use needs no further application. Restore previous inputs returns to the saved plan. The separate fixed $2,000 example uses the inverse formula and estimates ${money(targetExample.lump, 2)} toward principal, plus an assumed ${money(targetExample.fees)} fee; rounding can make it differ slightly from the helper. Neither result establishes a lender minimum or approval. Escrow and mortgage insurance are separate.`,
  },
  {
    q: 'Is recasting a mortgage worth it?',
    related: { href: '#recast-worth-it', label: 'Work through the recast decision checklist' },
    a: 'Assess whether a lower required principal-and-interest payment meets your goal after the fee and principal payment. Compare keeping the old payment after the same principal reduction, and consider how much cash remains for other needs. If future balances, rates, payment amounts, and timing match, modeled interest matches too; the recast adds a lower contractual minimum and its fee. The calculator does not value your cash reserves or returns on other uses of the money.',
  },
  {
    q: 'Can I use this as a mortgage reamortization calculator?',
    related: { href: '#recast-meaning', label: 'Read the recast and re-amortization explanation' },
    a: 'Yes, for the recast modeled here: a principal reduction followed by recalculating principal and interest at the existing rate over the remaining contractual term. Re-amortization is a broader term and can also describe other changes to a repayment schedule. This calculator does not model loan modifications, deferred balances, or changing rates. Your servicer must confirm whether your loan is eligible for this type of recast.',
    source: 'fannie',
  },
  {
    q: 'What is the difference between a mortgage recast and a principal-only payment?',
    related: { href: '#recast-decision', label: 'Compare recasting with a principal-only payment' },
    a: 'A principal-only payment reduces the balance. Keeping the scheduled principal-and-interest payment then usually means paying off sooner. A recast adds a servicer-approved recalculation of the required payment using the lower balance, existing rate, and remaining contractual term. Compare the same principal reduction in the worked example. If the balance, rate, and future payment amounts and timing are identical, modeled loan interest is the same; any recast fee is an additional cost.',
    source: 'fannie',
  },
  {
    q: 'How much money do I need to recast a mortgage?',
    a: 'Ask your servicer for its minimum principal reduction and any fee. Requirements differ. Chase’s published program, for example, lists no minimum lump sum, while noting that a small reduction has little effect on the payment. Our $50,000 example is an assumed principal payment, not an eligibility threshold.',
    source: 'chase',
  },
  {
    q: 'How much does it cost to recast a mortgage?',
    related: { href: '#recast-eligibility', label: 'Review the questions to ask your servicer' },
    a: 'Use the fee quoted for your loan. The $300 prefilled in this calculator is a hypothetical assumption, not a market average or a quoted charge. In the main recast plan the fee is paid in addition to your principal payment. In the separate cash-budget comparison, the fee comes out of the budget.',
  },
  {
    q: 'How many times can you recast a mortgage?',
    a: 'Confirm repeat-recast limits, waiting periods, fees, and any additional principal requirement with your servicer. Chase states that another principal reduction could make a borrower eligible to recast again. That is its published policy, not a promise that every loan allows repeated recasts.',
    source: 'chase',
  },
  {
    q: 'How long does a mortgage recast take?',
    a: 'Request a processing estimate and the effective payment date from your servicer before sending funds. Continue making the amount your servicer requires until it confirms the new payment. The calculator models an immediate principal reduction; it does not estimate approval or processing time.',
  },
  {
    q: 'Can I recast an FHA, VA, or USDA loan?',
    a: 'Eligibility depends on the loan program, investor, and servicer. Chase explicitly excludes FHA, VA, and USDA loans from its recast program. Confirm your loan’s eligibility directly; a calculator result is not an approval.',
    source: 'chase',
  },
  {
    q: 'Does a recast require a credit check or appraisal?',
    a: 'Check the requirements for your loan. Chase states that its recast process does not require a credit check or appraisal, and that the loan must be in good standing. Those are program-specific terms.',
    source: 'chase',
  },
  {
    q: 'Can I keep making extra payments after a recast?',
    a: 'If your loan permits it, you can pay more than the new required amount toward principal. Enter that amount under Extra each month after recast. The headline shows the required payment, and the comparison and schedule include the planned extras. Confirm any prepayment restrictions with your servicer.',
    source: 'chase',
  },
  {
    q: 'Will my total monthly mortgage bill fall by the same amount?',
    a: 'The calculator estimates principal and interest only. Taxes, homeowners insurance, mortgage insurance, HOA charges, and escrow adjustments are excluded. Those costs can change separately, so the total amount due can differ from the result here.',
    source: 'cfpb-payment',
  },
];
