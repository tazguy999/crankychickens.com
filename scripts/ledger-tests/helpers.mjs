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

// A store that never answers: every write hangs for ever.
export function hangingStore() {
  const s = { attempts: 0, setJSON() { s.attempts++; return new Promise(() => {}); } };
  return s;
}
// A store that refuses its first `failures` writes at once, then works.
export function flakyStore(failures = 1) {
  const s = fakeStore();
  const write = s.setJSON;
  s.attempts = 0;
  s.setJSON = async (key, value) => { s.attempts++; if (s.attempts <= failures) throw new Error('blobs hiccup'); return write(key, value); };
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

// ── Step 3: run records ──
export const loadRunLib = () => require('../../js/ledger-run.js');   // the one file the browser and these tests share
export const TEST_MC_KEY = 'test-mc-key-not-real';
// A proxy request that carries the Mission Control key the way mission-control.html sends it.
export function keyedEvent(body, key = TEST_MC_KEY, ip = freshIp()) {
  process.env.MC_KEY = TEST_MC_KEY;
  const e = proxyEvent(body, ip);
  if (key) e.headers['x-mc-key'] = key;
  return e;
}
export const RUN_FIELDS = [
  'run_id', 'ts', 'door', 'actor_handle', 'pipeline', 'started', 'ended', 'steps', 'dinged_skills', 'infra_error_steps',
  'delivery_type', 'is_new_type', 'was_mapped', 'outcome', 'regenerate_count', 'spec_quality', 'exploratory',
];
export const INTERVENTION_FIELDS = ['intervention_id', 'ts', 'run_id', 'skill', 'reason_code', 'rater', 'retried'];
export const PIPELINE_STEPS = ['write-spec', 'type-resolution', 'sprite-gen', 'feature-build'];
// A delivery-log entry shaped like the ones approve() in mission-control.html writes, with the app's real step strings.
export function deliveryEntry(over = {}) {
  return {
    id: 1766190000000, timestamp: '2026-12-19T20:00:00.000Z', submissionId: 1766189000000,
    kidName: 'Dragon Scribe', contribType: 'enemy', asked: 'a glowing fish', askedName: 'Glowfish',
    targetGame: 'In Space', targetZone: 'Moon Base',
    delivered: 'New fish "Glowfish" — sprite injected, config placed.', deliveryType: 'full_code',
    issues: [], commitSha: null,
    stepResults: {
      'write-spec': '✅ A glowing fish that swims side to side',
      'type-resolution': '✨ New type "fish" — generating sprite',
      'sprite-gen': '✨ New drawCharacter_fish created',
      'feature-build': '✅ placed at screen 2',
    },
    dingedSkills: [], isNewType: true,
    ...over,
  };
}

// Strings shaped like the ones a reviewer got stored: short, lower-case, hyphenated. They pass any
// "short label" pattern, so only a fixed list (or an id pattern) keeps them out.
export const KID_LABELS = ['emma-smith-age-7', 'kidname', 'Emma', 'emma_smith', 'e'];
