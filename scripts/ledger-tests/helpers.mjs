// Shared fakes for the ledger tests. No network, no Netlify, no model calls.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// Loaded inside each test (not at the top of the file) so a missing module fails that test by name.
export const loadLedger = () => require('../../netlify/functions/lib/ledger.js');
export const loadProxy = () => require('../../netlify/functions/github-proxy.js');
export const loadCandle = () => import('../../netlify/functions/candle.mjs');

export const CALL_FIELDS = [
  'ts', 'run_id', 'call_id', 'door', 'skill', 'step', 'model', 'prompt_version',
  'max_tokens_requested', 'max_tokens_used_cap', 'max_tokens_clamped',
  'input_tokens', 'output_tokens', 'cost_usd', 'price_missing', 'latency_ms', 'status', 'error_code',
];

// An in-memory stand-in for a Netlify Blobs store. It remembers every write, and any overwrite.
export function fakeStore() {
  const entries = new Map();
  const s = {
    entries, writes: 0, overwrites: 0,
    async setJSON(key, value) { s.writes++; if (entries.has(key)) s.overwrites++; entries.set(key, JSON.parse(JSON.stringify(value))); },
    records() { return [...entries.values()]; },
    keys() { return [...entries.keys()]; },
  };
  return s;
}
export function brokenStore() {
  const s = { attempts: 0, async setJSON() { s.attempts++; throw new Error('blobs are down'); } };
  return s;
}

// A stand-in for the model service. Remembers what it was sent.
export function fakeModel(reply = {}, status = 200) {
  const f = async (url, init) => { f.calls.push({ url, body: JSON.parse(init.body) }); return { ok: status >= 200 && status < 300, status, json: async () => reply }; };
  f.calls = [];
  return f;
}
export const modelReply = (text = '{"ok":true}', usage = { input_tokens: 1000, output_tokens: 500 }) =>
  ({ id: 'msg_test', type: 'message', role: 'assistant', content: [{ type: 'text', text }], stop_reason: 'end_turn', ...(usage ? { usage } : {}) });

let ipCounter = 0;
export const freshIp = () => '203.0.113.' + (++ipCounter);   // a new caller for each test, so rate limits do not leak between tests
export function proxyEvent(body, ip = freshIp()) {
  return { httpMethod: 'POST', headers: { origin: 'https://crankychickens.com', 'x-forwarded-for': ip }, body: JSON.stringify(body) };
}

// Fresh fakes wired into the real proxy handler and the real ledger module.
export function wireProxy({ store = fakeStore(), model = fakeModel(modelReply()) } = {}) {
  const ledger = loadLedger();
  const proxy = loadProxy();
  process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
  ledger.__resetForTests();
  ledger.__setStoreForTests(store);
  proxy.__test.setFetch(model);
  return { ledger, proxy, store, model };
}

export const candleFlags = () => [{
  label: 'Guest rooms', unit: '', check: true,
  values: [
    { value: 120, times: 1, sources: [{ where: 'page text', snippet: 'The henhouse has 120 guest rooms.' }] },
    { value: 140, times: 1, sources: [{ where: 'meta description', snippet: '140 rooms of pure comfort.' }] },
  ],
}];
