// ─────────────────────────────────────────────────────────────
//  ledger-run.js — run tracking for the observability ledger. Pure logic, no I/O.
//  Definitions live in services/ledger/codebook.md (sections 5 to 8). Read that first.
//
//  One file, two homes: mission-control.html loads it with a <script> tag (window.LedgerRun),
//  and scripts/ledger-tests load it with require(). Nothing here touches the network, the page,
//  or storage. It only turns what Mission Control already knows into small, safe values:
//  ids, timestamps, counts, booleans and labels from fixed lists. Kid names, what a kid asked
//  for, captions, notes and step messages are read here at most to be counted or classified;
//  they are never copied into anything this file returns. The server checks all of it again.
// ─────────────────────────────────────────────────────────────
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  else root.LedgerRun = api;
})(typeof window !== 'undefined' ? window : typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DOOR = 'mission-control';
  var PIPELINE = 'pipeline-v3';
  // The four steps of the pipeline, by the names Mission Control already uses for dings.
  var PIPELINE_STEPS = ['write-spec', 'type-resolution', 'sprite-gen', 'feature-build'];
  // Every skill name a Mission Control model call or ding can carry.
  var SKILLS = PIPELINE_STEPS.concat(['orbital', 'new-screen', 'config-entry', 'episode-draft', 'build-it']);
  var STEP_STATUSES = ['ok', 'failed', 'skipped', 'fallback', 'unknown'];
  var OUTCOMES = ['approved', 'cancelled_at_preview', 'failed', 'fallback_used'];
  var ACTOR_HANDLES = ['cannon-master', 'dragon-scribe', 'other'];
  var REASON_CODES = ['wrong_intent', 'wrong_type', 'off_style', 'unsafe_content', 'broken_output', 'other'];
  var RATERS = ['owner', 'el-jaguar'];
  var PIPELINES = ['pipeline-v3', 'other'];
  // The step names Mission Control's model calls carry. Anything else is sent as `other`.
  var CALL_STEPS = ['interpret', 'generate', 'generate-new', 'repair', 'review', 'act', 'patch'];
  // Every deliveryType the app writes into a delivery-log entry. Anything else is sent as `other`.
  var DELIVERY_TYPES = ['full_code', 'new_screen', 'secret', 'queued_for_build', 'artwork_saved', 'episode_greenlight',
    'orbital', 'config_only', 'failed', 'episode_draft', 'built_deployed', 'ai_pass', 'intervention_required', 'other'];

  // deliveryType values approve() writes → outcome. See the codebook table.
  // `queued_for_build` → approved is PROVISIONAL (the generated sprite goes unused); see the codebook, section 7.
  // `artwork_saved` and `episode_greenlight` are not here: only drawings, photos and episodes get them, and
  // those never open a tracked run. If one ever turned up it would fall under "any other value" (failed).
  var DELIVERED_TYPES = ['full_code', 'new_screen', 'secret', 'queued_for_build'];
  var FALLBACK_TYPES = ['orbital', 'config_only'];

  // Mission Control's "Not quite right" reasons → reason codes. Anything else is `other`.
  var NQR_REASON_CODES = {
    missed_intent: 'wrong_intent',
    wrong_behavior: 'wrong_intent',
    wrong_look: 'off_style',
    fell_back: 'wrong_type',
    wrong_placement: 'other',
  };

  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function has(list, v) { return list.indexOf(v) !== -1; }
  function iso(ms) { return new Date(typeof ms === 'number' && isFinite(ms) ? ms : Date.now()).toISOString(); }
  // No value this file returns is a pattern-matched label: each is an id, a time, a count, a boolean,
  // or a name from a fixed list. A short tidy string can still be a child's name.
  function runId(v) { return typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null; }
  function named(list, v) { return v === undefined || v === null ? null : has(list, v) ? v : 'other'; }
  function round8(n) { return Math.round(n * 1e8) / 1e8; }

  // A run id. crypto.randomUUID where the browser has it; otherwise the same shape built by hand.
  function newRunId(cryptoObj) {
    var c = cryptoObj || (typeof crypto !== 'undefined' ? crypto : null);
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    var b = [], i;
    if (c && typeof c.getRandomValues === 'function') b = Array.prototype.slice.call(c.getRandomValues(new Uint8Array(16)));
    else for (i = 0; i < 16; i++) b.push(Math.floor(Math.random() * 256));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    var h = b.map(function (x) { return (x + 256).toString(16).slice(1); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  // Which portal the submission came through. A portal handle, never a person's name.
  // `from` is the submission's originalSubmission.from, or the portal that wrote it.
  function actorHandle(from) { return has(ACTOR_HANDLES, from) ? from : 'other'; }

  // ── Spec Quality — PROVISIONAL, awaiting the owner's confirmation (codebook section 7) ──
  // A 0-3 score worked out before the run from what the submission came with:
  //   +1 the description has at least 8 words
  //   +1 a target zone or game is set
  //   +1 a drawing caption or a style choice is present
  // 0 or 1 = low = exploratory. With no inputs at all the score is unknown (null), not low.
  // The description is only counted. Nothing of it is returned.
  function specQuality(inputs) {
    if (!inputs || typeof inputs !== 'object') return { score: null, exploratory: false };
    var words = typeof inputs.description === 'string' ? inputs.description.trim().split(/\s+/).filter(Boolean).length : 0;
    var score = (words >= 8 ? 1 : 0) + (inputs.hasTarget ? 1 : 0) + (inputs.hasCaptionOrStyle ? 1 : 0);
    return { score: score, exploratory: score <= 1 };
  }

  // ── Run state (kept in memory by the page while a preview is open) ──
  //   opts: { now (ms), from (portal handle), specInputs ({description, hasTarget, hasCaptionOrStyle}), run_id }
  function startRun(opts) {
    var o = opts || {};
    var sq = specQuality(o.specInputs);
    return {
      run_id: runId(o.run_id) || newRunId(o.cryptoObj),
      started: typeof o.now === 'number' ? o.now : Date.now(),
      actor_handle: actorHandle(o.from),
      regenerate_count: 0,
      stepResults: {},          // the app's own step strings; classified, never sent
      infra_error_steps: [],
      spec_quality: sq.score,
      exploratory: sq.exploratory,
    };
  }
  function noteRegenerate(run) { if (run) run.regenerate_count++; return run; }
  // Remember the step strings the preview produced, so a cancelled run still knows how far it got.
  function noteSteps(run, stepResults) {
    if (run && stepResults && typeof stepResults === 'object') {
      PIPELINE_STEPS.forEach(function (s) { if (typeof stepResults[s] === 'string') run.stepResults[s] = stepResults[s]; });
    }
    return run;
  }
  // One model call came back. A proxy 429, any 5xx, or no reply at all is an infrastructure error
  // on that skill. This only takes a note: what the app does with the error (a ding) is untouched.
  function noteCallResult(run, result) {
    var r = result || {};
    if (!run || !has(SKILLS, r.skill)) return run;
    var infra = r.networkError === true || r.status === 429 || (typeof r.status === 'number' && r.status >= 500);
    if (infra && !has(run.infra_error_steps, r.skill)) run.infra_error_steps.push(r.skill);
    return run;
  }
  // The `meta` a claude_complete request carries. run is the open run, or null outside one.
  function callMeta(run, skill, step) {
    return { door: DOOR, skill: named(SKILLS, skill), step: named(CALL_STEPS, step), run_id: run ? runId(run.run_id) : null };
  }

  // ── Step strings → statuses ──
  // Mission Control writes each step as a sentence that starts with a mark. Only the mark is kept:
  //   ✅ or ✨ ok · ❌ failed · ⏭ skipped · ⚠️ "…defaulted…" fallback · any other ⚠️ failed · anything else unknown
  function stepStatus(text) {
    if (typeof text !== 'string' || !text) return 'unknown';
    var mark = text.codePointAt(0);
    if (mark === 0x2705 || mark === 0x2728) return 'ok';
    if (mark === 0x274C) return 'failed';
    if (mark === 0x23ED) return 'skipped';
    if (mark === 0x26A0) return /defaulted/i.test(text) ? 'fallback' : 'failed';
    return 'unknown';
  }
  function stepStatuses(stepResults) {
    var src = stepResults && typeof stepResults === 'object' ? stepResults : {};
    var out = {};
    PIPELINE_STEPS.forEach(function (s) { out[s] = stepStatus(src[s]); });
    return out;
  }

  function outcomeOf(cancelled, entry, steps) {
    if (cancelled) return 'cancelled_at_preview';
    if (!entry || typeof entry !== 'object') return 'failed';          // approve ended without a delivery-log entry
    var dt = entry.deliveryType;
    if (dt === 'failed') return 'failed';
    if (has(FALLBACK_TYPES, dt)) return 'fallback_used';
    if (PIPELINE_STEPS.some(function (s) { return steps[s] === 'fallback'; })) return 'fallback_used';
    if (has(DELIVERED_TYPES, dt)) return 'approved';
    return 'failed';                                                    // a delivery type this file does not know
  }
  function skillList(v) {
    var out = [];
    (Array.isArray(v) ? v : []).forEach(function (s) { if (has(SKILLS, s) && !has(out, s)) out.push(s); });
    return out;
  }

  // The run record the page sends when a run closes. Built field by field: nothing is spread
  // or copied wholesale from the run state or from the delivery-log entry.
  //   run:   from startRun
  //   entry: the delivery-log entry approve() wrote for this submission, or null (cancelled, or none written)
  //   opts:  { cancelled (boolean), now (ms) }
  // The server sets `ts` and re-checks every value.
  function buildRunPayload(run, entry, opts) {
    var o = opts || {};
    var r = run || {};
    var e = entry && typeof entry === 'object' ? entry : null;
    var merged = {};
    PIPELINE_STEPS.forEach(function (s) {
      var fromLog = e && e.stepResults && typeof e.stepResults === 'object' ? e.stepResults[s] : undefined;
      merged[s] = typeof fromLog === 'string' ? fromLog : (r.stepResults || {})[s];
    });
    var steps = stepStatuses(merged);
    var sq = typeof r.spec_quality === 'number' && r.spec_quality >= 0 && r.spec_quality <= 3 ? Math.round(r.spec_quality) : null;
    return {
      run_id: runId(r.run_id),
      door: DOOR,
      actor_handle: actorHandle(r.actor_handle),
      pipeline: PIPELINE,
      started: iso(r.started),
      ended: iso(o.now),
      steps: steps,
      dinged_skills: skillList(e && e.dingedSkills),
      infra_error_steps: skillList(r.infra_error_steps),
      delivery_type: e && !o.cancelled ? named(DELIVERY_TYPES, e.deliveryType) : null,
      is_new_type: !!(e && e.isNewType === true),
      was_mapped: !!(e && e.mappedFrom),          // only whether a type was mapped; the type name is never sent
      outcome: outcomeOf(!!o.cancelled, e, steps),
      regenerate_count: typeof r.regenerate_count === 'number' && r.regenerate_count >= 0 ? Math.round(r.regenerate_count) : 0,
      spec_quality: sq,
      exploratory: sq !== null && sq <= 1,
    };
  }

  // ── Interventions ──
  function nqrReasonCode(reason) {
    return Object.prototype.hasOwnProperty.call(NQR_REASON_CODES, reason) ? NQR_REASON_CODES[reason] : 'other';
  }
  // One "Not quite right" submit → one intervention per skill it names.
  //   opts: { reasons (the ticked values), reasonToSkill (Mission Control's own map), run_id, retried, rater }
  // Two reasons on the same skill make one record; a specific code wins over `other`. The note is not an input.
  function interventionsFromNqr(opts) {
    var o = opts || {};
    var map = o.reasonToSkill && typeof o.reasonToSkill === 'object' ? o.reasonToSkill : {};
    var order = [], codeBySkill = {};
    (Array.isArray(o.reasons) ? o.reasons : []).forEach(function (reason) {
      var skill = typeof reason === 'string' && Object.prototype.hasOwnProperty.call(map, reason) ? map[reason] : null;
      if (!has(SKILLS, skill)) return;
      var code = nqrReasonCode(reason);
      if (!has(order, skill)) { order.push(skill); codeBySkill[skill] = code; }
      else if (codeBySkill[skill] === 'other') codeBySkill[skill] = code;
    });
    return order.map(function (skill) {
      return { run_id: runId(o.run_id), skill: skill, reason_code: codeBySkill[skill], rater: has(RATERS, o.rater) ? o.rater : 'owner', retried: o.retried === true };
    });
  }

  // ── Stats ──
  // summarizeRuns({ runs, calls, interventions }) — records as read back from the ledger.
  // → { skills: { <skill>: { runs, non_exploratory_runs, interventions, unlinked_interventions, has_unlinked,
  //                          intervention_rate, valuable_runs, runs_with_known_cost, cost_per_run } },
  //     runs:   { <run_id>: { cost_usd, calls, interventions, exploratory, valuable } },
  //     has_unlinked: true when any intervention could not be tied to a run }
  //
  // A run "used" a skill when its step status for that skill is ok, failed or fallback, or when
  //   a call record with the run's id names the skill.
  // interventions: distinct (run, skill) pairs, so two raters on one case count once; plus every
  //   intervention that cannot be tied to a run in `runs` (those are also given as unlinked_interventions).
  // unlinked_interventions: intervention records for the skill whose run_id is null or names no run in
  //   `runs`. Each record counts (they cannot be paired up, so two raters on one case count twice).
  // intervention_rate: (interventions tied to a non-exploratory run + unlinked_interventions) ÷
  //   non-exploratory runs that used the skill. null when that count is 0. Unlinked interventions are
  //   put in on purpose: the rate may then be too high (it can pass 1), never too low.
  // valuable run: outcome approved, no intervention on any skill, no step that fell back.
  // has_unlinked (per skill, and for the whole summary): an unlinked intervention belongs to some run
  //   that could not be marked down, so the valuable-run counts may be too high while this is true.
  // cost: the sum of cost_usd over the run's call records; null when any of them is null or the run
  //   has no call records. cost_per_run for a skill is the mean over its runs, null while any is unknown.
  function summarizeRuns(input) {
    var inp = input || {};
    var byId = {}, ids = [];
    (Array.isArray(inp.runs) ? inp.runs : []).forEach(function (r) {
      if (!r || typeof r.run_id !== 'string') return;
      if (!byId[r.run_id]) ids.push(r.run_id);
      byId[r.run_id] = r;                                   // a run sent twice counts once; the later record wins
    });

    var perRun = {};
    ids.forEach(function (id) { perRun[id] = { cost: 0, known: true, calls: 0, skills: {}, interventions: {} }; });
    (Array.isArray(inp.calls) ? inp.calls : []).forEach(function (c) {
      var p = c && typeof c.run_id === 'string' ? perRun[c.run_id] : null;
      if (!p) return;
      p.calls++;
      if (typeof c.cost_usd === 'number' && isFinite(c.cost_usd)) p.cost += c.cost_usd; else p.known = false;
      if (typeof c.skill === 'string') p.skills[c.skill] = true;
    });
    ids.forEach(function (id) {
      var steps = byId[id].steps && typeof byId[id].steps === 'object' ? byId[id].steps : {};
      Object.keys(steps).forEach(function (s) { if (has(['ok', 'failed', 'fallback'], steps[s])) perRun[id].skills[s] = true; });
    });

    var unlinked = {};
    (Array.isArray(inp.interventions) ? inp.interventions : []).forEach(function (iv) {
      if (!iv || typeof iv.skill !== 'string') return;
      var p = typeof iv.run_id === 'string' ? perRun[iv.run_id] : null;
      if (p) p.interventions[iv.skill] = true;
      else unlinked[iv.skill] = (unlinked[iv.skill] || 0) + 1;
    });

    var runsOut = {};
    ids.forEach(function (id) {
      var r = byId[id], p = perRun[id];
      var steps = r.steps && typeof r.steps === 'object' ? r.steps : {};
      var fellBack = Object.keys(steps).some(function (s) { return steps[s] === 'fallback'; });
      var nInt = Object.keys(p.interventions).length;
      runsOut[id] = {
        cost_usd: p.known && p.calls > 0 ? round8(p.cost) : null,
        calls: p.calls,
        interventions: nInt,
        exploratory: r.exploratory === true,
        valuable: r.outcome === 'approved' && nInt === 0 && !fellBack,
      };
    });

    var names = SKILLS.slice();
    ids.forEach(function (id) { Object.keys(perRun[id].skills).forEach(function (s) { if (!has(names, s)) names.push(s); }); });
    Object.keys(unlinked).forEach(function (s) { if (!has(names, s)) names.push(s); });

    var skillsOut = {};
    names.forEach(function (skill) {
      var s = { runs: 0, non_exploratory_runs: 0, interventions: 0, unlinked_interventions: unlinked[skill] || 0,
                has_unlinked: (unlinked[skill] || 0) > 0, intervention_rate: null, valuable_runs: 0, runs_with_known_cost: 0, cost_per_run: null };
      var rated = 0, costSum = 0;
      ids.forEach(function (id) {
        var p = perRun[id], out = runsOut[id];
        if (!p.skills[skill]) return;
        s.runs++;
        if (!out.exploratory) s.non_exploratory_runs++;
        if (p.interventions[skill]) { s.interventions++; if (!out.exploratory) rated++; }
        if (out.valuable) s.valuable_runs++;
        if (out.cost_usd !== null) { s.runs_with_known_cost++; costSum += out.cost_usd; }
      });
      s.interventions += s.unlinked_interventions;
      if (s.non_exploratory_runs > 0) s.intervention_rate = (rated + s.unlinked_interventions) / s.non_exploratory_runs;
      if (s.runs > 0 && s.runs_with_known_cost === s.runs) s.cost_per_run = round8(costSum / s.runs);
      skillsOut[skill] = s;
    });
    return { skills: skillsOut, runs: runsOut, has_unlinked: Object.keys(unlinked).length > 0 };
  }

  return {
    DOOR: DOOR, PIPELINE: PIPELINE, PIPELINE_STEPS: PIPELINE_STEPS, SKILLS: SKILLS, STEP_STATUSES: STEP_STATUSES,
    OUTCOMES: OUTCOMES, ACTOR_HANDLES: ACTOR_HANDLES, REASON_CODES: REASON_CODES, RATERS: RATERS, NQR_REASON_CODES: NQR_REASON_CODES,
    PIPELINES: PIPELINES, CALL_STEPS: CALL_STEPS, DELIVERY_TYPES: DELIVERY_TYPES,
    newRunId: newRunId, actorHandle: actorHandle, specQuality: specQuality,
    startRun: startRun, noteRegenerate: noteRegenerate, noteSteps: noteSteps, noteCallResult: noteCallResult, callMeta: callMeta,
    stepStatus: stepStatus, stepStatuses: stepStatuses, buildRunPayload: buildRunPayload,
    nqrReasonCode: nqrReasonCode, interventionsFromNqr: interventionsFromNqr, summarizeRuns: summarizeRuns,
  };
});
