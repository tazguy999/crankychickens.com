// What the call ledger promises. Run: node --test scripts/ledger-tests/
// Fellowship Model: Gather the Party (arrange), Do Adventure (act), Claim the Treasure (assert).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CALL_FIELDS, KID_LABELS, fakeStore, brokenStore, hangingStore, flakyStore, fakeModel, modelReply, freshIp, proxyEvent, wireProxy, loadLedger, loadCandle, candleFlags } from './helpers.mjs';

const MARKER = 'ZEBRA-MARKER-7f3a9c';

test('A model call through the proxy writes exactly one call record with door, skill, tokens and cost', async () => {
  // Gather the Party
  const { proxy, store, model } = wireProxy();
  const event = proxyEvent({
    action: 'claude_complete', max_tokens: 5000, system: 'You name space chickens.',
    messages: [{ role: 'user', content: 'Name my chicken.' }],
    meta: { door: 'portal:cannon-master', skill: 'config-gen', step: 'generate', run_id: '4a1e2b3c-0d4e-4f5a-8b6c-7d8e9f0a1b2c' },
  });

  // Do Adventure
  const res = await proxy.handler(event);

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), modelReply(), 'the model reply reaches the page unchanged');
  assert.equal(model.calls.length, 1);
  assert.equal(store.records().length, 1, 'exactly one record');
  const rec = store.records()[0];
  assert.equal(rec.door, 'portal:cannon-master');
  assert.equal(rec.skill, 'config-gen');
  assert.equal(rec.step, 'generate');
  assert.equal(rec.run_id, '4a1e2b3c-0d4e-4f5a-8b6c-7d8e9f0a1b2c');
  assert.equal(rec.model, 'claude-sonnet-4-6');
  assert.equal(rec.status, 'ok');
  assert.equal(rec.error_code, null);
  assert.equal(rec.input_tokens, 1000);
  assert.equal(rec.output_tokens, 500);
  assert.equal(rec.cost_usd, 0.0105, '1000 in at $3 per million plus 500 out at $15 per million');
  assert.equal(rec.price_missing, false);
  assert.equal(rec.max_tokens_requested, 5000);
  assert.equal(rec.max_tokens_used_cap, 3000);
  assert.equal(rec.max_tokens_clamped, true);
  assert.equal(model.calls[0].body.max_tokens, 3000, 'the clamp itself is unchanged');
  assert.match(rec.prompt_version, /^[0-9a-f]{12}$/);
  assert.match(rec.ts, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  assert.ok(Number.isInteger(rec.latency_ms) && rec.latency_ms >= 0);
  const key = store.keys()[0];
  assert.equal(key, `call/${rec.ts.slice(0, 10)}/${rec.ts.replace(/[-:.]/g, '')}-${rec.call_id}`);
  assert.equal(store.overwrites, 0);
});

test('A call stopped by the rate limit or the daily budget writes a record with a blocked status', async () => {
  // Gather the Party
  const { proxy, store, model } = wireProxy();
  const ip = freshIp();
  const ask = () => proxy.handler(proxyEvent({ action: 'claude_complete', messages: [{ role: 'user', content: 'hi' }], meta: { door: 'nick', skill: 'config-gen' } }, ip));
  const { jaguarReview } = await loadCandle();

  // Do Adventure
  const replies = [];
  for (let i = 0; i < 16; i++) replies.push(await ask());            // 15 allowed per minute, the 16th is stopped
  const review = await jaguarReview(candleFlags(), 2000, { fetch: model, underBudget: async () => false });

  // Claim the Treasure
  assert.deepEqual(replies.map(r => r.statusCode), [...Array(15).fill(200), 429]);
  assert.equal(JSON.parse(replies[15].body).error, 'Too many AI requests. Take a breath!');
  assert.equal(model.calls.length, 15, 'a blocked call never reaches the model');
  assert.equal(review.skipped, 'He has reviewed his fill for today.');
  const recs = store.records();
  assert.equal(recs.length, 17, 'one record per attempt, blocked ones included');
  const rate = recs.filter(r => r.status === 'blocked_rate');
  assert.equal(rate.length, 1);
  assert.equal(rate[0].door, 'nick');
  assert.equal(rate[0].error_code, 429);
  assert.equal(rate[0].input_tokens, null);
  assert.equal(rate[0].cost_usd, null);
  const budget = recs.filter(r => r.status === 'blocked_budget');
  assert.equal(budget.length, 1);
  assert.equal(budget[0].door, 'candling');
  assert.equal(budget[0].model, 'claude-haiku-5-5');
  assert.equal(budget[0].error_code, 'budget_exhausted');
  assert.equal(store.overwrites, 0);
});

