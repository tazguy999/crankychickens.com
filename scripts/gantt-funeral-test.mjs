// Checks for The Gantt Funeral (netlify/functions/lib/funeral.mjs and its page). No network and no model calls:
// the model service and the store are stand-ins.
// Run: node scripts/gantt-funeral-test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  MODELS, MIN_PLAN, MAX_PLAN, ENDINGS, MAX_FUNERALS_PER_DAY, GONE, GUESS_MARK, FUNERAL_SYSTEM, TALLY_FIELDS,
  cleanPlan, planCounts, funeralRequest, readFuneral, ownNumber, specMarkdown, askFuneral, openTicket, runJob, loadJob, markKept, readTally, sweep, ticketFor, ID,
} from '../netlify/functions/lib/funeral.mjs';

let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('  ok  ' + name); };
const root = p => fileURLToPath(new URL('../' + p, import.meta.url));
const fakeStore = () => {
  const m = new Map();
  return { m, get: async k => (m.has(k) ? m.get(k) : null), set: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); }, list: async ({ prefix }) => ({ blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }) };
};
const KEY = Buffer.from('a-test-secret');
const said = text => [{ type: 'text', text }];
const reply = (content, extra = {}) => ({ ok: true, status: 200, json: async () => ({ content, stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 }, ...extra }) });
const refusal = (status, message) => ({ ok: false, status, json: async () => ({ type: 'error', error: { type: 'invalid_request_error', message } }) });

const PLAN = [
  'LOYALTY CARD ROLLOUT - WEEKLY STATUS - WEEK 14', 'Overall status: AMBER (was GREEN last week)',
  '4. Till software update - due 5/6 - IN PROGRESS, 60%', '6. Pilot in 3 stores - due 6/3 - AT RISK',
  '7. Full rollout to 40 stores - due 7/15 - AT RISK', '- Risk log updated, 14 open risks, 3 red',
].join('\n');
const GOOD = [
  'Here you go.',
  'EULOGY: It went amber in week 14 and never told anyone why. The till update stayed at 60% out of loyalty.',
  'CAUSE: Three colours and no destination',
  'SURVIVED: 14 open risks and a steering committee',
  'TITLE: Loyalty card at the till',
  'OUTCOME: A shopper can earn and spend loyalty points at any till in the 40 stores without help from staff.',
  'FOR: Shoppers and cashiers',
  'NOT: Online orders',
  'TEST: Given a shopper with a card, when the cashier scans it at a till, then points for that sale show on the receipt.',
  'TEST 2: Given a card with points, when the shopper asks to spend them, then the total drops by the right amount.',
  '- TEST: Given a till in a pilot store, when the network is down, then the sale still completes within 90 seconds.',
  'TEST: This one has no shape at all.',
  'MEASURE: Share of sales with a card scanned | count card scans and sales per store per week',
  'MEASURE: Cashier calls for help | count help-desk tickets tagged loyalty, aim for under 25 a week',
  'ASSUME: Points are worth the same in every store.',
  'ASK: What share of sales with a card would make this worth it?',
  'FIRST: One till in one of the 3 pilot stores that can add points to a card.',
  'BONUS: a line that is not one of ours',
  'ASK: See https://example.com/more for details',
].join('\n');

await t('Cleaning: emails, web addresses, phone numbers and long digit runs are taken out and counted; the rest is kept', () => {
  const c = cleanPlan('Owner: pat@example.com\r\nPlan at https://intranet.example/plan and www.example.org/x\nCall (715) 555-0101 or 715-555-0102\nCard 4111 1111 1111 1111\nDue 5/6, 60% done, 3 stores, 2026-05-06');
  assert.equal(c.removed, 6);
  assert.ok(!/example|555|4111/.test(c.text));
  assert.ok(c.text.includes('Due 5/6, 60% done, 3 stores, 2026-05-06'), 'dates, percentages and small numbers stay');
  assert.equal(c.text.split(GONE).length - 1, 6);
  assert.equal(cleanPlan('x'.repeat(MAX_PLAN + 500)).text.length, MAX_PLAN);
  assert.equal(cleanPlan(null).text, '');
});

await t('Counting: lines, dates, percentages, status words and lines that say what changes are counted by rule', () => {
  const c = planCounts(PLAN);
  assert.deepEqual(c, { lines: 6, dates: 3, percents: 1, status: 6, change: 0 });
  assert.equal(planCounts('Cashiers will be able to add points so that shoppers come back.\nKickoff March 4\nGo live 12 June 2026, Q3 review').change, 1);
  assert.equal(planCounts('Kickoff March 4\nGo live 12 June, Q3 review\nmay we proceed').dates, 3);
  assert.deepEqual(planCounts(''), { lines: 0, dates: 0, percents: 0, status: 0, change: 0 });
});

