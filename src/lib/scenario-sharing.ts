import { decodeScenario, encodeScenario, scenarioIdentity } from './scenario-link';
import type { CalculatorMode, SharedScenario } from './scenario-link';
import { trackCalculatorEvent } from './analytics';
import { duration, money } from './format';

declare global { interface Window { financialCalcSharedHash?: string; } }
interface ShareHooks {
  read(): SharedScenario;
  load(scenario: SharedScenario): void;
  signature(): string;
  current(): SharedScenario;
  report(message: string): void;
}

export function mountScenarioSharing(root: HTMLElement, mode: CalculatorMode, hooks: ShareHooks) {
  const details = root.querySelector<HTMLDetailsElement>('[data-scenario-share]');
  if (!details) return null;
  const status = details.querySelector<HTMLElement>('[data-share-status]')!;
  const fallback = details.querySelector<HTMLElement>('[data-share-fallback]')!;
  const link = details.querySelector<HTMLInputElement>('[data-share-link]')!;
  const native = details.querySelector<HTMLButtonElement>('[data-share-native]')!;
  const pageUrl = details.dataset.pageUrl!;
  const receivedView = root.querySelector<HTMLElement>('[data-shared-view]')!;
  const receivedState = root.querySelector<HTMLElement>('[data-shared-state]')!;
  const revert = root.querySelector<HTMLButtonElement>('[data-shared-revert]')!;
  const receivedKey = `financial-calc:received:${mode}`;
  let received: SharedScenario | null = null;
  try {
    const stored = sessionStorage.getItem(receivedKey);
    if (stored) received = decodeScenario(stored, mode);
  } catch { try { sessionStorage.removeItem(receivedKey); } catch { /* Storage is optional. */ } }
  let signature = hooks.signature();
  let revision = 0;
  const message = (text: string) => { status.textContent = text; status.hidden = !text; };
  function syncReceived() {
    receivedView.hidden = received === null;
    if (!received) return;
    const changed = scenarioIdentity(hooks.current()) !== scenarioIdentity(received);
    const original = received.inputs;
    const term = original.years ? `${duration(Math.round(Number(original.years) * 12))} remaining` : `${money(Number(original.payment), 2)}/mo statement P&I`;
    root.querySelector<HTMLElement>('[data-shared-original]')!.textContent = `Original shared mortgage: ${money(Number(original.balance), 2)} balance at ${Number(original.rate)}%, ${term}.`;
    const plan = mode === 'recast'
      ? `Original recast plan: ${money(Number(original.lump), 2)} principal, ${money(Number(original.fees), 2)} cash fee, ${money(Number(original.recastExtra), 2)}/mo voluntary extra.`
      : mode === 'extra'
        ? `Original extras: ${money(Number(original.extra), 2)}/mo, ${money(Number(original.annual), 2)} yearly from month ${Number(original.annualMonth)}, ${money(Number(original.lump), 2)} once in month ${Number(original.lumpMonth)}.`
        : `Original main offer: ${Number(original.newRate)}% for ${duration(Math.round(Number(original.newYears) * 12))}, ${money(Number(original.fees), 2)} costs ${original.financeFees ? 'financed' : 'paid upfront'}; ${duration(Math.round(Number(original.holdYears) * 12))} holding period.`;
    root.querySelector<HTMLElement>('[data-shared-plan]')!.textContent = plan;
    const included = [received.panels.goal ? mode === 'recast' ? 'payment target' : 'payoff target' : '', received.panels.budget ? 'cash budget' : '', received.panels.offers ? 'two refinance offers' : '', received.panels.timing ? `payment timing with ${money(Number(original.timingBudget), 2)} annual budget` : ''].filter(Boolean);
    root.querySelector<HTMLElement>('[data-shared-included]')!.textContent = included.length ? `Included comparisons: ${included.join(', ')}.` : 'Main calculation only.';
    receivedState.textContent = changed ? 'Your current inputs or included comparisons differ from the shared calculation.' : 'You are viewing the original shared inputs.';
    revert.disabled = !changed;
    root.querySelector<HTMLElement>('[data-example]')!.textContent = changed ? 'Edited shared plan' : 'Shared calculation';
  }
  const clearOutput = () => { revision++; message(''); fallback.hidden = true; link.value = ''; };
  const refresh = () => {
    const current = hooks.signature();
    if (signature === current) return;
    signature = current; clearOutput(); syncReceived();
  };
  const clearReceived = () => {
    received = null; receivedView.hidden = true; clearOutput();
    receivedView.querySelectorAll<HTMLElement>('[data-shared-original], [data-shared-plan], [data-shared-included], [data-shared-state]').forEach(element => { element.textContent = ''; });
    revert.disabled = true;
    try { sessionStorage.removeItem(receivedKey); } catch { /* Storage is optional. */ }
  };
  const showLink = (url: string) => {
    fallback.hidden = false; link.value = url; link.focus({ preventScroll: true }); link.select();
    message('Select and copy the link below.');
  };
  const calculationUrl = () => pageUrl + encodeScenario(hooks.read());
  async function copy(url: string, scenario: boolean) {
    fallback.hidden = true; link.value = ''; message('');
    const capturedRevision = revision;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      if (capturedRevision === revision) message(scenario ? 'Calculation link copied. Anyone with the link can view the included numbers.' : 'Page link copied without your numbers.');
      if (scenario) trackCalculatorEvent('scenario_share', mode, false);
    } catch {
      if (capturedRevision === revision) showLink(url);
    }
  }
  details.querySelector('[data-share-copy]')!.addEventListener('click', () => {
    try { void copy(calculationUrl(), true); }
    catch { message('Correct the main inputs and any open comparisons, or close a comparison to share only the current calculation. You can also copy the page link without numbers.'); }
  });
  details.querySelector('[data-share-page]')!.addEventListener('click', () => { void copy(pageUrl, false); });
  native.hidden = typeof navigator.share !== 'function';
  native.addEventListener('click', async () => {
    let url: string;
    try { url = calculationUrl(); }
    catch { message('Correct the main inputs and any open comparisons before sharing, or copy the page link without numbers.'); return; }
    const capturedRevision = revision;
    try {
      await navigator.share({ title: 'Financial Calc mortgage calculation', url });
      if (capturedRevision === revision) message('Calculation shared. The link includes your entered numbers.');
      trackCalculatorEvent('scenario_share', mode, false);
    } catch (error) {
      if (capturedRevision !== revision) return;
      if (error instanceof DOMException && error.name === 'AbortError') message('Sharing cancelled.');
      else showLink(url);
    }
  });
  root.querySelector('[data-share-open]')?.addEventListener('click', () => {
    details.open = true; details.querySelector('summary')!.focus({ preventScroll: true });
    details.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  revert.addEventListener('click', () => {
    if (!received || revert.disabled) return;
    try {
      hooks.load(received); syncReceived();
      receivedState.textContent = 'Shared calculation restored. Targets remain previews until applied.';
      const heading = receivedView.querySelector<HTMLElement>('h2')!;
      heading.focus({ preventScroll: true });
      trackCalculatorEvent('scenario_restore', mode, false);
    } catch { hooks.report('The original shared calculation could not be restored. Your current inputs are unchanged.'); }
  });
  const incoming = () => {
    const hash = window.financialCalcSharedHash;
    delete window.financialCalcSharedHash;
    if (!hash) return;
    try {
      const scenario = decodeScenario(hash, mode);
      hooks.load(scenario);
      received = scenario;
      try { sessionStorage.setItem(receivedKey, encodeScenario(scenario)); } catch { /* In-memory return remains available. */ }
      syncReceived();
      trackCalculatorEvent('scenario_load', mode, false);
    } catch { hooks.report('This shared calculation could not be loaded. Your current inputs are unchanged.'); }
  };
  window.addEventListener('financial-calc-scenario', incoming);
  details.querySelectorAll<HTMLButtonElement>('button').forEach(button => { button.disabled = false; });
  root.querySelector<HTMLButtonElement>('[data-share-open]')!.disabled = false;
  incoming();
  signature = hooks.signature();
  syncReceived();
  return { refresh, clearReceived };
}
