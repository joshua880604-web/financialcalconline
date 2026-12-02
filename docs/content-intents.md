# Canonical mortgage topics

The site serves US homeowners evaluating an existing fixed-rate mortgage. Calculator pages own their instructions, result interpretation, worked examples, FAQs, and calculator comparisons.

| Canonical URL | Core decision | Supporting content |
| --- | --- | --- |
| `/mortgage/recast/` | Reduce the required payment after a principal reduction, or keep the old payment | Recast payment, fees, eligibility, amortization, extra payments after recast, same-budget alternatives |
| `/mortgage/extra-payments/` | How recurring or one-time extra principal affects interest and payoff | Monthly and yearly payments, execution month, statement P&I, repayment schedule |
| `/mortgage/refinance-break-even/` | Whether a quoted refinance pays off within a holding period | Closing costs, financed fees, cash-flow versus cost break-even, remaining debt |

The short `/guides/recast-vs-extra-payments/` article was incorporated into the recast page on 2026-12-02. Both forms of the old path redirect permanently to the recast page. Internal links now point to its examples, and the retired path is excluded from the sitemap.

The short `/guides/refinance-break-even/` article was incorporated into the refinance theme page on the same date. Its two break-even explanations and worked example now sit with the calculator. Both forms of its old path also redirect permanently, with internal links and the sitemap updated.

Related keyword variants and questions do not automatically need separate URLs. Create a new indexable page when the search intent and useful content are distinct; review existing ownership and search results first.

## Recast source review, 2026-12-02

The four sources in `src/data/recast-content.ts` were retrieved and their main content checked. Fannie Mae C-1.2-01 supports the principal-curtailment and re-amortization process for loans governed by that guide. Chase's official recast page supports only the attributed details of its own program. CFPB pages support the payment-component and interest-rate/APR explanations.

The $300 recast fee, $50,000 principal payment or cash budget, 6.5% current rate, and 5.5% refinance rate in the examples are hypothetical assumptions. They are not market estimates or customer outcomes. Values and calculator actions share the example inputs in `src/data/recast-examples.ts`.

Visible publisher information and source/check dates are distinct from external professional review. No professional-review credential or rating is represented by the model tests.

## Extra-payment and refinance source review, 2026-12-02

The CFPB prepayment-penalty, points/lender-credit, and Loan Estimate pages were retrieved and their main content checked. The points link in `src/data/refinance-content.ts` uses the verified canonical destination. Fannie Mae C-1.2-01 was also retrieved again; its current-loan and delinquency scopes remain explicit in the extra-payment content. The CFPB payment-component and rate/APR pages support the input instructions.

Extra-payment examples own recurring amounts, equal planned annual budgets with different execution months, and delayed one-time payments. They do not present a recast as an automatic result of an extra payment. Refinance examples own term extension, cash versus financed costs, and holding-period outcomes. The 6% and 5.5% rates and $6,000 fees are hypothetical assumptions, not market quotes.

Input fixtures in `src/data/mortgage-examples.ts` drive the example actions. Tables and numerical FAQ examples use `src/lib/worked-examples.ts`, which calls the same amortization engine as the calculators. Calculations support educational comparison, with no investment returns, tax deductions, or external professional-review claim.

## Payoff-target refinement, 2026-12-02

The existing extra-payment page now answers target-payoff questions without a new indexable URL. The uploaded target-payoff keyword workbook includes “how much extra to pay off mortgage in 10 years.” The helper previews a minimum whole-cent monthly extra while retaining annual and one-time inputs; applying it is an explicit action. Payoff targets and preferences stay in session storage. The target helper, numerical FAQ example, normal plan, and CSV use the same amortization rules. Tests verify target attainment and the one-cent-lower boundary.
