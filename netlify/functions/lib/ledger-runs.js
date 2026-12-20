// ─────────────────────────────────────────────────────────────
//  ledger-runs.js — run records and intervention records (store: mc-ledger)
//  Definitions live in services/ledger/codebook.md, sections 5 and 6. Read that first.
//
//  Built on ledger.js and bound by its rules: a record is made from the field list below and
//  nothing else, each value through its own rule; one key per record, written once, never
//  read back. Whatever a browser sends beyond these fields (a kid's name, what they asked
//  for, captions, notes, image data, step messages) has nowhere to go.
//
//  The lists here are repeated in js/ledger-run.js (the browser's copy). A test keeps them equal.
// ─────────────────────────────────────────────────────────────
const ledger = require('./ledger.js');
const { clean } = ledger;

const PIPELINE_STEPS = ['write-spec', 'type-resolution', 'sprite-gen', 'feature-build'];
const SKILLS = [...PIPELINE_STEPS, 'orbital', 'new-screen', 'config-entry', 'episode-draft', 'build-it'];
const STEP_STATUSES = ['ok', 'failed', 'skipped', 'fallback', 'unknown'];
const OUTCOMES = ['approved', 'cancelled_at_preview', 'failed', 'fallback_used'];
const ACTOR_HANDLES = ['cannon-master', 'dragon-scribe', 'other'];
const REASON_CODES = ['wrong_intent', 'wrong_type', 'off_style', 'unsafe_content', 'broken_output', 'other'];
const RATERS = ['owner', 'el-jaguar'];
const PIPELINES = ['pipeline-v3', 'other'];
// Every deliveryType the app writes into a delivery-log entry. Anything else is stored as `other`.
const DELIVERY_TYPES = ['full_code', 'new_screen', 'secret', 'queued_for_build', 'artwork_saved', 'episode_greenlight',
  'orbital', 'config_only', 'failed', 'episode_draft', 'built_deployed', 'ai_pass', 'intervention_required', 'other'];

const stepStatus = clean.oneOf(STEP_STATUSES, 'unknown');
// Always exactly the four pipeline steps, each a status from the list. Extra keys are dropped.
const stepsRule = v => {
  const src = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const out = {};
  for (const s of PIPELINE_STEPS) out[s] = stepStatus(Object.prototype.hasOwnProperty.call(src, s) ? src[s] : undefined);
  return out;
};
// Known skill names only, each once, in the order given.
const skillListRule = v => {
  const out = [];
  for (const s of Array.isArray(v) ? v : []) if (SKILLS.includes(s) && !out.includes(s)) out.push(s);
  return out;
};
const specQualityRule = v => (Number.isInteger(v) && v >= 0 && v <= 3 ? v : null);

const RUN_FIELDS = {
  run_id: clean.runId,
  ts: clean.ts,
  door: clean.oneOf(ledger.DOORS, 'unknown'),
  actor_handle: clean.oneOf(ACTOR_HANDLES, 'other'),
  pipeline: clean.named(PIPELINES),
  started: clean.ts,
  ended: clean.ts,
  steps: stepsRule,
  dinged_skills: skillListRule,
  infra_error_steps: skillListRule,
  delivery_type: clean.named(DELIVERY_TYPES),
  is_new_type: clean.flag,
  was_mapped: clean.flag,
  outcome: clean.oneOf(OUTCOMES, null),
  regenerate_count: clean.count,
  spec_quality: specQualityRule,
  exploratory: clean.flag,
};
const INTERVENTION_FIELDS = {
  intervention_id: clean.id,
  ts: clean.ts,
  run_id: clean.runId,
  skill: clean.oneOf(SKILLS, null),
  reason_code: clean.oneOf(REASON_CODES, 'other'),
  rater: clean.oneOf(RATERS, null),
  retried: clean.flag,
};

// ledger.js forgets added record types when a test resets it, so the types are (re)registered before each write.
function ensureTypes() {
  for (const [kind, fields] of [['run', RUN_FIELDS], ['intervention', INTERVENTION_FIELDS]]) {
    try { ledger.defineRecordType(kind, fields); } catch (e) { /* already defined */ }
  }
}
const plain = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

// Write one run record. Never throws.
//   record: what the page sent. Only RUN_FIELDS are read.
//   opts:   as for ledger.writeRecord ({ lambdaEvent })
// → 'invalid' (no run id shaped like a UUID, or no known outcome; nothing written), 'recorded', or 'dropped' (the store failed)
// `ts` is set here, so it is the time the record was written. `exploratory` is worked out here from
// spec_quality (0 or 1), so the two can never disagree.
async function writeRun(record, opts = {}) {
  try {
    const r = plain(record);
    if (!r || !clean.runId(r.run_id) || !OUTCOMES.includes(r.outcome)) return 'invalid';
    const sq = specQualityRule(r.spec_quality);
    ensureTypes();
    const res = await ledger.writeRecord('run', { ...r, ts: new Date().toISOString(), spec_quality: sq, exploratory: sq !== null && sq <= 1 }, opts);
    return res && res.ok ? 'recorded' : 'dropped';
  } catch (e) { return 'dropped'; }
}

// Write one intervention record, under its own new key. Never throws, never touches a run record.
// → 'invalid' (unknown skill or rater; nothing written), 'recorded', or 'dropped'
// The id and `ts` are made here; whatever the page sent for them is ignored.
async function writeIntervention(record, opts = {}) {
  try {
    const r = plain(record);
    if (!r || !SKILLS.includes(r.skill) || !RATERS.includes(r.rater)) return 'invalid';
    ensureTypes();
    const res = await ledger.writeRecord('intervention', { ...r, intervention_id: undefined, ts: new Date().toISOString() }, opts);
    return res && res.ok ? 'recorded' : 'dropped';
  } catch (e) { return 'dropped'; }
}

module.exports = {
  PIPELINE_STEPS, SKILLS, STEP_STATUSES, OUTCOMES, ACTOR_HANDLES, REASON_CODES, RATERS, PIPELINES, DELIVERY_TYPES,
  __fieldRulesForTests: (kind) => ({ ...(kind === 'run' ? RUN_FIELDS : kind === 'intervention' ? INTERVENTION_FIELDS : {}) }),
  RUN_FIELD_NAMES: Object.keys(RUN_FIELDS), INTERVENTION_FIELD_NAMES: Object.keys(INTERVENTION_FIELDS),
  writeRun, writeIntervention,
};
