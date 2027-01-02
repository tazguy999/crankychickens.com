# Ledger Codebook

**This file must be committed before the first baseline ledger record is written.**
It fixes what each word means before any number is collected, so a later result cannot
quietly redefine its own terms. Change a definition only in a commit of its own, and say
in that commit which records it affects.

Status on the day this was written (2026-12-19): no baseline record exists. Call records
(Step 2) are defined in section 3. Run records and intervention records (Step 3) are defined
in sections 5 to 8, added the same day, still before any baseline record.

Review changes, also 2026-12-19 and also before any baseline record (so no stored record is
affected by them): Intervention Rate now counts unlinked interventions; `mapped_from` became the
boolean `was_mapped`; `skill`, `step`, `pipeline` and `delivery_type` became fixed lists and
`run_id` must be a UUID; the `artwork_saved` and `episode_greenlight` outcome mappings were
removed; write time limits and the ledger's own rate limit were added.

## 1. Constructs

**Call** — One server-side attempt to send a request to a model. It is counted when the
server reaches the code that would call the model, whether or not the model was reached.
There are two call paths: action `claude_complete` in `netlify/functions/github-proxy.js`
and `jaguarReview` in `netlify/functions/candle.mjs`. One attempt = one call record.

**Run** — One piece of work from a person's point of view (one submission through the
pipeline, one Candling check). A run has one `run_id` and zero or more calls. A call made
outside any run has `run_id: null`.

**Door** — Where the run entered. Exactly one of:

| Value | Meaning |
|---|---|
| `portal:cannon-master` | kid portal: `games/cannon-master.html` |
| `portal:dragon-scribe` | kid portal: `games/dragon-scribe.html` |
| `nick` | `nick.html` |
| `mission-control` | `mission-control.html` |
| `candling` | the Candling checker; set on the server, never by the client |
| `coop-support` | Coop Support (Reboot's answers); set on the server, never by the client |
| `gantt-funeral` | The Gantt Funeral (the funeral and the outcome spec); set on the server, never by the client |
| `am-i-evil` | Am I Evil? (Pearl reading a picture of a screen); set on the server, never by the client |
| `show-maker` | Cannon Master's Show Maker (the writer turning a kid's idea into a minisode); set on the server, never by the client |
| `ci` | a scripted or automated run |
| `unknown` | the request carried no door, or one not in this list |

**Outcome** (of a run) — exactly one of:
- `approved` — the owner accepted the output and it was delivered.
- `cancelled_at_preview` — a person stopped the run at the preview step, before delivery.
- `failed` — the run ended without a deliverable output.
- `fallback_used` — the run delivered, but at least one step used its non-model fallback.

**Ding** — The existing skill failure signal in Mission Control: a pipeline step returns
not-ok, or the owner picks "Pass & Ding AI" and names what failed; the skill is listed in
`dingedSkills`. A ding says a skill did its job badly.

**Infrastructure error** — A rate limit, a budget stop, a missing key, a timeout or an API
error. Recorded separately from a ding (call `status` other than `ok`) and **never counted
as a skill failure**.

**Intervention** — A human change to a skill's output that alters its semantic meaning or
logical structure. Formatting and style changes do not count. Logged per run and per
skill, with one reason code.

**Reason codes** — `wrong_intent`, `wrong_type`, `off_style`, `unsafe_content`,
`broken_output`, `other`. Rule: if `other` exceeds 20% of interventions, revise the codes.

**Intervention Rate** — per skill: (interventions tied to a non-exploratory run that used the
skill + interventions on the skill that cannot be tied to any run) ÷ non-exploratory runs that
used the skill. Unlinked interventions are counted on purpose, so the rate errs high, never low.
The exact rule is in section 8.

**Spec Quality** — A checklist scored before the run starts, one point each:
(1) explicit acceptance criteria, (2) enumerated edge cases, (3) no conflicting
instructions in context. Score 0–3.

