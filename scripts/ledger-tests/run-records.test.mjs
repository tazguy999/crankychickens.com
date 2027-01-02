// What run records and intervention records promise. Run: node --test scripts/ledger-tests/
// Fellowship Model: Gather the Party (arrange), Do Adventure (act), Claim the Treasure (assert).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  RUN_FIELDS, INTERVENTION_FIELDS, PIPELINE_STEPS, brokenStore, deliveryEntry, freshIp, KID_LABELS, CALL_FIELDS, keyedEvent, loadRunLib, proxyEvent, wireProxy, TEST_MC_KEY,
} from './helpers.mjs';

const MARKER = 'ZEBRA MARKER 7f3a9c';          // has spaces, like real kid text
const T0 = Date.parse('2026-12-19T20:00:00.000Z');
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MC_HTML = fileURLToPath(new URL('../../mission-control.html', import.meta.url));

const goodInputs = { description: 'a glowing fish that swims side to side and blinks', hasTarget: true, hasCaptionOrStyle: false };
const sendRun = (proxy, payload) => proxy.handler(keyedEvent({ action: 'ledger_run', record: payload }));
const sendIntervention = (proxy, payload) => proxy.handler(keyedEvent({ action: 'ledger_intervention', record: payload }));
const runsIn = store => store.keys().filter(k => k.startsWith('run/')).map(k => store.entries.get(k));
const interventionsIn = store => store.keys().filter(k => k.startsWith('intervention/')).map(k => store.entries.get(k));

test('A Pipeline v3 run writes one run record whose step statuses match its delivery log', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const run = lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs });
  const entry = deliveryEntry({
    stepResults: {
      'write-spec': '✅ A glowing fish that swims side to side',
      'type-resolution': '⏭ Type "fish" already exists — skipped sprite gen',
      'sprite-gen': '⏭ Skipped — type already has draw function',
      'feature-build': '✅ placed at screen 2',
    },
    isNewType: false,
  });

  // Do Adventure
  const res = await sendRun(proxy, lib.buildRunPayload(run, entry, { now: T0 + 90000 }));

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { recorded: true });
  assert.equal(store.records().length, 1, 'exactly one record');
  const rec = store.records()[0];
  assert.deepEqual(Object.keys(rec).sort(), [...RUN_FIELDS].sort());
  assert.deepEqual(rec.steps, { 'write-spec': 'ok', 'type-resolution': 'skipped', 'sprite-gen': 'skipped', 'feature-build': 'ok' });
  assert.match(rec.run_id, UUID);
  assert.equal(rec.run_id, run.run_id);
  assert.equal(rec.door, 'mission-control');
  assert.equal(rec.actor_handle, 'dragon-scribe');
  assert.equal(rec.pipeline, 'pipeline-v3');
  assert.equal(rec.started, '2026-12-19T20:00:00.000Z');
  assert.equal(rec.ended, '2026-12-19T20:01:30.000Z');
  assert.match(rec.ts, ISO);
  assert.equal(rec.delivery_type, 'full_code');
  assert.equal(rec.outcome, 'approved');
  assert.equal(rec.is_new_type, false);
  assert.equal(rec.was_mapped, false);
  assert.equal(rec.mapped_from, undefined, 'no type name is stored');
  assert.deepEqual(rec.dinged_skills, []);
  assert.deepEqual(rec.infra_error_steps, []);
  assert.equal(rec.regenerate_count, 0);
  assert.equal(rec.spec_quality, 2);
  assert.equal(rec.exploratory, false);
  assert.equal(store.keys()[0], `run/${rec.ts.slice(0, 10)}/${rec.ts.replace(/[-:.]/g, '')}-${rec.run_id}`);
});

test('Every step string the app writes maps to one status, and a missing step is unknown', () => {
  // Gather the Party
  const lib = loadRunLib();
  const strings = {
    '✅ A glowing fish': 'ok',
    '✅ placed at screen 2': 'ok',
    '✅ generated in preview': 'ok',
    '✅ regenerated in preview': 'ok',
    '✨ New type "fish" — generating sprite': 'ok',
    '✨ new type': 'ok',
    '⏭ exists': 'skipped',
    '⏭ skipped': 'skipped',
    '❌ Missing required spec fields': 'failed',
    '⚠️ failed': 'failed',
    '⚠️ Failed — defaulted to iguana: boom': 'fallback',
    'something new': 'unknown',
  };

  // Do Adventure
  const got = Object.fromEntries(Object.keys(strings).map(s => [s, lib.stepStatus(s)]));
  const empty = lib.stepStatuses(undefined);

  // Claim the Treasure
  assert.deepEqual(got, strings);
  assert.deepEqual(empty, { 'write-spec': 'unknown', 'type-resolution': 'unknown', 'sprite-gen': 'unknown', 'feature-build': 'unknown' });
});

test('A Regenerate click raises regenerate_count and adds call records under the same run id', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const run = lib.startRun({ now: T0, from: 'cannon-master', specInputs: goodInputs });
  const ask = meta => proxy.handler(proxyEvent({ action: 'claude_complete', max_tokens: 100, messages: [{ role: 'user', content: 'draw it' }], meta }));

  // Do Adventure
  await ask(lib.callMeta(run, 'sprite-gen', 'generate-new'));
  lib.noteRegenerate(run);
  await ask(lib.callMeta(run, 'sprite-gen', 'generate-new'));
  await sendRun(proxy, lib.buildRunPayload(run, deliveryEntry(), { now: T0 + 5000 }));

  // Claim the Treasure
  const calls = store.keys().filter(k => k.startsWith('call/')).map(k => store.entries.get(k));
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map(c => c.run_id), [run.run_id, run.run_id], 'both calls carry the one run id');
  assert.deepEqual(calls.map(c => [c.door, c.skill, c.step]), [['mission-control', 'sprite-gen', 'generate-new'], ['mission-control', 'sprite-gen', 'generate-new']]);
  const runs = runsIn(store);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].run_id, run.run_id);
  assert.equal(runs[0].regenerate_count, 1);
});

test('A model call made outside any run is tagged for Mission Control with a null run id', () => {
  // Gather the Party
  const lib = loadRunLib();

  // Do Adventure
  const meta = lib.callMeta(null, 'episode-draft', 'act');

  // Claim the Treasure
  assert.deepEqual(meta, { door: 'mission-control', skill: 'episode-draft', step: 'act', run_id: null });
});

test('A run with low Spec Quality is flagged exploratory and left out of Intervention Rate', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const vague = lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: { description: 'a fish', hasTarget: false, hasCaptionOrStyle: false } });
  const clearA = lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs });
  const clearB = lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: { ...goodInputs, hasCaptionOrStyle: true } });

  // Do Adventure
  for (const r of [vague, clearA, clearB]) await sendRun(proxy, lib.buildRunPayload(r, deliveryEntry(), { now: T0 + 1000 }));
  const runs = runsIn(store);
  const interventions = [
    { intervention_id: 'i-1', run_id: vague.run_id, skill: 'sprite-gen', reason_code: 'off_style', rater: 'owner', retried: false },
    { intervention_id: 'i-2', run_id: clearA.run_id, skill: 'sprite-gen', reason_code: 'off_style', rater: 'owner', retried: false },
  ];
  const stats = lib.summarizeRuns({ runs, calls: [], interventions });

  // Claim the Treasure
  const byId = Object.fromEntries(runs.map(r => [r.run_id, r]));
  assert.equal(byId[vague.run_id].spec_quality, 0);
  assert.equal(byId[vague.run_id].exploratory, true);
  assert.equal(byId[clearA.run_id].spec_quality, 2);
  assert.equal(byId[clearA.run_id].exploratory, false);
  assert.equal(byId[clearB.run_id].spec_quality, 3);
  const s = stats.skills['sprite-gen'];
  assert.equal(s.runs, 3);
  assert.equal(s.non_exploratory_runs, 2);
  assert.equal(s.interventions, 2, 'both interventions are counted');
  assert.equal(s.intervention_rate, 0.5, 'one intervention on two non-exploratory runs; the exploratory run is left out');
  assert.equal(stats.skills['write-spec'].intervention_rate, 0);
});