test('No call record contains prompt text or submission text', async () => {
  // Gather the Party
  const ip = '198.51.100.77';
  const { proxy, store } = wireProxy({ model: fakeModel(modelReply(`The model echoes ${MARKER}`)) });
  const event = proxyEvent({
    action: 'claude_complete', max_tokens: 300,
    system: `A system prompt holding ${MARKER}`,
    messages: [{ role: 'user', content: [{ type: 'text', text: `My brother's idea: ${MARKER}` }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: MARKER } }] }],
    submission: MARKER, kidName: MARKER, notes: { deep: [MARKER] }, call_id: MARKER, status: MARKER, cost_usd: MARKER,
    meta: { door: MARKER, skill: `a skill named ${MARKER}`, step: MARKER + '!', run_id: MARKER + ' with spaces', actor: MARKER, prompt: MARKER, ts: MARKER, model: MARKER },
  }, ip);
  event.headers['x-mc-key'] = MARKER;
  event.headers['user-agent'] = MARKER;

  // Do Adventure
  const res = await proxy.handler(event);

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.equal(store.records().length, 1);
  const stored = JSON.stringify([...store.entries.entries()]);
  assert.ok(!stored.includes(MARKER), 'the marker appears nowhere in what was stored');
  assert.ok(!stored.includes(ip), 'the caller address is not stored');
  assert.ok(!stored.includes('test-key-not-real'), 'the API key is not stored');
  const rec = store.records()[0];
  assert.deepEqual(Object.keys(rec).sort(), [...CALL_FIELDS].sort(), 'the record holds exactly the allowlisted fields');
  assert.equal(rec.door, 'unknown');
  assert.equal(rec.skill, 'other', 'a skill name that is not on the list is stored as other');
  assert.equal(rec.step, 'other');
  assert.equal(rec.run_id, null);
  assert.equal(rec.model, 'claude-sonnet-4-6');
});

test('A model service error is recorded as an error with only its status code, never its message', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy({ model: fakeModel({ type: 'error', error: { type: 'invalid_request_error', message: `bad prompt: ${MARKER}` } }, 400) });

  // Do Adventure
  const res = await proxy.handler(proxyEvent({ action: 'claude_complete', messages: [{ role: 'user', content: 'hi' }], meta: { door: 'nick' } }));

  // Claim the Treasure
  assert.equal(res.statusCode, 500);
  assert.equal(JSON.parse(res.body).error, `bad prompt: ${MARKER}`, 'the page still gets the same error as before');
  const rec = store.records()[0];
  assert.equal(store.records().length, 1);
  assert.equal(rec.status, 'error');
  assert.equal(rec.error_code, 400);
  assert.ok(!JSON.stringify(rec).includes(MARKER));
});

