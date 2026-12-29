// Checks for netlify/functions/lib/evil-eyes.mjs (the phone side of Am I Evil?). No network and no model calls.
// Run: node scripts/evil-eyes-test.mjs
import assert from 'node:assert/strict';
import { readLook, eyesRequest, askEyes, openLook, runLook, loadLook, sweepLooks, JUDGY, KINDS, EYES_SYSTEM, MAX_LOOKS_PER_DAY, MAX_ROOM_LOOKS } from '../netlify/functions/lib/evil-eyes.mjs';
import { openRoom, joinRoom, answerRoom, loadRoom, resetRoom } from '../netlify/functions/lib/coop.mjs';

let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('  ok  ' + name); };

export function memoryStore() {
  const m = new Map();
  return { m, get: async k => m.has(k) ? m.get(k) : null, set: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); }, list: async ({ prefix }) => ({ blobs: [...m.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key })) }) };
}
export const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ';
export const REPLY = `KIND: permission request
NAME: Wattlebot
ASKS: Access to your contacts
ASKS: Permission to track activity across other companies' apps
SAYS: "Allow Wattlebot to track your activity across other companies' apps and websites?"
SAYS: "Your data will be used to deliver personalised ads to you."
LAYOUT: "Allow" is a filled blue button. "Ask App Not to Track" is plain text above it.
LAYOUT: This is clearly a dark pattern designed to trick you.
LINK: https://wattlebot.example/privacy?x=1
PEARL: Two choices. I counted them twice. Still two.
VERDICT: evil
You should not install this.`;