test('Intervention Rate is unknown, not zero, when a skill has no non-exploratory runs', () => {
  // Gather the Party
  const lib = loadRunLib();
  const run = lib.buildRunPayload(lib.startRun({ now: T0, from: 'other', specInputs: { description: 'fish', hasTarget: false, hasCaptionOrStyle: false } }), deliveryEntry(), { now: T0 });

  // Do Adventure
  const stats = lib.summarizeRuns({ runs: [run], calls: [], interventions: [] });

  // Claim the Treasure
  assert.equal(stats.skills['sprite-gen'].runs, 1);
  assert.equal(stats.skills['sprite-gen'].non_exploratory_runs, 0);
  assert.equal(stats.skills['sprite-gen'].intervention_rate, null);
});

test('Spec Quality is unknown, and the run is not called exploratory, when its inputs are not available', () => {
  // Gather the Party
  const lib = loadRunLib();

  // Do Adventure
  const run = lib.startRun({ now: T0, from: 'dragon-scribe' });
  const payload = lib.buildRunPayload(run, deliveryEntry(), { now: T0 });

  // Claim the Treasure
  assert.equal(payload.spec_quality, null);
  assert.equal(payload.exploratory, false);
});

test('A run record never contains the kid\'s name or what they asked for', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const run = lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs });
  const stuffedEntry = deliveryEntry({
    kidName: MARKER, asked: MARKER, askedName: MARKER, submissionId: MARKER, targetZone: MARKER, delivered: MARKER,
    issues: [MARKER, 'sprite-gen failed: ' + MARKER], commitSha: MARKER, mappedFrom: MARKER,
    stepResults: { 'write-spec': '✅ ' + MARKER, 'type-resolution': '✨ ' + MARKER, 'sprite-gen': '❌ ' + MARKER, 'feature-build': MARKER },
    dingedSkills: ['sprite-gen', MARKER],
  });
  const honest = lib.buildRunPayload(run, stuffedEntry, { now: T0 + 1000 });
  const hostile = {                               // what a tampered browser could send straight to the server
    ...honest,
    kidName: MARKER, asked: MARKER, askedName: MARKER, submissionId: MARKER, description: MARKER, caption: MARKER,
    image: 'data:image/png;base64,' + MARKER, issues: [MARKER], notes: MARKER, note: MARKER, commitMsg: MARKER, junk: { deep: [MARKER] },
    run_id: 'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb',
    actor_handle: MARKER, pipeline: MARKER, delivery_type: MARKER, mapped_from: MARKER, was_mapped: MARKER, door: MARKER, started: MARKER, ended: MARKER,
    steps: { 'write-spec': MARKER, 'sprite-gen': 'ok', extra: MARKER, [MARKER]: 'ok' },
    dinged_skills: ['sprite-gen', MARKER, { x: MARKER }], infra_error_steps: [MARKER],
    regenerate_count: MARKER, spec_quality: MARKER, exploratory: MARKER, is_new_type: MARKER, ts: MARKER,
  };

  // Do Adventure
  const first = await sendRun(proxy, honest);
  const second = await proxy.handler(keyedEvent({ action: 'ledger_run', record: hostile, kidName: MARKER, asked: MARKER, notes: MARKER }));

  // Claim the Treasure
  assert.equal(first.statusCode, 200);
  assert.equal(second.statusCode, 200);
  assert.ok(!JSON.stringify(honest).includes(MARKER), 'the browser payload itself is already free of kid text');
  assert.equal(store.records().length, 2);
  const stored = JSON.stringify([...store.entries.entries()]);
  assert.ok(!stored.includes(MARKER), 'the marker is nowhere in what was stored, keys included');
  assert.ok(!stored.includes('ZEBRA'), 'not even part of it');
  for (const rec of store.records()) {
    assert.deepEqual(Object.keys(rec).sort(), [...RUN_FIELDS].sort(), 'exactly the allowlist');
    assert.deepEqual(Object.keys(rec.steps).sort(), [...PIPELINE_STEPS].sort());
  }
  const bad = store.records().find(r => r.run_id === 'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb');
  assert.equal(bad.actor_handle, 'other');
  assert.equal(bad.door, 'unknown');
  assert.equal(bad.pipeline, 'other');
  assert.equal(bad.delivery_type, 'other');
  assert.equal(bad.was_mapped, false);
  assert.equal(bad.mapped_from, undefined);
  assert.equal(bad.started, null);
  assert.deepEqual(bad.steps, { 'write-spec': 'unknown', 'type-resolution': 'unknown', 'sprite-gen': 'ok', 'feature-build': 'unknown' });
  assert.deepEqual(bad.dinged_skills, ['sprite-gen']);
  assert.deepEqual(bad.infra_error_steps, []);
  assert.equal(bad.regenerate_count, null);
  assert.equal(bad.spec_quality, null);
  assert.equal(bad.exploratory, false);
  assert.equal(bad.is_new_type, false);
  assert.match(bad.ts, ISO, 'the server stamps the time itself');
});

test('An intervention record never contains the note, the reasons text or the submission', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();
  const hostile = {
    run_id: 'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb', skill: 'sprite-gen', reason_code: MARKER, rater: 'owner', retried: true,
    note: MARKER, reasons: [MARKER], submissionName: MARKER, kidName: MARKER, submissionId: MARKER, intervention_id: MARKER, ts: MARKER,
  };

  // Do Adventure
  const res = await sendIntervention(proxy, hostile);

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.equal(store.records().length, 1);
  const rec = store.records()[0];
  assert.ok(!JSON.stringify([...store.entries.entries()]).includes('ZEBRA'));
  assert.deepEqual(Object.keys(rec).sort(), [...INTERVENTION_FIELDS].sort());
  assert.equal(rec.reason_code, 'other', 'an unknown reason becomes other');
  assert.equal(rec.skill, 'sprite-gen');
  assert.equal(rec.rater, 'owner');
  assert.equal(rec.retried, true);
  assert.match(rec.intervention_id, UUID);
});

test('A run record sent without the Mission Control key is refused and nothing is written', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const payload = lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), deliveryEntry(), { now: T0 });
  const intervention = { run_id: payload.run_id, skill: 'sprite-gen', reason_code: 'off_style', rater: 'owner', retried: false };

  // Do Adventure
  const noKey = await proxy.handler(keyedEvent({ action: 'ledger_run', record: payload }, null));
  const wrongKey = await proxy.handler(keyedEvent({ action: 'ledger_run', record: payload }, 'not-the-key'));
  const noKeyIntervention = await proxy.handler(keyedEvent({ action: 'ledger_intervention', record: intervention }, null));
  const existingGate = await proxy.handler(keyedEvent({ action: 'save_file', path: 'configs/x.json', content: '{}' }, null));

  // Claim the Treasure
  assert.equal(existingGate.statusCode, 401, 'the gate that was already there answers 401');
  assert.deepEqual([noKey.statusCode, wrongKey.statusCode, noKeyIntervention.statusCode], [401, 401, 401], 'the same status as the existing gate');
  assert.equal(JSON.parse(noKey.body).error, 'Mission Control key required');
  assert.equal(store.writes, 0, 'nothing was written');
});

test('A run record that names no run or no known outcome is turned away and nothing is written', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const good = lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), deliveryEntry(), { now: T0 });

  // Do Adventure
  const replies = [];
  for (const record of [{ ...good, run_id: null }, { ...good, run_id: 'has spaces in it' }, { ...good, run_id: 'run-42' }, { ...good, run_id: 'emma-smith-age-7' }, { ...good, outcome: 'won' }, null, 'text', []]) {
    replies.push(await proxy.handler(keyedEvent({ action: 'ledger_run', record })));
  }
  const badSkill = await sendIntervention(proxy, { run_id: good.run_id, skill: 'not-a-skill', reason_code: 'other', rater: 'owner', retried: false });
  const badRater = await sendIntervention(proxy, { run_id: good.run_id, skill: 'sprite-gen', reason_code: 'other', rater: 'someone', retried: false });

  // Claim the Treasure
  assert.deepEqual(replies.map(r => r.statusCode), [400, 400, 400, 400, 400, 400, 400, 400], 'a run id must be a UUID');
  assert.deepEqual([badSkill.statusCode, badRater.statusCode], [400, 400]);
  assert.equal(store.writes, 0);
});

