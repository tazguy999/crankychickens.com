// ─────────────────────────────────────────────────────────────
//  ledger.js — the observability ledger (store: mc-ledger)
//  Definitions live in services/ledger/codebook.md. Read that first.
//
//  Rules this file enforces:
//  - One key per record, written once. Nothing is ever read back and rewritten.
//  - A record is built from an explicit field list. Every value is cleaned by that
//    field's own rule, so free text (prompts, submissions, names, addresses, keys)
//    has nowhere to go, whatever a caller passes in.
//  - A ledger failure never throws and never changes what the caller returns.
//    One try. One retry only when the first try failed fast (the store refused). A try that
//    timed out is never repeated, so a slow store costs one wait, not two. Then the record
//    is counted as dropped.
//
//  CommonJS so github-proxy.js can require it; candle.mjs imports it as a default import.
// ─────────────────────────────────────────────────────────────
const crypto = require('crypto');

const STORE_NAME = 'mc-ledger';
const WRITE_TIMEOUT_MS = 1500;          // per attempt, for writes nobody is waiting on (run and intervention records)
// Writes made while a caller waits for a model reply get far less. See the callers:
// github-proxy.js (claude_complete) and candle.mjs (the Candling review).
const CALL_WRITE_LIMITS = { timeoutMs: 250, totalMs: 300 };

const DOORS = ['portal:cannon-master', 'portal:dragon-scribe', 'nick', 'mission-control', 'candling', 'coop-support', 'gantt-funeral', 'am-i-evil', 'show-maker', 'ci', 'unknown'];
const STATUSES = ['ok', 'error', 'blocked_rate', 'blocked_budget'];
// Skill and step names are fixed lists: the names the pages and the Candling checker really send
// (games/cannon-master.html, games/dragon-scribe.html, nick.html, mission-control.html, candle.mjs,
// coop-support-background.mjs, gantt-funeral-background.mjs),
// plus the two pipeline skills that make no model call. A name that is not listed is stored as `other`.
// There is no pattern-matched label any more: a short tidy string can still be a child's name.
const CALL_SKILLS = [
  'write-spec', 'type-resolution', 'sprite-gen', 'feature-build',                 // Mission Control pipeline
  'orbital', 'new-screen', 'config-entry', 'episode-draft', 'build-it',           // Mission Control, other calls
  'submission-interpret',                                                         // Cannon Master portal
  'scribe-brief', 'scribe-chat',                                                  // Dragon Scribe portal (it also uses write-spec)
  'config-gen',                                                                   // nick.html
  'jaguar-review',                                                                // Candling
  'reboot-answer',                                                                // Coop Support
  'funeral-spec',                                                                 // The Gantt Funeral
  'pearl-look',                                                                   // Am I Evil? (a picture of a screen)
  'minisode-writer', 'maker-help',                                                // Show Maker (maker.html): the writer, and Scratchy picking a fix
  'other',
];
const CALL_STEPS = ['interpret', 'generate', 'generate-2', 'generate-new', 'repair', 'review', 'act', 'patch', 'brief', 'chat', 'other'];
const ERROR_CODES = ['no_api_key', 'missing_messages', 'invalid_messages', 'fetch_failed', 'bad_reply', 'timeout', 'rate_limited', 'budget_exhausted'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MODEL_ID = /^[a-z0-9._:-]{1,60}$/i;
const ISO_TS = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

// ── Value rules. Each takes anything and returns a safe value or null. ──
const clean = {
  // A name from a fixed list. Nothing sent → null. Anything sent that is not on the list → 'other'.
  named: list => v => (v === undefined || v === null ? null : list.includes(v) ? v : 'other'),
  // A run id: a UUID (what the browser makes), stored in lower case. Anything else is null.
  runId: v => (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null),
  // A record id made on the server (crypto.randomUUID). Anything else is null, and writeRecord makes a fresh one.
  id: v => (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null),
  ts: v => (typeof v === 'string' && ISO_TS.test(v) ? v : null),
  count: v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.round(v) : null),
  number: v => (typeof v === 'number' && Number.isFinite(v) ? v : null),
  flag: v => v === true,
  oneOf: (list, fallback = null) => v => (list.includes(v) ? v : fallback),
  hash12: v => (typeof v === 'string' && /^[0-9a-f]{12}$/.test(v) ? v : null),
  model: v => (typeof v === 'string' && MODEL_ID.test(v) ? v : 'unknown'),
  // An HTTP status or one of the server's own short codes. Never a message.
  code: v => (Number.isInteger(v) && v >= 100 && v <= 599 ? v : ERROR_CODES.includes(v) ? v : null),
};

