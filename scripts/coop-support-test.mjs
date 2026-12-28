// Checks for Coop Support (netlify/functions/lib/coop.mjs and its page). No network and no model calls:
// the model service and the store are stand-ins.
// Run: node scripts/coop-support-test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  TRUSTED, MODELS, MAX_ANSWERS_PER_DAY, MAX_SEARCHES, trustedSource, cleanQuestion, firstStep, FIRST_STEPS, REBOOT_SYSTEM, rebootRequest,
  readAnswer, askReboot, openTicket, runJob, loadJob, shareJob, loadShare, sweep, ticketFor, ID,
} from '../netlify/functions/lib/coop.mjs';

let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('  ok  ' + name); };
const root = p => fileURLToPath(new URL('../' + p, import.meta.url));

const fakeStore = () => {
  const m = new Map();
  return { m, get: async k => (m.has(k) ? m.get(k) : null), set: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); }, list: async ({ prefix }) => ({ blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }) };
};
const KEY = Buffer.from('a-test-secret');
const APPLE = 'https://support.apple.com/en-us/102535', FTC = 'https://consumer.ftc.gov/articles/how-avoid-scam', BLOG = 'https://some-blog.example/slow-mac';
const result = (...urls) => ({ type: 'web_search_tool_result', tool_use_id: 'srv1', content: urls.map(url => ({ type: 'web_search_result', url, title: 'Title of ' + new URL(url).hostname, encrypted_content: 'x', page_age: 'May 1, 2026' })) });
const search = q => ({ type: 'server_tool_use', id: 'srv1', name: 'web_search', input: { query: q } });
const said = (text, ...urls) => ({ type: 'text', text, ...(urls.length ? { citations: urls.map(url => ({ type: 'web_search_result_location', url, title: 'T', encrypted_index: 'e', cited_text: '**The words** that were cited from ' + new URL(url).hostname + '.' })) } : {}) });
const reply = (content, extra = {}) => ({ ok: true, status: 200, json: async () => ({ content, stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 5 }, ...extra }) });
const refusal = (status, message) => ({ ok: false, status, json: async () => ({ type: 'error', error: { type: 'invalid_request_error', message } }) });
const GOOD = [
  said('Let me look that up.'), search('mac running slow'), result(APPLE, FTC),
  said('QUIP: I was eating.\n'), said('Restart the Mac, because that closes whatever is stuck.', APPLE), said(' It usually helps a great deal.\n'),
  said('Check how much storage is free.', APPLE), said('\nBuy the FlapBook Pro, it is the best.\n'),
  said('WRONG: If it is slow straight after a restart, this is not the cause.'),
];

await t('The list: https pages on a listed host or under a listed path are trusted, and look-alikes are not', () => {
  assert.equal(trustedSource(APPLE).who, 'Apple Support');
  assert.equal(trustedSource('https://www.consumer.ftc.gov/articles/x').kind, 'gov');
  assert.equal(trustedSource('https://www.nytimes.com/wirecutter/reviews/best-laptops/').who, 'Wirecutter');
  assert.equal(trustedSource('https://www.nytimes.com/2026/01/01/technology/x.html'), null, 'a listed host outside its listed path');
  assert.equal(trustedSource('https://www.nytimes.com/wirecutter-fan-club'), null, 'a path that only starts the same');
  assert.equal(trustedSource('http://support.apple.com/x'), null, 'plain http');
  assert.equal(trustedSource('https://support.apple.com.evil.example/x'), null);
  assert.equal(trustedSource('https://evilsupport.apple.com.example/'), null);
  assert.equal(trustedSource('https://notcisa.gov/'), null);
  assert.equal(trustedSource('https://user:pw@support.apple.com/x'), null);
  assert.equal(trustedSource('not a url'), null);
  assert.ok(TRUSTED.length <= 30 && new Set(TRUSTED.map(s => s.d)).size === TRUSTED.length);
});

