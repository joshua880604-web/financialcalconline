import { amortize, breakEvenMonth, monthlyPayment, positionAt, refinanceSavings } from './mortgage';
import type { Schedule } from './mortgage';
import { duration, money, payoffDate } from './format';

interface Scenario { label: string; schedule: Schedule; }
interface ChartSeries { label: string; schedule: Schedule; color: string; }
const colors = ['#9aa8b9', '#4b65d8', '#418b7b'];
const commonFields = ['balance', 'rate', 'years'];

function drawChart(canvas: HTMLCanvasElement, series: ChartSeries[]) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.scale(ratio, ratio);
  const bounds = { left: 49, right: width - 12, top: 15, bottom: height - 29 };
  const maxMonths = Math.max(...series.map(item => item.schedule.rows.length), 1);
  const maxBalance = Math.max(...series.map(item => item.schedule.initialBalance), 1);
  const x = (month: number) => bounds.left + (bounds.right - bounds.left) * month / maxMonths;
  const y = (balance: number) => bounds.bottom - (bounds.bottom - bounds.top) * balance / maxBalance;
  context.font = '11px "DM Sans", sans-serif';
  context.fillStyle = '#7a8899';
  for (let tick = 0; tick <= 4; tick++) {
    const amount = maxBalance * tick / 4;
    const top = y(amount);
    context.strokeStyle = '#e9edf3';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(bounds.left, top);
    context.lineTo(bounds.right, top);
    context.stroke();
    context.textAlign = 'right';
    const amountLabel = amount >= 1000000 ? `$${(amount / 1000000).toFixed(1)}m` : `$${Math.round(amount / 1000)}k`;
    context.fillText(amountLabel, bounds.left - 10, top + 4);
  }
  for (let tick = 0; tick <= 4; tick++) {
    const month = Math.round(maxMonths * tick / 4);
    context.textAlign = tick === 0 ? 'left' : tick === 4 ? 'right' : 'center';
    context.fillText(tick === 0 ? 'Today' : `${+(month / 12).toFixed(1)} yrs`, x(month), height - 7);
  }
  series.forEach((item, index) => {
    const points = [{ month: 0, balance: item.schedule.initialBalance }, ...item.schedule.rows];
    if (index === 1) {
      context.beginPath();
      context.moveTo(x(0), bounds.bottom);
      points.forEach(point => context.lineTo(x(point.month), y(point.balance)));
      context.lineTo(x(points.at(-1)!.month), bounds.bottom);
      context.closePath();
      context.fillStyle = '#4b65d80a';
      context.fill();
    }
    context.beginPath();
    points.forEach((point, pointIndex) => {
      if (pointIndex === 0) context.moveTo(x(point.month), y(point.balance));
      else context.lineTo(x(point.month), y(point.balance));
    });
    context.strokeStyle = item.color;
    context.lineWidth = index === 0 ? 1.8 : 2.8;
    context.setLineDash(index === 0 ? [4, 5] : []);
    context.stroke();
    context.setLineDash([]);
    const last = points.at(-1)!;
    context.beginPath();
    context.arc(x(last.month), y(last.balance), 3, 0, Math.PI * 2);
    context.fillStyle = item.color;
    context.fill();
  });
}

