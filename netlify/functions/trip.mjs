// ─────────────────────────────────────────────────────────────
//  trip.mjs  —  Netlify function (v2) + Netlify Blobs
//  The Flock Trip Board: one shared plan for a family trip, opened by a private trip code.
//
//  The trip code is the only key for family members: anyone who has it can read the board, vote and tick things off.
//  A second, longer organizer key is needed to change the setup or publish a recap episode.
//  Nothing about any real trip lives in this repo. It all lives in the blob store, behind the code.
//
//  POST /.netlify/functions/trip   (same-origin JSON)
//    {action:'create', setup}                               → {code, key}
//    {action:'get', code}                                   → {trip}
//    {action:'vote', code, person, date, v:'y'|'m'|'n'}     → {trip}
//    {action:'task', code, person, task, coop?, done}       → {trip}   (coop is needed for per-coop tasks)
//    {action:'setup', code, key, setup}                     → {trip}   organizer only
//    {action:'publish', code, key, episode}                 → {trip}   organizer only
//    {action:'unpublish', code, key, episode:id}            → {trip}   organizer only
//    {action:'check', code, key}                            → {ok:true} is this the organizer key?
//  GET  /.netlify/functions/trip                            → {ok:true, storage:true}   health check
// ─────────────────────────────────────────────────────────────
import { getStore } from '@netlify/blobs';

const STORE = 'flock-trips';
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';          // no I, L, O, 0, 1
const CODE_RE = /^[A-HJKMNP-Z2-9]{10}$/;
const KEY_RE = /^[A-HJKMNP-Z2-9]{14}$/;
const MAX_BODY = 120000;
const MAX_TRIPS_PER_DAY = 20;
const MAX_LOG = 400;
const VOICES = ['NARRATOR', 'PEARL', 'SCRATCHY', 'EL JAGUAR', 'KEVIN', 'AUNT BARB'];

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

// In-memory rate limit: a speed bump, not a wall (it resets with the function instance).
const hits = new Map();
function limited(ip, bucket, max) {
  const k = bucket + ':' + ip, now = Date.now();
  const a = (hits.get(k) || []).filter(t => now - t < 60000);
  if (a.length >= max) { hits.set(k, a); return true; }
  a.push(now); hits.set(k, a);
  if (hits.size > 5000) hits.clear();
  return false;
}