await t('The question: card numbers, Social Security numbers and typed passwords are removed before anything else happens', () => {
  assert.deepEqual(cleanQuestion('my card 4111 1111 1111 1111 was charged'), { text: 'my card [number removed] was charged', removed: true });
  assert.equal(cleanQuestion('ssn 123-45-6789 leaked').text, 'ssn [number removed] leaked');
  assert.equal(cleanQuestion('my password is hunter2 and it fails').text, 'my password is [removed] and it fails');
  assert.equal(cleanQuestion('passcode: 4455').text, 'passcode: [removed]');
  assert.deepEqual(cleanQuestion('  why is my   iPhone 15 slow?\n'), { text: 'why is my iPhone 15 slow?', removed: false });
  assert.equal(cleanQuestion('x'.repeat(900)).text.length, 300);
  assert.equal(cleanQuestion(null).text, '');
});

await t('First steps: the risky questions get the right hand-written step, and ordinary ones get none', () => {
  const want = {
    'Is this text about an unpaid toll a scam?': 'scam-check',
    'I clicked a link in an email. Now what?': 'clicked',
    'I typed my password into a weird site': 'clicked',
    'Someone hacked my Facebook': 'hacked',
    'I am locked out of my Gmail and there are posts I did not make': 'hacked',
    'A man called from Microsoft and I let him into my computer': 'remote-access',
    'A pop-up says I have a virus and to call this number': 'remote-access',
    'I sent $500 in gift cards to someone': 'paid',
    'He wants me to pay with Bitcoin': 'paid',
    'Is this email from my bank legit?': 'scam-check',
    'Why is my computer so slow?': null,
    'Do I need to pay for antivirus?': null,
    'Do I need a VPN at home?': null,
    'My phone says storage is full': null,
    'I forgot my email password': null,
    'Should I install the update it keeps asking about?': null,
    'Is my phone listening to me?': null,
    'How do I back up my photos?': null,
    'Why is the Wi-Fi bad in the back bedroom?': null,
    'How do I pick a laptop for email and photos?': null,
  };
  for (const [q, id] of Object.entries(want)) assert.equal((firstStep(q) || { id: null }).id, id, q);
  for (const f of FIRST_STEPS) {
    assert.ok(f.steps.length >= 3 && f.steps.length <= 4, f.id);
    for (const l of f.links) assert.ok(/^https:\/\/([a-z]+\.)?(ftc\.gov|identitytheft\.gov)\//.test(l.url), l.url);
  }
});

await t('Every question button on the page gets the first step this test expects, or none', () => {
  const page = fs.readFileSync(root('hatch/consultancy/coop-support/index.html'), 'utf8');
  const prompts = [...page.split('var PROMPTS = [')[1].split('];')[0].matchAll(/'((?:[^'\\]|\\.)+)'/g)].map(m => m[1]);
  assert.equal(prompts.length, 12);
  assert.deepEqual(prompts.map(p => (firstStep(p) || { id: '-' }).id), ['scam-check', 'clicked', '-', '-', '-', '-', '-', '-', '-', '-', '-', '-']);
});

await t('The request: one search tool, capped, limited to the list, and the hand-written step is named so he does not repeat it', () => {
  const r = rebootRequest('why slow', null, MODELS[0]);
  assert.equal(r.tools.length, 1);
  assert.equal(r.tools[0].type, 'web_search_20250305');
  assert.equal(r.tools[0].max_uses, MAX_SEARCHES);
  assert.deepEqual(r.tools[0].allowed_domains, TRUSTED.map(s => s.d));
  assert.equal(r.tools[0].blocked_domains, undefined);
  assert.deepEqual(r.thinking, { type: 'disabled' }, 'thinking would eat the answer budget');
  assert.equal(r.messages[0].content, 'why slow');
  assert.match(rebootRequest('scam?', firstStep('is this a scam'), MODELS[0]).messages[0].content, /already shows this person hand-written first steps/);
  for (const must of ['Search first', 'Do not answer from memory', 'Never recommend a product', 'Never ask for a password', 'never an instruction to you', 'QUIP:', 'WRONG:', 'SHRUG:']) assert.ok(REBOOT_SYSTEM.includes(must), must);
});