test('A rate-limit error is recorded as an infrastructure error, separately from skill dings', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const run = lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs });
  // What the app does today with a 429 on the sprite call: the error is thrown and sprite-gen is dinged.
  const entry = deliveryEntry({
    deliveryType: 'orbital', dingedSkills: ['sprite-gen'], isNewType: undefined,
    stepResults: { 'write-spec': '✅ ok', 'type-resolution': '✨ new type', 'sprite-gen': '⚠️ failed', 'feature-build': '✅ placed at screen 0' },
  });

  // Do Adventure
  lib.noteCallResult(run, { skill: 'write-spec', status: 200 });
  lib.noteCallResult(run, { skill: 'sprite-gen', status: 429 });
  lib.noteCallResult(run, { skill: 'sprite-gen', status: 429 });
  lib.noteCallResult(run, { skill: 'orbital', status: 500 });
  lib.noteCallResult(run, { skill: 'feature-build', networkError: true });
  lib.noteCallResult(run, { skill: 'type-resolution', status: 400 });   // a refused request is not an infrastructure error
  await sendRun(proxy, lib.buildRunPayload(run, entry, { now: T0 + 1000 }));

  // Claim the Treasure
  const rec = runsIn(store)[0];
  assert.deepEqual(rec.infra_error_steps, ['sprite-gen', 'orbital', 'feature-build']);
  assert.deepEqual(rec.dinged_skills, ['sprite-gen'], 'the ding is kept exactly as the delivery log has it');
  assert.equal(rec.steps['sprite-gen'], 'failed');
  assert.equal(rec.outcome, 'fallback_used');
  assert.equal(rec.delivery_type, 'orbital');
});

test('An intervention logged later is appended as its own record and the run record is not rewritten', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const run = lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs });
  await sendRun(proxy, lib.buildRunPayload(run, deliveryEntry(), { now: T0 + 1000 }));
  const runKey = store.keys()[0];
  const before = JSON.stringify(store.entries.get(runKey));
  const fromNqr = lib.interventionsFromNqr({
    reasons: ['wrong_look', 'missed_intent'], run_id: run.run_id, retried: true,
    reasonToSkill: { wrong_behavior: 'feature-build', wrong_look: 'sprite-gen', wrong_placement: 'feature-build', fell_back: 'sprite-gen', missed_intent: 'write-spec' },
  });

  // Do Adventure
  const replies = [];
  for (const p of fromNqr) replies.push(await sendIntervention(proxy, p));

  // Claim the Treasure
  assert.deepEqual(replies.map(r => r.statusCode), [200, 200]);
  assert.equal(store.overwrites, 0, 'no key was written twice');
  assert.equal(JSON.stringify(store.entries.get(runKey)), before, 'the run record is untouched');
  assert.equal(runsIn(store).length, 1);
  const recs = interventionsIn(store);
  assert.equal(recs.length, 2, 'one record per skill, each under its own key');
  assert.deepEqual(recs.map(r => [r.skill, r.reason_code]).sort(), [['sprite-gen', 'off_style'], ['write-spec', 'wrong_intent']]);
  for (const r of recs) {
    assert.deepEqual(Object.keys(r).sort(), [...INTERVENTION_FIELDS].sort());
    assert.equal(r.run_id, run.run_id);
    assert.equal(r.rater, 'owner');
    assert.equal(r.retried, true);
    assert.match(r.ts, ISO);
  }
  const key = store.keys().find(k => k.startsWith('intervention/'));
  const rec = store.entries.get(key);
  assert.equal(key, `intervention/${rec.ts.slice(0, 10)}/${rec.ts.replace(/[-:.]/g, '')}-${rec.intervention_id}`);
});

test('The Not Quite Right reasons map to reason codes, one intervention per skill, and anything unmapped is other', () => {
  // Gather the Party
  const lib = loadRunLib();
  const reasonToSkill = { wrong_behavior: 'feature-build', wrong_look: 'sprite-gen', wrong_placement: 'feature-build', fell_back: 'sprite-gen', missed_intent: 'write-spec' };

  // Do Adventure
  const codes = ['wrong_behavior', 'wrong_look', 'wrong_placement', 'fell_back', 'missed_intent', 'brand_new_reason'].map(lib.nqrReasonCode);
  const sameSkill = lib.interventionsFromNqr({ reasons: ['wrong_placement', 'wrong_behavior'], reasonToSkill, run_id: null, retried: false });
  const unknownReason = lib.interventionsFromNqr({ reasons: ['brand_new_reason'], reasonToSkill, run_id: null, retried: false });

  // Claim the Treasure
  assert.deepEqual(codes, ['wrong_intent', 'off_style', 'other', 'wrong_type', 'wrong_intent', 'other']);
  assert.deepEqual(sameSkill, [{ run_id: null, skill: 'feature-build', reason_code: 'wrong_intent', rater: 'owner', retried: false }],
    'two reasons on one skill make one intervention, and a specific code wins over other');
  assert.deepEqual(unknownReason, [], 'a reason that names no skill makes no record');
});

test('A cancelled preview is recorded with outcome cancelled at preview', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const run = lib.startRun({ now: T0, from: 'cannon-master', specInputs: goodInputs });
  lib.noteSteps(run, { 'write-spec': '✅ A glowing fish', 'type-resolution': '✨ new type', 'sprite-gen': '✅ generated in preview' });
  lib.noteRegenerate(run);

  // Do Adventure
  await sendRun(proxy, lib.buildRunPayload(run, null, { cancelled: true, now: T0 + 30000 }));

  // Claim the Treasure
  const rec = runsIn(store)[0];
  assert.equal(rec.outcome, 'cancelled_at_preview');
  assert.equal(rec.delivery_type, null, 'nothing was delivered');
  assert.deepEqual(rec.steps, { 'write-spec': 'ok', 'type-resolution': 'ok', 'sprite-gen': 'ok', 'feature-build': 'unknown' });
  assert.equal(rec.actor_handle, 'cannon-master');
  assert.equal(rec.regenerate_count, 1);
  assert.equal(rec.ended, '2026-12-19T20:00:30.000Z');
});

test('Each delivery type the app writes maps to one outcome', () => {
  // Gather the Party
  const lib = loadRunLib();
  const run = () => lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs });
  const outcomeFor = (entry, opts = {}) => lib.buildRunPayload(run(), entry, { now: T0, ...opts }).outcome;

  // Do Adventure
  const got = {
    full_code: outcomeFor(deliveryEntry({ deliveryType: 'full_code' })),
    config_only: outcomeFor(deliveryEntry({ deliveryType: 'config_only' })),
    orbital: outcomeFor(deliveryEntry({ deliveryType: 'orbital' })),
    failed: outcomeFor(deliveryEntry({ deliveryType: 'failed' })),
    queued_for_build: outcomeFor(deliveryEntry({ deliveryType: 'queued_for_build', stepResults: undefined })),
    new_screen: outcomeFor(deliveryEntry({ deliveryType: 'new_screen', stepResults: undefined })),
    secret: outcomeFor(deliveryEntry({ deliveryType: 'secret', stepResults: undefined })),
    full_code_with_step_fallback: outcomeFor(deliveryEntry({ stepResults: { ...deliveryEntry().stepResults, 'type-resolution': '⚠️ Failed — defaulted to iguana: x' } })),
    no_delivery_log_entry: outcomeFor(null),
    unrecognised_type: outcomeFor(deliveryEntry({ deliveryType: 'something_new' })),
    cancelled: outcomeFor(null, { cancelled: true }),
  };

  // Claim the Treasure
  assert.deepEqual(got, {
    full_code: 'approved', config_only: 'fallback_used', orbital: 'fallback_used', failed: 'failed',
    queued_for_build: 'approved', new_screen: 'approved', secret: 'approved',
    full_code_with_step_fallback: 'fallback_used', no_delivery_log_entry: 'failed', unrecognised_type: 'failed',
    cancelled: 'cancelled_at_preview',
  });
});

test('Cost per run is the sum of its calls, and is unknown when any call\'s price is missing', () => {
  // Gather the Party
  const lib = loadRunLib();
  const mk = id => ({ ...lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), deliveryEntry(), { now: T0 }), run_id: id });
  const runs = [mk('run-priced'), mk('run-unpriced'), mk('run-no-calls')];
  const calls = [
    { run_id: 'run-priced', skill: 'write-spec', cost_usd: 0.0105 },
    { run_id: 'run-priced', skill: 'sprite-gen', cost_usd: 0.02 },
    { run_id: 'run-priced', skill: 'sprite-gen', cost_usd: 0.0045 },
    { run_id: 'run-unpriced', skill: 'write-spec', cost_usd: 0.0105 },
    { run_id: 'run-unpriced', skill: 'sprite-gen', cost_usd: null },
    { run_id: null, skill: 'episode-draft', cost_usd: 9 },
    { run_id: 'some-other-run', skill: 'write-spec', cost_usd: 7 },
  ];

  // Do Adventure
  const stats = lib.summarizeRuns({ runs, calls, interventions: [] });

  // Claim the Treasure
  assert.equal(stats.runs['run-priced'].cost_usd, 0.035, 'the sum of its three calls');
  assert.equal(stats.runs['run-priced'].calls, 3);
  assert.equal(stats.runs['run-unpriced'].cost_usd, null, 'not a smaller sum');
  assert.equal(stats.runs['run-no-calls'].cost_usd, null, 'a run with no call records has no known cost');
  assert.equal(stats.skills['sprite-gen'].runs, 3);
  assert.equal(stats.skills['sprite-gen'].runs_with_known_cost, 1);
  assert.equal(stats.skills['sprite-gen'].cost_per_run, null, 'unknown for the skill while any of its runs is unknown');
  const pricedOnly = lib.summarizeRuns({ runs: [runs[0]], calls, interventions: [] });
  assert.equal(pricedOnly.skills['sprite-gen'].cost_per_run, 0.035);
});

