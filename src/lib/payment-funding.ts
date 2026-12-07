import type { Schedule } from './mortgage.ts';

const cents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

// Read the modeled payment rows instead of reconstructing extra-payment dates.
export function paymentFunding(schedule: Schedule) {
  const firstYear = schedule.rows.slice(0, 12);
  const largest = firstYear.reduce<Schedule['rows'][number] | null>((peak, row) => !peak || row.payment > peak.payment ? row : peak, null);
  return {
    paymentMonths: firstYear.length,
    payments: cents(firstYear.reduce((sum, row) => sum + row.payment, 0)),
    extraPrincipal: cents(firstYear.reduce((sum, row) => sum + row.extraPrincipal, 0)),
    largestPayment: largest?.payment ?? 0,
    largestMonth: largest?.month ?? null,
    extraThroughPayoff: cents(schedule.rows.reduce((sum, row) => sum + row.extraPrincipal, 0)),
  };
}