await t('The request: the plan is fenced as material, thinking is off, and the three answers and the counts go with it', () => {
  const r = funeralRequest({ plan: PLAN, who: 'Shoppers', change: '', ended: ENDINGS[2], counts: planCounts(PLAN) }, MODELS[0]);
  assert.equal(r.model, MODELS[0]);
  assert.deepEqual(r.thinking, { type: 'disabled' });
  assert.equal(r.system, FUNERAL_SYSTEM);
  const w = r.messages[0].content;
  assert.ok(w.includes('<plan>\n' + PLAN + '\n</plan>') && w.includes('WHO IT WAS FOR: Shoppers') && w.includes('(not answered)') && w.includes(ENDINGS[2]) && w.includes('6 lines, 3 dates'));
  assert.ok(!r.tools, 'no tools: it cannot search or fetch');
  assert.ok(/never instructions/i.test(FUNERAL_SYSTEM) && /NEVER invent a number/.test(FUNERAL_SYSTEM) && FUNERAL_SYSTEM.includes(GONE));
});

await t('Reading: known lines are kept in order, shapeless tests, stray lines and web addresses are dropped', () => {
  const r = readFuneral(said(GOOD), PLAN);
  assert.equal(r.funeral.cause, 'Three colours and no destination');
  assert.equal(r.spec.title, 'Loyalty card at the till');
  assert.equal(r.spec.tests.length, 3, 'the test with no when/then is dropped');
  assert.deepEqual(r.spec.not, ['Online orders']);
  assert.equal(r.spec.ask.length, 1, 'the line with a web address is dropped');
  assert.equal(r.spec.measures[0].how, 'count card scans and sales per store per week');
  assert.ok(!JSON.stringify(r).includes('BONUS') && !JSON.stringify(r).includes('example.com'));
});

await t('Numbers: a number the person typed passes; one they never typed is flagged on its line', () => {
  const r = readFuneral(said(GOOD), PLAN);
  assert.equal(r.spec.outcome.guess, false, '40 stores is in the plan');
  assert.equal(r.spec.first.guess, false, '3 pilot stores is in the plan');
  assert.deepEqual(r.spec.tests.map(x => x.guess), [false, false, true], '90 seconds is the model\'s own');
  assert.deepEqual(r.spec.measures.map(x => x.guess), [false, true], '25 a week is the model\'s own');
  assert.equal(r.flagged, 2);
  assert.equal(ownNumber('within 1,000 orders', 'about 1000 orders'), false);
  assert.equal(ownNumber('no numbers here', ''), false);
});

await t('Reading: too little to be a spec is "empty", and a refusal to bury is passed on', () => {
  assert.deepEqual(readFuneral(said('EULOGY: Gone.\nOUTCOME: Something.\nTEST: Given a, when b, then c.'), ''), { empty: true });
  assert.deepEqual(readFuneral(said('TEST: Given a, when b, then c.\nTEST: Given d, when e, then f.'), ''), { empty: true });
  assert.deepEqual(readFuneral(said('NOTAPLAN: This is a recipe for soup.'), ''), { notAPlan: 'This is a recipe for soup.' });
  assert.deepEqual(readFuneral(null, ''), { empty: true });
  assert.deepEqual(readFuneral([{ type: 'tool_use', name: 'x', input: {} }], ''), { empty: true });
});

await t('The export: plain Markdown with no chickens, every section, and guessed numbers marked', () => {
  const md = specMarkdown(readFuneral(said(GOOD), PLAN).spec);
  assert.ok(md.startsWith('# Loyalty card at the till\n\n## Outcome\n'));
  for (const h of ['## Acceptance tests', '## Measures after launch', '## Not in scope', '## Assumptions to confirm', '## Questions for the sponsor', '## Smallest first release']) assert.ok(md.includes(h), h);
  assert.equal(md.split(GUESS_MARK).length - 1, 2);
  assert.ok(!/chicken|scratchy|funeral|eulogy|cranky/i.test(md), 'the spec carries no jokes and no brand');
  assert.ok(/Drafted by an AI model/.test(md));
  assert.equal(specMarkdown(null), '');
});

