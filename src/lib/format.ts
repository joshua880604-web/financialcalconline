export const money = (value: number, decimals = 0) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: decimals, minimumFractionDigits: decimals,
}).format(value);

export function duration(months: number): string {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (remainder) parts.push(`${remainder} ${remainder === 1 ? 'month' : 'months'}`);
  return parts.join(', ') || '0 months';
}

export function payoffDate(months: number): string {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth() + months, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}