function mountPlanner(root: HTMLElement) {
  const form = root.querySelector<HTMLFormElement>('form')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-chart]')!;
  const mode = root.dataset.mode!;
  const compact = root.dataset.compact === 'true';
  let scenarios: Scenario[] = [];
  let series: ChartSeries[] = [];

  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
  const value = (name: string, fallback = 0) => field(name) ? Number(field(name)!.value) : fallback;
  const set = (name: string, text: string) => { const element = root.querySelector(`[data-${name}]`); if (element) element.textContent = text; };

  try {
    const saved = { ...JSON.parse(sessionStorage.getItem('financial-calc:loan') || '{}'), ...JSON.parse(sessionStorage.getItem(`financial-calc:${mode}`) || '{}') };
    for (const [name, savedValue] of Object.entries(saved)) {
      const input = field(name);
      if (!input) continue;
      if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = savedValue === true;
      else if (typeof savedValue === 'number' && Number.isFinite(savedValue)) input.value = String(savedValue);
    }
    if (Object.keys(saved).length) set('example', 'Your numbers');
  } catch { /* The calculator also works when browser storage is unavailable. */ }

  function saveInputs() {
    const shared: Record<string, number | boolean> = {};
    const specific: Record<string, number | boolean> = {};
    for (const input of Array.from(form.elements)) {
      if (!(input instanceof HTMLInputElement || input instanceof HTMLSelectElement) || !input.name) continue;
      const inputValue = input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : Number(input.value);
      (commonFields.includes(input.name) ? shared : specific)[input.name] = inputValue;
    }
    try {
      sessionStorage.setItem('financial-calc:loan', JSON.stringify(shared));
      sessionStorage.setItem(`financial-calc:${mode}`, JSON.stringify(specific));
    } catch { /* Storage is optional. */ }
  }

  function render() {
    const error = root.querySelector<HTMLElement>('[data-error]')!;
    const download = root.querySelector<HTMLButtonElement>('[data-download]');
    try {
      if (!form.checkValidity()) throw new Error('Check the highlighted inputs. Enter a balance above zero and use values within the shown limits.');
      const balance = value('balance');
      const rate = value('rate');
      const months = Math.round(value('years') * 12);
      const basePayment = monthlyPayment(balance, rate, months);
      const current = amortize({ balance, annualRate: rate, months });
      let alternative: Schedule;
      if (mode === 'recast') {
        const lump = value('lump');
        if (lump >= balance) throw new Error('For a recast, enter a principal payment smaller than the remaining loan balance.');
        const fees = value('fees');
        alternative = amortize({ balance: balance - lump, annualRate: rate, months });
        const keepPayment = amortize({ balance: balance - lump, annualRate: rate, months, payment: basePayment });
        scenarios = [{ label: 'Keep current loan', schedule: current }, { label: 'Pay lump sum, keep payment', schedule: keepPayment }, { label: 'Recast your loan', schedule: alternative }];
        set('main-label', 'Your monthly payment after recast');
        set('main-value', money(alternative.monthlyPayment, 2));
        set('main-unit', '/mo');
        set('context', `${money(basePayment - alternative.monthlyPayment, 2)} less each month`);
        set('secondary-label', 'Net interest savings after fee');
        set('secondary-value', money(current.interest - alternative.interest - fees));
        set('tertiary-label', 'Original monthly payment');
        set('tertiary-value', money(basePayment, 2));
        set('series-label', 'With recast');
        set('chart-caption', compact ? 'Same rate. Same term. A smaller monthly commitment.' : `${money(lump)} paid toward principal now, plus a ${money(fees)} recast fee. Your original payoff term stays the same.`);
      } else if (mode === 'extra') {
        alternative = amortize({ balance, annualRate: rate, months, extraMonthly: value('extra'), lumpSum: value('lump'), lumpMonth: value('lumpMonth', 1) });
        scenarios = [{ label: 'Keep current loan', schedule: current }, { label: 'Your extra-payment plan', schedule: alternative }];
        set('main-label', 'Interest you could save');
        set('main-value', money(current.interest - alternative.interest));
        set('main-unit', '');
        set('context', `Mortgage-free ${duration(current.rows.length - alternative.rows.length)} sooner`);
        set('secondary-label', 'Your projected last payment');
        set('secondary-value', payoffDate(alternative.rows.length));
        set('tertiary-label', 'Regular payment with extra');
        set('tertiary-value', `${money(basePayment + value('extra'), 2)}/mo`);
        set('series-label', 'With extra payments');
        set('chart-caption', `${money(value('extra'))} extra each month. ${value('lump') ? `${money(value('lump'))} extra in month ${value('lumpMonth')}.` : 'Change the inputs to test a one-time payment too.'}`);
      } else {
        const fees = value('fees');
        const financeFees = (field('financeFees') as HTMLInputElement).checked;
        const upfront = financeFees ? 0 : fees;
        alternative = amortize({ balance: balance + (financeFees ? fees : 0), annualRate: value('newRate'), months: Math.round(value('newYears') * 12) });
        const hold = Math.round(value('holdYears', 5) * 12);
        const savings = refinanceSavings(current, alternative, upfront, hold);
        const breakEven = breakEvenMonth(current, alternative, upfront);
        const monthlyDifference = basePayment - alternative.monthlyPayment;
        scenarios = [{ label: 'Keep current loan', schedule: current }, { label: 'Refinance your loan', schedule: alternative }];
        set('main-label', 'Your refinanced monthly payment');
        set('main-value', money(alternative.monthlyPayment, 2));
        set('main-unit', '/mo');
        set('context', `${money(Math.abs(monthlyDifference), 2)} ${monthlyDifference >= 0 ? 'less' : 'more'} each month`);
        set('secondary-label', `Net savings after ${hold / 12} years`);
        set('secondary-value', money(savings));
        set('tertiary-label', 'Cost break-even');
        set('tertiary-value', breakEven === null ? 'No break-even' : breakEven === 0 ? 'Immediately' : duration(breakEven));
        set('series-label', 'With refinance');
        set('chart-caption', `${money(fees)} closing costs ${financeFees ? 'included in the new loan' : 'paid upfront'}. Net savings account for payments, costs, and remaining principal.`);
        const horizon = root.querySelector('[data-horizon]');
        if (horizon) {
          const original = positionAt(current, hold);
          const replacement = positionAt(alternative, hold);
          const cashBreakEven = monthlyDifference > 0 ? Math.ceil(upfront / monthlyDifference) : null;
          const cashExplanation = cashBreakEven === null ? 'is not reached through monthly payment savings.' : financeFees ? 'starts immediately because closing costs are financed. Interest on those costs is included in the cost comparison above.' : `takes ${duration(cashBreakEven)} using upfront costs divided by monthly payment savings. Cost break-even also accounts for the difference in remaining principal.`;
          horizon.innerHTML = `<h3>At the end of ${hold / 12} years</h3><div><span>Current loan balance<strong>${money(original.balance)}</strong></span><span>New loan balance<strong>${money(replacement.balance)}</strong></span><span>Net ${savings >= 0 ? 'savings' : 'additional cost'}<strong>${money(Math.abs(savings))}</strong></span></div><p>Cash-flow break-even ${cashExplanation}</p>`;
        }
      }
      series = [{ label: 'Current loan', schedule: current, color: colors[0] }, { label: 'Your plan', schedule: alternative, color: colors[1] }];
      drawChart(canvas, series);
      const comparison = root.querySelector('[data-comparison]');
      if (comparison) comparison.innerHTML = scenarios.map((item, index) => `<tr class="${index === scenarios.length - 1 ? 'selected-scenario' : ''}"><th scope="row"><span class="scenario-dot" style="background:${index === scenarios.length - 1 ? colors[1] : index === 0 ? colors[0] : colors[2]}"></span>${item.label}</th><td>${money(item.schedule.monthlyPayment + (mode === 'extra' && index === 1 ? value('extra') : 0), 2)}</td><td>${money(item.schedule.interest)}</td><td>${duration(item.schedule.rows.length)}</td></tr>`).join('');
      const table = root.querySelector('[data-schedule]');
      if (table) table.innerHTML = alternative.rows.map(row => `<tr><th scope="row">${row.month}</th><td>${money(row.payment, 2)}</td><td>${money(row.principal, 2)}</td><td>${money(row.interest, 2)}</td><td>${money(row.balance, 2)}</td></tr>`).join('');
      error.hidden = true;
      root.classList.remove('planner--invalid');
      if (download) download.disabled = false;
      saveInputs();
    } catch (caught) {
      error.textContent = caught instanceof Error ? caught.message : 'Check your loan details and try again.';
      error.hidden = false;
      root.classList.add('planner--invalid');
      if (download) download.disabled = true;
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    render();
    if (window.matchMedia('(max-width: 600px)').matches && !root.classList.contains('planner--invalid')) {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      root.querySelector('.results')?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
    }
  });
  form.addEventListener('input', () => { set('example', 'Your numbers'); render(); });
  root.querySelector('[data-reset]')?.addEventListener('click', () => { form.reset(); set('example', 'Example numbers'); render(); });
  root.querySelector('[data-download]')?.addEventListener('click', () => {
    const lines = ['Scenario,Month,Payment,Principal,Interest,Balance'];
    for (const scenario of scenarios) {
      lines.push(`"${scenario.label}",0,0,0,0,${scenario.schedule.initialBalance.toFixed(2)}`);
      lines.push(...scenario.schedule.rows.map(row => `"${scenario.label}",${row.month},${row.payment.toFixed(2)},${row.principal.toFixed(2)},${row.interest.toFixed(2)},${row.balance.toFixed(2)}`));
    }
    const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `financial-calc-${mode}-schedule.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  new ResizeObserver(() => drawChart(canvas, series)).observe(canvas.parentElement!);
  document.fonts.ready.then(() => drawChart(canvas, series));
  render();
}

export function mountPlanners() {
  document.querySelectorAll<HTMLElement>('[data-planner]').forEach(mountPlanner);
}
