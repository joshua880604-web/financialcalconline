import { amortize, breakEvenMonth, cashFlowBreakEvenMonth, compareCashBudget, minimumExtraMonthly, minimumRecastPrincipal, positionAt, refinanceSavings } from './mortgage';
import type { CashBudgetScenario, Loan, PayoffGoal, RecastPaymentTarget, Schedule } from './mortgage';
import { duration, money, payoffDate } from './format';
import { mortgageExampleInputs } from '../data/mortgage-examples';
import { trackCalculatorEvent } from './analytics';
import { mountRefinanceOffers } from './refinance-offer-ui';
import { mountExtraPaymentTiming } from './extra-payment-timing-ui';
import { netTransactionCosts } from './refinance-offers';
import { paymentFunding } from './payment-funding';
import { focusFormError, showFormFieldErrors } from './form-validation';
import { scenarioFields } from './scenario-link';
import type { CalculatorMode, SharedScenario } from './scenario-link';
import { mountScenarioSharing } from './scenario-sharing';

interface Scenario { label: string; schedule: Schedule; extraMonthly?: number; }
interface ChartSeries { label: string; schedule: Schedule; color: string; }
const colors = ['#9aa8b9', '#4b65d8', '#418b7b'];
const commonFields = ['balance', 'rate', 'years', 'payment'];
const budgetLabels = { current: 'Keep current loan', principal: 'Principal payment, keep payment', recast: 'Recast', refinance: 'Refinance' };