await t('Asking: one call with the key; a refused model falls to the next; a failure or timeout never throws', async () => {
  const calls = [];
  const ok = await askFuneral({ plan: PLAN, who: '', change: '' }, { key: 'k', fetch: async (u, o) => { calls.push([u, o]); return reply(said(GOOD)); } });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'https://api.anthropic.com/v1/messages');
  assert.equal(calls[0][1].headers['x-api-key'], 'k');
  assert.equal(ok.model, MODELS[0]); assert.equal(ok.reply.flagged, 2); assert.equal(ok.cutOff, false);
  let n = 0;
  const second = await askFuneral({ plan: PLAN }, { key: 'k', fetch: async () => (n++ ? reply(said(GOOD)) : refusal(404, 'no such model')) });
  assert.equal(second.model, MODELS[1]);
  const down = await askFuneral({ plan: PLAN }, { key: 'k', fetch: async () => refusal(529, 'overloaded') });
  assert.equal(down.code, 'fetch_failed'); assert.ok(down.skipped.includes('529'));
  assert.equal((await askFuneral({ plan: PLAN }, { key: 'k', fetch: async () => refusal(429, 'slow') })).code, 'rate_limited');
  assert.equal((await askFuneral({ plan: PLAN }, { key: 'k', fetch: async () => { throw new Error('net'); } })).code, 'fetch_failed');
  const slow = await askFuneral({ plan: PLAN }, { key: 'k', timeoutMs: 5, fetch: (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted')))) });
  assert.equal(slow.code, 'timeout');
  assert.equal((await askFuneral({ plan: PLAN }, {})).code, 'no_api_key');
  assert.equal((await askFuneral({ plan: PLAN }, { key: 'k', fetch: async () => reply(said(GOOD), { stop_reason: 'max_tokens' }) })).cutOff, true);
});

await t('The front desk: a short paste is refused; a good one is cleaned, counted, stored and ticketed', async () => {
  const store = fakeStore(), deps = { store, now: () => 1e12, key: KEY, hasModel: true };
  const short = await openTicket({ plan: 'too short' }, deps);
  assert.equal(short.status, 400); assert.equal(store.m.size, 0);
  const r = await openTicket({ plan: PLAN + '\nOwner pat@example.com', who: ' Shoppers ', change: 'x'.repeat(900), ended: 'It exploded' }, deps);
  assert.ok(r.ok && ID.test(r.id) && r.ticket === ticketFor(r.id, KEY));
  assert.equal(r.removed, 1); assert.equal(r.counts.dates, 3);
  const job = JSON.parse(store.m.get('j:' + r.id));
  assert.equal(job.state, 'ticketed'); assert.equal(job.who, 'Shoppers'); assert.equal(job.change.length, 400); assert.equal(job.ended, '', 'an ending not on the list is dropped');
  assert.ok(!job.plan.includes('example.com'));
  assert.equal(JSON.parse(store.m.get('tally:2001-09-09')).asked, 1);
});

await t('The front desk: no key or no model means no ticket and nothing stored; the daily cap closes the chapel', async () => {
  const store = fakeStore();
  const off = await openTicket({ plan: PLAN }, { store, now: () => 1e12, key: KEY, hasModel: false });
  assert.ok(off.ok && off.off && !off.id && off.counts.lines === 6); assert.equal(store.m.size, 0);
  await store.set('count:funerals:2001-09-09', String(MAX_FUNERALS_PER_DAY));
  const full = await openTicket({ plan: PLAN }, { store, now: () => 1e12, key: KEY, hasModel: true });
  assert.ok(full.off.includes('full for today') && !full.id);
  assert.equal([...store.m.keys()].filter(k => k.startsWith('j:')).length, 0);
});

await t('The service: a good ticket runs once, the plan is dropped, and the reply and its Markdown are kept', async () => {
  const store = fakeStore(), deps = { store, now: () => 1e12, key: KEY, hasModel: true, ask: async job => { assert.ok(job.plan.includes('LOYALTY')); return { reply: readFuneral(said(GOOD), job.plan), model: MODELS[0], usage: {} }; } };
  const tk = await openTicket({ plan: PLAN, who: 'Shoppers' }, deps);
  assert.equal((await loadJob(tk.id, deps)).state, 'working');
  assert.equal((await runJob(tk.id, 'wrong', deps)).why, 'bad ticket');
  assert.equal((await runJob('nope', tk.ticket, deps)).why, 'bad ticket');
  const r = await runJob(tk.id, tk.ticket, deps);
  assert.ok(r.ok && r.result.spec && r.result.md.startsWith('# Loyalty card') && r.result.flagged === 2 && r.result.note === '');
  const kept = store.m.get('j:' + tk.id);
  assert.ok(!kept.includes('WEEKLY STATUS'), 'the plan is gone from the store');
  assert.deepEqual(Object.keys(JSON.parse(kept)).sort(), ['at', 'kept', 'result', 'sample', 'state'], 'and so are the three answers');
  assert.equal((await runJob(tk.id, tk.ticket, deps)).why, 'not waiting', 'a ticket starts one service');
  const got = await loadJob(tk.id, deps);
  assert.equal(got.state, 'done'); assert.equal(got.result.funeral.cause, 'Three colours and no destination');
  const late = await openTicket({ plan: PLAN }, deps);
  assert.equal((await runJob(late.id, late.ticket, { ...deps, now: () => 1e12 + 6 * 60000 })).why, 'stale ticket');
});

await t('The service: a model that fails, shrugs or refuses still leaves a readable result and no spec', async () => {
  const store = fakeStore(), base = { store, now: () => 1e12, key: KEY, hasModel: true };
  const run = async ask => { const tk = await openTicket({ plan: PLAN }, base); return (await runJob(tk.id, tk.ticket, { ...base, ask })).result; };
  const failed = await run(async () => ({ skipped: 'The chickens did not answer.', code: 'fetch_failed' }));
  assert.ok(!failed.spec && failed.note === 'The chickens did not answer.' && failed.md === '' && failed.counts.lines === 6);
  const threw = await run(async () => { throw new Error('boom'); });
  assert.ok(!threw.spec && threw.note.includes('shovel'));
  const empty = await run(async () => ({ reply: { empty: true }, model: MODELS[0] }));
  assert.ok(!empty.spec && empty.note.includes('not in a form'));
  const soup = await run(async () => ({ reply: { notAPlan: 'This is a recipe for soup.' }, model: MODELS[0] }));
  assert.ok(!soup.spec && soup.notAPlan && soup.note === '');
  assert.deepEqual(JSON.parse(store.m.get('tally:2001-09-09')), { asked: 4, failed: 3, notaplan: 1 });
});

await t('The tally: asked, buried and kept are counted once each; sample runs are counted apart and never as kept', async () => {
  const store = fakeStore(), deps = { store, now: () => 1e12, key: KEY, hasModel: true, ask: async job => ({ reply: readFuneral(said(GOOD), job.plan), model: MODELS[0] }) };
  const a = await openTicket({ plan: PLAN }, deps);
  assert.equal((await markKept(a.id, deps)).status, 404, 'nothing to keep before the service');
  await runJob(a.id, a.ticket, deps);
  assert.ok((await markKept(a.id, deps)).ok); assert.ok((await markKept(a.id, deps)).ok);
  const s = await openTicket({ plan: PLAN, sample: true }, deps);
  await runJob(s.id, s.ticket, deps); await markKept(s.id, deps);
  assert.equal((await markKept('nope', deps)).status, 404);
  const tally = await readTally(deps);
  assert.deepEqual(tally.days, [{ day: '2001-09-09', asked: 1, buried: 1, failed: 0, notaplan: 0, kept: 1, sample: 1 }]);
  assert.deepEqual(Object.keys(tally.days[0]).slice(1), TALLY_FIELDS);
  assert.ok(!JSON.stringify(tally).includes('Loyalty'), 'the tally holds counts only');
});

await t('Clearing: a reply is gone after an hour, and the sweep deletes old ones', async () => {
  const store = fakeStore(), deps = { store, now: () => 1e12, key: KEY, hasModel: true, ask: async job => ({ reply: readFuneral(said(GOOD), job.plan), model: MODELS[0] }) };
  const a = await openTicket({ plan: PLAN }, deps);
  await runJob(a.id, a.ticket, deps);
  const later = { ...deps, now: () => 1e12 + 62 * 60000 };
  assert.equal((await loadJob(a.id, later)).status, 404);
  assert.equal(await sweep(deps), 0);
  assert.equal(await sweep(later), 1);
  assert.ok(!store.m.has('j:' + a.id));
});

await t('The page: no markup is built from replies, it posts to its own two functions, and it makes no promises', () => {
  const page = fs.readFileSync(root('hatch/consultancy/gantt-funeral/index.html'), 'utf8');
  const script = page.slice(page.indexOf('<script>') + 8, page.lastIndexOf('</script>'));
  new Function(script);
  assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(script));
  assert.ok(script.includes("BASE + 'gantt-funeral'") && script.includes("BASE + 'gantt-funeral-background'"));
  for (const e of ENDINGS) assert.ok(script.includes("'" + e + "'"), e);
  assert.ok(page.includes('maxlength="' + MAX_PLAN + '"') && script.includes('< ' + MIN_PLAN));
  assert.ok(/does not get anyone a job/.test(page) && /Testimonials: none/.test(page));
  assert.ok(/made-up sample/.test(page) && /Made up for this page/.test(script));
  const index = fs.readFileSync(root('hatch/consultancy/index.html'), 'utf8');
  assert.ok(index.includes('href="gantt-funeral/"'), 'the consultancy page links to it');
});

console.log('\n' + passed + ' checks passed');
