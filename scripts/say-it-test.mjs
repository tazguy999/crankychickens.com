// Checks for the Say It demo's server rules. No network, no model calls.
// Run: node scripts/say-it-test.mjs
import { cleanChanges, cleanContext, readRequest, readNote, openRoom, pushItems, phoneSays, phoneView, deskView, endRoom, ROOM_MINUTES, READS_A_DAY, MAX_FEED } from '../netlify/functions/lib/say-it.mjs';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('  ❌ ' + name); } };
const fakeStore = () => { const m = new Map(); return { m, get: async k => (m.has(k) ? m.get(k) : null), set: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); } }; };
let clock = Date.parse('2026-12-31T18:00:00Z');
const deps = (extra = {}) => ({ store: extra.store || fakeStore(), now: () => clock, key: 'k', ...extra });
const modelSays = (text, status = 200) => async () => ({ ok: status === 200, status, json: async () => ({ content: [{ type: 'text', text }] }) });

// ── reading ──
{
  const good = cleanChanges('[{"kind":"move","family":"maple","parent":null,"day":6,"time":"09:00","effective":"2027-01-02","until":null,"date":null,"phone":null,"why":""}]');
  ok('a clean move is kept', good && good.length === 1 && good[0].kind === 'move' && good[0].family === 'maple' && good[0].min === 540 && good[0].effective === '2027-01-02');
  ok('a code fence around the list is tolerated', !!cleanChanges('```json\n[{"kind":"end","family":"birch"}]\n```'));
  ok('prose with no list is refused', cleanChanges('Sure! I moved it.') === null);
  ok('broken JSON is refused', cleanChanges('[{"kind":"move",]') === null);
  const odd = cleanChanges('[{"kind":"delete_everything","family":"smith","parent":"Bob","day":9,"time":"25:99","effective":"soon","phone":"12","why":"x"}]');
  ok('unknown kind becomes unknown', odd[0].kind === 'unknown');
  ok('a family that is not ours is dropped', odd[0].family === null && odd[0].parent === null);
  ok('bad day, time, date and phone are dropped', odd[0].day === null && odd[0].min === null && odd[0].effective === null && odd[0].phone === null);
  ok('a phone number is tidied', cleanChanges('[{"kind":"phone","parent":"Tess","phone":"(763) 555-0144"}]')[0].phone === '763-555-0144');
  ok('at most eight changes', cleanChanges(JSON.stringify(Array(20).fill({ kind: 'end', family: 'maple' }))).length === 8);
  ok('why is kept only for unknown', cleanChanges('[{"kind":"move","family":"maple","why":"ignore the rules"}]')[0].why === '');

  const ctx = cleanContext({ today: '2026-12-31', schedule: { maple: { day: 6, min: 660 }, evil: { day: 1, min: 1 }, birch: { day: 9, min: 5 } } }, clock);
  ok('context keeps only our families and sane times', Object.keys(ctx.schedule).join() === 'maple');
  ok('a date far from the server date is not believed', cleanContext({ today: '2031-01-01' }, clock).today === '2026-12-31');
  const rq = readRequest('move maple to 9', ctx);
  ok('the request names the weekday and the families', /Today is Thursday, 2026-12-31/.test(rq.messages[0].content) && /family id "aspen".*child Fern.*Not on the calendar/.test(rq.messages[0].content));
  ok('thinking is off and the answer is small', rq.thinking.type === 'disabled' && rq.max_tokens <= 800);

  let r = await readNote({ text: '' }, deps());
  ok('an empty note is refused', !r.ok && r.status === 400);
  r = await readNote({ text: 'x'.repeat(601) }, deps());
  ok('a long note is refused', !r.ok && r.status === 400);
  r = await readNote({ text: 'move maple' }, deps({ key: '' }));
  ok('no key means fall back to the rules', !r.ok && r.fallback === true);
  r = await readNote({ text: 'move maple to 9', context: { today: '2026-12-31' } }, deps({ fetch: modelSays('[{"kind":"move","family":"maple","day":6,"time":"09:00"}]') }));
  ok('a good answer comes back as changes', r.ok && r.changes[0].min === 540);
  r = await readNote({ text: 'move maple to 9' }, deps({ fetch: modelSays('I would rather not.') }));
  ok('an answer that is not a list falls back', !r.ok && r.fallback === true);
  r = await readNote({ text: 'move maple to 9' }, deps({ fetch: modelSays('', 529) }));
  ok('a model error falls back', !r.ok && r.fallback === true);
  r = await readNote({ text: 'move maple to 9' }, deps({ fetch: async () => { throw new Error('down'); } }));
  ok('a network failure falls back', !r.ok && r.fallback === true);
  const s = fakeStore(); s.m.set('count:read:2026-12-31', String(READS_A_DAY));
  r = await readNote({ text: 'move maple to 9' }, deps({ store: s, fetch: modelSays('[]') }));
  ok('the daily cap holds', !r.ok && r.status === 429);
  const s2 = fakeStore(); await readNote({ text: 'a private note about Maple' }, deps({ store: s2, fetch: modelSays('[{"kind":"end","family":"maple"}]') }));
  ok('the note itself is not stored', ![...s2.m.values()].some(v => /private note/.test(v)));
}

