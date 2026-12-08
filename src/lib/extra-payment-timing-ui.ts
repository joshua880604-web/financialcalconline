import { compareAnnualPaymentTiming, sameTimingExtras } from './extra-payment-timing';
import type { TimingExtras, TimingId, TimingPlan } from './extra-payment-timing';
import type { Loan } from './mortgage';
import { duration, money } from './format';
import { focusFormError, showFormFieldErrors } from './form-validation';
import { trackCalculatorEvent } from './analytics';

interface TimingHooks {
  loan(): Loan;
  currentExtras(): TimingExtras | null;
  apply(extras: TimingExtras): boolean;
  persist(): void;
  start(): void;
}
const labels: Record<TimingId, string> = { current: 'No extra payments', monthly: 'Spread across 12 payments', 'year-start': 'Yearly in payment month 1', 'year-end': 'Yearly in payment month 12' };

export function mountExtraPaymentTiming(root: HTMLElement, hooks: TimingHooks) {
  const details = root.querySelector<HTMLDetailsElement>('[data-payment-timing]');
  const form = root.querySelector<HTMLFormElement>('[data-timing-form]');
  if (!details || !form) return null;
  const input = form.elements.namedItem('timingBudget') as HTMLInputElement;
  const error = root.querySelector<HTMLElement>('[data-timing-error]')!;
  const output = root.querySelector<HTMLElement>('[data-timing-output]')!;
  const rows = root.querySelector<HTMLElement>('[data-timing-rows]')!;
  const summary = root.querySelector<HTMLElement>('[data-timing-summary]')!;
  const allocation = root.querySelector<HTMLElement>('[data-timing-allocation]')!;
  const status = root.querySelector<HTMLElement>('[data-timing-status]')!;
  const download = root.querySelector<HTMLButtonElement>('[data-timing-download]')!;
  let plans: TimingPlan[] = [];
  function render() {
    status.hidden = true;
    if (!details!.open) { plans = []; output.hidden = true; download.disabled = true; return; }
    try {
      if (!showFormFieldErrors(form!)) throw new Error('Check the marked annual-budget field.');
      plans = compareAnnualPaymentTiming(hooks.loan(), Number(input.value));
      const annual = Number(input.value);
      const monthly = plans[1].extras;
      const remainder = monthly.extraYearly;
      summary.textContent = `A ${money(annual, 2)} annual extra plan, using ${money(plans[0].schedule.monthlyPayment, 2)} scheduled P&I. Interest saved compares each arrangement with no extras.`;
      allocation.textContent = `The monthly arrangement plans ${money(monthly.extraMonthly, 2)} extra each payment${remainder ? `, plus ${money(remainder, 2)} in payment month 12 to complete the annual budget` : ''}. The yearly arrangements plan ${money(annual, 2)} once every 12 payment months, first in month 1 or month 12. Your entered extras are excluded from these previews.`;
      const current = hooks.currentExtras();
      rows.innerHTML = plans.map(plan => {
        const applied = current !== null && sameTimingExtras(current, plan.extras);
        const funding = plan.funding;
        const paymentPeriod = funding.paymentMonths < 12 ? `<small>Only ${funding.paymentMonths} payment ${funding.paymentMonths === 1 ? 'month' : 'months'} before payoff</small>` : '';
        const arrangement = plan.id === 'current' ? 'Scheduled P&I only' : plan.id === 'monthly' ? `${money(plan.extras.extraMonthly, 2)} monthly${remainder ? ` + ${money(remainder, 2)} in month 12` : ''}` : `${money(annual, 2)} every 12 months`;
        return `<tr data-timing-id="${plan.id}" data-applied="${applied}"><th scope="row">${labels[plan.id]}<small>${arrangement}</small></th><td>${money(plan.schedule.interest, 2)}</td><td>${money(plan.interestSaved, 2)}</td><td>${duration(plan.schedule.rows.length)}<small>${plan.schedule.rows.length} payment months</small></td><td>${money(funding.payments, 2)}${paymentPeriod}<small>${money(funding.extraPrincipal, 2)} extra principal included</small></td><td>${money(funding.largestPayment, 2)}<small>First in month ${funding.largestMonth}</small></td><td>${money(funding.extraThroughPayoff, 2)}</td><td><button type="button" data-timing-apply="${plan.id}"${applied ? ' disabled' : ''}>${applied ? 'Already using' : 'Use plan'}<span class="sr-only">: ${labels[plan.id]}</span></button></td></tr>`;
      }).join('');
      error.hidden = true; output.hidden = false; download.disabled = false;
    } catch (caught) {
      plans = []; rows.replaceChildren();
      error.textContent = caught instanceof Error ? caught.message : 'Check your current mortgage and annual extra budget.';
      error.hidden = false; output.hidden = true; download.disabled = true;
    }
    hooks.persist();
  }
  details.addEventListener('toggle', () => { render(); hooks.persist(); });
  form.addEventListener('input', () => { hooks.start(); render(); });
  form.addEventListener('submit', event => {
    event.preventDefault(); render();
    if (plans.length) { hooks.start(); trackCalculatorEvent('extra_timing_compare', 'extra', false); }
    focusFormError(form, error, root.querySelector<HTMLFormElement>('.loan-form')!);
  });
  rows.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-timing-apply]') : null;
    if (!button || button.disabled) return;
    const id = button.dataset.timingApply;
    render();
    const plan = plans.find(item => item.id === id);
    const current = hooks.currentExtras();
    if (!plan || (current && sameTimingExtras(current, plan.extras))) return;
    if (hooks.apply(plan.extras)) {
      status.textContent = `${labels[plan.id]} applied. Monthly, yearly and one-time extras above were replaced. Restore previous inputs returns to your earlier saved plan.`;
      status.hidden = false;
      trackCalculatorEvent('extra_timing_apply', 'extra', false);
    }
  });
  download.addEventListener('click', () => {
    render(); if (!plans.length) return;
    const loan = hooks.loan();
    const lines = ['Scenario,Annual planned extra budget,Loan balance,Annual rate,Model remaining months,Statement PI,Current PI,Monthly extra,Yearly extra,First yearly month,Modeled payoff months,Future interest,Interest saved vs no extras,First 12 payment months,First 12 payments,First 12 extra principal,Largest first 12 payment,Peak first 12 month,Extra principal through payoff'];
    for (const plan of plans) {
      const f = plan.funding;
      lines.push([`"${labels[plan.id]}"`, (plan.id === 'current' ? 0 : Number(input.value)).toFixed(2), loan.balance.toFixed(2), loan.annualRate, loan.months, loan.payment?.toFixed(2) ?? '', plan.schedule.monthlyPayment.toFixed(2), plan.extras.extraMonthly.toFixed(2), plan.extras.extraYearly.toFixed(2), plan.extras.annualStartMonth, plan.schedule.rows.length, plan.schedule.interest.toFixed(2), plan.interestSaved.toFixed(2), f.paymentMonths, f.payments.toFixed(2), f.extraPrincipal.toFixed(2), f.largestPayment.toFixed(2), f.largestMonth, f.extraThroughPayoff.toFixed(2)].join(','));
    }
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'financial-calc-extra-payment-timing.csv'; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    trackCalculatorEvent('csv_download', 'extra', false, 'payment_timing');
  });
  function openRequested() {
    if (window.location.hash !== `#${details!.id}`) return;
    details!.open = true; render();
  }
  window.addEventListener('hashchange', openRequested);
  document.querySelectorAll<HTMLAnchorElement>(`a[href="#${details.id}"]`).forEach(link => link.addEventListener('click', () => { details.open = true; render(); }));
  openRequested();
  document.fonts.ready.then(() => { if (window.location.hash === `#${details.id}`) details.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  return { render };
}