test("A failed ledger write does not fail the user's request", async () => {
  // Gather the Party
  const body = { action: 'claude_complete', max_tokens: 200, messages: [{ role: 'user', content: 'Name my chicken.' }], meta: { door: 'nick', skill: 'config-gen' } };
  const good = wireProxy();
  const expected = await good.proxy.handler(proxyEvent(body));
  const store = brokenStore();
  const { proxy, ledger } = wireProxy({ store });
  const errors = []; const realError = console.error; console.error = (...a) => errors.push(a.join(' '));

  // Do Adventure
  let res;
  try { res = await proxy.handler(proxyEvent(body)); } finally { console.error = realError; }

  // Claim the Treasure
  assert.deepEqual(res, expected, 'the reply is identical to the one given when the ledger works');
  assert.equal(store.attempts, 2, 'one try and one retry');
  assert.equal(ledger.droppedCount(), 1);
  assert.equal(errors.length, 1, 'one log line');
  assert.ok(!/config-gen|claude-sonnet|nick/.test(errors[0]), 'the log line carries no record contents');
});

test('A Candling review writes one call record with door candling', async () => {
  // Gather the Party
  const ledger = loadLedger();
  const store = fakeStore();
  ledger.__resetForTests(); ledger.__setStoreForTests(store);
  process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
  const model = fakeModel(modelReply('{"reviews":[{"id":1,"verdict":"stands","evidence":"","says":"Two numbers. One henhouse. It stands."}]}', { input_tokens: 400, output_tokens: 50 }));
  const { jaguarReview } = await loadCandle();

  // Do Adventure
  const review = await jaguarReview(candleFlags(), 2000, { fetch: model, underBudget: async () => true });

  // Claim the Treasure
  assert.equal(review.reviews.get(1).verdict, 'stands', 'the review itself is unchanged');
  assert.equal(store.records().length, 1);
  const rec = store.records()[0];
  assert.deepEqual(Object.keys(rec).sort(), [...CALL_FIELDS].sort());
  assert.equal(rec.door, 'candling');
  assert.equal(rec.skill, 'jaguar-review');
  assert.equal(rec.model, 'claude-haiku-5-5');
  assert.equal(rec.status, 'ok');
  assert.equal(rec.input_tokens, 400);
  assert.equal(rec.output_tokens, 50);
  assert.equal(rec.cost_usd, 0.000065, '400 in at $0.10 per million plus 50 out at $0.50 per million');
  assert.equal(rec.max_tokens_used_cap, 1000);
  assert.match(rec.prompt_version, /^[0-9a-f]{12}$/);
  assert.ok(!JSON.stringify(rec).includes('henhouse'), 'none of the website quotes are stored');
});

test('A request with no metadata is recorded with door unknown', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();

  // Do Adventure
  const res = await proxy.handler(proxyEvent({ action: 'claude_complete', messages: [{ role: 'user', content: 'hi' }] }));

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  const rec = store.records()[0];
  assert.equal(store.records().length, 1);
  assert.equal(rec.door, 'unknown');
  assert.equal(rec.skill, null);
  assert.equal(rec.step, null);
  assert.equal(rec.run_id, null);
  assert.equal(rec.prompt_version, null, 'no system prompt, no prompt version');
  assert.equal(rec.max_tokens_requested, null, 'the page asked for no limit');
  assert.equal(rec.max_tokens_used_cap, 1000);
  assert.equal(rec.max_tokens_clamped, false);
});

test('An unknown model id records a null cost and flags the missing price', async () => {
  // Gather the Party
  const ledger = loadLedger();
  const store = fakeStore();
  ledger.__resetForTests(); ledger.__setStoreForTests(store);

  // Do Adventure
  const result = await ledger.recordCall({ startedAt: Date.now(), door: 'ci', skill: 'fixture', model: 'claude-imaginary-9', status: 'ok', usage: { input_tokens: 1000, output_tokens: 500 } });

  // Claim the Treasure
  assert.equal(result.ok, true);
  const rec = store.records()[0];
  assert.equal(rec.model, 'claude-imaginary-9');
  assert.equal(rec.input_tokens, 1000);
  assert.equal(rec.cost_usd, null);
  assert.equal(rec.price_missing, true);
});