**Exploratory run** — A run with low Spec Quality (0 or 1 of 3). Flagged, kept, and
excluded from Intervention Rate.

**Valuable run** — Outcome `approved`, zero interventions, and no fallback. (The owner
confirmed this definition on 2026-12-19.)

**Fixture pass rate** — fixtures passed ÷ fixtures run, for one skill at one
`prompt_version`, on a fixed, versioned fixture set.

**Cost per run** — the sum of `cost_usd` over the run's call records. If any of those
calls has `cost_usd: null`, the run's cost is reported as incomplete, not as a smaller sum.

**Blast Radius** — How bad a wrong output can be, rated low / medium / high on three
things: reversibility (can it be undone), scope (who or what it touches), detection lag
(how long before someone would notice). A skill rated high on any of the three requires
a human approval gate.

## 2. Rater rule

A classification (intervention or not, and its reason code) counts only when two raters
agree. The first rater is the owner. The second rater is the El Jaguar model judge
(owner's decision, 2026-12-19). El Jaguar's verdicts count only after his agreement with
the owner has been measured on 20 cases.

**That measurement has not been done yet.** Until it is, every classification is
single-rater and must be reported as such.

## 3. Call record

Stored in the Netlify Blobs store `mc-ledger`, one key per record, written once:
`call/<YYYY-MM-DD>/<ts-compact>-<call_id>` (`ts-compact` is `ts` with `-`, `:` and `.`
removed). A key is never read back and rewritten, and never reused.

Fields — exactly these, no others. The last column says everything the field can contain;
no field takes free text.

| Field | Type | Definition | Can contain |
|---|---|---|---|
| `ts` | string | ISO 8601 UTC time the call started | a timestamp made on the server |
| `run_id` | string or null | from request metadata; null when the call is not part of a run | a UUID (lower case) or null. Anything else a caller sends becomes null |
| `call_id` | string | unique id generated on the server | a UUID made on the server |
| `door` | string | a Door value above | one of the seven Door values; anything else is `unknown` |
| `skill` | string or null | name of what the call is for, from request metadata | one of the skill names listed below, `other` for any other value, null when none was sent |
| `step` | string or null | name of the step inside the skill, from request metadata | one of the step names listed below, `other` for any other value, null when none was sent |
| `model` | string | model id the server asked for | set from a constant in the server code, never read from a request |
| `prompt_version` | string or null | first 12 hex characters of the SHA-256 of the system prompt text; null when there is none. The hash is stored. The text never is. | 12 hex characters or null |
| `max_tokens_requested` | number or null | what the caller asked for; null when the caller sent none | a whole number ≥ 0, or null |
| `max_tokens_used_cap` | number or null | the value actually sent to the model after the server's clamp | a whole number ≥ 0, or null |
| `max_tokens_clamped` | boolean | true when the server lowered the request | true or false |
| `input_tokens` | number or null | from the API response `usage`; null if absent | a whole number ≥ 0, or null |
| `output_tokens` | number or null | from the API response `usage`; null if absent | a whole number ≥ 0, or null |
| `cost_usd` | number or null | from `configs/model-prices.json`; null when tokens or the price are missing | a number worked out on the server, or null |
| `price_missing` | boolean | true when the model id has no confirmed price in the table | true or false |
| `latency_ms` | number | server time spent on the attempt | a whole number ≥ 0 |
| `status` | string | `ok`, `error`, `blocked_rate` (proxy 429 on `claude_complete`), `blocked_budget` (Candling daily budget used up) | one of those four |
| `error_code` | number, string or null | HTTP status or a short code when status is not `ok`. Never an error message body. | an HTTP status (100–599), one of the short codes below, or null |

**Skill names** (call records): `write-spec`, `type-resolution`, `sprite-gen`, `feature-build`,
`orbital`, `new-screen`, `config-entry`, `episode-draft`, `build-it`, `submission-interpret`,
`scribe-brief`, `scribe-chat`, `config-gen`, `jaguar-review`, `reboot-answer`, `funeral-spec`, `pearl-look`, `minisode-writer`, `maker-help`, `other`.

**Step names** (call records): `interpret`, `generate`, `generate-2`, `generate-new`, `repair`,
`review`, `act`, `patch`, `brief`, `chat`, `other`.

These are the names the pages and the Candling checker really send (collected from
`games/cannon-master.html`, `games/dragon-scribe.html`, `nick.html`, `mission-control.html` and
`netlify/functions/candle.mjs`; a test re-reads those files and fails when a name is used that is
not listed). There is no pattern rule any more: an earlier version kept any short tidy label, and
a short tidy label can be a child's name. A new skill or step must be added to the list in
`netlify/functions/lib/ledger.js` (and this file) or it is recorded as `other`.

**`door`, `skill`, `step` and `run_id` on a call record are untrusted labels.** They are
self-reported by whoever sends the request, and `claude_complete` has no authentication: anyone
who can reach the endpoint can claim any door, any listed skill and any UUID as a run id. Read
them as "what the caller said", not as proof of where a call came from. The model endpoint
having no auth is a known open item for the owner; it is not changed here.

Short `error_code` values: `no_api_key`, `missing_messages`, `invalid_messages`,
`fetch_failed`, `bad_reply`, `timeout`, `rate_limited`, `budget_exhausted`, or the model API's HTTP status.

Cost is `input_tokens × input price + output_tokens × output price`, in USD per million
tokens, rounded to 8 decimal places. Where the price table lists a higher tier above a
prompt-length threshold (Claude Haiku 5.5, over 100,000 input tokens), that tier prices
the whole call. Prices are never estimated: a model without a confirmed price gets
`cost_usd: null` and `price_missing: true`. Cache-token prices are not modelled, because
neither call path uses prompt caching. A call with no token counts (blocked, or failed
before a reply) has `cost_usd: null`, not 0.

### Request metadata (how a page names its door)

A `claude_complete` request body may carry
`meta: { door, skill, step, run_id }` — all optional. The proxy reads only those four
keys from `meta`, and each goes through its fixed list (or the UUID check for `run_id`).
A request with no `meta` is recorded with door `unknown` and null skill, step and run id.

Skill and step names in use: `nick` → `config-gen` / `generate`, `generate-2`;
`portal:cannon-master` → `submission-interpret` / `interpret`;
`portal:dragon-scribe` → `scribe-brief` / `brief`, `scribe-chat` / `chat`, `write-spec` / `generate`;
`candling` → `jaguar-review` / `review`.
`coop-support` → `reboot-answer` / `generate`. Its cost covers model tokens only; the per-search fee is not in the record.
`gantt-funeral` → `funeral-spec` / `generate`.
`am-i-evil` → `pearl-look` / `generate`.
`show-maker` → `maker-help` / `generate` (Scratchy picking one fix from a fixed list when a kid says what is wrong).
`show-maker` → `minisode-writer` / `generate`. Its model has no confirmed price in `configs/model-prices.json` yet, so `cost_usd` is null and `price_missing` is true.
`mission-control` → `write-spec` / `interpret`; `sprite-gen` / `generate-new`, `generate`, `repair`, `review`;
`orbital` / `generate`; `new-screen` / `generate`; `config-entry` / `generate`; `episode-draft` / `act`;
`build-it` / `patch`. `type-resolution` and `feature-build` make no model call today, so they have
steps in a run record but no call records.

## 4. Privacy rules (enforced in code, not only written here)

1. A record is built from an explicit field allowlist. Anything else a caller sends is dropped.
2. No prompt text, message content, submission text, image data, kid names, IP addresses,
   request headers or API keys can reach a record.
3. Every stored value is a number, a boolean, a timestamp, a UUID, a 12-character hash, or a
   name from a fixed list written in the code. No field of any record type accepts a
   pattern-matched label or any other caller text. Free text has nowhere to go. The tables in
   sections 3, 5 and 6 say, field by field, what each can contain.
4. Actor identity (who made the call) is not stored in call records at all.
5. Error bodies are never stored, because they can echo prompt text. Only a status or short code.
6. A ledger failure never changes what the caller gets, and a slow store cannot hold a reply
   for long. The write is tried once. It is retried once only when the first try was refused
   outright; a try that timed out is never repeated. A write that does not land is counted as
   dropped (it may still have reached the store late; the counter says "not confirmed").
   Limits while a caller waits: `claude_complete` 250 ms per attempt and 300 ms in all;
   the Candling review 200 ms in all, and when the check's 9,300 ms budget has less than
   200 ms left the write is skipped and counted as dropped.
   The dropped-write log line carries no record contents.

## 5. Run record

Written by `mission-control.html` through the proxy action `ledger_run`, which requires the
Mission Control key (the same check as `save_file`; without the key the answer is 401 and
nothing is written). Stored as `run/<YYYY-MM-DD>/<ts-compact>-<run_id>`, one key per record,
written once. Logic: `js/ledger-run.js` (browser) and `netlify/functions/lib/ledger-runs.js` (server).

**What counts as a run here.** A run opens when Mission Control's live preview pipeline starts
for a submission (today: enemy submissions, "Preview & Approve"). Regenerate stays in the same
run. The run closes, and one record is sent, when the approve flow that followed the preview
finishes (success, failure or an error), or when the preview is closed without approving.

Fields — exactly these, no others. The last column says everything the field can contain.

| Field | Type | Definition | Can contain |
|---|---|---|---|
| `run_id` | string | made in the browser when the run opens; the same id is on the run's call records | a UUID (lower case). A record whose run id is not a UUID is refused with a 400 |
| `ts` | string | ISO 8601 UTC time the record was written | a timestamp made on the server |
| `door` | string | a Door value; `mission-control` for every run today | one of the seven Door values; anything else is `unknown` |
| `actor_handle` | string | the portal the submission came through. A portal handle, never a person's name | `cannon-master`, `dragon-scribe` or `other` |
| `pipeline` | string or null | which pipeline ran | `pipeline-v3`, `other` for any other value, null when none was sent |
| `started` | string or null | when the preview pipeline started (browser clock) | a timestamp in the exact form `YYYY-MM-DDTHH:MM:SS.mmmZ`, or null |
| `ended` | string or null | when the run closed (browser clock) | the same |
| `steps` | object | one status for each of `write-spec`, `type-resolution`, `sprite-gen`, `feature-build` (table below) | exactly those four keys, each `ok`, `failed`, `skipped`, `fallback` or `unknown` |
| `dinged_skills` | array | the delivery log's `dingedSkills` | known skill names (list below), each at most once; anything else is left out |
| `infra_error_steps` | array | skills that had a model call fail with a rate limit, a 5xx reply or no reply during the run | the same |
| `delivery_type` | string or null | the delivery log's `deliveryType`; null when nothing was delivered or logged | one of the delivery types listed below, `other` for any other value, or null |
| `is_new_type` | boolean | the delivery log's `isNewType` | true or false |
| `was_mapped` | boolean | true when the delivery log has a `mappedFrom` (the kid's type was mapped onto an existing one). **The type name itself is not sent and not stored** | true or false |
| `outcome` | string | an Outcome value (table below) | one of the four Outcome values; a record with any other value is refused with a 400 |
| `regenerate_count` | number or null | Regenerate clicks during the run | a whole number ≥ 0, or null |
| `spec_quality` | number or null | 0–3, or null when not scored. Provisional: see section 7 | 0, 1, 2, 3 or null |
| `exploratory` | boolean | true when `spec_quality` is 0 or 1. Worked out on the server from `spec_quality` | true or false |

Delivery types: `full_code`, `new_screen`, `secret`, `queued_for_build`, `artwork_saved`,
`episode_greenlight`, `orbital`, `config_only`, `failed`, `episode_draft`, `built_deployed`,
`ai_pass`, `intervention_required`, `other`. These are the values the app writes into a
delivery-log entry.

`was_mapped` replaced an earlier `mapped_from` field that kept the type name. A type name is
made from what a child typed, so it is no longer kept anywhere in the ledger.

Known skill names: `write-spec`, `type-resolution`, `sprite-gen`, `feature-build`, `orbital`,
`new-screen`, `config-entry`, `episode-draft`, `build-it`.

**Cost is not a field** (a deviation from the plan, which listed cost on the run record). A record
is written once and never read back, and a run's calls are separate records, so the sum cannot be
known at write time without a read. Cost per run is derived afterwards by `summarizeRuns` from
the call records that share the `run_id`.

**Step status** — Mission Control writes each step into the delivery log's `stepResults` as a
sentence that begins with a mark. Only the mark is kept; the sentence is never sent or stored.

| The app writes | Status |
|---|---|
| starts with ✅ or ✨ | `ok` |
| starts with ❌ | `failed` |
| starts with ⏭ | `skipped` |
| starts with ⚠️ and says "defaulted" (type-resolution fell back to a default type) | `fallback` |
| starts with ⚠️ otherwise (the preview's "⚠️ failed" for a sprite) | `failed` |
| nothing recorded for the step (it did not run, or the run closed first), or anything else | `unknown` |

Steps come from the delivery-log entry; where it has none (a cancelled preview, or a delivery
type that logs no steps) they come from what the preview had produced by then. In today's code
type-resolution never reports a failure, so `fallback` is not expected to appear yet.

**Outcome** — from whether the preview was cancelled and from the delivery log's `deliveryType`:

| Situation | Outcome |
|---|---|
| preview closed without approving | `cancelled_at_preview` |
| `failed` | `failed` |
| approve finished but wrote no delivery-log entry (it threw) | `failed` |
| `orbital`, `config_only` (the sprite was replaced by an orbital or a default) | `fallback_used` |
| any step status is `fallback` | `fallback_used` |
| `full_code`, `new_screen`, `secret` | `approved` |
| `queued_for_build` | `approved` — **provisional**, see section 7 |
| any other value | `failed` (the record keeps `delivery_type`, so this can be re-read later) |

Which of these a tracked run can reach today. A tracked run opens only for an enemy submission
(the live preview), so its approve can end in `full_code`, `config_only`, `orbital`, `failed` or
`queued_for_build` and nothing else. `new_screen` (area submissions) and `secret` (secret
submissions) keep their `approved` mapping but are unreachable for a tracked run today.
`artwork_saved` (drawings and photos) and `episode_greenlight` (episodes) are unreachable too;
their `approved` mappings were removed, so they fall under "any other value". The remaining
values, `episode_draft`, `built_deployed`, `ai_pass` and `intervention_required`, are written by
other flows, never by the approve flow of a tracked run.

**Infrastructure errors and dings.** Today a rate limit or API error on a model call is thrown
and becomes a ding on that skill. That is left as it is. The run record carries both lists, so
a ding on a skill that is also in `infra_error_steps` can be set aside when judging the skill.

## 6. Intervention record

Written through the proxy action `ledger_intervention` (Mission Control key required). Stored
as `intervention/<YYYY-MM-DD>/<ts-compact>-<intervention_id>`. Always a new record under a new
key: the run record is never rewritten.

| Field | Type | Definition | Can contain |
|---|---|---|---|
| `intervention_id` | string | unique id generated on the server | a UUID made on the server; whatever the caller sent is ignored |
| `ts` | string | time the record was written | a timestamp made on the server |
| `run_id` | string or null | the run the submission last went through, when this browser still knows it | a UUID (lower case) or null |
| `skill` | string | a known skill name | one of the nine known skill names in section 5. An entry with any other value is refused and not written (it is not stored as `other`: an intervention on no known skill has no use) |
| `reason_code` | string | a Reason code | one of the six Reason codes; anything else is `other` |
| `rater` | string | who classified it | `owner` or `el-jaguar`; an entry with any other value is refused |
| `retried` | boolean | true when the owner chose "Log & Retry" | true or false |

**Batches.** A `ledger_intervention` request carries either one `record` or `records`, a list of
1 to 8 entries. Each entry is checked on its own and written as its own record under its own key.
A batch with a bad entry is **not** turned away whole: the good entries are written, and the reply
`{ recorded: <count>, rejected: [places], dropped: [places] }` names the entries that were refused
(unknown skill or rater, or not an object) and those the store failed to take, by their place in
the list (0-based). Nothing a caller sent is echoed back. A list that is empty, longer than 8 or
not a list gets a 400 and nothing is written.

**Rate limit.** `ledger_run` and `ledger_intervention` requests have their own in-memory limit of
30 a minute per IP address (a batch is one request). It is checked before the key, so attempts
without the key are limited too. These requests are never counted in the shared per-IP counter
that every other action uses, so ledger sends cannot use up the allowance for model calls.

Source today: Mission Control's "Not quite right" form, in addition to what that form already
writes to the delivery log. One submit makes one request holding one record per skill it names. Two ticked reasons
that point at the same skill make one record, and a specific code wins over `other`. The
owner's note is not sent. Every record so far is single-rater (`owner`); see section 2.

Mapping from the form's reasons (provisional; the owner has not reviewed it; listed in section 7):

| Form reason | Skill (the form's own map) | Reason code | Why |
|---|---|---|---|
| `missed_intent` | `write-spec` | `wrong_intent` | direct match |
| `wrong_behavior` | `feature-build` | `wrong_intent` | "did something different than described" |
| `wrong_look` | `sprite-gen` | `off_style` | "visual doesn't match the idea" |
| `fell_back` | `sprite-gen` | `wrong_type` | "got iguana or orbital instead of the real thing" |
| `wrong_placement` | `feature-build` | `other` | no code covers placement |
| anything else | — | `other` | |

`unsafe_content` and `broken_output` have no form reason today, so they cannot be recorded
from Mission Control yet. **The AI-pass ding path writes no intervention record.** "Pass & Ding AI" (`ai_pass`) is the
owner saying a skill did its job badly and passing on the submission. Nothing a skill produced is
changed by a human, so it is a ding (section 1), not a human intervention. It is written to the
delivery log as before and to no ledger record, so it never enters Intervention Rate. (If the
submission's preview was opened and closed first, that preview has its own run record with
outcome `cancelled_at_preview`; the pass adds nothing to it.)

## 7. Provisional rules awaiting the owner's decision

Three rules in this codebook were written without the owner's review. Any number that leans on
one of them must be reported as resting on a provisional rule.

1. **The reason-code mapping** from the "Not quite right" form (table in section 6).
2. **The Spec Quality stand-in** (below).
3. **`queued_for_build` → `approved`.** A submission aimed at a game other than In Space is
   approved into the build backlog. By then the preview has already generated a sprite, and that
   sprite is not used: nothing was delivered into a game. The run is still recorded as `approved`
   (and can count as a valuable run). Whether it should be is the owner's call; the mapping is
   left as it is until then.

### Spec Quality as scored today — PROVISIONAL

**Awaiting the owner's confirmation.** Section 1 defines Spec Quality as a three-point checklist
(acceptance criteria, edge cases, no conflicting instructions). A kid's submission carries none
of those, so for Mission Control runs a stand-in is scored instead, in the browser, when the
run opens, from the submission's inputs. One point each:

1. the description has at least 8 words;
2. a target zone or a target game is set;
3. a drawing caption or a style choice is present.

0 or 1 = low = exploratory. The description is only counted; no text is sent. If the inputs are
not available the score is null and the run is not called exploratory.

What this means in practice today, and should be weighed before the score is trusted:
- Point 2 is almost always earned, because the Dragon Scribe portal fills in a default target game.
- **Point 3 can never be earned by a tracked run.** Mission Control has no separate caption
  field, and the style choice is only set for submission types that skip the live preview. The
  highest score a tracked run can get is therefore 2, not 3. No replacement rule is proposed here.
- So scores are 0, 1 or 2 in practice (almost always 1 or 2), and a run is exploratory when its
  description is shorter than 8 words, or when it has no target at all.

Until the owner confirms or replaces this, any Intervention Rate that leans on `exploratory`
must be reported as resting on a provisional score.

## 8. Stats (`summarizeRuns` in `js/ledger-run.js`) and known limits

`summarizeRuns({ runs, calls, interventions })` gives, per skill:

| Value | Definition |
|---|---|
| `runs` | runs that used the skill: its step status is `ok`, `failed` or `fallback`, or a call record with the run's id names the skill |
| `non_exploratory_runs` | those runs with `exploratory` false |
| `interventions` | distinct (run, skill) pairs with an intervention record, so two raters on one case count once; plus every intervention that cannot be tied to a run |
| `unlinked_interventions` | intervention records for the skill whose `run_id` is null or names no run record. Every such record counts; they cannot be paired up, so two raters on one unlinked case count twice |
| `has_unlinked` | true when `unlinked_interventions` is above 0 |
| `intervention_rate` | (interventions tied to a non-exploratory run + `unlinked_interventions`) ÷ `non_exploratory_runs`; null when `non_exploratory_runs` is 0. Interventions tied to an exploratory run are left out. Unlinked ones are **included**, whatever run they came from, so the rate may be too high (it can pass 1) but is never flattered |
| `valuable_runs` | runs with outcome `approved`, no intervention on any skill, and no step with status `fallback`. **May be overstated while `has_unlinked` is true**: an unlinked intervention belongs to some run that could not be marked down |
| `cost_per_run` | mean cost of the skill's runs; null while any of them has an unknown cost |

The summary also carries a top-level `has_unlinked`: true when any intervention at all could not
be tied to a run. While it is true, every valuable-run count must be reported as an upper bound.

and per run: `cost_usd` — the sum of `cost_usd` over its call records, null when any of them is
null or when the run has no call records at all — with `calls`, `interventions`, `exploratory`, `valuable`.

Known limits of run records:
- Closing the tab or reloading mid-preview writes no run record. Its call records exist with a
  `run_id` that has no run record.
- A run record is sent only once the Mission Control key has been entered in that browser
  session. Until then it waits in memory (it is lost if the tab closes first). The ledger never
  asks for the key itself.
- Only one run is tracked at a time. If a preview is cancelled while its model calls are still
  in flight and another preview is opened, the late calls are tagged with the newer run's id.
  If a new preview is opened while an approve is still running, the older run's record is lost.
- Approving without the live preview (other submission types, or "Log & Retry") is not a
  tracked run: its calls have `run_id: null` and no run record is written.
- An intervention knows its `run_id` only in the browser that ran the run. Mission Control keeps
  a list of [submission id, run id] pairs in that browser's `localStorage` (key `mc_ledger_runs`,
  the newest 200, ids only: a submission id made of digits and a run id that is a UUID; no kid
  content). In another browser, after the site data is cleared, when storage is blocked, or once
  the pair has aged out of the 200, the intervention is recorded with `run_id: null`. It is then
  an unlinked intervention: counted in Intervention Rate and flagged by `has_unlinked` (above).
- `actor_handle` follows Mission Control's own rule: a submission whose original came from the
  Cannon Master portal is `cannon-master`, even when the Dragon Scribe wrote it up.
- `started` and `ended` come from the browser's clock; `ts` comes from the server's.
- The privacy rules in section 4 apply to run and intervention records unchanged. `pipeline` and
  `delivery_type` are names from fixed lists, and `was_mapped` is a boolean; none of the three
  record types has a field that keeps a caller's own words.
- Run and intervention records need the Mission Control key, so their values come from the
  owner's browser. Call records do not (section 3): their `door`, `skill`, `step` and `run_id`
  are untrusted.