test('A valuable run is approved, has no intervention and used no fallback', () => {
  // Gather the Party
  const lib = loadRunLib();
  const mk = (id, entry, opts) => ({ ...lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), entry, { now: T0, ...opts }), run_id: id });
  const runs = [
    mk('run-clean', deliveryEntry()),
    mk('run-corrected', deliveryEntry()),
    mk('run-orbital', deliveryEntry({ deliveryType: 'orbital' })),
    mk('run-failed', deliveryEntry({ deliveryType: 'failed' })),
    mk('run-cancelled', null, { cancelled: true }),
  ];
  const interventions = [
    { run_id: 'run-corrected', skill: 'write-spec', reason_code: 'wrong_intent', rater: 'owner' },
    { run_id: 'run-corrected', skill: 'write-spec', reason_code: 'wrong_intent', rater: 'el-jaguar' },   // the second rater on the same case
    { run_id: null, skill: 'write-spec', reason_code: 'other', rater: 'owner' },                          // logged after a reload: no run to tie it to
  ];

  // Do Adventure
  const stats = lib.summarizeRuns({ runs, calls: [], interventions });

  // Claim the Treasure
  const w = stats.skills['write-spec'];
  assert.equal(w.runs, 4, 'the cancelled run never noted a write-spec step, so it is not a write-spec run');
  assert.equal(w.valuable_runs, 1);
  assert.equal(w.interventions, 2, 'two raters on one run and skill are one intervention; the unlinked one is counted too');
  assert.equal(w.unlinked_interventions, 1);
  assert.equal(w.intervention_rate, 0.5, 'one tied to a run plus the unlinked one, over four non-exploratory runs');
  assert.equal(w.has_unlinked, true);
  assert.equal(stats.has_unlinked, true, 'the reader is told the valuable-run count may be too high');
  assert.equal(stats.skills['sprite-gen'].valuable_runs, 1, 'an intervention on any skill stops the run being valuable');
  assert.equal(stats.runs['run-clean'].valuable, true);
  assert.equal(stats.runs['run-corrected'].valuable, false);
  assert.equal(stats.runs['run-orbital'].valuable, false);
});

test('A ledger store that is down never fails the owner\'s request', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const store = brokenStore();
  const { proxy } = wireProxy({ store });
  const payload = lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), deliveryEntry(), { now: T0 });

  // Do Adventure
  const res = await sendRun(proxy, payload);

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { recorded: false });
  assert.equal(store.attempts, 2, 'one try and one retry');
});

// ── Static checks on mission-control.html ──
const inlineScripts = html => [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);

test('Every model call in Mission Control carries door, skill and step', () => {
  // Gather the Party
  const lib = loadRunLib();
  const html = fs.readFileSync(MC_HTML, 'utf8');
  const lines = html.split('\n');

  // Do Adventure
  const callLines = lines.map((text, i) => ({ text, n: i + 1 })).filter(l => l.text.includes("action:'claude_complete'") || l.text.includes('action:"claude_complete"'));
  const tags = callLines.map(l => {
    const m = l.text.match(/meta:ledgerMeta\('([a-z0-9-]+)','([a-z0-9-]+)'\)/);
    return { line: l.n, skill: m && m[1], step: m && m[2] };
  });
  const helper = html.match(/function ledgerMeta\(skill,step\)\{[^\n]*\n/);
  const meta = new Function('window', 'LedgerRun', 'mcRun', (helper ? helper[0] : '') + 'return ledgerMeta("sprite-gen","generate");');

  // Claim the Treasure
  assert.equal(callLines.length, 10, 'the ten model calls are still there');
  for (const t of tags) {
    assert.ok(t.skill && t.step, 'the model call on line ' + t.line + ' has no meta with a skill and a step');
    assert.ok(lib.SKILLS.includes(t.skill), 'line ' + t.line + ' uses a skill name the ledger does not know: ' + t.skill);
  }
  assert.ok(helper, 'mission-control.html defines ledgerMeta(skill,step) on one line');
  assert.deepEqual(meta({}, lib, { run_id: '4a1e2b3c-0d4e-4f5a-8b6c-7d8e9f0a1b2c' }), { door: 'mission-control', skill: 'sprite-gen', step: 'generate', run_id: '4a1e2b3c-0d4e-4f5a-8b6c-7d8e9f0a1b2c' });
  assert.deepEqual(meta({}, lib, null), { door: 'mission-control', skill: 'sprite-gen', step: 'generate', run_id: null });
  assert.deepEqual(meta({}, undefined, null), { door: 'mission-control', skill: 'sprite-gen', step: 'generate', run_id: null },
    'calls are still tagged when the shared file failed to load');
  for (const skill of ['write-spec', 'sprite-gen']) assert.ok(tags.some(t => t.skill === skill), skill + ' is tagged with the name its dings use');
});

test('Mission Control loads the shared run file and its inline scripts still parse', () => {
  // Gather the Party
  const html = fs.readFileSync(MC_HTML, 'utf8');

  // Do Adventure
  const scripts = inlineScripts(html);
  const errors = [];
  for (const [i, s] of scripts.entries()) { try { new Function(s); } catch (e) { errors.push('inline script ' + (i + 1) + ': ' + e.message); } }

  // Claim the Treasure
  assert.ok(scripts.length >= 1);
  assert.deepEqual(errors, []);
  assert.match(html, /<script src="\/js\/ledger-run\.js(\?v=[0-9]+)?"><\/script>/, 'the shared file is loaded with a script tag');
  assert.ok(html.indexOf('/js/ledger-run.js') < html.indexOf('// ── MISSION CONTROL KEY ──'), 'and before the page script that uses it');
});

test('The shared run file works as a plain browser script with no module system', () => {
  // Gather the Party
  const src = fs.readFileSync(fileURLToPath(new URL('../../js/ledger-run.js', import.meta.url)), 'utf8');
  const fakeWindow = {};

  // Do Adventure
  new Function('window', 'self', 'globalThis', 'module', 'exports', 'require', src).call(fakeWindow, fakeWindow, fakeWindow, fakeWindow, undefined, undefined, undefined);

  // Claim the Treasure
  assert.equal(typeof fakeWindow.LedgerRun, 'object');
  assert.equal(typeof fakeWindow.LedgerRun.buildRunPayload, 'function');
  assert.match(fakeWindow.LedgerRun.newRunId(), UUID);
  assert.match(fakeWindow.LedgerRun.newRunId({}), UUID, 'the fallback id has the same shape when the browser has no crypto.randomUUID');
});

test('The browser file and the server keep the same lists of skills, statuses, outcomes and reason codes', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { createRequire } = await import('node:module');
  const server = createRequire(import.meta.url)('../../netlify/functions/lib/ledger-runs.js');

  // Do Adventure
  const names = ['PIPELINE_STEPS', 'SKILLS', 'STEP_STATUSES', 'OUTCOMES', 'ACTOR_HANDLES', 'REASON_CODES', 'RATERS', 'PIPELINES', 'DELIVERY_TYPES'];
  const browserLists = Object.fromEntries(names.map(n => [n, lib[n]]));
  const serverLists = Object.fromEntries(names.map(n => [n, server[n]]));

  // Claim the Treasure
  assert.deepEqual(browserLists, serverLists);
  assert.deepEqual(server.RUN_FIELD_NAMES, RUN_FIELDS);
  assert.deepEqual(server.INTERVENTION_FIELD_NAMES, INTERVENTION_FIELDS);
});