test('A model reply without usage is recorded with null tokens and a null cost', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy({ model: fakeModel(modelReply('hello', null)) });

  // Do Adventure
  await proxy.handler(proxyEvent({ action: 'claude_complete', messages: [{ role: 'user', content: 'hi' }] }));

  // Claim the Treasure
  const rec = store.records()[0];
  assert.equal(rec.status, 'ok');
  assert.equal(rec.input_tokens, null);
  assert.equal(rec.output_tokens, null);
  assert.equal(rec.cost_usd, null);
  assert.equal(rec.price_missing, false, 'the price is known; it is the tokens that are missing');
});

test('Requests that are not model calls write nothing to the ledger and behave as before', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();

  // Do Adventure
  const unknown = await proxy.handler(proxyEvent({ action: 'no_such_action' }));
  const protectedCall = await proxy.handler(proxyEvent({ action: 'save_file', path: 'configs/x.json', content: '{}' }));

  // Claim the Treasure
  assert.equal(unknown.statusCode, 400);
  assert.ok([401, 503].includes(protectedCall.statusCode), 'writes still need the Mission Control key');
  assert.equal(store.records().length, 0);
});

test('When Netlify Blobs is not set up, the request still succeeds and the record is counted as dropped', async () => {
  // Gather the Party
  const body = { action: 'claude_complete', max_tokens: 200, messages: [{ role: 'user', content: 'Name my chicken.' }] };
  const expected = await wireProxy().proxy.handler(proxyEvent(body));
  const { proxy, ledger } = wireProxy();
  ledger.__setStoreForTests(null);            // no fake: the real store lookup runs, with an event that carries no Blobs context
  const realError = console.error; console.error = () => {};

  // Do Adventure
  let res;
  try { res = await proxy.handler(proxyEvent(body)); } finally { console.error = realError; }

  // Claim the Treasure
  assert.deepEqual(res, expected);
  assert.equal(ledger.droppedCount(), 1);
});

test('Another record type can be added with its own field list, and only those fields are stored', async () => {
  // Gather the Party
  const ledger = loadLedger();
  const store = fakeStore();
  ledger.__resetForTests(); ledger.__setStoreForTests(store);
  ledger.defineRecordType('run', { ts: ledger.clean.ts, run_id: ledger.clean.runId, outcome: ledger.clean.oneOf(['approved', 'failed']), interventions: ledger.clean.count });

  // Do Adventure
  const result = await ledger.writeRecord('run', { run_id: '4a1e2b3c-0d4e-4f5a-8b6c-7d8e9f0a1b2c', outcome: 'approved', interventions: 0, notes: MARKER, outcomeText: MARKER });

  // Claim the Treasure
  assert.equal(result.ok, true);
  assert.match(store.keys()[0], /^run\/\d{4}-\d\d-\d\d\/\d{8}T\d{9}Z-4a1e2b3c-0d4e-4f5a-8b6c-7d8e9f0a1b2c$/);
  assert.deepEqual(Object.keys(store.records()[0]).sort(), ['interventions', 'outcome', 'run_id', 'ts']);
  assert.ok(!JSON.stringify(store.records()).includes(MARKER));
});

test('A ledger store that never answers holds a model reply back by less than half a second', async () => {
  // Gather the Party
  const body = { action: 'claude_complete', max_tokens: 200, messages: [{ role: 'user', content: 'Name my chicken.' }], meta: { door: 'nick', skill: 'config-gen', step: 'generate' } };
  const expected = await wireProxy().proxy.handler(proxyEvent(body));
  const store = hangingStore();
  const { proxy, ledger } = wireProxy({ store });
  const realError = console.error; console.error = () => {};

  // Do Adventure
  const began = Date.now();
  let res;
  try { res = await proxy.handler(proxyEvent(body)); } finally { console.error = realError; }
  const took = Date.now() - began;

  // Claim the Treasure
  assert.deepEqual(res, expected, 'the reply is the one given when the ledger works');
  assert.ok(took < 500, 'the reply came back in ' + took + ' ms');
  assert.equal(store.attempts, 1, 'a write that timed out is not tried again');
  assert.equal(ledger.droppedCount(), 1, 'the timed-out write is counted as dropped');
});

