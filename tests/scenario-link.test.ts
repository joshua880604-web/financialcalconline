import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeScenario, encodeScenario, scenarioFields, maxScenarioLength } from '../src/lib/scenario-link.ts';
import type { CalculatorMode, SharedScenario } from '../src/lib/scenario-link.ts';

const make = (calculator: CalculatorMode, panels = { budget: false, goal: false, offers: false }): SharedScenario => ({
  version: 1, calculator, panels,
  inputs: Object.fromEntries(scenarioFields(calculator, panels).map(key => [key, ['financeFees', 'offeraFinanced', 'offerbFinanced'].includes(key) ? false : key === 'payment' ? '' : '1'])),
});
const raw = (value: unknown) => '#scenario=' + btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

test('share links round-trip each calculator and keep numbers in a URL fragment', () => {
  for (const mode of ['recast', 'extra', 'refinance'] as const) {
    const scenario = make(mode); scenario.inputs.balance = '287654.32'; scenario.inputs.rate = '5.625';
    const hash = encodeScenario(scenario); assert.match(hash, /^#scenario=[a-zA-Z0-9_-]+$/);
    const url = new URL('https://financialcalconline.com/mortgage/test/' + hash);
    assert.equal(url.search, ''); assert.deepEqual(decodeScenario(url.hash, mode), scenario);
  }
});

test('open comparisons include their complete inputs with explicit checkbox booleans', () => {
  for (const mode of ['recast', 'extra', 'refinance'] as const) {
    const scenario = make(mode, { budget: true, goal: mode !== 'refinance', offers: mode === 'refinance' });
    if (mode === 'refinance') { scenario.inputs.financeFees = true; scenario.inputs.offeraFinanced = true; }
    assert.deepEqual(decodeScenario(encodeScenario(scenario), mode), scenario);
  }
});

test('statement-only loans preserve blank remaining terms and high-precision rate strings', () => {
  const scenario = make('extra');scenario.inputs.years = '';scenario.inputs.payment = '1950.00';scenario.inputs.rate = '5.123456789';
  assert.deepEqual(decodeScenario(encodeScenario(scenario), 'extra'), scenario);
});

test('wrong calculator, version and panel combinations cannot be silently imported', () => {
  assert.throws(() => decodeScenario(encodeScenario(make('recast')), 'extra'));
  assert.throws(() => decodeScenario(raw({ ...make('recast'), version: 2 }), 'recast'));
  assert.throws(() => decodeScenario(raw(make('recast', { budget: false, goal: false, offers: true })), 'recast'));
  assert.throws(() => decodeScenario(raw(make('refinance', { budget: false, goal: true, offers: false })), 'refinance'));
});

test('unknown, missing or private input fields are rejected rather than copied', () => {
  const scenario = make('recast');
  assert.throws(() => decodeScenario(raw({ ...scenario, inputs: { ...scenario.inputs, email: 'private@example.com' } }), 'recast'));
  const incomplete = { ...scenario.inputs }; delete incomplete.balance;
  assert.throws(() => decodeScenario(raw({ ...scenario, inputs: incomplete }), 'recast'));
  assert.throws(() => decodeScenario(raw({ ...scenario, inputs: { ...scenario.inputs, targetPayment: '2000' } }), 'recast'));
  assert.throws(() => decodeScenario(raw({ ...scenario, redirect: 'https://example.com' }), 'recast'));
});

test('non-numeric, non-finite, oversized and wrong-type amounts are rejected', () => {
  for (const value of ['<script>', 'Infinity', 'NaN', '-1', '1e999', '50000001', '1'.repeat(41), '', 350000, null, true]) {
    const scenario = make('recast');
    assert.throws(() => decodeScenario(raw({ ...scenario, inputs: { ...scenario.inputs, balance: value } }), 'recast'));
  }
  const scenario = make('refinance');
  assert.throws(() => decodeScenario(raw({ ...scenario, inputs: { ...scenario.inputs, financeFees: 'false' } }), 'refinance'));
});

test('corrupt links and non-record payloads fail without executing embedded content', () => {
  for (const hash of ['#recast-payment-target', '#scenario=', '#scenario=%%%',' #scenario=abc', '#scenario=' + 'a'.repeat(maxScenarioLength), raw(null), raw([]), raw('text')]) {
    assert.throws(() => decodeScenario(hash, 'recast'));
  }
  const scenario = make('recast');
  const poisoned = JSON.parse(JSON.stringify(scenario).replace('"inputs":{', '"inputs":{"__proto__":{"polluted":true},'));
  assert.throws(() => decodeScenario(raw(poisoned), 'recast'));
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('closed panels cannot carry hidden comparison settings', () => {
  const scenario = make('refinance');
  assert.throws(() => decodeScenario(raw({ ...scenario, inputs: { ...scenario.inputs, offeraRate: '5.5' } }), 'refinance'));
  assert.throws(() => decodeScenario(raw({ ...scenario, panels: { ...scenario.panels, offers: true } }), 'refinance'));
});