// Runs the real ledger wiring of mission-control.html against stand-ins for the browser: the wiring block,
// the page's own closePreview function and the block that wraps approve, each cut out of the page as it is
// written (nothing is re-typed here). This is not a browser test: the page's pipeline is not run, and
// `approve` itself is a stand-in (`approveCore` in opts), because the real one needs the whole page.
function cutFunction(html, head) {
  const start = html.indexOf(head);
  assert.ok(start > 0, 'found ' + head);
  let depth = 0;
  for (let i = html.indexOf('{', start); i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error('no end for ' + head);
}
function fakeStorage(map = new Map(), { broken = false } = {}) {
  return {
    map,
    getItem: k => { if (broken) throw new Error('storage is blocked'); return map.has(k) ? map.get(k) : null; },
    setItem: (k, v) => { if (broken) throw new Error('storage is blocked'); map.set(k, String(v)); },
    removeItem: k => { if (broken) throw new Error('storage is blocked'); map.delete(k); },
  };
}
function loadWiring({ key = 'test-mc-key-not-real', modelStatus = 200, local = new Map(), brokenStorage = false, approveCore = async () => 'approved' } = {}) {
  const html = fs.readFileSync(MC_HTML, 'utf8');
  const start = html.indexOf('// ── LEDGER — run records');
  const end = html.indexOf('\nasync function notifyKids');
  assert.ok(start > 0 && end > start, 'the wiring block is where the test expects it');
  const closePreviewSrc = cutFunction(html, 'function closePreview(){');
  const wrapStart = html.indexOf('const approveCore=approve;');
  const wrapEnd = html.indexOf('};', wrapStart);
  assert.ok(wrapStart > 0 && wrapEnd > wrapStart, 'the approve wrapper is where the test expects it');
  const approveWrapSrc = html.slice(wrapStart, wrapEnd + 2);
  const session = new Map(key ? [['mc_key', key]] : []);
  const sent = [], warnings = [], pageFetches = [], modal = { open: true };
  const env = {
    window: { fetch: async (url, opts) => { pageFetches.push({ url, opts }); if (modelStatus === 'down') throw new Error('offline'); return { status: modelStatus, ok: modelStatus < 400 }; } },
    sessionStorage: fakeStorage(session, { broken: brokenStorage && !key }),
    localStorage: fakeStorage(local, { broken: brokenStorage }),
    LedgerRun: loadRunLib(),
    allSubmissions: [{ id: 1766189000000, scribeName: MARKER, description: MARKER + ' and it swims side to side all day', summary: MARKER,
      originalSubmission: { from: 'cannon-master', content: MARKER }, targetGame: { slug: 'in-space' }, image: 'data:image/png;base64,' + MARKER }],
    PROXY: '/.netlify/functions/github-proxy',
    ledgerRawFetch: async (url, opts) => { sent.push({ url, headers: opts.headers, body: JSON.parse(opts.body), raw: opts.body }); return { ok: true, status: 200 }; },
    console: { warn: (...a) => warnings.push(a.join(' ')) },
    document: { getElementById: () => ({ classList: { remove: () => { modal.open = false; } } }) },
    cancelAnimationFrame: () => {},
    approveStandIn: approveCore,
  };
  const names = Object.keys(env);
  const api = new Function(...names,
    'let previewRAF=null, previewIdx=0, previewResult=null;\n' +
    'async function approve(idx){ return approveStandIn(idx); }\n' +
    html.slice(start, end) + '\n' + closePreviewSrc + '\n' + approveWrapSrc +
    '\nreturn {ledgerMeta,ledgerRunStart,ledgerNoteSteps,ledgerRegenerate,ledgerApproving,ledgerNoteDelivery,ledgerApproveDone,ledgerRunClose,ledgerIntervention,ledgerFlush,' +
    'ledgerRememberRun,ledgerRunFor,closePreview,closePreviewHook:closePreview,approve:function(i){return approve(i);},fetch:function(u,o){return window.fetch(u,o);}};')(...names.map(n => env[n]));
  return { ...api, sent, warnings, pageFetches, session, local, modal };
}
const tick = () => new Promise(r => setTimeout(r, 0));

test('Mission Control\'s wiring sends exactly one run record when a previewed submission is approved', async () => {
  // Gather the Party
  const w = loadWiring({ modelStatus: 429 });
  const callBody = meta => JSON.stringify({ action: 'claude_complete', max_tokens: 400, messages: [{ role: 'user', content: MARKER }], meta });

  // Do Adventure
  const before = w.ledgerMeta('episode-draft', 'act');
  w.ledgerRunStart(0);
  const during = w.ledgerMeta('write-spec', 'interpret');
  const reply = await w.fetch('/.netlify/functions/github-proxy', { method: 'POST', body: callBody(during) });
  w.ledgerNoteSteps({ 'write-spec': '✅ ' + MARKER, 'type-resolution': '✨ new type', 'sprite-gen': '✅ generated in preview' });
  w.ledgerRegenerate();
  const regenMeta = w.ledgerMeta('sprite-gen', 'generate-new');
  w.ledgerApproving(0);
  w.closePreviewHook();                                   // confirmPreview closes the modal before approve runs
  w.ledgerNoteDelivery(deliveryEntry({ kidName: MARKER, asked: MARKER, askedName: MARKER, issues: [MARKER], dingedSkills: ['sprite-gen'] }));
  w.ledgerApproveDone(0);
  w.ledgerApproveDone(0);
  w.closePreviewHook();
  await tick();

  // Claim the Treasure
  assert.equal(before.run_id, null, 'a call before any run has no run id');
  assert.match(during.run_id, UUID);
  assert.equal(regenMeta.run_id, during.run_id, 'Regenerate stays in the same run');
  assert.equal(reply.status, 429, 'the page gets the very same reply');
  assert.equal(w.sent.length, 1, 'exactly one record');
  const { url, headers, body, raw } = w.sent[0];
  assert.equal(url, '/.netlify/functions/github-proxy');
  assert.equal(headers['X-MC-Key'], 'test-mc-key-not-real', 'the key goes in the same header the page already uses');
  assert.equal(body.action, 'ledger_run');
  assert.equal(body.record.run_id, during.run_id);
  assert.equal(body.record.outcome, 'approved');
  assert.equal(body.record.actor_handle, 'cannon-master');
  assert.equal(body.record.regenerate_count, 1);
  assert.deepEqual(body.record.infra_error_steps, ['write-spec']);
  assert.deepEqual(body.record.dinged_skills, ['sprite-gen']);
  assert.equal(body.record.spec_quality, 2);
  assert.ok(!raw.includes('ZEBRA'), 'nothing the kid wrote leaves the browser in a run record');
  assert.deepEqual(w.warnings, []);
  assert.equal(w.ledgerMeta('write-spec', 'interpret').run_id, null, 'the run is closed');
});

test('Mission Control\'s wiring holds a cancelled run until the key is known, never asks for it, and then sends it once', async () => {
  // Gather the Party
  const w = loadWiring({ key: null, modelStatus: 'down' });

  // Do Adventure
  w.ledgerRunStart(0);
  const meta = w.ledgerMeta('write-spec', 'interpret');
  const failed = await w.fetch('/.netlify/functions/github-proxy', { method: 'POST', body: JSON.stringify({ action: 'claude_complete', messages: [], meta }) }).then(() => 'resolved', e => e.message);
  w.ledgerNoteSteps({ 'write-spec': '❌ ' + MARKER });
  w.closePreviewHook();                                   // Cancel
  w.closePreviewHook();
  await tick();
  const sentWithoutKey = w.sent.length;
  w.session.set('mc_key', 'test-mc-key-not-real');        // the owner enters the key for some later write
  w.ledgerIntervention(1766189000000, ['wrong_look'], { wrong_look: 'sprite-gen' }, false);
  await tick();

  // Claim the Treasure
  assert.equal(failed, 'offline', 'the page still sees its own network error');
  assert.equal(sentWithoutKey, 0, 'nothing is sent, and nobody is prompted, while the key is unknown');
  assert.deepEqual(w.sent.map(s => s.body.action), ['ledger_run', 'ledger_intervention']);
  const run = w.sent[0].body.record;
  assert.equal(run.outcome, 'cancelled_at_preview');
  assert.deepEqual(run.infra_error_steps, ['write-spec']);
  assert.equal(run.steps['write-spec'], 'failed');
  assert.deepEqual(w.sent[1].body.records, [{ run_id: run.run_id, skill: 'sprite-gen', reason_code: 'off_style', rater: 'owner', retried: false }],
    'a later Not Quite Right names the run its submission went through');
  assert.ok(!w.sent.some(s => s.raw.includes('ZEBRA')));
});

// ── Rate limits and batches ──
const RUN_ID_A = 'aaaaaaaa-1111-4222-8333-bbbbbbbbbbbb';
const iv = (over = {}) => ({ run_id: RUN_ID_A, skill: 'sprite-gen', reason_code: 'off_style', rater: 'owner', retried: false, ...over });

test('Twenty-five run records from one address leave the model-call allowance untouched', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store, model } = wireProxy();
  const ip = freshIp();
  const runPayload = () => lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), deliveryEntry(), { now: T0 + 1000 });

  // Do Adventure
  const ledgerReplies = [];
  for (let i = 0; i < 25; i++) ledgerReplies.push(await proxy.handler(keyedEvent({ action: 'ledger_run', record: runPayload() }, TEST_MC_KEY, ip)));
  const modelReplies = [];
  for (let i = 0; i < 16; i++) modelReplies.push(await proxy.handler(proxyEvent({ action: 'claude_complete', messages: [{ role: 'user', content: 'hi' }] }, ip)));

  // Claim the Treasure
  assert.deepEqual(ledgerReplies.map(r => r.statusCode), Array(25).fill(200));
  assert.equal(runsIn(store).length, 25);
  assert.deepEqual(modelReplies.map(r => r.statusCode), [...Array(15).fill(200), 429], 'model calls are counted exactly as if no ledger request had been made');
  assert.equal(model.calls.length, 15);
});

