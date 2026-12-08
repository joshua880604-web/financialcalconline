import { compareRefinanceOffers, netTransactionCosts, refinanceOfferTimeline } from './refinance-offers';
import type { OfferComparison, RefinanceOffer } from './refinance-offers';
import type { Loan } from './mortgage';
import { duration, money } from './format';
import { trackCalculatorEvent } from './analytics';
import { focusFormError, showFormFieldErrors } from './form-validation';

interface OfferHooks {
  loan(): Loan;
  holdingMonths(): number;
  mainOffer(): RefinanceOffer;
  apply(offer: RefinanceOffer): boolean;
  changeHoldingYears(years: number): void;
  persist(): void;
  start(): void;
}

export function mountRefinanceOffers(root: HTMLElement, hooks: OfferHooks) {
  const details = root.querySelector<HTMLDetailsElement>('[data-offer-comparison]');
  const form = root.querySelector<HTMLFormElement>('[data-offers-form]');
  if (!details || !form) return null;
  const output = root.querySelector<HTMLElement>('[data-offers-output]')!;
  const error = root.querySelector<HTMLElement>('[data-offers-error]')!;
  const copyStatus = root.querySelector<HTMLElement>('[data-offers-copy-status]')!;
  const timeline = root.querySelector<HTMLDetailsElement>('[data-offers-timeline]')!;
  const timelineRows = root.querySelector<HTMLElement>('[data-offers-timeline-rows]')!;
  const actions = root.querySelectorAll<HTMLButtonElement>('[data-offer-apply], [data-offers-download]');
  let comparison: OfferComparison | null = null;
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const set = (name: string, text: string) => { root.querySelector<HTMLElement>(`[data-${name}]`)!.textContent = text; };
  const breakLabel = (month: number | null) => month === null ? 'Not reached' : month === 0 ? 'Immediately' : duration(month);
  const readOffer = (id: 'a' | 'b'): RefinanceOffer => ({
    annualRate: Number(input(`offer${id}Rate`).value), months: Math.round(Number(input(`offer${id}Years`).value) * 12),
    charges: Number(input(`offer${id}Charges`).value), credit: Number(input(`offer${id}Credit`).value), financeFees: input(`offer${id}Financed`).checked,
  });
  function fail(caught: unknown) {
    comparison = null;
    copyStatus.hidden = true;
    error.textContent = caught instanceof Error ? caught.message : 'Check the current mortgage and both offers.';
    error.hidden = false; output.hidden = true;
    actions.forEach(button => { button.disabled = true; });
    for (const id of ['a', 'b']) {
      root.querySelector<HTMLElement>(`[data-offer-net="${id}"]`)!.textContent = '—';
      root.querySelector<HTMLElement>(`[data-offer-treatment="${id}"]`)!.textContent = 'Check the entries before comparing';
    }
  }
  function render() {
    if (!details!.open) { comparison = null; return; }
    try {
      if (!showFormFieldErrors(form!)) throw new Error('Check the marked offer fields: rates must be 0–25%, terms 1–50 whole years, and charges and credits $0–$1,000,000 with no more than two decimal places.');
      const a = readOffer('a'); const b = readOffer('b');
      comparison = compareRefinanceOffers(hooks.loan(), a, b, hooks.holdingMonths());
      for (const [id, quote] of [['a', a], ['b', b]] as const) {
        root.querySelector<HTMLElement>(`[data-offer-net="${id}"]`)!.textContent = money(netTransactionCosts(quote.charges, quote.credit), 2);
        root.querySelector<HTMLElement>(`[data-offer-treatment="${id}"]`)!.textContent = quote.financeFees ? 'Added once to this new loan' : 'Paid in cash at closing';
      }
      const period = duration(comparison.holdingMonths);
      set('offers-period', period);
      const difference = comparison.savingsAvsB;
      set('offers-summary', difference === 0 ? `Offer A and Offer B have the same modeled total cost after ${period}.` : `After ${period}, Offer ${difference > 0 ? 'A' : 'B'} costs ${money(Math.abs(difference), 2)} less than Offer ${difference > 0 ? 'B' : 'A'}, including remaining principal.`);
      const bestSavings = Math.max(comparison.a.savingsVsCurrent, comparison.b.savingsVsCurrent);
      set('offers-current', bestSavings === 0 ? 'The less costly new offer matches keeping the current loan at this date.' : bestSavings > 0 ? `The less costly new offer also saves ${money(bestSavings, 2)} versus keeping the current loan at this date.` : `Keeping the current loan costs at least ${money(-bestSavings, 2)} less than either new offer at this date.`);
      const positions = [comparison.current, comparison.a, comparison.b];
      const rows: [string, string[], boolean?][] = [
        ['Monthly P&I', positions.map(p => money(p.schedule.monthlyPayment, 2))],
        ['Net transaction costs', positions.map(p => money(p.netFees, 2))],
        ['Transaction costs paid upfront', positions.map(p => money(p.upfrontFees, 2))],
        ['Starting principal', positions.map(p => money(p.schedule.initialBalance, 2))],
        [`Payments made in ${period}`, positions.map(p => money(p.paymentsMade, 2))],
        [`Principal remaining after ${period}`, positions.map(p => money(p.remainingBalance, 2))],
        ['Total: upfront costs + payments + debt', positions.map(p => money(p.totalCost, 2)), true],
        ['Net savings vs current (negative means additional cost)', positions.map(p => money(p.savingsVsCurrent, 2))],
        ['Cost break-even vs current', positions.map(p => p.id === 'current' ? '—' : breakLabel(p.costBreakEven))],
        ['Cash-flow break-even vs current', positions.map(p => p.id === 'current' ? '—' : breakLabel(p.cashBreakEven))],
      ];
      root.querySelector('[data-offers-rows]')!.innerHTML = rows.map(([label, values, total]) => `<tr${total ? ' data-offers-total' : ''}><th scope="row">${label}</th>${values.map(value => `<td>${value}</td>`).join('')}</tr>`).join('');
      const optionNames = { current: 'Current loan', a: 'Offer A', b: 'Offer B' };
      timelineRows.innerHTML = refinanceOfferTimeline(comparison).map(point => {
        const selected = point.months === comparison!.holdingMonths;
        const periodLabel = duration(point.months);
        const lowestLabel = `${point.lowestCostIds.length > 1 ? 'Tie: ' : ''}${point.lowestCostIds.map(id => optionNames[id]).join(' + ')}`;
        return `<tr data-offers-timeline-month="${point.months}" data-selected="${selected}"><th scope="row" tabindex="-1">${periodLabel}${selected ? '<small>Selected holding period</small>' : ''}</th>${point.costs.map(option => `<td>${money(option.totalCost, 2)}</td>`).join('')}<td>${lowestLabel}</td><td><button type="button" data-offers-horizon="${point.months}"${selected ? ' disabled' : ''}>${selected ? 'Selected' : `Use ${periodLabel}`}</button></td></tr>`;
      }).join('');
      set('offers-cost-cross', breakLabel(comparison.pairCostBreakEven)); set('offers-cash-cross', breakLabel(comparison.pairCashBreakEven));
      error.hidden = true; output.hidden = false; actions.forEach(button => { button.disabled = false; });
    } catch (caught) { fail(caught); }
    hooks.persist();
  }
  const recordCompare = () => { if (comparison) { hooks.start(); trackCalculatorEvent('refinance_offer_compare', 'refinance', false); } };
  details.addEventListener('toggle', () => { render(); hooks.persist(); });
  form.addEventListener('input', () => { copyStatus.hidden = true; render(); });
  form.addEventListener('submit', event => { event.preventDefault(); render(); recordCompare(); focusFormError(form, error, root.querySelector<HTMLFormElement>('.loan-form')!); });
  root.querySelectorAll<HTMLButtonElement>('[data-offers-years]').forEach(button => button.addEventListener('click', () => { hooks.changeHoldingYears(Number(button.dataset.offersYears)); render(); recordCompare(); }));
  timelineRows.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-offers-horizon]') : null;
    if (!button || !comparison || button.disabled) return;
    const months = Number(button.dataset.offersHorizon);
    hooks.changeHoldingYears(months / 12); render(); recordCompare();
    const destination = timelineRows.querySelector<HTMLElement>(`[data-offers-timeline-month="${months}"] th`);
    destination?.focus({ preventScroll: true });
    destination?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  });
  root.querySelectorAll<HTMLButtonElement>('[data-offer-copy]').forEach(button => button.addEventListener('click', () => {
    try {
      const id = button.dataset.offerCopy as 'a' | 'b'; const offer = hooks.mainOffer();
      input(`offer${id}Rate`).value = String(offer.annualRate); input(`offer${id}Years`).value = String(offer.months / 12);
      input(`offer${id}Charges`).value = String(offer.charges); input(`offer${id}Credit`).value = '0'; input(`offer${id}Financed`).checked = offer.financeFees;
      render();
      if (comparison) { copyStatus.textContent = `Main offer copied into ${id.toUpperCase()}. Its cost input is already after credits, so it is copied as charges with a zero credit here. Do not subtract the credit again.`; copyStatus.hidden = false; recordCompare(); }
    } catch (caught) { fail(caught); }
  }));
  root.querySelectorAll<HTMLButtonElement>('[data-offer-apply]').forEach(button => button.addEventListener('click', () => {
    render(); if (!comparison) return;
    if (hooks.apply(readOffer(button.dataset.offerApply as 'a' | 'b'))) trackCalculatorEvent('refinance_offer_apply', 'refinance', false);
  }));
  root.querySelector('[data-offers-download]')!.addEventListener('click', () => {
    render(); if (!comparison) return;
    const lines = ['Scenario,Holding months,Starting principal,Annual rate,New term months,Current statement or calculated PI,Charges before credit,Lender credit,Net fees,Fees financed,Upfront fees,Monthly PI,Modeled payoff months,Payments made,Remaining principal,Total cost,Net savings vs current'];
    const loan = hooks.loan();
    for (const position of [comparison.current, comparison.a, comparison.b]) {
      const quote = position.id === 'current' ? null : readOffer(position.id);
      lines.push([position.id === 'current' ? 'Keep current loan' : `Offer ${position.id.toUpperCase()}`, comparison.holdingMonths, position.schedule.initialBalance.toFixed(2), quote?.annualRate ?? loan.annualRate, quote?.months ?? '', comparison.current.schedule.monthlyPayment.toFixed(2), (quote?.charges ?? 0).toFixed(2), (quote?.credit ?? 0).toFixed(2), position.netFees.toFixed(2), quote?.financeFees ?? false, position.upfrontFees.toFixed(2), position.schedule.monthlyPayment.toFixed(2), position.schedule.rows.length, position.paymentsMade.toFixed(2), position.remainingBalance.toFixed(2), position.totalCost.toFixed(2), position.savingsVsCurrent.toFixed(2)].join(','));
    }
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'financial-calc-refinance-offer-comparison.csv'; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    trackCalculatorEvent('csv_download', 'refinance', false, 'offer_comparison');
  });
  const requestedPanel = () => window.location.hash === `#${timeline.id}` ? timeline : window.location.hash === `#${details.id}` ? details : null;
  const openRequested = () => { const panel = requestedPanel(); if (panel) { details.open = true; panel.open = true; render(); } };
  document.querySelectorAll<HTMLAnchorElement>(`a[href="#${details.id}"], a[href="#${timeline.id}"]`).forEach(link => link.addEventListener('click', () => { details.open = true; if (link.hash === `#${timeline.id}`) timeline.open = true; render(); }));
  window.addEventListener('hashchange', openRequested);
  if (requestedPanel()) document.fonts.ready.then(() => { openRequested(); requestedPanel()?.scrollIntoView({ block: 'start', behavior: 'instant' }); });
  return { render };
}