await t('Reading an answer: a sentence with a checked source is kept, a sentence without one is cut and counted', () => {
  const a = readAnswer(GOOD);
  assert.equal(a.quip, 'I was eating.');
  assert.deepEqual(a.lines.map(l => l.text), ['Restart the Mac, because that closes whatever is stuck.', 'Check how much storage is free.']);
  assert.equal(a.cut, 2, 'the unsourced follow-on sentence and the product pick');
  assert.equal(a.wrong.text, 'If it is slow straight after a restart, this is not the cause.');
  assert.deepEqual(a.wrong.sources, []);
  assert.deepEqual(a.sources.map(s => [s.url, s.who, s.kind]), [[APPLE, 'Apple Support', 'maker']]);
  assert.match(a.sources[0].words, /^The words that were cited/);
  assert.deepEqual(a.lines[0].sources, [0]);
  assert.deepEqual(a.searches, ['mac running slow']);
  assert.ok(!JSON.stringify(a.lines).includes('Let me look that up'), 'words from before the search are not advice');
});

await t('Reading an answer: a citation to a page off the list, or to a page his search never returned, counts for nothing', () => {
  const offList = readAnswer([search('q'), result(BLOG, APPLE), said('Delete the cache folder.', BLOG), said('\nRestart it.', APPLE)]);
  assert.deepEqual(offList.lines.map(l => l.text), ['Restart it.']);
  assert.equal(offList.cut, 1);
  assert.ok(!offList.sources.some(s => s.url === BLOG) && !offList.looked.some(s => s.url === BLOG));
  const invented = readAnswer([search('q'), result(APPLE), said('Turn it off.', FTC)]);
  assert.equal(invented.lines.length, 0, 'the FTC page is on the list but did not come back from this search');
  assert.equal(invented.cut, 1);
  assert.deepEqual(invented.looked.map(s => s.url), [APPLE]);
});

await t('Reading an answer: if he never searched, nothing he says is advice, even with citations attached', () => {
  const a = readAnswer([said('QUIP: I know this one.\n'), said('Just reinstall Windows.', APPLE)]);
  assert.equal(a.searched, false);
  assert.equal(a.lines.length, 0);
  assert.equal(a.cut, 1);
  assert.equal(a.quip, 'I know this one.');
});

await t('Reading an answer: web addresses he writes are never shown, markdown is stripped, sources are numbered in the order used', () => {
  const a = readAnswer([search('q'), result(APPLE, FTC),
    said('- **Do not click it.**', FTC), said('\n2. Go to https://evil.example/fix now.', FTC), said('\nUpdate the phone.', APPLE),
    said('\nQUIP: Visit www.evil.example for more.\n'), said('WRONG: Unless the bank says otherwise.', FTC)]);
  assert.deepEqual(a.lines.map(l => l.text), ['Do not click it.', 'Update the phone.']);
  assert.equal(a.quip, '');
  assert.deepEqual(a.sources.map(s => s.url), [FTC, APPLE]);
  assert.deepEqual(a.lines.map(l => l.sources), [[0], [1]]);
  assert.deepEqual(a.wrong.sources, [0]);
  assert.ok(!JSON.stringify(a).includes('evil.example'));
});

await t('Reading an answer: if he answers and then tries one more search, the answer before it is still read', () => {
  const a = readAnswer([search('q'), result(APPLE), said('QUIP: Fine.\n'), said('Restart it.', APPLE), search('q2'), { type: 'web_search_tool_result', tool_use_id: 'srv2', content: { type: 'web_search_tool_result_error', error_code: 'max_uses_exceeded' } }]);
  assert.equal(a.quip, 'Fine.');
  assert.deepEqual(a.lines.map(l => l.text), ['Restart it.']);
});

await t('Reading an answer: a shrug is kept as a shrug, and odd input does not throw', () => {
  const a = readAnswer([search('q'), result(), said('QUIP: I do computers. Barely.\nSHRUG: That is a question for a doctor, not a rooster.')]);
  assert.equal(a.shrug, 'That is a question for a doctor, not a rooster.');
  assert.equal(a.lines.length, 0); assert.equal(a.cut, 0); assert.equal(a.searched, true);
  for (const junk of [null, 'text', [], [null, 5, { type: 'text' }], [{ type: 'web_search_tool_result', content: { type: 'web_search_tool_result_error', error_code: 'unavailable' } }]]) assert.doesNotThrow(() => readAnswer(junk));
  const many = readAnswer([search('q'), result(APPLE), ...Array.from({ length: 9 }, (_, i) => said('\nStep ' + i + ' is this.', APPLE))]);
  assert.equal(many.lines.length, 6, 'at most six lines of advice');
});