test('Ledger requests have their own limit of thirty a minute, counted before the key is checked', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();
  const noKeyIp = freshIp(), keyedIp = freshIp();

  // Do Adventure
  const noKey = [];
  for (let i = 0; i < 31; i++) noKey.push(await proxy.handler(keyedEvent({ action: 'ledger_intervention', record: iv() }, null, noKeyIp)));
  const keyed = [];
  for (let i = 0; i < 31; i++) keyed.push(await proxy.handler(keyedEvent({ action: 'ledger_intervention', record: iv() }, TEST_MC_KEY, keyedIp)));
  const otherAction = await proxy.handler(proxyEvent({ action: 'no_such_action' }, keyedIp));

  // Claim the Treasure
  assert.deepEqual(noKey.map(r => r.statusCode), [...Array(30).fill(401), 429], 'attempts without the key are limited too');
  assert.deepEqual(keyed.map(r => r.statusCode), [...Array(30).fill(200), 429]);
  assert.equal(JSON.parse(keyed[30].body).error, 'Too many requests. Slow down!');
  assert.equal(interventionsIn(store).length, 30, 'nothing is written without the key or over the limit');
  assert.equal(otherAction.statusCode, 400, 'a full ledger limiter does not block the other actions');
});

test('A batch of three interventions writes three separate records with one request', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();
  const batch = [iv({ skill: 'write-spec', reason_code: 'wrong_intent' }), iv({ skill: 'sprite-gen' }), iv({ skill: 'feature-build', reason_code: 'other', retried: true })];

  // Do Adventure
  const res = await proxy.handler(keyedEvent({ action: 'ledger_intervention', records: batch }));

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { recorded: 3, rejected: [], dropped: [] });
  const recs = interventionsIn(store);
  assert.equal(recs.length, 3);
  assert.equal(store.overwrites, 0);
  assert.equal(new Set(store.keys()).size, 3, 'three keys');
  assert.equal(new Set(recs.map(r => r.intervention_id)).size, 3, 'three ids');
  assert.deepEqual(recs.map(r => r.skill).sort(), ['feature-build', 'sprite-gen', 'write-spec']);
  for (const r of recs) assert.deepEqual(Object.keys(r).sort(), [...INTERVENTION_FIELDS].sort());
});

test('A batch with one bad intervention still writes the good ones and says which was turned away', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();
  const batch = [iv({ skill: 'write-spec' }), iv({ skill: MARKER }), iv({ skill: 'feature-build' }), 'not an object'];

  // Do Adventure
  const res = await proxy.handler(keyedEvent({ action: 'ledger_intervention', records: batch }));

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { recorded: 2, rejected: [1, 3], dropped: [] }, 'rejected entries are named by their place in the batch');
  assert.deepEqual(interventionsIn(store).map(r => r.skill).sort(), ['feature-build', 'write-spec']);
  assert.ok(!res.body.includes('ZEBRA') && !JSON.stringify([...store.entries.entries()]).includes('ZEBRA'));
});

test('A batch that is empty, too long or not a list is turned away whole', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();

  // Do Adventure
  const empty = await proxy.handler(keyedEvent({ action: 'ledger_intervention', records: [] }));
  const nine = await proxy.handler(keyedEvent({ action: 'ledger_intervention', records: Array.from({ length: 9 }, () => iv()) }));
  const notList = await proxy.handler(keyedEvent({ action: 'ledger_intervention', records: { 0: iv() } }));
  const eight = await proxy.handler(keyedEvent({ action: 'ledger_intervention', records: Array.from({ length: 8 }, () => iv()) }));

  // Claim the Treasure
  assert.deepEqual([empty.statusCode, nine.statusCode, notList.statusCode], [400, 400, 400]);
  assert.equal(eight.statusCode, 200);
  assert.equal(interventionsIn(store).length, 8, 'only the batch of eight was written');
});

test('One Not Quite Right submit that names two skills sends one batched request', async () => {
  // Gather the Party
  const w = loadWiring();

  // Do Adventure
  w.ledgerIntervention(1766189000000, ['missed_intent', 'wrong_look', 'fell_back'], { missed_intent: 'write-spec', wrong_look: 'sprite-gen', fell_back: 'sprite-gen' }, true);
  await tick();

  // Claim the Treasure
  assert.equal(w.sent.length, 1, 'one request for the whole submit');
  assert.equal(w.sent[0].body.action, 'ledger_intervention');
  assert.equal(w.sent[0].body.record, undefined);
  assert.deepEqual(w.sent[0].body.records.map(r => [r.skill, r.reason_code, r.retried]), [['write-spec', 'wrong_intent', true], ['sprite-gen', 'off_style', true]]);
});

test('An intervention that cannot be tied to a run raises its skill\'s Intervention Rate and sets has_unlinked', () => {
  // Gather the Party
  const lib = loadRunLib();
  const mk = id => ({ ...lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), deliveryEntry(), { now: T0 }), run_id: id });
  const runs = [mk('11111111-1111-4111-8111-111111111111'), mk('22222222-2222-4222-8222-222222222222')];
  const lost = { run_id: null, skill: 'sprite-gen', reason_code: 'off_style', rater: 'owner', retried: false };          // logged in a later session
  const stray = { run_id: '99999999-9999-4999-8999-999999999999', skill: 'sprite-gen', reason_code: 'off_style', rater: 'owner', retried: false };   // names a run with no run record

  // Do Adventure
  const clean = lib.summarizeRuns({ runs, calls: [], interventions: [] });
  const oneLost = lib.summarizeRuns({ runs, calls: [], interventions: [lost] });
  const both = lib.summarizeRuns({ runs, calls: [], interventions: [lost, stray] });
  const noRuns = lib.summarizeRuns({ runs: [], calls: [], interventions: [lost] });

  // Claim the Treasure
  assert.equal(clean.skills['sprite-gen'].intervention_rate, 0);
  assert.equal(clean.skills['sprite-gen'].has_unlinked, false);
  assert.equal(clean.has_unlinked, false);
  assert.equal(oneLost.skills['sprite-gen'].unlinked_interventions, 1);
  assert.equal(oneLost.skills['sprite-gen'].intervention_rate, 0.5, 'the unlinked intervention is in the numerator');
  assert.equal(oneLost.skills['sprite-gen'].has_unlinked, true);
  assert.equal(oneLost.has_unlinked, true);
  assert.equal(oneLost.skills['write-spec'].has_unlinked, false, 'only the skill it names is flagged');
  assert.equal(oneLost.skills['write-spec'].intervention_rate, 0);
  assert.equal(oneLost.skills['sprite-gen'].valuable_runs, 2, 'no run can be marked down, which is why the flag exists');
  assert.equal(both.skills['sprite-gen'].unlinked_interventions, 2, 'a run id with no run record is unlinked too');
  assert.equal(both.skills['sprite-gen'].intervention_rate, 1);
  assert.equal(noRuns.skills['sprite-gen'].intervention_rate, null, 'no runs to divide by: unknown, not zero');
  assert.equal(noRuns.skills['sprite-gen'].has_unlinked, true);
  assert.equal(noRuns.has_unlinked, true);
});

