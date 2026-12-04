# financialcalconline
financialcalconline.com

## Google Analytics 4

The owner's public web-stream ID, `G-F7FKFR01YT`, is configured in `src/data/analytics.ts`. Deployment needs no additional Cloudflare variable. To override it, set `PUBLIC_GA_MEASUREMENT_ID` in the production **build environment**, then redeploy. Astro embeds it at build time; a runtime-only variable is insufficient. An explicitly empty or invalid override disables GA4. Local development, workers.dev and other preview hosts never load the tag, even with a configured ID. Keep the tag in this project as the only installation; do not also install it through a dashboard injector or Tag Manager.

In GA4's web stream, turn off enhanced measurement for **form interactions**. These mortgage calculators are not lead forms. Keep Google Signals, user-provided data collection, and advertising personalization off. Use the production site with GA4 Realtime or Tag Assistant to verify collection; ordinary reports may take longer to process. Browsers with Global Privacy Control, Do Not Track, tracking blockers, or tag-blocking network settings will not report these visits normally.

The custom events use only categorical parameters:

| Event | Trigger |
| --- | --- |
| `calculator_start` | First deliberate input, submit, yearly-payment preset or valid payoff-goal application per calculator/page load |
| `calculation_complete` | Valid main-form submit, valid inputs after a 650 ms pause, yearly preset or payoff-goal application; excludes initial rendering, saved-input restoration, resets and worked examples |
| `example_load` | A worked example is loaded |
| `payoff_goal_apply` | A valid payoff-target result is applied to monthly extras |
| `csv_download` | A repayment schedule or cash-budget CSV is generated for download |

All carry `calculator_type` (`recast`, `extra`, `refinance`) and `calculator_location` (`home_preview`, `topic_page`). CSV events also carry `download_type` (`schedule`, `cash_budget`). Register these three parameters as **event-scoped custom dimensions** under GA4 Admin → Custom definitions to use them in reports. Do not mark page views or starts as key events; a CSV download is an optional useful outcome to mark after verifying the event.

Inputs, calculated amounts and error messages are never sent by these events. The configured page and referring URLs omit query strings and fragments. The About page includes the GA4 disclosure only when a valid measurement ID is configured. Advertising features are disabled in the tag. Event failures never block calculations or CSV generation.