test('A ledger store that refuses once and then works ends up with exactly one record', async () => {
  // Gather the Party
  const store = flakyStore(1);
  const { proxy, ledger } = wireProxy({ store });

  // Do Adventure
  const res = await proxy.handler(proxyEvent({ action: 'claude_complete', messages: [{ role: 'user', content: 'hi' }], meta: { door: 'nick', skill: 'config-gen', step: 'generate' } }));

  // Claim the Treasure
  assert.equal(res.statusCode, 200);
  assert.equal(store.attempts, 2, 'one fast failure, one retry');
  assert.equal(store.records().length, 1, 'exactly one record');
  assert.equal(store.overwrites, 0);
  assert.equal(ledger.droppedCount(), 0);
});

// A model service that never answers until the review gives up on it.
const stalledModel = () => (url, init) => new Promise((_, reject) => { init.signal.addEventListener('abort', () => reject(new Error('aborted'))); });

test('A Candling review that times out is held back by a stuck ledger for no more than about 200 ms', async () => {
  // Gather the Party
  const ledger = loadLedger();
  const store = hangingStore();
  ledger.__resetForTests(); ledger.__setStoreForTests(store);
  process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
  const { jaguarReview } = await loadCandle();
  const realError = console.error; console.error = () => {};

  // Do Adventure
  const began = Date.now();
  let review;
  try { review = await jaguarReview(candleFlags(), 100, { fetch: stalledModel(), underBudget: async () => true, deadline: began + 5000 }); }
  finally { console.error = realError; }
  const took = Date.now() - began;

  // Claim the Treasure
  assert.deepEqual(review, { skipped: 'He took too long, which he disputes.' }, 'the caller gets the same answer as ever');
  assert.ok(took < 100 + 300, 'review time plus at most about 200 ms for the ledger; took ' + took + ' ms');
  assert.equal(store.attempts, 1, 'one attempt, no retry after a timeout');
  assert.equal(ledger.droppedCount(), 1);
});

test('A Candling review with no time left in its budget skips the ledger write and counts it as dropped', async () => {
  // Gather the Party
  const ledger = loadLedger();
  const store = fakeStore();
  ledger.__resetForTests(); ledger.__setStoreForTests(store);
  process.env.ANTHROPIC_API_KEY = 'test-key-not-real';
  const { jaguarReview } = await loadCandle();
  const realError = console.error; console.error = () => {};

  // Do Adventure
  const began = Date.now();
  let review;
  try { review = await jaguarReview(candleFlags(), 100, { fetch: stalledModel(), underBudget: async () => true, deadline: began + 150 }); }
  finally { console.error = realError; }
  const took = Date.now() - began;

  // Claim the Treasure
  assert.deepEqual(review, { skipped: 'He took too long, which he disputes.' });
  assert.ok(took < 180, 'nothing was added after the review gave up; took ' + took + ' ms');
  assert.equal(store.writes, 0, 'the store was not even asked');
  assert.equal(ledger.droppedCount(), 1, 'the skipped write is counted as dropped');
});