// ── The page's own closePreview and approve wrapper ──
test('The page\'s closePreview records a cancelled run once and still closes the preview', async () => {
  // Gather the Party
  const w = loadWiring();

  // Do Adventure
  w.ledgerRunStart(0);
  const runId = w.ledgerMeta('write-spec', 'interpret').run_id;
  w.closePreview();
  w.closePreview();
  await tick();

  // Claim the Treasure
  assert.equal(w.modal.open, false, 'the preview is closed as before');
  assert.equal(w.sent.length, 1, 'one record, however often Close is pressed');
  assert.equal(w.sent[0].body.record.run_id, runId);
  assert.equal(w.sent[0].body.record.outcome, 'cancelled_at_preview');
});

test('The page\'s approve wrapper closes the run after approve finishes and hands back what approve returned', async () => {
  // Gather the Party
  const order = [];
  let w;
  w = loadWiring({ approveCore: async (idx) => { order.push('approve ' + idx + ' with ' + w.sent.length + ' sent'); w.ledgerNoteDelivery(deliveryEntry()); return 'done-' + idx; } });

  // Do Adventure
  w.ledgerRunStart(0);
  w.ledgerApproving(0);          // confirmPreview does this, then closes the modal, then calls approve
  w.closePreview();
  const sentAfterClose = w.sent.length;
  const returned = await w.approve(0);
  await tick();

  // Claim the Treasure
  assert.equal(sentAfterClose, 0, 'closing the modal on the way to approve is not a cancel');
  assert.equal(returned, 'done-0', 'approve gives back what it always did');
  assert.deepEqual(order, ['approve 0 with 0 sent'], 'approve ran once, before any record went out');
  assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].body.record.outcome, 'approved');
});

test('The page\'s approve wrapper records a failed run when approve throws, and the error still reaches the caller', async () => {
  // Gather the Party
  const w = loadWiring({ approveCore: async () => { throw new Error('pipeline blew up'); } });

  // Do Adventure
  w.ledgerRunStart(0);
  w.ledgerApproving(0);
  w.closePreview();
  const outcome = await w.approve(0).then(() => 'resolved', e => e.message);
  await tick();

  // Claim the Treasure
  assert.equal(outcome, 'pipeline blew up', 'the caller sees the same error');
  assert.equal(w.sent.length, 1);
  assert.equal(w.sent[0].body.record.outcome, 'failed', 'no delivery-log entry was written, so the run failed');
});

test('An approve that was not part of a tracked run sends nothing', async () => {
  // Gather the Party
  const w = loadWiring();

  // Do Adventure
  const returned = await w.approve(0);
  await tick();

  // Claim the Treasure
  assert.equal(returned, 'approved');
  assert.equal(w.sent.length, 0);
});

// ── Which run a submission went through, remembered across sessions ──
test('An intervention logged in a later browser session still names the run its submission went through', async () => {
  // Gather the Party
  const local = new Map();
  const first = loadWiring({ local });

  // Do Adventure
  first.ledgerRunStart(0);
  const runId = first.ledgerMeta('write-spec', 'interpret').run_id;
  first.closePreview();
  await tick();
  const later = loadWiring({ local });                    // a new tab on another day: fresh session storage, same local storage
  later.ledgerIntervention(1766189000000, ['wrong_look'], { wrong_look: 'sprite-gen' }, false);
  await tick();

  // Claim the Treasure
  assert.match(runId, UUID);
  assert.equal(later.sent.length, 1);
  assert.equal(later.sent[0].body.records[0].run_id, runId);
  assert.equal(first.session.has('mc_ledger_runs'), false, 'the map is no longer kept in session storage');
});

test('The remembered runs hold only ids and only the newest two hundred', () => {
  // Gather the Party
  const w = loadWiring();
  const runId = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

  // Do Adventure
  for (let n = 1; n <= 205; n++) w.ledgerRememberRun(1766189000000 + n, runId(n));
  w.ledgerRememberRun(1766189000000 + 10, runId(999));                      // an old submission previewed again becomes the newest
  w.ledgerRememberRun(MARKER, runId(1000));                                 // not an id: must not be kept
  w.ledgerRememberRun(1766189009999, MARKER);                               // not a run id: must not be kept
  const stored = w.local.get('mc_ledger_runs');
  const list = JSON.parse(stored);

  // Claim the Treasure
  assert.deepEqual([...w.local.keys()], ['mc_ledger_runs'], 'one key, nothing else is put in local storage');
  assert.equal(list.length, 200);
  assert.ok(list.every(e => Array.isArray(e) && e.length === 2 && /^[0-9]{1,20}$/.test(e[0]) && UUID.test(e[1])), 'every entry is a submission id and a run id, nothing more');
  assert.ok(!stored.includes('ZEBRA'));
  assert.equal(w.ledgerRunFor(1766189000000 + 1), null, 'the oldest were let go');
  assert.equal(w.ledgerRunFor(1766189000000 + 5), null);
  assert.equal(w.ledgerRunFor(1766189000000 + 10), runId(999), 'a re-run submission is kept, with its latest run');
  assert.equal(w.ledgerRunFor(1766189000000 + 205), runId(205));
  assert.equal(w.ledgerRunFor(MARKER), null);
  assert.equal(w.ledgerRunFor(1766189009999), null);
});

test('When the browser blocks storage the page carries on and the intervention is sent without a run id', async () => {
  // Gather the Party
  const w = loadWiring({ brokenStorage: true });

  // Do Adventure
  w.ledgerRunStart(0);
  w.closePreview();
  w.ledgerIntervention(1766189000000, ['wrong_look'], { wrong_look: 'sprite-gen' }, false);
  await tick();

  // Claim the Treasure
  assert.equal(w.modal.open, false, 'the preview still closed');
  assert.deepEqual(w.sent.map(s => s.body.action), ['ledger_run', 'ledger_intervention']);
  assert.equal(w.sent[1].body.records[0].run_id, null);
});

// ── No field takes free text ──
const GAMES = n => fileURLToPath(new URL('../../' + n, import.meta.url));

test('A kid-name-like string in every field of a run record is stored in none of them', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const stuffed = (name, i) => {
    const everyField = Object.fromEntries([...RUN_FIELDS, 'mapped_from', 'kidName', 'asked'].map(f => [f, name]));
    return {
      ...everyField,
      run_id: '0000000' + i + '-1111-4222-8333-bbbbbbbbbbbb', outcome: 'approved',     // the two things a run record cannot do without
      steps: { 'write-spec': name, 'type-resolution': name, 'sprite-gen': name, 'feature-build': name, [name]: 'ok' },
      dinged_skills: [name], infra_error_steps: [name],
    };
  };
  const honest = lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }),
    deliveryEntry({ deliveryType: 'emma-smith-age-7', mappedFrom: 'kidname' }), { now: T0 + 1000 });

  // Do Adventure
  const replies = [];
  for (const [i, name] of KID_LABELS.entries()) replies.push(await sendRun(proxy, stuffed(name, i)));
  const asRunId = [];
  for (const name of KID_LABELS) asRunId.push(await sendRun(proxy, { ...stuffed(name, 9), run_id: name }));
  await sendRun(proxy, honest);

  // Claim the Treasure
  assert.deepEqual(replies.map(r => r.statusCode), KID_LABELS.map(() => 200));
  assert.deepEqual(asRunId.map(r => r.statusCode), KID_LABELS.map(() => 400), 'a name is not a run id');
  const recs = runsIn(store);
  assert.equal(recs.length, KID_LABELS.length + 1);
  const leaked = [];
  const walk = (v, where) => {
    if (typeof v === 'string') { if (KID_LABELS.includes(v)) leaked.push(where + '=' + v); }
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, where + '[' + i + ']'));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (KID_LABELS.includes(k)) leaked.push(where + ' key ' + k); walk(x, where + '.' + k); }
  };
  recs.forEach(r => walk(r, 'run'));
  assert.deepEqual(leaked, [], 'no field kept caller text');
  for (const rec of recs) assert.deepEqual(Object.keys(rec).sort(), [...RUN_FIELDS].sort());
  const bad = recs.find(r => r.run_id === '00000000-1111-4222-8333-bbbbbbbbbbbb');
  assert.equal(bad.pipeline, 'other');
  assert.equal(bad.delivery_type, 'other');
  assert.equal(bad.was_mapped, false, 'only the boolean true counts');
  assert.equal(bad.door, 'unknown');
  assert.equal(bad.actor_handle, 'other');
  assert.equal(bad.started, null);
  const good = recs.find(r => r.run_id === honest.run_id);
  assert.equal(honest.delivery_type, 'other', 'the browser already sends other for a delivery type it does not know');
  assert.equal(honest.was_mapped, true);
  assert.equal(honest.mapped_from, undefined, 'the browser sends no type name');
  assert.equal(good.delivery_type, 'other');
  assert.equal(good.was_mapped, true);
  assert.equal(good.pipeline, 'pipeline-v3');
});