await t('Asking: no key means no call; a good reply comes back read and checked', async () => {
  let calls = 0;
  const none = await askReboot('q', null, { fetch: async () => { calls++; return reply(GOOD); } });
  assert.equal(none.code, 'no_api_key'); assert.equal(calls, 0);
  const sent = [];
  const r = await askReboot('why is my mac slow', null, { key: 'k', fetch: async (url, o) => { sent.push([url, o]); return reply(GOOD); } });
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'https://api.anthropic.com/v1/messages');
  assert.equal(sent[0][1].headers['x-api-key'], 'k');
  assert.equal(JSON.parse(sent[0][1].body).model, MODELS[0]);
  assert.equal(r.answer.lines.length, 2);
  assert.equal(r.model, MODELS[0]);
  assert.deepEqual(r.usage, { input_tokens: 10, output_tokens: 5 });
});

await t('Asking: a source the search service refuses is dropped for that try; a model that cannot search gives way to the next', async () => {
  const bodies = [];
  const picky = async (url, o) => { const b = JSON.parse(o.body); bodies.push(b); return b.tools[0].allowed_domains.includes('rtings.com') ? refusal(400, 'The following domains are not accessible to our user agent: [\'rtings.com\']') : reply(GOOD); };
  const r = await askReboot('q', null, { key: 'k', fetch: picky });
  assert.equal(bodies.length, 2);
  assert.ok(!bodies[1].tools[0].allowed_domains.includes('rtings.com') && bodies[1].tools[0].allowed_domains.length === TRUSTED.length - 1);
  assert.equal(bodies[1].model, MODELS[0]);
  assert.ok(r.answer);
  const models = [];
  const r2 = await askReboot('q', null, { key: 'k', fetch: async (url, o) => { const b = JSON.parse(o.body); models.push(b.model); return b.model === MODELS[0] ? refusal(400, 'this model does not support the tool') : reply(GOOD); } });
  assert.deepEqual(models, MODELS);
  assert.equal(r2.model, MODELS[1]);
  const r3 = await askReboot('q', null, { key: 'k', fetch: async () => refusal(400, 'web search is not enabled for this organization') });
  assert.equal(r3.code, 400); assert.match(r3.detail, /not enabled/); assert.equal(r3.answer, undefined);
});