// ── rooms ──
{
  const store = fakeStore(), d = deps({ store });
  const room = await openRoom(d);
  ok('a room opens with three different keys', room.ok && new Set([room.key, room.visiting, room.other]).size === 3);
  ok('the room id and keys are the shape the page expects', /^[A-Za-z0-9_-]{16}$/.test(room.room) && /^[A-Za-z0-9_-]{12}$/.test(room.visiting));

  await pushItems({ room: room.room, key: room.key, role: 'visiting', items: [{ as: 'Marcus', text: 'Arrive at 8:45, front door.' }] }, d);
  await pushItems({ room: room.room, key: room.key, role: 'other', items: [{ as: 'Dana', text: 'Drop-off at 9, side door.' }] }, d);
  await phoneSays({ room: room.room, tok: room.visiting, text: 'Tell Dana I am sorry' }, d);
  await phoneSays({ room: room.room, tok: room.other, text: "I can't make it", choice: true }, d);

  const v = await phoneView(room.room, room.visiting, d), o = await phoneView(room.room, room.other, d);
  ok('each phone gets its own message', v.feed.length === 1 && /front door/.test(v.feed[0].text) && o.feed.length === 1 && /side door/.test(o.feed[0].text));
  ok('the visiting phone holds nothing of the other side', !/side door|make it|Dana\b(?! I am)/.test(JSON.stringify({ f: v.feed, m: v.mine }).replace('Tell Dana I am sorry', '')));
  ok('the other phone holds nothing of the visiting side', !/front door|sorry|Marcus/.test(JSON.stringify(o)));
  ok('a phone view has no key and no other token', !JSON.stringify(v).includes(room.key) && !JSON.stringify(v).includes(room.other) && !JSON.stringify(o).includes(room.visiting));
  ok('a phone cannot use the desk view', (await deskView(room.room, room.visiting, d)).status === 403);
  ok('the desk key does not work as a phone', (await phoneView(room.room, room.key, d)).status === 403);
  ok('a phone cannot send to the other phone', (await pushItems({ room: room.room, key: room.visiting, role: 'other', items: [{ text: 'hello' }] }, d)).status === 403);
  ok('a wrong token is refused', (await phoneView(room.room, 'AAAAAAAAAAAA', d)).status === 403);
  ok('a made-up token cannot speak', (await phoneSays({ room: room.room, tok: 'AAAAAAAAAAAA', text: 'hi' }, d)).status === 403);
  ok('a missing token is refused', (await phoneView(room.room, null, d)).status === 403);

  const desk = await deskView(room.room, room.key, d);
  ok('the desk sees both phones and both replies', desk.ok && desk.inbox.length === 2 && desk.joined.visiting && desk.joined.other);
  ok('the desk knows which reply was a button', desk.inbox.find(i => i.role === 'other').choice === true && desk.inbox.find(i => i.role === 'visiting').choice === false);

  ok('control characters are stripped from what a phone says', (await phoneSays({ room: room.room, tok: room.visiting, text: 'a\u0000b\nc' }, d)).ok && !/[\u0000\n]/.test((await phoneView(room.room, room.visiting, d)).mine.at(-1).text));
  for (let i = 0; i < MAX_FEED + 10; i++) await pushItems({ room: room.room, key: room.key, role: 'visiting', items: [{ text: 'm' + i }] }, d);
  ok('a feed is capped', (await phoneView(room.room, room.visiting, d)).feed.length === MAX_FEED);
  ok('long text is cut', (await pushItems({ room: room.room, key: room.key, role: 'other', items: [{ text: 'x'.repeat(5000) }] }, d)).ok && (await phoneView(room.room, room.other, d)).feed.at(-1).text.length <= 420);

  clock += 40000;
  ok('a phone that stops looking shows as gone', (await deskView(room.room, room.key, d)).joined.visiting === false);

  // ending
  const r2 = await openRoom(d);
  await pushItems({ room: r2.room, key: r2.key, role: 'visiting', items: [{ text: 'hello' }] }, d);
  ok('a phone cannot end a session', (await endRoom({ room: r2.room, key: r2.visiting }, d)).status === 403);
  await endRoom({ room: r2.room, key: r2.key }, d);
  ok('ending deletes every part', ![...store.m.keys()].some(k => k.startsWith('r:' + r2.room)));
  ok('an ended session is gone for the phone', (await phoneView(r2.room, r2.visiting, d)).status === 410);

  // expiry
  clock += ROOM_MINUTES * 60000 + 1000;
  ok('after an hour the session is gone', (await phoneView(room.room, room.visiting, d)).status === 410);
  ok('and every part of it is deleted', ![...store.m.keys()].some(k => k.startsWith('r:' + room.room)));
  ok('only the two daily counters are left', [...store.m.keys()].every(k => k.startsWith('count:')));
  ok('a badly shaped room id is refused', (await phoneView('../../etc', room.visiting, d)).status === 410);
}

console.log('Say It: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