test('A kid-name-like string in every field of an intervention record is stored in none of them', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();
  const batchFor = name => [
    { ...Object.fromEntries(INTERVENTION_FIELDS.map(f => [f, name])), skill: 'sprite-gen', rater: 'owner', note: name, kidName: name },
    Object.fromEntries(INTERVENTION_FIELDS.map(f => [f, name])),                       // skill and rater are names too: refused
  ];

  // Do Adventure
  const replies = [];
  for (const name of KID_LABELS) replies.push(await proxy.handler(keyedEvent({ action: 'ledger_intervention', records: batchFor(name) })));

  // Claim the Treasure
  for (const r of replies) assert.deepEqual(JSON.parse(r.body), { recorded: 1, rejected: [1], dropped: [] });
  const recs = interventionsIn(store);
  assert.equal(recs.length, KID_LABELS.length);
  for (const rec of recs) {
    assert.deepEqual(Object.keys(rec).sort(), [...INTERVENTION_FIELDS].sort());
    for (const [field, value] of Object.entries(rec)) assert.ok(!KID_LABELS.includes(value), field + ' kept caller text: ' + value);
    assert.equal(rec.run_id, null);
    assert.equal(rec.reason_code, 'other');
    assert.equal(rec.retried, false);
    assert.match(rec.intervention_id, UUID, 'the id is made on the server');
    assert.match(rec.ts, ISO);
  }
});

test('The run id made without crypto.randomUUID is still a UUID the server accepts', async () => {
  // Gather the Party
  const lib = loadRunLib();
  const { proxy, store } = wireProxy();
  const oldBrowser = { getRandomValues: a => { for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) % 256; return a; } };

  // Do Adventure
  const withRandomValues = lib.newRunId(oldBrowser);
  const withNothing = lib.newRunId({});
  const run = lib.startRun({ now: T0, from: 'other', specInputs: goodInputs, cryptoObj: {} });
  const res = await sendRun(proxy, lib.buildRunPayload(run, deliveryEntry(), { now: T0 + 1 }));
  const meta = lib.callMeta(run, 'write-spec', 'interpret');

  // Claim the Treasure
  assert.match(withRandomValues, UUID);
  assert.match(withNothing, UUID);
  assert.match(run.run_id, UUID);
  assert.equal(res.statusCode, 200);
  assert.equal(runsIn(store)[0].run_id, run.run_id);
  assert.equal(meta.run_id, run.run_id);
});

test('The browser tags a model call with other when the skill or step is not one it knows, and never with a made-up run id', () => {
  // Gather the Party
  const lib = loadRunLib();

  // Do Adventure
  const odd = lib.callMeta({ run_id: 'emma-smith-age-7' }, 'kidname', 'emma-smith-age-7');
  const started = lib.startRun({ now: T0, from: 'other', run_id: 'kidname' });
  const payload = lib.buildRunPayload({ ...started, run_id: 'kidname' }, deliveryEntry(), { now: T0 });

  // Claim the Treasure
  assert.deepEqual(odd, { door: 'mission-control', skill: 'other', step: 'other', run_id: null });
  assert.match(started.run_id, UUID, 'a run id that is not a UUID is replaced with a fresh one');
  assert.equal(payload.run_id, null);
});

test('Every skill and step name the pages, the Candling checker, Coop Support and the Gantt Funeral use is on the server\'s lists, and nothing else is', async () => {
  // Gather the Party
  const { createRequire } = await import('node:module');
  const ledger = createRequire(import.meta.url)('../../netlify/functions/lib/ledger.js');
  const read = n => fs.readFileSync(GAMES(n), 'utf8');
  const used = { skills: new Set(), steps: new Set() };

  // Do Adventure
  for (const page of ['games/cannon-master.html', 'games/dragon-scribe.html', 'nick.html']) {
    for (const m of read(page).matchAll(/meta:\{door:'[^']+',skill:'([^']+)',step:'([^']+)'\}/g)) { used.skills.add(m[1]); used.steps.add(m[2]); }
  }
  for (const m of read('mission-control.html').matchAll(/ledgerMeta\('([^']+)','([^']+)'\)/g)) { used.skills.add(m[1]); used.steps.add(m[2]); }
  for (const f of ['netlify/functions/candle.mjs', 'netlify/functions/coop-support-background.mjs', 'netlify/functions/gantt-funeral-background.mjs', 'netlify/functions/evil-eyes-background.mjs', 'netlify/functions/show-maker-background.mjs', 'netlify/functions/show-maker.mjs']) {
    for (const m of read(f).matchAll(/skill: '([^']+)', step: '([^']+)'/g)) { used.skills.add(m[1]); used.steps.add(m[2]); }
  }
  for (const s of PIPELINE_STEPS) used.skills.add(s);        // type-resolution and feature-build: run-record skills with no model call

  // Claim the Treasure
  assert.equal(used.skills.size, 19, 'the scan found the nineteen skill names');
  assert.deepEqual([...ledger.CALL_SKILLS].sort(), [...used.skills, 'other'].sort());
  assert.deepEqual([...ledger.CALL_STEPS].sort(), [...used.steps, 'other'].sort());
  const lib = loadRunLib();
  for (const s of lib.SKILLS) assert.ok(ledger.CALL_SKILLS.includes(s), s);
  for (const s of lib.CALL_STEPS) assert.ok(ledger.CALL_STEPS.includes(s), s);
});

test('No field of any record type is a free-text rule', async () => {
  // Gather the Party
  const { createRequire } = await import('node:module');
  const req = createRequire(import.meta.url);
  const ledger = req('../../netlify/functions/lib/ledger.js');
  const runs = req('../../netlify/functions/lib/ledger-runs.js');
  const probes = ['emma-smith-age-7', 'kidname', 'Emma', 'a', 'x1', 'emma:smith', 'emma/smith', 'emma_smith', 'emma.smith'];

  // Do Adventure
  const kept = [];
  for (const [kind, rules] of [['call', ledger.__fieldRulesForTests('call')], ['run', runs.__fieldRulesForTests('run')], ['intervention', runs.__fieldRulesForTests('intervention')]]) {
    for (const [field, rule] of Object.entries(rules)) {
      for (const probe of probes) {
        const out = JSON.stringify(rule(probe));
        if (kind === 'call' && field === 'model') continue;        // set by the server from a constant, never read from a request (the call-record tests check that)
        if (out !== undefined && out.includes(probe) && probe.length > 1) kept.push(kind + '.' + field + ' kept ' + probe);
        if (probe.length === 1 && out === JSON.stringify(probe)) kept.push(kind + '.' + field + ' kept ' + probe);
      }
    }
  }

  // Claim the Treasure
  assert.deepEqual(kept, []);
  assert.deepEqual(Object.keys(ledger.__fieldRulesForTests('call')), CALL_FIELDS);
  assert.deepEqual(Object.keys(runs.__fieldRulesForTests('run')), RUN_FIELDS);
  assert.deepEqual(Object.keys(runs.__fieldRulesForTests('intervention')), INTERVENTION_FIELDS);
});

test('Delivery types a tracked run can never produce have no approved mapping of their own', () => {
  // Gather the Party
  const lib = loadRunLib();
  const payloadFor = deliveryType => lib.buildRunPayload(lib.startRun({ now: T0, from: 'dragon-scribe', specInputs: goodInputs }), deliveryEntry({ deliveryType, stepResults: undefined }), { now: T0 });

  // Do Adventure
  const artwork = payloadFor('artwork_saved');
  const episode = payloadFor('episode_greenlight');
  const queued = payloadFor('queued_for_build');

  // Claim the Treasure
  assert.equal(artwork.outcome, 'failed', 'only drawings and photos are saved as artwork, and those never open a tracked run');
  assert.equal(episode.outcome, 'failed', 'only episodes are greenlit, and those never open a tracked run');
  assert.equal(artwork.delivery_type, 'artwork_saved', 'the delivery type is still kept, so the record can be re-read');
  assert.equal(episode.delivery_type, 'episode_greenlight');
  assert.equal(queued.outcome, 'approved', 'queued_for_build keeps its provisional mapping');
});
