type CalculatorEvent = 'calculator_start' | 'calculation_complete' | 'example_load' | 'payoff_goal_apply' | 'recast_goal_apply' | 'refinance_offer_compare' | 'refinance_offer_apply' | 'extra_timing_compare' | 'extra_timing_apply' | 'csv_download' | 'scenario_share' | 'scenario_load' | 'scenario_restore';
type DownloadType = 'schedule' | 'cash_budget' | 'offer_comparison' | 'payment_timing';

declare global {
  interface Window {
    financialCalcAnalyticsReady?: boolean;
    gtag?: (...args: unknown[]) => void;
  }
}

// Only categorical values cross this boundary. Never pass inputs, results, or error text.
export function trackCalculatorEvent(name: CalculatorEvent, mode: string, compact: boolean, downloadType?: DownloadType) {
  if (!window.financialCalcAnalyticsReady || !['recast', 'extra', 'refinance'].includes(mode)) return;
  try {
    window.gtag?.('event', name, {
      calculator_type: mode,
      calculator_location: compact ? 'home_preview' : 'topic_page',
      ...(name === 'csv_download' && downloadType && { download_type: downloadType }),
    });
  } catch { /* Analytics must never interrupt a calculation or download. */ }
}