function rand(n) {
  const b = new Uint8Array(n); crypto.getRandomValues(b);
  let s = ''; for (const x of b) s += ALPHA[x % ALPHA.length];
  return s;
}
const str = (v, max) => typeof v === 'string' ? v.replace(/[\x00-\x1F\x7F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
const idOk = v => typeof v === 'string' && /^[a-z][a-z0-9]{0,11}$/.test(v);

// Turn whatever the setup screen sent into a clean definition. Returns null if it is not usable.
export function cleanSetup(s) {
  if (!s || typeof s !== 'object') return null;
  const seen = new Set();
  const uid = (v, p) => { let id = idOk(v) && !seen.has(v) ? v : ''; let n = 1; while (!id || seen.has(id)) id = p + (n++); seen.add(id); return id; };
  const coops = (Array.isArray(s.coops) ? s.coops : []).slice(0, 12).map(c => ({
    id: uid(c && c.id, 'c'), name: str(c && c.name, 30) || 'Coop', bird: Math.max(0, Math.min(7, (c && c.bird) | 0)),
    people: (Array.isArray(c && c.people) ? c.people : []).slice(0, 12).map(p => ({ id: uid(p && p.id, 'p'), name: str(p && p.name, 24) || 'Someone', kid: !!(p && p.kid) })),
  })).filter(c => c.people.length);
  if (!coops.length) return null;
  const dates = (Array.isArray(s.dates) ? s.dates : []).slice(0, 8).map(d => ({ id: uid(d && d.id, 'd'), label: str(d && d.label, 40), note: str(d && d.note, 80) })).filter(d => d.label);
  const tasks = (Array.isArray(s.tasks) ? s.tasks : []).slice(0, 60).map(t => ({
    id: uid(t && t.id, 't'), title: str(t && t.title, 90), each: !!(t && t.each), later: !!(t && t.later),
  })).filter(t => t.title);
  return {
    name: str(s.name, 50) || 'Family trip', where: str(s.where, 50), when: str(s.when, 50), picked: idOk(s.picked) ? s.picked : '',
    facts: (Array.isArray(s.facts) ? s.facts : []).slice(0, 30).map(f => str(f, 200)).filter(Boolean),
    coops, dates, tasks,
  };
}

function people(trip) { const m = {}; for (const c of trip.coops) for (const p of c.people) m[p.id] = { ...p, coop: c.id, coopName: c.name }; return m; }
function log(trip, who, type, text, extra) {
  trip.log.push({ t: Date.now(), who, type, text, ...(extra || {}) });
  if (trip.log.length > MAX_LOG) trip.log = trip.log.slice(-MAX_LOG);
}
const pub = trip => { const { key, ...rest } = trip; return rest; };

// Apply a setup to a trip, keeping votes and ticks for anything whose id survived.
function applySetup(trip, setup) {
  const before = trip.coops ? { n: trip.tasks.length, d: trip.dates.length, p: Object.keys(people(trip)).length, picked: trip.picked } : null;
  Object.assign(trip, setup);
  const ppl = people(trip), dateIds = new Set(trip.dates.map(d => d.id)), coopIds = new Set(trip.coops.map(c => c.id));
  const votes = {};
  for (const [p, v] of Object.entries(trip.votes || {})) if (ppl[p]) { votes[p] = {}; for (const [d, x] of Object.entries(v)) if (dateIds.has(d)) votes[p][d] = x; }
  trip.votes = votes;
  const done = {};
  for (const t of trip.tasks) {
    const old = (trip.done || {})[t.id]; if (!old) continue;
    if (t.each) { const o = {}; for (const [c, x] of Object.entries(old.coops || {})) if (coopIds.has(c)) o[c] = x; if (Object.keys(o).length) done[t.id] = { coops: o }; }
    else if (old.at) done[t.id] = { at: old.at, by: old.by };
  }
  trip.done = done;
  if (trip.picked && !dateIds.has(trip.picked)) trip.picked = '';
  if (before) {
    if (trip.picked && trip.picked !== before.picked) log(trip, 'org', 'picked', 'The dates are locked: ' + trip.dates.find(d => d.id === trip.picked).label);
    else if (trip.tasks.length > before.n) log(trip, 'org', 'setup', 'New things were added to the list');
    else log(trip, 'org', 'setup', 'The plan was updated');
  }
}

function cleanEpisode(e) {
  if (!e || typeof e !== 'object' || !Array.isArray(e.lines)) return null;
  const lines = e.lines.slice(0, 80).map(L => ({ who: VOICES.includes(L && L.who) ? L.who : 'NARRATOR', text: str(L && L.text, 320) })).filter(L => L.text);
  if (lines.length < 2) return null;
  return { title: str(e.title, 60) || 'This week', about: str(e.about, 160), lines };
}

// One change to one trip. Returns a Response for an error, or nothing when the trip was changed.
function mutate(trip, body) {
  const ppl = people(trip), { action } = body;
  if (action === 'vote') {
    const p = ppl[body.person]; if (!p) return json({ error: 'Who are you? Pick your name again.' }, 400);
    const d = trip.dates.find(x => x.id === body.date); if (!d) return json({ error: 'Those dates are not on the list any more.' }, 400);
    if (!['y', 'm', 'n'].includes(body.v)) return json({ error: 'Bad vote' }, 400);
    trip.votes[p.id] = trip.votes[p.id] || {};
    if (trip.votes[p.id][d.id] === body.v) return;
    trip.votes[p.id][d.id] = body.v;
    log(trip, p.id, 'vote', p.name + ' voted on ' + d.label, { date: d.id, v: body.v });
    return;
  }
  if (action === 'task') {
    const p = ppl[body.person]; if (!p) return json({ error: 'Who are you? Pick your name again.' }, 400);
    const t = trip.tasks.find(x => x.id === body.task); if (!t) return json({ error: 'That is not on the list any more.' }, 400);
    const on = !!body.done, stamp = { at: Date.now(), by: p.id };
    if (t.each) {
      const c = trip.coops.find(x => x.id === body.coop); if (!c) return json({ error: 'Which coop?' }, 400);
      const rec = trip.done[t.id] = trip.done[t.id] || { coops: {} };
      if (!!rec.coops[c.id] === on) return;
      if (on) rec.coops[c.id] = stamp; else delete rec.coops[c.id];
      log(trip, p.id, on ? 'done' : 'undone', (on ? c.name + ' finished: ' : c.name + ' un-ticked: ') + t.title, { task: t.id, coop: c.id });
    } else {
      if (!!(trip.done[t.id] && trip.done[t.id].at) === on) return;
      if (on) trip.done[t.id] = stamp; else delete trip.done[t.id];
      log(trip, p.id, on ? 'done' : 'undone', (on ? 'Done: ' : 'Not done after all: ') + t.title, { task: t.id });
    }
    return;
  }
  if (action === 'setup') {
    const setup = cleanSetup(body.setup); if (!setup) return json({ error: 'A trip needs at least one coop with one person in it.' }, 400);
    applySetup(trip, setup); return;
  }
  if (action === 'publish') {
    const ep = cleanEpisode(body.episode); if (!ep) return json({ error: 'That episode has no lines.' }, 400);
    const number = (trip.episodes.length ? trip.episodes[trip.episodes.length - 1].number : 0) + 1;
    trip.episodes.push({ id: 'ep' + number, number, at: Date.now(), ...ep });
    if (trip.episodes.length > 80) trip.episodes = trip.episodes.slice(-80);
    trip.recapAt = Date.now();
    return;
  }
  if (action === 'unpublish') {
    const i = trip.episodes.findIndex(e => e.id === body.episode); if (i < 0) return json({ error: 'No such episode.' }, 404);
    trip.episodes.splice(i, 1);
    trip.recapAt = trip.episodes.length ? trip.episodes[trip.episodes.length - 1].at : trip.created;
    return;
  }
  return json({ error: 'Unknown action' }, 400);
}

const ORGANIZER = new Set(['setup', 'publish', 'unpublish', 'check']);

export async function handle(method, origin, host, text, store, ip) {
  if (method === 'GET') {
    await store.setJSON('_health', { t: Date.now() });
    return json({ ok: true, storage: !!(await store.get('_health', { type: 'json' })) });
  }
  if (method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (origin) { let h = ''; try { h = new URL(origin).host; } catch {} if (h !== host) return json({ error: 'Wrong origin' }, 403); }
  if (limited(ip, 'all', 90)) return json({ error: 'Too many requests. Slow down!' }, 429);
  if (text.length > MAX_BODY) return json({ error: 'That is too big.' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'Invalid JSON' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Invalid JSON' }, 400);
  const { action } = body;

  if (action === 'create') {
    if (limited(ip, 'create', 3)) return json({ error: 'Too many new trips. Try again in a minute.' }, 429);
    const setup = cleanSetup(body.setup); if (!setup) return json({ error: 'A trip needs at least one coop with one person in it.' }, 400);
    const dayKey = '_created/' + new Date().toISOString().slice(0, 10);
    const day = (await store.get(dayKey, { type: 'json' })) || { n: 0 };
    if (day.n >= MAX_TRIPS_PER_DAY) return json({ error: 'No more new trips today. Try again tomorrow.' }, 429);
    for (let tries = 0; tries < 6; tries++) {
      const code = rand(10);
      if (await store.get('trip/' + code, { type: 'json' })) continue;
      const trip = { v: 1, key: rand(14), created: Date.now(), recapAt: Date.now(), votes: {}, done: {}, log: [], episodes: [] };
      applySetup(trip, setup);
      log(trip, 'org', 'start', 'The trip board opened');
      await store.setJSON('trip/' + code, trip);
      await store.setJSON(dayKey, { n: day.n + 1 });
      return json({ code, key: trip.key, trip: pub(trip) });
    }
    return json({ error: 'Could not make a trip. Try again.' }, 500);
  }

  const code = typeof body.code === 'string' ? body.code.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  if (!CODE_RE.test(code)) return json({ error: 'That is not a trip link.' }, 400);
  const name = 'trip/' + code;

  // Read, change, write. Newer @netlify/blobs versions can refuse a write when someone else wrote in between (onlyIfMatch);
  // then we read again and redo the change. The 8.x version this site is on ignores that option, so two taps landing within
  // the same few milliseconds could lose one. With a dozen people that is rare, and the lost tap is simply tapped again.
  for (let attempt = 0; attempt < 5; attempt++) {
    let trip = null, etag;
    if (typeof store.getWithMetadata === 'function') { const r = await store.getWithMetadata(name, { type: 'json' }); if (r) { trip = r.data; etag = r.etag; } }
    else trip = await store.get(name, { type: 'json' });
    if (!trip) {
      if (limited(ip, 'miss', 12)) return json({ error: 'Too many tries. Wait a minute.' }, 429);
      return json({ error: 'No trip found for that link.', gone: true }, 404);
    }
    if (action === 'get') return json({ trip: pub(trip) });
    if (ORGANIZER.has(action)) {
      const key = typeof body.key === 'string' ? body.key.toUpperCase() : '';
      if (!KEY_RE.test(key) || key !== trip.key) {
        if (limited(ip, 'badkey', 8)) return json({ error: 'Too many tries. Wait a minute.' }, 429);
        return json({ error: 'Only the organizer can do that.' }, 403);
      }
      if (action === 'check') return json({ ok: true });
    }
    const err = mutate(trip, body);
    if (err) return err;
    const res = await store.setJSON(name, trip, etag ? { onlyIfMatch: etag } : undefined);
    if (res && res.modified === false) continue;
    return json({ trip: pub(trip) });
  }
  return json({ error: 'Busy. Try that again.' }, 503);
}

export default async (req, context) => {
  const url = new URL(req.url), origin = req.headers.get('origin') || '', ip = (context && context.ip) || 'unknown';
  const text = req.method === 'POST' ? await req.text() : '';
  try {
    return await handle(req.method, origin, url.host, text, getStore({ name: STORE, consistency: 'strong' }), ip);
  } catch (e) {
    if (e && e.name === 'BlobsConsistencyError') {
      try { return await handle(req.method, origin, url.host, text, getStore(STORE), ip); }
      catch (e2) { console.error('trip', e2); return json({ error: 'Server error' }, 500); }
    }
    console.error('trip', e);
    return json({ error: 'Server error' }, 500);
  }
};