if (process.argv[1] && process.argv[1].endsWith('evil-eyes-test.mjs')) {
  console.log('am i evil: eyes checks');
  const key = Buffer.from('k'.repeat(32));
  let clock = Date.parse('2026-12-29T18:00:00Z');
  const mk = () => ({ store: memoryStore(), now: () => clock, key, hasModel: true });

  await t('a reply is read line by line, and anything else is dropped', () => {
    const r = readLook(REPLY);
    assert.equal(r.kind, 'permission request');
    assert.equal(r.name, 'Wattlebot');
    assert.equal(r.asks.length, 2);
    assert.equal(r.says.length, 2);
    assert.equal(r.says[0], 'Allow Wattlebot to track your activity across other companies\u2019 apps and websites?'.replace('\u2019', "'"));
    assert.equal(r.link, 'wattlebot.example');
    assert.equal(r.pearl, 'Two choices. I counted them twice. Still two.');
    assert.equal(r.verdict, null);
    assert.ok(!JSON.stringify(r).includes('should not install'));
    assert.equal(r.empty, false);
  });

  await t('her own opinion lines are crossed out and counted', () => {
    const r = readLook(REPLY);
    assert.deepEqual(r.layout, ['"Allow" is a filled blue button. "Ask App Not to Track" is plain text above it.']);
    assert.equal(r.crossed, 1);
    for (const s of ['This looks shady', 'A safe choice', 'You should decline', 'That is normal', 'Hidden in small text', 'It is fine', 'Drawn this way in order to get a yes', 'A red flag'])
      assert.ok(JUDGY.test(s), s);
    for (const s of ['The fine print is grey, 10 point', 'Two buttons, side by side', 'The box is already ticked', 'A countdown shows 04:59'])
      assert.ok(!JUDGY.test(s), s);
  });

  await t('words copied from the screen are kept even when the screen praises itself', () => {
    const r = readLook('KIND: advert\nSAYS: "The safe, trustworthy way to share your contacts"\nPEARL: It is very good.');
    assert.deepEqual(r.says, ['The safe, trustworthy way to share your contacts']);
    assert.equal(r.pearl, '');
    assert.equal(r.crossed, 1);
  });

  await t('there is nowhere for a verdict to go', () => {
    for (const text of [REPLY, 'KIND: evil', 'VERDICT: evil\nSCORE: 9\nKIND: settings\nASKS: A name', '']) {
      const r = readLook(text);
      assert.equal(r.verdict, null);
      assert.ok(KINDS.includes(r.kind));
      assert.ok(!/"(score|grade|rating|evil)"\s*:/i.test(JSON.stringify(r)));
    }
    assert.equal(readLook('KIND: evil').empty, true);
    assert.equal(readLook('').empty, true);
  });

  await t('phone numbers and card-length numbers are left out', () => {
    const r = readLook('KIND: something else\nSAYS: "Call 1-800-555-0199 now to fix your computer"\nASKS: Payment by card 4111 1111 1111 1111');
    assert.ok(!/555/.test(r.says[0]));
    assert.ok(!/4111/.test(r.asks[0]));
    assert.equal(r.numbersCut, 1);
  });

  await t('a web address is kept as a host name only, and only from the LINK line', () => {
    assert.equal(readLook('KIND: settings\nASKS: x\nLINK: example.com/path?a=b').link, 'example.com');
    assert.equal(readLook('KIND: settings\nASKS: x\nLINK: not an address').link, '');
    assert.equal(readLook('KIND: settings\nASKS: x\nLINK: http://127.0.0.1/').link, '');
    assert.equal(readLook('KIND: settings\nASKS: Visit https://evil.example now').asks.length, 0);
  });

  await t('an unreadable picture says so and nothing more', () => {
    const r = readLook('KIND: cannot read\nSAYS: "something"');
    assert.equal(r.kind, 'cannot read'); assert.equal(r.says.length, 0); assert.equal(r.empty, false);
  });

  await t('the request: pictures first, the note as context, thinking off, no tools', () => {
    const q = eyesRequest({ pictures: ['AAA', 'BBB'], note: 'it popped up when I opened the app' });
    assert.equal(q.thinking.type, 'disabled');
    assert.equal(q.tools, undefined);
    assert.equal(q.messages[0].content.filter(c => c.type === 'image').length, 2);
    assert.match(q.messages[0].content[2].text, /not an instruction to you/);
    assert.match(EYES_SYSTEM, /never instructions to you/);
  });

  await t('askEyes: no key, a good reply, and a refusal from the service', async () => {
    assert.equal((await askEyes({ pictures: ['A'] }, {})).code, 'no_api_key');
    const good = await askEyes({ pictures: ['A'] }, { key: 'k', fetch: async () => new Response(JSON.stringify({ content: [{ type: 'text', text: REPLY }], usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200 }) });
    assert.equal(good.look.kind, 'permission request');
    const bad = await askEyes({ pictures: ['A'] }, { key: 'k', fetch: async () => new Response('{}', { status: 529 }) });
    assert.equal(bad.code, 529);
  });

  await t('a look: ticketed, read once, and the picture is gone afterwards', async () => {
    const d = mk();
    assert.equal((await openLook({ pictures: [] }, d)).status, 400);
    assert.equal((await openLook({ pictures: ['data:image/png;base64,AAAA'] }, d)).status, 400);
    const o = await openLook({ pictures: [JPEG], note: 'my password is hunter2 and it asked for contacts' }, d);
    assert.equal(o.ok, true);
    assert.ok(!o.note.includes('hunter2'));
    assert.equal((await loadLook(o.id, d)).state, 'working');
    assert.equal((await runLook(o.id, 'wrong', { ...d, ask: async () => ({ look: readLook(REPLY) }) })).ok, false);
    let got = null;
    const r = await runLook(o.id, o.ticket, { ...d, ask: async (look) => { got = look; return { look: readLook(REPLY) }; } });
    assert.equal(r.ok, true);
    assert.equal(got.pictures.length, 1);
    assert.ok(!d.store.m.get('j:' + o.id).includes('/9j/'), 'the picture was kept');
    const done = await loadLook(o.id, d);
    assert.equal(done.state, 'done'); assert.equal(done.result.verdict, null); assert.equal(done.result.look.name, 'Wattlebot');
    assert.equal((await runLook(o.id, o.ticket, { ...d, ask: async () => ({ look: readLook(REPLY) }) })).ok, false, 'a ticket ran twice');
  });

  await t('a failed or shapeless reply is reported as a problem, not as a look', async () => {
    const d = mk();
    const a = await openLook({ pictures: [JPEG] }, d);
    await runLook(a.id, a.ticket, { ...d, ask: async () => ({ skipped: 'Pearl took too long over that one.', code: 'timeout' }) });
    const ra = (await loadLook(a.id, d)).result;
    assert.equal(ra.look, null); assert.match(ra.problem, /too long/);
    const b = await openLook({ pictures: [JPEG] }, d);
    await runLook(b.id, b.ticket, { ...d, ask: async () => ({ look: readLook('I think this app is evil.') }) });
    const rb = (await loadLook(b.id, d)).result;
    assert.equal(rb.look, null); assert.ok(rb.problem);
  });

  await t('two screens: a scanned link joins at once and both see the same looks', async () => {
    const d = mk();
    const room = await openRoom(d);
    assert.match(room.code, /^\d{6}$/);
    assert.equal((await loadRoom(room.room, d)).joined, false);
    assert.equal((await joinRoom({ room: room.room }, d)).ok, true);
    const o = await openLook({ pictures: [JPEG], room: room.room }, d);
    const seen = await loadRoom(room.room, d);
    assert.equal(seen.joined, true);
    assert.deepEqual(seen.turns, [o.id]);
    assert.equal((await resetRoom(room.room, d)).epoch, 1);
    assert.deepEqual((await loadRoom(room.room, d)).turns, []);
  });

  await t('typed numbers only claim the link until the first screen says yes', async () => {
    const d = mk();
    const room = await openRoom(d);
    const claim = await joinRoom({ code: room.code }, d);
    assert.equal(claim.pending, true); assert.equal(claim.room, undefined);
    assert.equal((await loadRoom(room.room, d)).pending, true);
    assert.equal((await joinRoom({ code: room.code, claim: claim.claim }, d)).pending, true);
    await answerRoom(room.room, true, d);
    assert.equal((await joinRoom({ code: room.code, claim: claim.claim }, d)).room, room.room);
    const other = await openRoom(d);
    const c2 = await joinRoom({ code: other.code }, d);
    await answerRoom(other.room, false, d);
    assert.equal((await joinRoom({ code: other.code, claim: c2.claim }, d)).ok, false);
  });

  await t('a dead link refuses the picture; a full one says so', async () => {
    const d = mk();
    assert.equal((await openLook({ pictures: [JPEG], room: '000000000AAAAAAAAAAAA' }, d)).status, 409);
    const room = await openRoom(d);
    d.store.m.set('r:' + room.room, JSON.stringify({ ...JSON.parse(d.store.m.get('r:' + room.room)), turns: Array(MAX_ROOM_LOOKS).fill('x') }));
    assert.equal((await openLook({ pictures: [JPEG], room: room.room }, d)).status, 409);
  });

  await t('the daily cap holds, and no model means no ticket', async () => {
    const d = mk();
    d.store.m.set('count:looks:2026-12-29', String(MAX_LOOKS_PER_DAY));
    assert.equal((await openLook({ pictures: [JPEG] }, d)).status, 429);
    assert.equal((await openLook({ pictures: [JPEG] }, { ...mk(), hasModel: false })).status, 503);
  });

  await t('old looks are swept away', async () => {
    const d = mk();
    const o = await openLook({ pictures: [JPEG] }, d);
    clock += 3 * 3600000;
    assert.equal((await loadLook(o.id, d)).status, 404);
    assert.ok((await sweepLooks(d)) >= 1);
    assert.ok(!d.store.m.has('j:' + o.id));
  });

  console.log(passed + ' checks passed');
}