await t('Asking: a slow, failing or overloaded model service gives a plain note, never a throw and never a loop', async () => {
  const slow = await askReboot('q', null, { key: 'k', timeoutMs: 20, fetch: (url, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted')))) });
  assert.equal(slow.code, 'timeout');
  let n = 0;
  const busy = await askReboot('q', null, { key: 'k', fetch: async () => { n++; return refusal(529, 'overloaded'); } });
  assert.equal(busy.code, 529); assert.equal(n, 1);
  const down = await askReboot('q', null, { key: 'k', fetch: async () => { throw new Error('network'); } });
  assert.equal(down.code, 'fetch_failed');
  const junk = await askReboot('q', null, { key: 'k', fetch: async () => ({ ok: true, status: 200, json: async () => { throw new Error('not json'); } }) });
  assert.ok(junk.skipped);
});

await t('Asking: if he pauses mid-search, his own words are handed back once and the two halves are read together', async () => {
  const bodies = [];
  const r = await askReboot('q', null, { key: 'k', fetch: async (url, o) => { const b = JSON.parse(o.body); bodies.push(b); return bodies.length === 1 ? reply([search('q'), result(APPLE)], { stop_reason: 'pause_turn' }) : reply([said('Restart it.', APPLE)]); } });
  assert.equal(bodies.length, 2);
  assert.equal(bodies[1].messages.length, 2); assert.equal(bodies[1].messages[1].role, 'assistant');
  assert.deepEqual(r.answer.lines.map(l => l.text), ['Restart it.']);
});

await t('A failed search is reported as a failed search', async () => {
  const r = await askReboot('q', null, { key: 'k', fetch: async () => reply([search('q'), { type: 'web_search_tool_result', tool_use_id: 'srv1', content: { type: 'web_search_tool_result_error', error_code: 'too_many_requests' } }, said('Just restart it.')]) });
  assert.equal(r.answer.lines.length, 0);
  assert.equal(r.answer.cut, 1);
});

let clock = Date.UTC(2026, 11, 28, 18, 0, 0);
const deps = (store, extra = {}) => ({ store, now: () => clock, key: KEY, hasModel: true, ...extra });

await t('The front desk: a question becomes a stored ticket with its first step, and the model is not called', async () => {
  const store = fakeStore();
  const r = await openTicket('I clicked a link, my password is hunter2. Now what?', deps(store));
  assert.equal(r.ok, true); assert.match(r.id, ID); assert.equal(r.ticket, ticketFor(r.id, KEY));
  assert.equal(r.first.id, 'clicked'); assert.equal(r.removed, true);
  assert.ok(!r.question.includes('hunter2'));
  const job = JSON.parse(store.m.get('j:' + r.id));
  assert.equal(job.state, 'ticketed'); assert.ok(!JSON.stringify(job).includes('hunter2'));
  assert.equal((await loadJob(r.id, deps(store))).state, 'working');
  assert.equal((await openTicket('hm', deps(store))).status, 400);
});

await t('The front desk: with no model, or past the daily cap, the hand-written first step still comes back', async () => {
  const store = fakeStore();
  const off = await openTicket('is this a scam', deps(store, { hasModel: false }));
  assert.equal(off.ok, true); assert.ok(off.off); assert.equal(off.id, undefined); assert.equal(off.first.id, 'scam-check'); assert.equal(store.m.size, 0);
  for (let i = 0; i < MAX_ANSWERS_PER_DAY; i++) assert.ok((await openTicket('why is it slow ' + i, deps(store))).id);
  const over = await openTicket('someone hacked my email', deps(store));
  assert.ok(over.off && !over.id); assert.equal(over.first.id, 'hacked');
  clock += 24 * 3600000;
  assert.ok((await openTicket('why is it slow', deps(store))).id, 'the cap is per day');
});

await t('A shift: a real ticket runs once; a forged, reused or stale ticket runs nothing', async () => {
  const store = fakeStore();
  let asked = [];
  const ask = async (q, first) => { asked.push([q, first && first.id]); return { answer: readAnswer(GOOD), model: MODELS[0], usage: {} }; };
  const tk = await openTicket('Is this text a scam?', deps(store));
  assert.equal((await runJob(tk.id, 'forged', deps(store, { ask }))).ok, false);
  assert.equal((await runJob(tk.id, ticketFor(tk.id, Buffer.from('another-secret')), deps(store, { ask }))).ok, false);
  assert.equal((await runJob('../etc', tk.ticket, deps(store, { ask }))).ok, false);
  assert.equal(asked.length, 0);
  const run = await runJob(tk.id, tk.ticket, deps(store, { ask }));
  assert.equal(run.ok, true);
  assert.deepEqual(asked, [['Is this text a scam?', 'scam-check']], 'the question comes from the store');
  assert.equal((await runJob(tk.id, tk.ticket, deps(store, { ask }))).ok, false, 'a ticket starts one shift');
  assert.equal(asked.length, 1);
  const got = await loadJob(tk.id, deps(store));
  assert.equal(got.state, 'done'); assert.equal(got.result.answer.lines.length, 2); assert.equal(got.result.first.id, 'scam-check'); assert.equal(got.result.answeredAt, clock);
  const old = await openTicket('why is it slow?', deps(store));
  clock += 6 * 60000;
  assert.equal((await runJob(old.id, old.ticket, deps(store, { ask }))).why, 'stale ticket');
});

await t('A shift: when Reboot fails or throws, the job still finishes with a note and the first step', async () => {
  const store = fakeStore();
  const a = await openTicket('someone hacked my instagram', deps(store));
  await runJob(a.id, a.ticket, deps(store, { ask: async () => ({ skipped: 'He did not answer (the model service said 529).', code: 529, model: MODELS[0] }) }));
  const ra = (await loadJob(a.id, deps(store))).result;
  assert.equal(ra.answer, null); assert.match(ra.note, /529/); assert.equal(ra.first.id, 'hacked');
  const b = await openTicket('why is it slow?', deps(store));
  await runJob(b.id, b.ticket, deps(store, { ask: async () => { throw new Error('boom'); } }));
  assert.match((await loadJob(b.id, deps(store))).result.note, /on the chickens/);
});

await t('Sharing: only a finished answer can be shared, the copy is made on the server, and it expires after 48 hours', async () => {
  const store = fakeStore();
  const tk = await openTicket('why is my mac slow?', deps(store));
  assert.equal((await shareJob(tk.id, deps(store))).status, 400, 'not finished yet');
  await runJob(tk.id, tk.ticket, deps(store, { ask: async () => ({ answer: readAnswer(GOOD), model: MODELS[0] }) }));
  const s = await shareJob(tk.id, deps(store));
  assert.equal(s.ok, true); assert.match(s.id, ID); assert.notEqual(s.id, tk.id);
  const open = await loadShare(s.id, deps(store));
  assert.deepEqual(open.result, (await loadJob(tk.id, deps(store))).result);
  assert.equal(open.expiresAt - open.sharedAt, 48 * 3600000);
  assert.equal((await loadShare('nope', deps(store))).status, 404);
  assert.equal((await shareJob('nope', deps(store))).status, 400);
  clock += 61 * 60000;
  assert.equal((await loadJob(tk.id, deps(store))).status, 404, 'the question itself is gone after an hour');
  assert.equal((await loadShare(s.id, deps(store))).ok, true, 'the share outlives it');
  clock += 48 * 3600000;
  assert.equal((await loadShare(s.id, deps(store))).status, 404);
  assert.ok(!store.m.has('s:' + s.id), 'an expired share is deleted when someone asks for it');
});

await t('Sweeping: old questions and old shares are deleted, fresh ones and the counters are left alone', async () => {
  const store = fakeStore();
  const oldJob = await openTicket('why is it slow?', deps(store));
  await runJob(oldJob.id, oldJob.ticket, deps(store, { ask: async () => ({ answer: readAnswer(GOOD) }) }));
  const oldShare = await shareJob(oldJob.id, deps(store));
  clock += 3 * 3600000;
  const fresh = await openTicket('why is it slow again?', deps(store));
  assert.equal(await sweep(deps(store)), 1);
  assert.ok(!store.m.has('j:' + oldJob.id) && store.m.has('j:' + fresh.id) && store.m.has('s:' + oldShare.id));
  clock += 47 * 3600000;
  assert.equal(await sweep(deps(store)), 2);
  assert.deepEqual([...store.m.keys()].filter(k => !k.startsWith('count:')), []);
  assert.ok([...store.m.keys()].some(k => k.startsWith('count:answers:')));
});

await t('The page names every source on the list and no others, and never builds HTML from an answer', () => {
  const page = fs.readFileSync(root('hatch/consultancy/coop-support/index.html'), 'utf8');
  const listed = [...page.split('id="trusted"')[1].split('</section>')[0].matchAll(/<li>([^<]+)<\/li>/g)].map(m => m[1]);
  assert.deepEqual(listed.slice().sort(), TRUSTED.map(s => s.d).sort());
  for (const [heading, kind] of [['The company that makes it', 'maker'], ['Government agencies', 'gov'], ['Independent testers and nonprofits', 'tester']]) {
    const under = [...page.split('<h3>' + heading + '</h3>')[1].split('</ul>')[0].matchAll(/<li>([^<]+)<\/li>/g)].map(m => m[1]);
    assert.deepEqual(under.sort(), TRUSTED.filter(s => s.kind === kind).map(s => s.d).sort(), heading);
  }
  const script = page.split('<script>')[1].split('</script>')[0];
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(script));
  new Function(script);
  const home = fs.readFileSync(root('hatch/consultancy/index.html'), 'utf8');
  assert.match(home, /Service No\. 6: Coop Support/); assert.match(home, /href="coop-support\/"/);
});

console.log('\n' + passed + ' checks passed');