test('The whole Candling check tells the review when its 9,300 ms budget ends', async () => {
  // Gather the Party
  const { candle } = await loadCandle();
  const pages = {
    'https://henhouse.example/robots.txt': { status: 404, body: '' },
    'https://henhouse.example/': { status: 200, body: '<html><head><title>Henhouse</title><meta name="description" content="A hotel with 140 guest rooms."></head><body><p>The henhouse has 120 guest rooms and plenty of perches for every visiting chicken.</p></body></html>' },
  };
  const seen = [];
  const deps = {
    lookup: async () => [{ address: '93.184.216.34' }],
    fetch: async (url) => { const p = pages[url] || { status: 404, body: '' }; return new Response(p.body, { status: p.status, headers: { 'content-type': 'text/html' } }); },
    review: async (flags, ms, extra) => { seen.push({ ms, extra, at: Date.now() }); return { skipped: 'He did not answer.' }; },
  };

  // Do Adventure
  const began = Date.now();
  const report = await candle('https://henhouse.example/', deps);

  // Claim the Treasure
  assert.equal(seen.length, 1, 'the review was asked once');
  assert.equal(report.review.note, 'He did not answer.', 'the report is what it always was');
  const { deadline } = seen[0].extra || {};
  assert.equal(typeof deadline, 'number', 'the review is told when the budget ends');
  assert.ok(deadline >= began + 9300 && deadline <= seen[0].at + 9300, 'the deadline is 9,300 ms after the check began');
});

test('A kid-name-like string in every field of a call request is stored in none of them', async () => {
  // Gather the Party
  const { proxy, store } = wireProxy();
  const ask = (name) => {
    const everyField = Object.fromEntries(CALL_FIELDS.map(f => [f, name]));
    return proxy.handler(proxyEvent({
      action: 'claude_complete', messages: [{ role: 'user', content: 'hi' }],
      ...everyField, max_tokens: 100,
      meta: { ...everyField, door: name, skill: name, step: name, run_id: name, pipeline: name, delivery_type: name, mapped_from: name },
    }));
  };

  // Do Adventure
  const replies = [];
  for (const name of KID_LABELS) replies.push(await ask(name));

  // Claim the Treasure
  assert.deepEqual(replies.map(r => r.statusCode), KID_LABELS.map(() => 200));
  const recs = store.records();
  assert.equal(recs.length, KID_LABELS.length);
  for (const rec of recs) {
    assert.deepEqual(Object.keys(rec).sort(), [...CALL_FIELDS].sort());
    for (const [field, value] of Object.entries(rec)) assert.ok(!KID_LABELS.includes(value), field + ' kept caller text: ' + value);
    assert.equal(rec.door, 'unknown');
    assert.equal(rec.skill, 'other');
    assert.equal(rec.step, 'other');
    assert.equal(rec.run_id, null);
    assert.equal(rec.model, 'claude-sonnet-4-6');
    assert.equal(rec.status, 'ok');
    assert.equal(rec.error_code, null);
  }
  const keys = store.keys().join(' ');
  for (const name of KID_LABELS.filter(n => n.length > 1)) assert.ok(!keys.includes(name), 'not in a key either');
});

test('A call record keeps a skill, a step and a run id only when they are on the lists or shaped like a UUID', () => {
  // Gather the Party
  const ledger = loadLedger();

  // Do Adventure
  const known = ledger.readMeta({ door: 'nick', skill: 'config-gen', step: 'generate-2', run_id: '4A1E2B3C-0D4E-4F5A-8B6C-7D8E9F0A1B2C' });
  const unknown = ledger.readMeta({ door: 'nick', skill: 'emma-smith-age-7', step: 'kidname', run_id: 'run-42' });
  const absent = ledger.readMeta({ door: 'nick' });
  const odd = ledger.readMeta({ skill: { name: 'config-gen' }, step: ['generate'], run_id: 42 });

  // Claim the Treasure
  assert.deepEqual(known, { door: 'nick', skill: 'config-gen', step: 'generate-2', run_id: '4a1e2b3c-0d4e-4f5a-8b6c-7d8e9f0a1b2c' });
  assert.deepEqual(unknown, { door: 'nick', skill: 'other', step: 'other', run_id: null });
  assert.deepEqual(absent, { door: 'nick', skill: null, step: null, run_id: null }, 'nothing sent stays null, it is not called other');
  assert.deepEqual(odd, { door: 'unknown', skill: 'other', step: 'other', run_id: null });
  assert.equal(ledger.clean.label, undefined, 'the free short-label rule is gone');
});
