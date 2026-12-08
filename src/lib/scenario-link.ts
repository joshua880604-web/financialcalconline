export type CalculatorMode = 'recast' | 'extra' | 'refinance';
export interface SharedScenario {
  version: 1 | 2;
  calculator: CalculatorMode;
  inputs: Record<string, string | boolean>;
  panels: { budget: boolean; goal: boolean; offers: boolean; timing?: boolean };
}

export const scenarioPrefix = '#scenario=';
export const maxScenarioLength = 8000;
const mainFields: Record<CalculatorMode, string[]> = {
  recast: ['balance', 'rate', 'years', 'payment', 'lump', 'fees', 'recastExtra'],
  extra: ['balance', 'rate', 'years', 'payment', 'extra', 'annual', 'annualMonth', 'lump', 'lumpMonth'],
  refinance: ['balance', 'rate', 'years', 'payment', 'newRate', 'newYears', 'fees', 'financeFees', 'holdYears'],
};
const budgetFields = ['cashBudget', 'budgetYears', 'budgetRate', 'budgetTerm', 'budgetFees'];
const offerFields = ['offeraRate', 'offeraYears', 'offeraCharges', 'offeraCredit', 'offeraFinanced', 'offerbRate', 'offerbYears', 'offerbCharges', 'offerbCredit', 'offerbFinanced'];
const booleans = new Set(['financeFees', 'offeraFinanced', 'offerbFinanced']);
const invalid = () => new Error('This calculation link is invalid or uses an unsupported version.');
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const exactKeys = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));

export function scenarioFields(mode: CalculatorMode, panels: SharedScenario['panels']): string[] {
  return [
    ...mainFields[mode],
    ...(panels.budget ? [...budgetFields, ...(mode === 'recast' ? [] : ['budgetRecastFee', 'budgetRecastExtra'])] : []),
    ...(panels.goal ? mode === 'recast' ? ['targetPayment'] : ['goalYears', 'goalMonths'] : []),
    ...(panels.offers ? offerFields : []),
    ...(mode === 'extra' && panels.timing ? ['timingBudget'] : []),
  ];
}

function validate(value: unknown, expectedMode: CalculatorMode): SharedScenario {
  if (!record(value) || !exactKeys(value, ['version', 'calculator', 'inputs', 'panels']) || ![1, 2].includes(value.version as number) || value.calculator !== expectedMode) throw invalid();
  const hasTiming = value.version === 2;
  if (!Object.hasOwn(mainFields, expectedMode) || !record(value.inputs) || !record(value.panels) || !exactKeys(value.panels, hasTiming ? ['budget', 'goal', 'offers', 'timing'] : ['budget', 'goal', 'offers'])) throw invalid();
  const panels = value.panels;
  if (hasTiming && (expectedMode !== 'extra' || panels.timing !== true)) throw invalid();
  if (Object.values(panels).some(flag => typeof flag !== 'boolean') || (expectedMode === 'refinance' && panels.goal) || (expectedMode !== 'refinance' && panels.offers)) throw invalid();
  const flags = { budget: panels.budget as boolean, goal: panels.goal as boolean, offers: panels.offers as boolean, ...(hasTiming ? { timing: true } : {}) };
  const fields = scenarioFields(expectedMode, flags);
  if (!exactKeys(value.inputs, fields)) throw invalid();
  const inputs: SharedScenario['inputs'] = {};
  for (const key of fields) {
    const input = value.inputs[key];
    if (booleans.has(key)) {
      if (typeof input !== 'boolean') throw invalid();
    } else {
      if (typeof input !== 'string' || input.length > 40) throw invalid();
      if (input === '' && ['payment', 'years'].includes(key)) { inputs[key] = input; continue; }
      if (!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(input) || !Number.isFinite(Number(input)) || Number(input) > 50000000) throw invalid();
    }
    inputs[key] = input;
  }
  return { version: hasTiming ? 2 : 1, calculator: expectedMode, inputs, panels: flags };
}

export function encodeScenario(scenario: SharedScenario): string {
  const clean = validate(scenario, scenario.calculator);
  const hash = scenarioPrefix + btoa(JSON.stringify(clean)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (hash.length > maxScenarioLength) throw invalid();
  return hash;
}

export function decodeScenario(hash: string, expectedMode: CalculatorMode): SharedScenario {
  if (!hash.startsWith(scenarioPrefix) || hash.length > maxScenarioLength) throw invalid();
  const body = hash.slice(scenarioPrefix.length);
  if (!body || !/^[a-zA-Z0-9_-]+$/.test(body)) throw invalid();
  try { return validate(JSON.parse(atob(body.replace(/-/g, '+').replace(/_/g, '/'))), expectedMode); }
  catch { throw invalid(); }
}

// Compare the included calculation, rather than numeric spelling or unrelated
// closed-panel defaults. Blank optional values remain distinct from zero.
export function scenarioIdentity(scenario: SharedScenario): string {
  return JSON.stringify([
    scenario.version, scenario.calculator, scenario.panels.budget, scenario.panels.goal, scenario.panels.offers, scenario.panels.timing === true,
    scenarioFields(scenario.calculator, scenario.panels).map(key => {
      const value = scenario.inputs[key];
      return [key, typeof value === 'boolean' || value === '' ? value : Number.isFinite(Number(value)) ? Number(value) : ['invalid', value]];
    }),
  ]);
}
