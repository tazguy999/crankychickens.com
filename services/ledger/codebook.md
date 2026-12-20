# Ledger Codebook

**This file must be committed before the first baseline ledger record is written.**
It fixes what each word means before any number is collected, so a later result cannot
quietly redefine its own terms. Change a definition only in a commit of its own, and say
in that commit which records it affects.

Status on the day this was written (2026-12-19): no baseline record exists. Call records
(Step 2) are defined here. Run records come next and will add their field list below.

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

**Intervention Rate** — per skill: interventions ÷ non-exploratory runs that used the skill.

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

Fields — exactly these, no others:

| Field | Type | Definition |
|---|---|---|
| `ts` | string | ISO 8601 UTC time the call started |
| `run_id` | string or null | from request metadata; null when the call is not part of a run |
| `call_id` | string | unique id generated on the server |
| `door` | string | a Door value above; anything else is stored as `unknown` |
| `skill` | string or null | short name of what the call is for, from request metadata |
| `step` | string or null | short name of the step inside the skill, from request metadata |
| `model` | string | model id the server asked for |
| `prompt_version` | string or null | first 12 hex characters of the SHA-256 of the system prompt text; null when there is none. The hash is stored. The text never is. |
| `max_tokens_requested` | number or null | what the caller asked for; null when the caller sent none |
| `max_tokens_used_cap` | number or null | the value actually sent to the model after the server's clamp |
| `max_tokens_clamped` | boolean | true when the server lowered the request |
| `input_tokens` | number or null | from the API response `usage`; null if absent |
| `output_tokens` | number or null | from the API response `usage`; null if absent |
| `cost_usd` | number or null | from `configs/model-prices.json`; null when tokens or the price are missing |
| `price_missing` | boolean | true when the model id has no confirmed price in the table |
| `latency_ms` | number | server time spent on the attempt |
| `status` | string | `ok`, `error`, `blocked_rate` (proxy 429 on `claude_complete`), `blocked_budget` (Candling daily budget used up) |
| `error_code` | number, string or null | HTTP status or a short code when status is not `ok`. Never an error message body. |

`run_id`, `skill` and `step` must match `/^[a-z0-9:_\/-]{1,40}$/i`; anything else is null.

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
keys from `meta`. A request with no `meta` is recorded with door `unknown`.

Skill and step names in use: `nick` → `config-gen` / `generate`, `generate-2`;
`portal:cannon-master` → `submission-interpret` / `interpret`;
`portal:dragon-scribe` → `scribe-brief` / `brief`, `scribe-chat` / `chat`, `write-spec` / `generate`;
`candling` → `jaguar-review` / `review`. Mission Control's calls are not tagged yet.

## 4. Privacy rules (enforced in code, not only written here)

1. A record is built from an explicit field allowlist. Anything else a caller sends is dropped.
2. No prompt text, message content, submission text, image data, kid names, IP addresses,
   request headers or API keys can reach a record.
3. Every stored value is a number, a boolean, a server-made id or timestamp, or a short
   label that passed the pattern above. Free text has nowhere to go.
4. Actor identity (who made the call) is not stored in call records at all.
5. Error bodies are never stored, because they can echo prompt text. Only a status or short code.
6. A ledger failure never changes what the caller gets. The write is tried, retried once,
   then counted as dropped. The dropped-write log line carries no record contents.