// ── Record types: field name → value rule. The field list IS the allowlist. ──
const CALL_FIELDS = {
  ts: clean.ts,
  run_id: clean.runId,
  call_id: clean.id,
  door: clean.oneOf(DOORS, 'unknown'),
  skill: clean.named(CALL_SKILLS),
  step: clean.named(CALL_STEPS),
  model: clean.model,
  prompt_version: clean.hash12,
  max_tokens_requested: clean.count,
  max_tokens_used_cap: clean.count,
  max_tokens_clamped: clean.flag,
  input_tokens: clean.count,
  output_tokens: clean.count,
  cost_usd: clean.number,
  price_missing: clean.flag,
  latency_ms: clean.count,
  status: clean.oneOf(STATUSES, 'error'),
  error_code: clean.code,
};
const recordTypes = { call: CALL_FIELDS };

// Other record types (run records come next) register their own field list here.
// kind: short lowercase name, used as the key prefix. fields: { fieldName: ruleFunction }.
// The list must include `ts` and `<kind>_id`; writeRecord fills both when they are missing.
function defineRecordType(kind, fields) {
  if (typeof kind !== 'string' || !/^[a-z][a-z0-9_]{0,19}$/.test(kind)) throw new Error('ledger: bad record kind');
  if (recordTypes[kind]) throw new Error('ledger: record kind already defined: ' + kind);
  if (!fields || typeof fields !== 'object' || !fields.ts || !fields[kind + '_id']) throw new Error('ledger: a record type needs ts and ' + kind + '_id fields');
  for (const k of Object.keys(fields)) if (typeof fields[k] !== 'function') throw new Error('ledger: field ' + k + ' needs a rule function');
  recordTypes[kind] = { ...fields };
}

// ── Prices ──
let priceTable = null;
function prices() {
  if (!priceTable) {
    try { priceTable = require('../../../configs/model-prices.json').models || {}; } catch (e) { priceTable = {}; }
  }
  return priceTable;
}
// → { cost_usd, price_missing }. Never estimates: no confirmed price means null and price_missing true.
function costOf(model, inputTokens, outputTokens) {
  const p = Object.prototype.hasOwnProperty.call(prices(), model) ? prices()[model] : null;
  if (!p || typeof p.input_per_mtok !== 'number' || typeof p.output_per_mtok !== 'number') return { cost_usd: null, price_missing: true };
  if (typeof inputTokens !== 'number' || typeof outputTokens !== 'number') return { cost_usd: null, price_missing: false };
  const over = p.over_prompt_tokens;
  const tier = over && typeof over.threshold === 'number' && inputTokens > over.threshold ? over : p;
  const usd = (inputTokens * tier.input_per_mtok + outputTokens * tier.output_per_mtok) / 1e6;
  return { cost_usd: Math.round(usd * 1e8) / 1e8, price_missing: false };
}

// First 12 hex characters of the SHA-256 of a system prompt. The text itself is never kept.
function promptVersion(systemText) {
  if (typeof systemText !== 'string' || !systemText) return null;
  return crypto.createHash('sha256').update(systemText, 'utf8').digest('hex').slice(0, 12);
}

// Reads only door, skill, step and run_id from a request's `meta`. Everything else in it is ignored.
function readMeta(meta) {
  const m = meta && typeof meta === 'object' && !Array.isArray(meta) ? meta : {};
  return { door: CALL_FIELDS.door(m.door), skill: CALL_FIELDS.skill(m.skill), step: CALL_FIELDS.step(m.step), run_id: clean.runId(m.run_id) };
}

// ── The store ──
let testStore = null;
let dropped = 0;

// `lambdaEvent` is the event of a Lambda-compatible function (exports.handler). Those must call
// connectLambda(event) before getStore (see the @netlify/blobs README, "Lambda compatibility mode").
// Functions with a default export (candle.mjs) are set up by Netlify and pass nothing.
function resolveStore(lambdaEvent) {
  if (testStore) return testStore;
  const blobs = require('@netlify/blobs');
  if (lambdaEvent) blobs.connectLambda(lambdaEvent);
  return blobs.getStore(STORE_NAME);
}

function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => { const e = new Error('timeout'); e.ledgerTimeout = true; reject(e); }, ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

function applyFields(fields, data) {
  const record = {};
  for (const name of Object.keys(fields)) record[name] = fields[name](data ? data[name] : undefined);
  return record;
}

