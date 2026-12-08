import { decodeScenario, encodeScenario } from './scenario-link';
import type { CalculatorMode, SharedScenario } from './scenario-link';
import { trackCalculatorEvent } from './analytics';

declare global { interface Window { financialCalcSharedHash?: string; } }
interface ShareHooks {
  read(): SharedScenario;
  load(scenario: SharedScenario): void;
  signature(): string;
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
  let signature = hooks.signature();
  let revision = 0;
  const message = (text: string) => { status.textContent = text; status.hidden = !text; };
  const refresh = () => {
    const current = hooks.signature();
    if (signature === current) return;
    signature = current; revision++; message(''); fallback.hidden = true; link.value = '';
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
  const incoming = () => {
    const hash = window.financialCalcSharedHash;
    delete window.financialCalcSharedHash;
    if (!hash) return;
    try {
      hooks.load(decodeScenario(hash, mode));
      trackCalculatorEvent('scenario_load', mode, false);
    } catch { hooks.report('This shared calculation could not be loaded. Your current inputs are unchanged.'); }
  };
  window.addEventListener('financial-calc-scenario', incoming);
  details.querySelectorAll<HTMLButtonElement>('button').forEach(button => { button.disabled = false; });
  root.querySelector<HTMLButtonElement>('[data-share-open]')!.disabled = false;
  incoming();
  signature = hooks.signature();
  return { refresh };
}
