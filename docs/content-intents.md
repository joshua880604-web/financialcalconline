# Canonical mortgage topics

The site serves US homeowners evaluating an existing fixed-rate mortgage. Calculator pages own their instructions, result interpretation, worked examples, FAQs, and calculator comparisons.

| Canonical URL | Core decision | Supporting content |
| --- | --- | --- |
| `/mortgage/recast/` | Reduce the required payment after a principal reduction, or keep the old payment | Recast payment, fees, eligibility, amortization, extra payments after recast, same-budget alternatives |
| `/mortgage/extra-payments/` | How recurring or one-time extra principal affects interest and payoff | Monthly and yearly payments, execution month, statement P&I, repayment schedule |
| `/mortgage/refinance-break-even/` | Whether a quoted refinance pays off within a holding period | Closing costs, financed fees, cash-flow versus cost break-even, remaining debt |
| `/guides/refinance-break-even/` | Understand the two break-even calculations | Formula explanation and a worked example; links to the refinance tool |

The short `/guides/recast-vs-extra-payments/` article was incorporated into the recast page on 2026-12-02. Both forms of the old path redirect permanently to the recast page. Internal links now point to its examples, and the retired path is excluded from the sitemap.

Related keyword variants and questions do not automatically need separate URLs. Create a new indexable page when the search intent and useful content are distinct; review existing ownership and search results first.

## Recast source review, 2026-12-02

The four sources in `src/data/recast-content.ts` were retrieved and their main content checked. Fannie Mae C-1.2-01 supports the principal-curtailment and re-amortization process for loans governed by that guide. Chase's official recast page supports only the attributed details of its own program. CFPB pages support the payment-component and interest-rate/APR explanations.

The $300 recast fee, $50,000 principal payment or cash budget, 6.5% current rate, and 5.5% refinance rate in the examples are hypothetical assumptions. They are not market estimates or customer outcomes. Values and calculator actions share the example inputs in `src/data/recast-examples.ts`.

Visible publisher information and source/check dates are distinct from external professional review. No professional-review credential or rating is represented by the model tests.