// Write one record of a defined kind. Never throws.
//   kind:   'call', or a kind added with defineRecordType
//   data:   plain object; only the kind's fields are kept, each through its rule
//   opts:   { lambdaEvent, timeoutMs, totalMs }
//           timeoutMs: the most one attempt may take (default 1500).
//           totalMs:   the most the whole write may take, retry included (default: two attempts' worth).
//           The retry happens only when the first attempt was refused, never after it timed out,
//           and it gets only what is left of totalMs.
// → { ok: true, key, record } or { ok: false }
// Key: <kind>/<YYYY-MM-DD>/<ts-compact>-<id>. The id is made here when the data has none, so a key is never reused.
async function writeRecord(kind, data, opts = {}) {
  try {
    const fields = recordTypes[kind];
    if (!fields) throw new Error('unknown kind');
    const idField = kind + '_id';
    const record = applyFields(fields, data);
    if (!record.ts) record.ts = new Date().toISOString();
    if (!record[idField]) record[idField] = crypto.randomUUID();
    const key = kind + '/' + record.ts.slice(0, 10) + '/' + record.ts.replace(/[-:.]/g, '') + '-' + record[idField];
    const ms = typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 ? opts.timeoutMs : WRITE_TIMEOUT_MS;
    const total = typeof opts.totalMs === 'number' && opts.totalMs > 0 ? opts.totalMs : ms * 2;
    const began = Date.now();
    const attempt = async (limit) => { const store = resolveStore(opts.lambdaEvent); await withTimeout(Promise.resolve().then(() => store.setJSON(key, record)), limit); };
    try { await attempt(Math.min(ms, total)); }
    catch (first) {
      if (first && first.ledgerTimeout) throw first;           // a slow store is not asked twice
      const left = total - (Date.now() - began);
      if (left < 5) throw first;
      await attempt(Math.min(ms, left));                       // one retry: same key, same contents
    }
    return { ok: true, key, record };
  } catch (e) {
    dropped++;
    try { console.error('[ledger] dropped a ' + String(kind).slice(0, 20) + ' record (dropped so far: ' + dropped + ')'); } catch (e2) {}
    return { ok: false };
  }
}

// A caller that had no time left for a write says so here, so the record still counts as dropped. Never throws.
function countDropped(kind) {
  dropped++;
  try { console.error('[ledger] skipped a ' + String(kind).slice(0, 20) + ' record: no time left (dropped so far: ' + dropped + ')'); } catch (e) {}
}

// Build a call record from what the server knows about one model-call attempt. Pure; no I/O.
//   info: { startedAt (ms epoch), door, skill, step, run_id, model, systemText,
//           maxTokensRequested, maxTokensUsed, usage ({input_tokens, output_tokens} from the API reply),
//           status, errorCode, latencyMs }
// `systemText` is hashed here and then forgotten.
function buildCallRecord(info) {
  const i = info && typeof info === 'object' ? info : {};
  const started = typeof i.startedAt === 'number' && Number.isFinite(i.startedAt) ? i.startedAt : Date.now();
  const usage = i.usage && typeof i.usage === 'object' ? i.usage : {};
  const model = clean.model(i.model);
  const input = clean.count(usage.input_tokens), output = clean.count(usage.output_tokens);
  const requested = clean.count(i.maxTokensRequested), used = clean.count(i.maxTokensUsed);
  const status = CALL_FIELDS.status(i.status);
  const cost = costOf(model, input, output);
  return applyFields(CALL_FIELDS, {
    ts: new Date(started).toISOString(),
    run_id: i.run_id,
    call_id: crypto.randomUUID(),
    door: i.door, skill: i.skill, step: i.step,
    model,
    prompt_version: promptVersion(i.systemText),
    max_tokens_requested: requested,
    max_tokens_used_cap: used,
    max_tokens_clamped: requested !== null && used !== null && used < requested,
    input_tokens: input, output_tokens: output,
    cost_usd: cost.cost_usd, price_missing: cost.price_missing,
    latency_ms: typeof i.latencyMs === 'number' ? i.latencyMs : Date.now() - started,
    status,
    error_code: status === 'ok' ? null : i.errorCode,
  });
}

// Build and write one call record. Never throws. opts as for writeRecord.
async function recordCall(info, opts = {}) {
  try { return await writeRecord('call', buildCallRecord(info), opts); }
  catch (e) { dropped++; return { ok: false }; }
}

module.exports = {
  STORE_NAME, DOORS, STATUSES, CALL_SKILLS, CALL_STEPS, ERROR_CODES, CALL_WRITE_LIMITS, CALL_FIELD_NAMES: Object.keys(CALL_FIELDS),
  clean, defineRecordType, writeRecord,
  readMeta, promptVersion, costOf, buildCallRecord, recordCall,
  droppedCount: () => dropped, countDropped,
  // Test seams. A store needs one method: async setJSON(key, value).
  __fieldRulesForTests: (kind) => ({ ...(recordTypes[kind] || {}) }),
  __setStoreForTests: (store) => { testStore = store || null; },
  __resetForTests: () => { testStore = null; dropped = 0; for (const k of Object.keys(recordTypes)) if (k !== 'call') delete recordTypes[k]; },
};