function downloadCsv(filename: string, lines: string[]) {
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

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
  const maxMonths = Math.max(...series.map(item => item.schedule.rows.length), 1);
  const maxBalance = Math.max(...series.map(item => item.schedule.initialBalance), 1);
  const fontSize = parseFloat(getComputedStyle(canvas).fontSize);
  context.font = `${fontSize}px "DM Sans", sans-serif`;
  const balanceLabel = (amount: number) => amount >= 1000000 ? `$${(amount / 1000000).toFixed(1)}m` : `$${Math.round(amount / 1000)}k`;
  const labelWidth = Math.max(...Array.from({ length: 5 }, (_, tick) => context.measureText(balanceLabel(maxBalance * tick / 4)).width));
  const bounds = { left: labelWidth + 14, right: width - 12, top: fontSize + 4, bottom: height - fontSize * 2.2 };
  const x = (month: number) => bounds.left + (bounds.right - bounds.left) * month / maxMonths;
  const y = (balance: number) => bounds.bottom - (bounds.bottom - bounds.top) * balance / maxBalance;
  context.fillStyle = '#607084';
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
    context.fillText(balanceLabel(amount), bounds.left - 10, top + 4);
  }
  const tickCount = bounds.right - bounds.left < fontSize * 22 ? 2 : 4;
  for (let tick = 0; tick <= tickCount; tick++) {
    const month = Math.round(maxMonths * tick / tickCount);
    context.textAlign = tick === 0 ? 'left' : tick === tickCount ? 'right' : 'center';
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
  if (root.dataset.plannerReady === 'true') return;
  const form = root.querySelector<HTMLFormElement>('form.loan-form')!;
  const budgetForm = root.querySelector<HTMLFormElement>('[data-budget-form]');
  const budgetDetails = root.querySelector<HTMLDetailsElement>('[data-budget-comparison]');
  const goalForm = root.querySelector<HTMLFormElement>('[data-goal-form]');
  const goalDetails = root.querySelector<HTMLDetailsElement>('[data-payoff-goal], [data-recast-goal]');
  const goalRequested = !!goalDetails && window.location.hash === `#${goalDetails.id}`;
  const offersForm = root.querySelector<HTMLFormElement>('[data-offers-form]');
  const offersDetails = root.querySelector<HTMLDetailsElement>('[data-offer-comparison]');
  let offersComparison: ReturnType<typeof mountRefinanceOffers> = null;
  const timingForm = root.querySelector<HTMLFormElement>('[data-timing-form]');
  const timingDetails = root.querySelector<HTMLDetailsElement>('[data-payment-timing]');
  let timingComparison: ReturnType<typeof mountExtraPaymentTiming> = null;
  const statementDetails = root.querySelector<HTMLDetailsElement>('[data-statement]')!;
  const scheduleDetails = root.querySelector<HTMLDetailsElement>('.schedule-details');
  const scheduleTable = root.querySelector<HTMLElement>('[data-schedule]');
  const fundingDetails = root.querySelector<HTMLDetailsElement>('[data-payment-funding]');
  const canvas = root.querySelector<HTMLCanvasElement>('[data-chart]')!;
  const mode = root.dataset.mode!;
  const compact = root.dataset.compact === 'true';
  let sharing: ReturnType<typeof mountScenarioSharing> = null;
  let importingScenario = false;
  let scenarios: Scenario[] = [];
  let series: ChartSeries[] = [];
  let budgetScenarios: CashBudgetScenario[] = [];
  let goal: PayoffGoal | null = null;
  let recastGoal: RecastPaymentTarget | null = null;
  let pendingSchedule: Schedule | null = null;
  let displayedSchedule: Schedule | null = null;
  let calculatorStarted = false;
  let calculationEventTimer: number | undefined;
  const clearCalculationEvent = () => { window.clearTimeout(calculationEventTimer); calculationEventTimer = undefined; };
  const startCalculator = () => {
    if (calculatorStarted) return;
    calculatorStarted = true;
    trackCalculatorEvent('calculator_start', mode, compact);
  };
  const recordCalculation = () => {
    clearCalculationEvent();
    if (!root.classList.contains('planner--invalid')) trackCalculatorEvent('calculation_complete', mode, compact);
  };

  const field = (name: string) => (form.elements.namedItem(name) || budgetForm?.elements.namedItem(name) || goalForm?.elements.namedItem(name) || offersForm?.elements.namedItem(name) || timingForm?.elements.namedItem(name)) as HTMLInputElement | HTMLSelectElement | null;
  const value = (name: string, fallback = 0) => field(name)?.value.trim() ? Number(field(name)!.value) : fallback;
  const set = (name: string, text: string) => { const element = root.querySelector(`[data-${name}]`); if (element) element.textContent = text; };
  const setTone = (name: string, tone: 'positive' | 'neutral' | 'caution') => {
    const element = root.querySelector<HTMLElement>(`[data-${name}]`);
    if (element) element.dataset.tone = tone;
  };
  type SavedInputs = Record<string, number | boolean | null>;
  interface PreviousInputs {
    fields: Record<string, string | boolean>;
    statementOpen: boolean;
    budgetOpen: boolean;
    goalOpen: boolean;
    offersOpen?: boolean;
    timingOpen?: boolean;
  }
  const previousInputsKey = `financial-calc:before-example:${mode}`;
  let previousInputs: PreviousInputs | null = null;
  const inputElements = () => [...Array.from(form.elements), ...Array.from(budgetForm?.elements || []), ...Array.from(goalForm?.elements || []), ...Array.from(offersForm?.elements || []), ...Array.from(timingForm?.elements || [])]
    .filter((input): input is HTMLInputElement | HTMLSelectElement => (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) && !!input.name);
  function savedInputs(key: string): SavedInputs {
    try { return JSON.parse(sessionStorage.getItem(key) || '{}') || {}; } catch { return {}; }
  }

  try {
    const saved = { ...savedInputs('financial-calc:loan'), ...savedInputs(`financial-calc:${mode}`) };
    for (const [name, savedValue] of Object.entries(saved)) {
      const input = field(name);
      if (!input) continue;
      if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = savedValue === true;
      else if (typeof savedValue === 'number' && Number.isFinite(savedValue)) input.value = String(savedValue);
      else if (savedValue === null) input.value = '';
    }
    statementDetails.open = !!field('payment')?.value;
    if (budgetDetails) budgetDetails.open = saved.budgetOpen === true;
    if (goalDetails) goalDetails.open = saved.goalOpen === true || goalRequested;
    if (offersDetails) offersDetails.open = saved.offersOpen === true || window.location.hash === `#${offersDetails.id}`;
    if (timingDetails) timingDetails.open = saved.timingOpen === true || window.location.hash === `#${timingDetails.id}`;
    if (Object.keys(saved).length) set('example', 'Saved numbers');
  } catch { /* The calculator also works when browser storage is unavailable. */ }

  if (!compact) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(previousInputsKey) || 'null');
      if (saved && saved.fields && typeof saved.fields === 'object' && !Array.isArray(saved.fields)
        && Object.values(saved.fields).every(value => typeof value === 'string' || typeof value === 'boolean')
        && [saved.statementOpen, saved.budgetOpen, saved.goalOpen].every(value => typeof value === 'boolean')
        && (saved.offersOpen === undefined || typeof saved.offersOpen === 'boolean')
        && (saved.timingOpen === undefined || typeof saved.timingOpen === 'boolean')) previousInputs = saved;
    } catch { /* Recovery still works in memory when storage is unavailable. */ }
  }

  function updateExamplePanel(message?: string) {
    const panel = root.querySelector<HTMLElement>('[data-example-session]');
    const status = root.querySelector<HTMLElement>('[data-example-status]');
    const restore = root.querySelector<HTMLButtonElement>('[data-restore-inputs]');
    const help = root.querySelector<HTMLElement>('[data-restore-help]');
    if (!panel || !status || !restore || !help) return;
    if (message !== undefined) { status.textContent = message; status.hidden = !message; }
    restore.hidden = help.hidden = previousInputs === null;
    panel.hidden = status.hidden && previousInputs === null;
  }

  function captureInputs(): PreviousInputs {
    return {
      fields: Object.fromEntries(inputElements().map(input => [input.name, input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : input.value])),
      statementOpen: statementDetails.open, budgetOpen: budgetDetails?.open ?? false, goalOpen: goalDetails?.open ?? false,
      offersOpen: offersDetails?.open ?? false,
      timingOpen: timingDetails?.open ?? false,
    };
  }

  function rememberPreviousInputs(snapshot?: PreviousInputs) {
    if (previousInputs) return;
    previousInputs = snapshot ?? captureInputs();
    try { sessionStorage.setItem(previousInputsKey, JSON.stringify(previousInputs)); } catch { /* In-memory recovery remains available. */ }
  }

  function clearPreviousInputs() {
    previousInputs = null;
    try { sessionStorage.removeItem(previousInputsKey); } catch { /* Storage is optional. */ }
  }

  function saveInputs() {
    if (importingScenario) return;
    sharing?.refresh();
    const shared = savedInputs('financial-calc:loan');
    const specific = savedInputs(`financial-calc:${mode}`);
    for (const input of inputElements()) {
      const inputValue = input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : input.value.trim() ? Number(input.value) : null;
      (commonFields.includes(input.name) ? shared : specific)[input.name] = inputValue;
    }
    if (budgetDetails) specific.budgetOpen = budgetDetails.open;
    if (goalDetails) specific.goalOpen = goalDetails.open;
    if (offersDetails) specific.offersOpen = offersDetails.open;
    if (timingDetails) specific.timingOpen = timingDetails.open;
    try {
      sessionStorage.setItem('financial-calc:loan', JSON.stringify(shared));
      sessionStorage.setItem(`financial-calc:${mode}`, JSON.stringify(specific));
    } catch { /* Storage is optional. */ }
  }

  function currentLoan(): Loan {
    return {
      balance: value('balance'), annualRate: value('rate'),
      months: field('years')!.value.trim() ? Math.round(value('years') * 12) : 600,
      payment: field('payment')!.value.trim() ? value('payment') : undefined,
    };
  }

  function renderBudget() {
    if (!budgetForm || !budgetDetails?.open) return;
    const error = root.querySelector<HTMLElement>('[data-budget-error]')!;
    const output = root.querySelector<HTMLElement>('[data-budget-output]')!;
    const download = root.querySelector<HTMLButtonElement>('[data-budget-download]')!;
    try {
      const validFields = showFormFieldErrors(budgetForm);
      if (root.classList.contains('planner--invalid')) throw new Error('Update the current mortgage inputs above before comparing the cash budget.');
      if (!validFields) throw new Error('Check the marked cash-budget fields.');
      if (!field('years')!.value.trim()) throw new Error('Enter the contractual remaining term above. The recast option needs it, even when you use a statement payment.');
      const holdingMonths = Math.round(value('budgetYears') * 12);
      const recastFee = mode === 'recast' ? value('fees') : value('budgetRecastFee');
      const recastExtra = mode === 'recast' ? value('recastExtra') : value('budgetRecastExtra');
      budgetScenarios = compareCashBudget({
        loan: currentLoan(), cashBudget: value('cashBudget'), holdingMonths,
        recastFee, recastExtraMonthly: recastExtra,
        refinanceRate: value('budgetRate'), refinanceMonths: Math.round(value('budgetTerm') * 12), refinanceFee: value('budgetFees'),
      });
      set('budget-heading', `At the end of ${duration(holdingMonths)}`);
      root.querySelector('[data-budget-rows]')!.innerHTML = budgetScenarios.map(option => `<tr><th scope="row">${budgetLabels[option.id]}${option.id === 'current' ? `<small>${money(value('cashBudget'), 2)} kept as cash</small>` : option.id === 'recast' && recastExtra ? `<small>Includes ${money(recastExtra, 2)}/mo extra</small>` : ''}</th><td>${money(option.upfrontCash, 2)}<small>${money(option.upfrontPrincipal, 2)} principal + ${money(option.upfrontFees, 2)} fees</small></td><td>${money(option.regularPayment, 2)}</td><td>${money(option.paymentsMade, 2)}</td><td>${money(option.remainingBalance, 2)}</td><td class="${option.savings >= 0 ? 'budget-saving' : 'budget-cost'}">${money(option.savings, 2)}</td></tr>`).join('');
      set('budget-summary', `The principal-payment option keeps your current monthly P&I. Recast uses the same ${value('rate')}% rate and ${duration(currentLoan().months)} remaining term, with a ${money(recastFee)} fee. Refinance uses ${value('budgetRate')}% for ${duration(Math.round(value('budgetTerm') * 12))}, with ${money(value('budgetFees'))} closing costs. Negative savings mean additional cost.`);
      output.hidden = false;
      error.hidden = true;
      download.disabled = false;
    } catch (caught) {
      error.textContent = caught instanceof Error ? caught.message : 'Check the cash budget and try again.';
      error.hidden = false;
      output.hidden = true;
      download.disabled = true;
      budgetScenarios = [];
    }
    saveInputs();
  }

  function renderRecastGoal() {
    const error = root.querySelector<HTMLElement>('[data-recast-goal-error]')!;
    const output = root.querySelector<HTMLElement>('[data-recast-goal-output]')!;
    const apply = root.querySelector<HTMLButtonElement>('[data-recast-goal-apply]')!;
    try {
      const validFields = showFormFieldErrors(goalForm!);
      // The existing principal payment is being replaced, so it need not be valid.
      if (['balance', 'rate', 'years', 'payment', 'fees', 'recastExtra'].some(name => !(field(name) as HTMLInputElement).checkValidity())) {
        throw new Error('Check your current balance, rate, contractual term, statement payment, fee and monthly extra above.');
      }
      if (!validFields) throw new Error('Enter a target monthly P&I between $0.01 and $50,000,000, with no more than two decimal places.');
      const loan = currentLoan();
      amortize(loan); // Validate any statement payment without using it as the target.
      recastGoal = minimumRecastPrincipal(loan, value('targetPayment'));
      const principal = recastGoal.principalPayment;
      const fee = principal > 0 ? value('fees') : 0;
      set('recast-goal-principal', money(principal, 2));
      set('recast-goal-payment', `${money(recastGoal.monthlyPayment, 2)}/mo`);
      set('recast-goal-cash', money(principal + fee, 2));
      set('recast-goal-planned', `${money(recastGoal.monthlyPayment + value('recastExtra'), 2)}/mo`);
      const currentPlan = pendingSchedule;
      const validCurrent = !!currentPlan && !root.classList.contains('planner--invalid');
      root.querySelector<HTMLElement>('[data-recast-current-output]')!.hidden = !validCurrent;
      root.querySelector<HTMLElement>('[data-recast-current-unavailable]')!.hidden = validCurrent;
      if (validCurrent && currentPlan) {
        set('recast-current-principal', money(value('lump'), 2));
        set('recast-current-payment', `${money(currentPlan.monthlyPayment, 2)}/mo`);
        set('recast-current-planned', `${money(currentPlan.monthlyPayment + value('recastExtra'), 2)}/mo`);
        set('recast-current-cash', money(value('lump') + value('fees'), 2));
        const cashChange = Math.round((principal + fee - value('lump') - value('fees')) * 100) / 100;
        const paymentChange = Math.round((recastGoal.monthlyPayment - currentPlan.monthlyPayment) * 100) / 100;
        const cashMeaning = cashChange === 0 ? 'uses the same upfront cash' : `uses ${money(Math.abs(cashChange), 2)} ${cashChange > 0 ? 'more' : 'less'} upfront cash`;
        const paymentMeaning = paymentChange === 0 ? 'keeps the same required P&I' : `makes required P&I ${money(Math.abs(paymentChange), 2)} ${paymentChange < 0 ? 'lower' : 'higher'} each month`;
        set('recast-goal-change', principal > 0 ? `Compared with your entered recast plan, the target preview ${cashMeaning} and ${paymentMeaning}.` : 'This model target needs no principal reduction or action fee. Your entered plan stays in place; confirm the actual required payment with your servicer.');
      } else {
        set('recast-goal-change', 'A valid target preview can replace the invalid principal amount. Correct the entered amount to see a before-and-after comparison.');
      }
      set('recast-goal-context', principal > 0
        ? `Using ${money(loan.balance, 2)} at ${loan.annualRate}% with ${duration(loan.months)} remaining, this principal reduction puts modeled required P&I at or below ${money(value('targetPayment'), 2)} per month.`
        : `The modeled payment for your current balance, rate and contractual term is already at or below ${money(value('targetPayment'), 2)}. No principal reduction or recast fee is needed to meet this model target; your plan has not changed.`);
      set('recast-goal-notes', principal > 0
        ? `${money(recastGoal.remainingBalance, 2)} remaining principal after the reduction. The entered ${money(fee, 2)} fee is paid separately. ${value('recastExtra') ? `Your ${money(value('recastExtra'), 2)} monthly extra stays in place, making the planned payment ${money(recastGoal.monthlyPayment + value('recastExtra'), 2)}.` : 'No voluntary monthly extra is included.'} The fixed worked examples use the inverse formula and can differ slightly because this helper searches rounded payments.`
        : 'This compares P&I recalculated from the remaining contractual term. If your statement payment differs, confirm the actual required amount with your servicer. An unchanged model target does not approve a change to your bill.');
      output.hidden = false;
      error.hidden = true;
      const alreadyApplied = validCurrent && principal > 0 && principal === value('lump');
      apply.disabled = principal === 0 || alreadyApplied;
      apply.textContent = alreadyApplied ? 'Already using this principal amount' : 'Use this principal amount';
    } catch (caught) {
      recastGoal = null;
      error.textContent = caught instanceof Error ? caught.message : 'Check the payment target and try again.';
      error.hidden = false;
      output.hidden = true;
      apply.disabled = true;
    }
    saveInputs();
  }

  function renderGoal() {
    if (!goalForm || !goalDetails?.open) return;
    if (mode === 'recast') { renderRecastGoal(); return; }
    const error = root.querySelector<HTMLElement>('[data-goal-error]')!;
    const output = root.querySelector<HTMLElement>('[data-goal-output]')!;
    const apply = root.querySelector<HTMLButtonElement>('[data-goal-apply]')!;
    try {
      const validFields = showFormFieldErrors(goalForm);
      if (root.classList.contains('planner--invalid') || !form.checkValidity()) throw new Error('Update the current mortgage and payment inputs above before finding a payoff target.');
      if (!validFields) throw new Error('Enter whole years from 0 to 50 and additional months from 0 to 11. Choose at least one month and no more than 50 years in total.');
      const currentPlan = pendingSchedule;
      if (!currentPlan) throw new Error('Update your current extra-payment plan above before comparing a payoff target.');
      const target = value('goalYears') * 12 + value('goalMonths');
      goal = minimumExtraMonthly({ ...currentLoan(), extraYearly: value('annual'), annualStartMonth: value('annualMonth', 12), lumpSum: value('lump'), lumpMonth: value('lumpMonth', 1) }, target, Number((field('extra') as HTMLInputElement).max));
      const monthlyChange = Math.round((goal.extraMonthly - value('extra')) * 100) / 100;
      const payoffChange = currentPlan.rows.length - goal.schedule.rows.length;
      const interestChange = Math.round((currentPlan.interest - goal.schedule.interest) * 100) / 100;
      set('goal-current-extra', `${money(value('extra'), 2)}/mo`);
      set('goal-current-payment', `${money(currentPlan.monthlyPayment + value('extra'), 2)}/mo`);
      set('goal-current-payoff', duration(currentPlan.rows.length));
      set('goal-current-interest', money(currentPlan.interest, 2));
      set('goal-extra', `${money(goal.extraMonthly, 2)}/mo`);
      set('goal-payment', `${money(goal.schedule.monthlyPayment + goal.extraMonthly, 2)}/mo`);
      set('goal-payoff', duration(goal.schedule.rows.length));
      set('goal-target-interest', money(goal.schedule.interest, 2));
      set('goal-context', currentPlan.rows.length <= target
        ? `Your current plan already reaches the ${duration(target)} target. The preview uses the smallest modeled monthly extra: ${money(goal.extraMonthly, 2)}, above your scheduled P&I. A lower extra can mean paying for longer.`
        : `To finish within ${duration(target)}, this model needs at least ${money(goal.extraMonthly, 2)} extra each month, above your current P&I.`);
      const budgetMeaning = monthlyChange === 0 ? 'keeps the same planned regular monthly amount' : `${monthlyChange > 0 ? 'adds' : 'removes'} ${money(Math.abs(monthlyChange), 2)} ${monthlyChange > 0 ? 'to' : 'from'} the planned regular monthly amount`;
      const payoffMeaning = payoffChange === 0 ? 'finishes in the same modeled month' : `finishes ${duration(Math.abs(payoffChange))} ${payoffChange > 0 ? 'earlier' : 'later'}`;
      const interestMeaning = interestChange === 0 ? 'has the same future loan interest' : `has ${money(Math.abs(interestChange), 2)} ${interestChange > 0 ? 'less' : 'more'} future loan interest`;
      set('goal-change', `Compared with your current extra-payment plan, the target preview ${budgetMeaning}, ${payoffMeaning}, and ${interestMeaning}.`);
      const extras = [
        value('annual') ? `${money(value('annual'), 2)} yearly from month ${value('annualMonth', 12)}${value('annualMonth', 12) > goal.schedule.rows.length ? ' (after the preview payoff; not used in that plan)' : ''}` : '',
        value('lump') ? `${money(value('lump'), 2)} once in month ${value('lumpMonth', 1)}${value('lumpMonth', 1) > goal.schedule.rows.length ? ' (after the preview payoff; not used in that plan)' : ''}` : '',
      ].filter(Boolean);
      set('goal-notes', `${extras.length ? `Entries kept for both plans: ${extras.join(' and ')}.` : 'No yearly or one-time extras are included.'} Payments stop at each plan’s payoff and the final payment can be smaller. Regular monthly amounts exclude those yearly and one-time additions.`);
      output.hidden = false;
      error.hidden = true;
      apply.disabled = monthlyChange === 0;
      apply.textContent = monthlyChange === 0 ? 'Already using this monthly extra' : 'Use this monthly extra';
    } catch (caught) {
      goal = null;
      error.textContent = caught instanceof Error ? caught.message : 'Check the payoff target and try again.';
      error.hidden = false;
      output.hidden = true;
      apply.disabled = true;
    }
    saveInputs();
  }

  function renderFunding() {
    if (!fundingDetails) return;
    const output = fundingDetails.querySelector<HTMLElement>('[data-funding-output]')!;
    const error = fundingDetails.querySelector<HTMLElement>('[data-funding-error]')!;
    const valid = !!pendingSchedule && !root.classList.contains('planner--invalid');
    output.hidden = !valid;
    error.hidden = valid;
    if (!valid || !pendingSchedule) return;
    const funding = paymentFunding(pendingSchedule);
    const setFunding = (key: string, text: string) => { fundingDetails.querySelector<HTMLElement>(`[data-funding-${key}]`)!.textContent = text; };
    setFunding('period', funding.paymentMonths < 12 ? `Through payoff in ${funding.paymentMonths} payment ${funding.paymentMonths === 1 ? 'month' : 'months'}` : 'First 12 payment months');
    setFunding('payments', money(funding.payments, 2));
    setFunding('extra', money(funding.extraPrincipal, 2));
    setFunding('largest', money(funding.largestPayment, 2));
    setFunding('peak-month', `First occurs in month ${funding.largestMonth}.`);
    setFunding('through-payoff', money(funding.extraThroughPayoff, 2));
  }

  function renderSchedule() {
    if (!scheduleTable) return;
    if (!scheduleDetails?.open || !pendingSchedule || root.classList.contains('planner--invalid')) {
      if (displayedSchedule) scheduleTable.replaceChildren();
      displayedSchedule = null;
      return;
    }
    if (displayedSchedule === pendingSchedule) return;
    scheduleTable.innerHTML = pendingSchedule.rows.map(row => `<tr><th scope="row">${row.month}</th><td>${money(row.payment, 2)}</td><td>${money(row.principal, 2)}</td><td>${money(row.interest, 2)}</td><td>${money(row.balance, 2)}</td>${mode === 'extra' ? `<td>${money(row.extraPrincipal, 2)}</td>` : ''}</tr>`).join('');
    displayedSchedule = pendingSchedule;
  }

  function render() {
    const error = root.querySelector<HTMLElement>('[data-error]')!;
    const download = root.querySelector<HTMLButtonElement>('[data-download]');
    try {
      (field('years') as HTMLInputElement).required = mode === 'recast' || !field('payment')!.value.trim();
      if (!showFormFieldErrors(form)) throw new Error('Check the marked fields above. Enter a balance above zero and use values within the shown limits.');
      const balance = value('balance');
      const rate = value('rate');
      const loan = currentLoan();
      const months = loan.months;
      const current = amortize(loan);
      const basePayment = current.monthlyPayment;
      let alternative: Schedule;
      if (mode === 'recast') {
        const lump = value('lump');
        if (lump >= balance) throw new Error('For a recast, enter a principal payment smaller than the remaining loan balance.');
        const fees = value('fees');
        const recastExtra = value('recastExtra');
        alternative = amortize({ balance: balance - lump, annualRate: rate, months, extraMonthly: recastExtra });
        const keepPayment = amortize({ balance: balance - lump, annualRate: rate, months, payment: basePayment });
        scenarios = [{ label: 'Keep current loan', schedule: current }, { label: 'Pay lump sum, keep payment', schedule: keepPayment }, { label: recastExtra ? 'Recast + extra payments' : 'Recast your loan', schedule: alternative, extraMonthly: recastExtra }];
        set('main-label', 'Your required payment after recast');
        set('main-value', money(alternative.monthlyPayment, 2));
        set('main-unit', '/mo');
        const difference = Math.round((basePayment - alternative.monthlyPayment) * 100) / 100;
        const netInterestSavings = Math.round((current.interest - alternative.interest - fees) * 100) / 100;
        set('context', recastExtra ? `${money(alternative.monthlyPayment + recastExtra, 2)}/mo planned, including ${money(recastExtra, 2)} extra` : difference === 0 ? 'Same required monthly P&I' : `${money(Math.abs(difference), 2)} ${difference > 0 ? 'less' : 'more'} each month`);
        setTone('context', recastExtra || difference === 0 ? 'neutral' : difference > 0 ? 'positive' : 'caution');
        set('secondary-label', netInterestSavings < 0 ? 'Additional interest and fee cost' : 'Net interest savings after fee');
        set('secondary-value', money(Math.abs(netInterestSavings), netInterestSavings !== 0 && Math.abs(netInterestSavings) < 1 ? 2 : 0));
        setTone('secondary-value', netInterestSavings < 0 ? 'caution' : netInterestSavings > 0 ? 'positive' : 'neutral');
        const paymentMeaning = difference < 0 ? `The recalculated minimum is ${money(Math.abs(difference), 2)} higher than the current P&I. Check your statement payment and remaining contractual term.` : difference === 0 ? 'The required P&I is unchanged at these inputs.' : `The required P&I is ${money(difference, 2)} lower each month; escrow and insurance can change separately.`;
        set('result-reading', `${paymentMeaning} Upfront cash is ${money(lump + fees, 2)}, including the principal payment and fee. ${recastExtra ? 'The planned extra affects interest and payoff time while the required minimum stays separate.' : 'The interest metric compares future loan interest and the fee through payoff; the principal payment reduces debt.'}`);
        set('tertiary-label', 'Current monthly payment');
        set('tertiary-value', money(basePayment, 2));
        set('series-label', 'With recast');
        set('chart-caption', compact ? 'Same rate. The new required payment uses the remaining contractual term.' : `${money(lump)} paid toward principal now, plus a ${money(fees)} recast fee. ${recastExtra ? `Your required payment uses the original term. Paying ${money(recastExtra, 2)} extra each month projects payoff in ${duration(alternative.rows.length)}.` : 'The new required payment uses your remaining contractual term.'}`);
      } else if (mode === 'extra') {
        alternative = amortize({ ...loan, extraMonthly: value('extra'), extraYearly: value('annual'), annualStartMonth: value('annualMonth', 12), lumpSum: value('lump'), lumpMonth: value('lumpMonth', 1) });
        scenarios = [{ label: 'Keep current loan', schedule: current }, { label: 'Your extra-payment plan', schedule: alternative, extraMonthly: value('extra') }];
        set('main-label', 'Interest you could save');
        set('main-value', money(current.interest - alternative.interest));
        set('main-unit', '');
        const monthsSaved = current.rows.length - alternative.rows.length;
        const interestSaved = Math.round((current.interest - alternative.interest) * 100) / 100;
        set('context', monthsSaved > 0 ? `Mortgage-free ${duration(monthsSaved)} sooner` : monthsSaved === 0 ? 'Same modeled payoff month' : `Paid off ${duration(-monthsSaved)} later`);
        setTone('context', monthsSaved > 0 ? 'positive' : monthsSaved === 0 ? 'neutral' : 'caution');
        setTone('secondary-value', 'neutral');
        const ignoredExtras: string[] = [];
        if (value('annual') > 0 && value('annualMonth', 12) > alternative.rows.length) ignoredExtras.push(`The yearly extra starts in month ${value('annualMonth', 12)}, after payoff, so it is not applied.`);
        if (value('lump') > 0 && value('lumpMonth', 1) > alternative.rows.length) ignoredExtras.push(`The one-time extra is in month ${value('lumpMonth', 1)}, after payoff, so it is not applied.`);
        const payoffMeaning = monthsSaved > 0 ? `This plan finishes ${duration(monthsSaved)} earlier.` : monthsSaved < 0 ? `This plan finishes ${duration(-monthsSaved)} later.` : 'This plan finishes in the same modeled payment month as the current loan.';
        const interestMeaning = interestSaved === 0 ? 'Total modeled loan interest is unchanged.' : `Future loan interest is ${money(Math.abs(interestSaved), 2)} ${interestSaved > 0 ? 'lower' : 'higher'}.`;
        set('result-reading', `${payoffMeaning} ${interestMeaning} ${ignoredExtras.join(' ')}`.trim());
        set('secondary-label', 'Your projected last payment');
        set('secondary-value', payoffDate(alternative.rows.length));
        set('tertiary-label', 'Regular payment with extra');
        set('tertiary-value', `${money(basePayment + value('extra'), 2)}/mo`);
        set('series-label', 'With extra payments');
        set('chart-caption', `${money(value('extra'))} extra each month. ${money(value('annual'))} extra every 12 months, starting in month ${value('annualMonth', 12)}. ${value('lump') ? `${money(value('lump'))} extra in month ${value('lumpMonth')}.` : ''}`);
      } else {
        const fees = value('fees');
        const financeFees = (field('financeFees') as HTMLInputElement).checked;
        const upfront = financeFees ? 0 : fees;
        alternative = amortize({ balance: balance + (financeFees ? fees : 0), annualRate: value('newRate'), months: Math.round(value('newYears') * 12) });
        const hold = Math.round(value('holdYears', 5) * 12);
        const savings = refinanceSavings(current, alternative, upfront, hold);
        const breakEven = breakEvenMonth(current, alternative, upfront);
        const monthlyDifference = Math.round((basePayment - alternative.monthlyPayment) * 100) / 100;
        scenarios = [{ label: 'Keep current loan', schedule: current }, { label: 'Refinance your loan', schedule: alternative }];
        set('main-label', 'Your refinanced monthly payment');
        set('main-value', money(alternative.monthlyPayment, 2));
        set('main-unit', '/mo');
        set('context', monthlyDifference === 0 ? 'Same monthly P&I' : `${money(Math.abs(monthlyDifference), 2)} ${monthlyDifference > 0 ? 'less' : 'more'} each month`);
        setTone('context', monthlyDifference > 0 ? 'positive' : monthlyDifference === 0 ? 'neutral' : 'caution');
        set('secondary-label', `${savings < 0 ? 'Additional cost' : 'Net savings'} after ${duration(hold)}`);
        set('secondary-value', money(Math.abs(savings), savings !== 0 && Math.abs(savings) < 1 ? 2 : 0));
        setTone('secondary-value', savings < 0 ? 'caution' : savings > 0 ? 'positive' : 'neutral');
        const costMeaning = savings === 0 ? `The modeled costs are equal after ${duration(hold)}.` : `The new loan has ${money(Math.abs(savings), 2)} ${savings > 0 ? 'lower' : 'higher'} modeled cost after ${duration(hold)}.`;
        set('result-reading', `${costMeaning} This includes fees, payments made, and the principal still owed at that date.${financeFees ? ' Financed fees are counted in the new loan, including their interest.' : ''}`);
        set('tertiary-label', 'Cost break-even');
        set('tertiary-value', breakEven === null ? 'No break-even' : breakEven === 0 ? 'Immediately' : duration(breakEven));
        set('series-label', 'With refinance');
        set('chart-caption', `${money(fees)} closing costs ${financeFees ? 'included in the new loan' : 'paid upfront'}. Net savings account for payments, costs, and remaining principal.`);
        const horizon = root.querySelector('[data-horizon]');
        if (horizon) {
          const original = positionAt(current, hold);
          const replacement = positionAt(alternative, hold);
          const cashBreakEven = cashFlowBreakEvenMonth(current, alternative, upfront);
          const cashExplanation = cashBreakEven === null ? 'is not reached through cumulative payment savings.' : cashBreakEven === 0 ? `starts immediately because there are no upfront fees and the new payment is no higher.${financeFees ? ' Financed costs and their interest are included in the cost comparison above.' : ''}` : `first occurs after ${duration(cashBreakEven)}, when cumulative payment savings cover upfront fees. Payments stop at payoff. Cost break-even also accounts for the difference in remaining principal.`;
          horizon.innerHTML = `<h3>At the end of ${duration(hold)}</h3><div><span>Current loan balance<strong>${money(original.balance)}</strong></span><span>New loan balance<strong>${money(replacement.balance)}</strong></span><span>Net ${savings >= 0 ? 'savings' : 'additional cost'}<strong>${money(Math.abs(savings))}</strong></span></div><p>Cash-flow break-even ${cashExplanation}</p>`;
        }
      }
      series = [{ label: 'Current loan', schedule: current, color: colors[0] }, { label: 'Your plan', schedule: alternative, color: colors[1] }];
      drawChart(canvas, series);
      const comparison = root.querySelector('[data-comparison]');
      set('table-description', 'Monthly amounts include planned monthly extras. Yearly and one-time extras appear in the schedule.');
      if (comparison) comparison.innerHTML = scenarios.map((item, index) => `<tr class="${index === scenarios.length - 1 ? 'selected-scenario' : ''}"><th scope="row"><span class="scenario-dot" style="background:${index === scenarios.length - 1 ? colors[1] : index === 0 ? colors[0] : colors[2]}"></span>${item.label}</th><td>${money(item.schedule.monthlyPayment + (item.extraMonthly || 0), 2)}</td><td>${money(item.schedule.interest)}</td><td>${duration(item.schedule.rows.length)}</td></tr>`).join('');
      pendingSchedule = alternative;
      error.hidden = true;
      root.classList.remove('planner--invalid');
      const guidance = root.querySelector<HTMLElement>('[data-result-guidance]');
      if (guidance) guidance.hidden = false;
      renderSchedule();
      renderFunding();
      if (download) download.disabled = false;
      saveInputs();
      renderBudget();
      renderGoal();
      offersComparison?.render();
      timingComparison?.render();
    } catch (caught) {
      error.textContent = caught instanceof Error ? caught.message : 'Check your loan details and try again.';
      error.hidden = false;
      root.classList.add('planner--invalid');
      const guidance = root.querySelector<HTMLElement>('[data-result-guidance]');
      if (guidance) guidance.hidden = true;
      pendingSchedule = null;
      renderSchedule();
      renderFunding();
      if (download) download.disabled = true;
      renderBudget();
      renderGoal();
      offersComparison?.render();
      timingComparison?.render();
    }
    if (!importingScenario) sharing?.refresh();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    startCalculator();
    render();
    recordCalculation();
    focusFormError(form, root.querySelector<HTMLElement>('[data-error]')!);
    if (window.matchMedia('(max-width: 600px)').matches && !root.classList.contains('planner--invalid')) {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      root.querySelector('.results')?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'start' });
    }
  });
  scheduleDetails?.addEventListener('toggle', renderSchedule);
  function openRequestedSchedule() {
    if (fundingDetails && window.location.hash === `#${fundingDetails.id}`) fundingDetails.open = true;
    if (scheduleDetails && window.location.hash === `#${scheduleDetails.id}`) {
      scheduleDetails.open = true;
      renderSchedule();
    }
  }
  window.addEventListener('hashchange', openRequestedSchedule);
  if (scheduleDetails) {
    document.querySelectorAll<HTMLAnchorElement>('a[data-open-schedule]').forEach(link => {
      if (link.hash !== `#${scheduleDetails.id}`) return;
      link.addEventListener('click', () => {
        scheduleDetails.open = true;
        renderSchedule();
        scheduleDetails.querySelector('summary')?.focus({ preventScroll: true });
      });
    });
  }
  function markUserNumbers() {
    set('example', 'Your numbers');
    updateExamplePanel('');
  }
  form.addEventListener('input', () => {
    clearCalculationEvent();
    startCalculator();
    markUserNumbers();
    render();
    if (!root.classList.contains('planner--invalid')) calculationEventTimer = window.setTimeout(recordCalculation, 650);
  });
  root.querySelector('[data-reset]')?.addEventListener('click', () => {
    clearCalculationEvent();
    sharing?.clearReceived();
    form.reset(); budgetForm?.reset(); goalForm?.reset(); offersForm?.reset(); timingForm?.reset(); statementDetails.open = false;
    if (budgetDetails) budgetDetails.open = false;
    if (goalDetails) goalDetails.open = false;
    if (offersDetails) offersDetails.open = false;
    if (timingDetails) timingDetails.open = false;
    if (!compact) clearPreviousInputs();
    updateExamplePanel('');
    set('example', 'Example numbers'); render();
  });
  if (!compact) {
    root.querySelector('[data-restore-inputs]')?.addEventListener('click', () => {
      if (!previousInputs) return;
      clearCalculationEvent();
      const saved = previousInputs;
      sharing?.clearReceived();
      offersForm?.reset();
      timingForm?.reset();
      for (const input of inputElements()) {
        const stored = Object.prototype.hasOwnProperty.call(saved.fields, input.name) ? saved.fields[input.name] : undefined;
        if (input instanceof HTMLInputElement && input.type === 'checkbox' && typeof stored === 'boolean') input.checked = stored;
        else if (typeof stored === 'string') input.value = stored;
      }
      statementDetails.open = saved.statementOpen;
      if (budgetDetails) budgetDetails.open = saved.budgetOpen;
      if (goalDetails) goalDetails.open = saved.goalOpen;
      if (offersDetails) offersDetails.open = saved.offersOpen === true;
      if (timingDetails) timingDetails.open = saved.timingOpen === true;
      clearPreviousInputs();
      render();
      set('example', 'Restored numbers');
      updateExamplePanel('Previous inputs restored.');
      form.tabIndex = -1;
      form.focus({ preventScroll: true });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-recast-example], [data-planner-example]').forEach(button => button.addEventListener('click', () => {
      const exampleId = button.dataset.plannerExample || button.dataset.recastExample;
      const inputs = exampleId && mortgageExampleInputs[mode]?.[exampleId];
      if (!inputs) return;
      clearCalculationEvent();
      rememberPreviousInputs();
      form.reset(); budgetForm?.reset(); goalForm?.reset(); offersForm?.reset(); timingForm?.reset();
      for (const [name, savedValue] of Object.entries(inputs)) {
        const input = field(name);
        if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = savedValue === true;
        else if (input && (typeof savedValue === 'number' || savedValue === null)) input.value = savedValue === null ? '' : String(savedValue);
      }
      statementDetails.open = false;
      if (budgetDetails) budgetDetails.open = inputs.budgetOpen === true;
      if (goalDetails) goalDetails.open = false;
      if (offersDetails) offersDetails.open = inputs.offersOpen === true;
      if (timingDetails) timingDetails.open = false;
      render();
      trackCalculatorEvent('example_load', mode, compact);
      set('example', 'Worked example');
      updateExamplePanel(`${button.dataset.exampleLabel || button.dataset.recastExampleLabel} loaded. All inputs are hypothetical.`);
      const showSchedule = button.hasAttribute('data-example-schedule') && scheduleDetails;
      if (showSchedule) {
        scheduleDetails.open = true;
        renderSchedule();
      }
      const destination = inputs.offersOpen === true && offersDetails ? offersDetails : inputs.budgetOpen === true && budgetDetails ? budgetDetails : showSchedule ? scheduleDetails : root;
      destination.tabIndex = -1;
      destination.focus({ preventScroll: true });
      destination.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }));
  }
  root.querySelectorAll<HTMLButtonElement>('[data-annual-payments]').forEach(button => button.addEventListener('click', () => {
    startCalculator();
    markUserNumbers();
    try {
      field('annual')!.value = (amortize(currentLoan()).monthlyPayment * Number(button.dataset.annualPayments)).toFixed(2);
    } catch { /* render() shows the current-loan validation error. */ }
    render();
    recordCalculation();
  }));
  budgetDetails?.addEventListener('toggle', () => { renderBudget(); saveInputs(); });
  budgetForm?.addEventListener('submit', event => { event.preventDefault(); renderBudget(); focusFormError(budgetForm, root.querySelector<HTMLElement>('[data-budget-error]')!, form); });
  budgetForm?.addEventListener('input', () => { markUserNumbers(); renderBudget(); });
  root.querySelectorAll<HTMLButtonElement>('[data-budget-years]').forEach(button => button.addEventListener('click', () => {
    markUserNumbers();
    field('budgetYears')!.value = button.dataset.budgetYears!;
    renderBudget();
  }));
  goalDetails?.addEventListener('toggle', () => { renderGoal(); saveInputs(); });
  goalForm?.addEventListener('submit', event => { event.preventDefault(); renderGoal(); focusFormError(goalForm, root.querySelector<HTMLElement>(mode === 'recast' ? '[data-recast-goal-error]' : '[data-goal-error]')!, form); });
  goalForm?.addEventListener('input', () => renderGoal());
  root.querySelectorAll<HTMLButtonElement>('[data-goal-years]').forEach(button => button.addEventListener('click', () => {
    field('goalYears')!.value = button.dataset.goalYears!;
    field('goalMonths')!.value = '0';
    renderGoal();
  }));
  function openRequestedGoal() {
    if (goalDetails && window.location.hash === `#${goalDetails.id}`) { goalDetails.open = true; renderGoal(); }
  }
  window.addEventListener('hashchange', openRequestedGoal);
  if (goalDetails) document.querySelectorAll<HTMLAnchorElement>(`a[href="#${goalDetails.id}"]`).forEach(link => link.addEventListener('click', () => {
    goalDetails.open = true; renderGoal();
  }));
  root.querySelector('[data-recast-goal-apply]')?.addEventListener('click', () => {
    renderGoal();
    if (!recastGoal || recastGoal.principalPayment === 0 || recastGoal.principalPayment === value('lump')) return;
    clearCalculationEvent();
    rememberPreviousInputs();
    startCalculator();
    field('lump')!.value = recastGoal.principalPayment.toFixed(2);
    markUserNumbers();
    render();
    updateExamplePanel('Target principal applied. Restore previous inputs returns to your saved plan.');
    if (!root.classList.contains('planner--invalid')) trackCalculatorEvent('recast_goal_apply', mode, compact);
    recordCalculation();
    const result = root.querySelector<HTMLElement>('.results')!;
    result.tabIndex = -1;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  root.querySelector('[data-goal-apply]')?.addEventListener('click', () => {
    renderGoal();
    if (!goal || goal.extraMonthly === value('extra')) return;
    clearCalculationEvent();
    rememberPreviousInputs();
    startCalculator();
    field('extra')!.value = goal.extraMonthly.toFixed(2);
    markUserNumbers();
    render();
    updateExamplePanel('Payoff target applied. Restore previous inputs returns to your saved plan.');
    if (!root.classList.contains('planner--invalid')) trackCalculatorEvent('payoff_goal_apply', mode, compact);
    recordCalculation();
    const result = root.querySelector<HTMLElement>('.results')!;
    result.tabIndex = -1;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  root.querySelector('[data-budget-download]')?.addEventListener('click', () => {
    if (!budgetScenarios.length) return;
    if (calculationEventTimer !== undefined) recordCalculation();
    const lines = ['Scenario,Holding months,Cash budget,Upfront principal,Upfront fees,Upfront cash,Regular monthly PI,Payments made,Remaining balance,Total cost,Net savings vs current'];
    for (const option of budgetScenarios) {
      lines.push([`"${budgetLabels[option.id]}"`, Math.round(value('budgetYears') * 12), value('cashBudget').toFixed(2), ...[option.upfrontPrincipal, option.upfrontFees, option.upfrontCash, option.regularPayment, option.paymentsMade, option.remainingBalance, option.totalCost, option.savings].map(amount => amount.toFixed(2))].join(','));
    }
    downloadCsv(`financial-calc-${mode}-cash-budget.csv`, lines);
    trackCalculatorEvent('csv_download', mode, compact, 'cash_budget');
  });
  root.querySelector('[data-download]')?.addEventListener('click', () => {
    if (calculationEventTimer !== undefined) recordCalculation();
    const lines = [`Scenario,Month,Payment,Principal,Interest,Balance${mode === 'extra' ? ',Extra principal included' : ''}`];
    for (const scenario of scenarios) {
      lines.push(`"${scenario.label}",0,0,0,0,${scenario.schedule.initialBalance.toFixed(2)}${mode === 'extra' ? ',0.00' : ''}`);
      lines.push(...scenario.schedule.rows.map(row => `"${scenario.label}",${row.month},${row.payment.toFixed(2)},${row.principal.toFixed(2)},${row.interest.toFixed(2)},${row.balance.toFixed(2)}${mode === 'extra' ? `,${row.extraPrincipal.toFixed(2)}` : ''}`));
    }
    downloadCsv(`financial-calc-${mode}-schedule.csv`, lines);
    trackCalculatorEvent('csv_download', mode, compact, 'schedule');
  });
  offersComparison = mountRefinanceOffers(root, {
    loan: () => {
      if (['balance', 'rate', 'years', 'payment'].some(name => !(field(name) as HTMLInputElement).checkValidity())) throw new Error('Check the current mortgage balance, rate, remaining term or statement P&I above.');
      return currentLoan();
    },
    holdingMonths: () => {
      if (!(field('holdYears') as HTMLInputElement).checkValidity()) throw new Error('Enter a holding period of 1 month to 50 years above.');
      return Math.round(value('holdYears') * 12);
    },
    mainOffer: () => {
      if (['newRate', 'newYears', 'fees'].some(name => !(field(name) as HTMLInputElement).checkValidity())) throw new Error('Check the main offer’s rate, new term and transaction costs before copying it.');
      return { annualRate: value('newRate'), months: Math.round(value('newYears') * 12), charges: value('fees'), credit: 0, financeFees: (field('financeFees') as HTMLInputElement).checked };
    },
    apply: offer => {
      clearCalculationEvent(); rememberPreviousInputs(); startCalculator();
      field('newRate')!.value = String(offer.annualRate); field('newYears')!.value = String(offer.months / 12);
      field('fees')!.value = netTransactionCosts(offer.charges, offer.credit).toFixed(2);
      (field('financeFees') as HTMLInputElement).checked = offer.financeFees;
      markUserNumbers(); render();
      updateExamplePanel('Comparison offer applied. Restore previous inputs returns to your saved plan.');
      recordCalculation();
      const result = root.querySelector<HTMLElement>('.results')!;
      result.tabIndex = -1; result.focus({ preventScroll: true });
      result.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      return !root.classList.contains('planner--invalid');
    },
    changeHoldingYears: years => { clearCalculationEvent(); field('holdYears')!.value = String(years); markUserNumbers(); render(); },
    persist: saveInputs, start: startCalculator,
  });
  timingComparison = mountExtraPaymentTiming(root, {
    loan: () => {
      if (['balance', 'rate', 'years', 'payment'].some(name => !(field(name) as HTMLInputElement).checkValidity())) throw new Error('Check the current balance, rate, remaining term or statement P&I above.');
      return currentLoan();
    },
    currentExtras: () => {
      if (['extra', 'annual', 'annualMonth', 'lump', 'lumpMonth'].some(name => !(field(name) as HTMLInputElement).checkValidity())) return null;
      return { extraMonthly: value('extra'), extraYearly: value('annual'), annualStartMonth: value('annualMonth'), lumpSum: value('lump'), lumpMonth: value('lumpMonth') };
    },
    apply: extras => {
      clearCalculationEvent(); rememberPreviousInputs(); startCalculator();
      field('extra')!.value = extras.extraMonthly.toFixed(2); field('annual')!.value = extras.extraYearly.toFixed(2);
      field('annualMonth')!.value = String(extras.annualStartMonth); field('lump')!.value = '0'; field('lumpMonth')!.value = '1';
      markUserNumbers(); render();
      updateExamplePanel('Payment timing applied. Monthly, yearly and one-time extras were replaced. Restore previous inputs returns to your saved plan.');
      recordCalculation();
      const result = root.querySelector<HTMLElement>('.results')!;
      result.tabIndex = -1; result.focus({ preventScroll: true });
      result.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      return !root.classList.contains('planner--invalid');
    },
    persist: saveInputs, start: startCalculator,
  });
  new ResizeObserver(() => drawChart(canvas, series)).observe(canvas.parentElement!);
  document.fonts.ready.then(() => {
    drawChart(canvas, series);
    if (fundingDetails && window.location.hash === `#${fundingDetails.id}`) fundingDetails.scrollIntoView({ block: 'start', behavior: 'instant' });
    if (goalRequested && goalDetails && window.location.hash === `#${goalDetails.id}`) goalDetails.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  render();
  updateExamplePanel();
  openRequestedSchedule();
  if (!compact) {
    const activePanels = () => ({ budget: budgetDetails?.open ?? false, goal: goalDetails?.open ?? false, offers: offersDetails?.open ?? false, ...(timingDetails?.open ? { timing: true } : {}) });
    const collectScenario = (): SharedScenario => {
      const panels = activePanels();
      const inputs: SharedScenario['inputs'] = {};
      for (const name of scenarioFields(mode as CalculatorMode, panels)) {
        const input = field(name)!;
        inputs[name] = input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : input.value;
      }
      return { version: panels.timing ? 2 : 1, calculator: mode as CalculatorMode, inputs, panels };
    };
    const validSharedView = () => !root.classList.contains('planner--invalid') && [
      [budgetDetails, '[data-budget-error]'],
      [goalDetails, mode === 'recast' ? '[data-recast-goal-error]' : '[data-goal-error]'],
      [offersDetails, '[data-offers-error]'],
      [timingDetails, '[data-timing-error]'],
    ].every(([panel, selector]) => !(panel instanceof HTMLDetailsElement && panel.open) || root.querySelector<HTMLElement>(selector as string)?.hidden === true);
    const applySnapshot = (snapshot: PreviousInputs) => {
      form.reset(); budgetForm?.reset(); goalForm?.reset(); offersForm?.reset(); timingForm?.reset();
      for (const input of inputElements()) {
        const stored = snapshot.fields[input.name];
        if (input instanceof HTMLInputElement && input.type === 'checkbox') input.checked = stored === true;
        else if (typeof stored === 'string') input.value = stored;
      }
      statementDetails.open = snapshot.statementOpen;
      if (budgetDetails) budgetDetails.open = snapshot.budgetOpen;
      if (goalDetails) goalDetails.open = snapshot.goalOpen;
      if (offersDetails) offersDetails.open = snapshot.offersOpen === true;
      if (timingDetails) timingDetails.open = snapshot.timingOpen === true;
    };
    sharing = mountScenarioSharing(root, mode as CalculatorMode, {
      signature: () => JSON.stringify(captureInputs()),
      current: collectScenario,
      report: message => updateExamplePanel(message),
      read: () => {
        render();
        if (!validSharedView()) throw new Error('Correct the open comparisons.');
        return collectScenario();
      },
      load: scenario => {
        const saved = captureInputs();
        const incoming: PreviousInputs = { fields: scenario.inputs, statementOpen: !!scenario.inputs.payment, budgetOpen: scenario.panels.budget, goalOpen: scenario.panels.goal, offersOpen: scenario.panels.offers, timingOpen: scenario.panels.timing === true };
        clearCalculationEvent();
        importingScenario = true;
        try {
          applySnapshot(incoming);
          render();
          if (!validSharedView()) throw new Error('Invalid shared calculation.');
        } catch {
          applySnapshot(saved); render();
          throw new Error('Invalid shared calculation.');
        } finally { importingScenario = false; }
        rememberPreviousInputs(saved); saveInputs();
        set('example', 'Shared calculation');
        updateExamplePanel('');
      },
    });
  }
  // Enable inputs only after all submission handlers are installed. Without
  // JavaScript, native forms must not put loan values into a GET request.
  root.querySelectorAll<HTMLFormElement>('form').forEach(form => { form.inert = false; });
  root.querySelector<HTMLElement>('[data-calculator-availability]')!.hidden = true;
  root.dataset.plannerReady = 'true';
}

export function mountPlanners() {
  document.querySelectorAll<HTMLElement>('[data-planner]').forEach(mountPlanner);
}
