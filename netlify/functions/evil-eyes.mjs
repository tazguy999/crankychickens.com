// ─────────────────────────────────────────────────────────────
//  evil-eyes.mjs  —  Netlify function: the front desk for the phone side of Am I Evil? (Service No. 8)
//
//  A person photographs or screenshots a screen of an app, an AI tool or a website, and Pearl writes down
//  what is on it. A phone can be linked to a bigger screen as her eyes, exactly as in Coop Support. This
//  function takes each picture and hands back what Pearl wrote when it is ready. It never calls the model
//  itself: that is done by evil-eyes-background.mjs and collected from here.
//
//  POST /.netlify/functions/evil-eyes   {pictures, note?, room?}      → {ok, id, ticket, pics, note}
//       pictures are JPEG data addresses, at most three. The page then POSTs {id, ticket} to evil-eyes-background.
//  GET  /.netlify/functions/evil-eyes?job=ID                          → {ok, state:'working'} or {ok, state:'done', result}
//  POST /.netlify/functions/evil-eyes   {action:'room'}               → {ok, room, code}   a long id for the scan code, six digits to type
//  POST /.netlify/functions/evil-eyes   {action:'join', room}         → {ok, room}          the scan link: links at once
//  POST /.netlify/functions/evil-eyes   {action:'join', code}         → {ok, pending, claim} the six numbers: only a claim, until the first screen says yes
//  POST /.netlify/functions/evil-eyes   {action:'join', code, claim}  → {ok, pending} or {ok, room}
//  POST /.netlify/functions/evil-eyes   {action:'answer', room, yes}  → {ok, joined}  the first screen's answer to "Was that you?"
//  POST /.netlify/functions/evil-eyes   {action:'reset', room}        → {ok, epoch}   start over on both screens
//  GET  /.netlify/functions/evil-eyes?room=ID                         → {ok, turns:[look ids], joined, pending, epoch}
//  GET  /.netlify/functions/evil-eyes                                 → {ok:true}
//
//  What is kept: a picture until Pearl has replied, then it is deleted. What she wrote, for an hour. A link
//  between two screens, for two hours. Nothing else, and nothing can be shared. The rules for what she may
//  write are in lib/evil-eyes.mjs.
// ─────────────────────────────────────────────────────────────
import { openRoom, joinRoom, answerRoom, loadRoom, resetRoom, MAX_PICTURES, MAX_PICTURE_CHARS } from './lib/coop.mjs';
import { openLook, loadLook, eyesStore, eyesKey } from './lib/evil-eyes.mjs';

const ALLOWED_ORIGINS = new Set(['https://hatch.crankychickens.com', 'https://crankychickens.com', 'https://www.crankychickens.com']);
const json = (o, status = 200, origin = '') => new Response(JSON.stringify(o), {
  status,
  headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store',
    ...(ALLOWED_ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {}),
  },
});

// In-memory rate limit: a speed bump, not a wall (it resets with the function instance). The daily cap is the wall.
const hits = new Map();
function limited(key, max) {
  const now = Date.now();
  const a = (hits.get(key) || []).filter(t => now - t < 60000);
  if (a.length >= max) { hits.set(key, a); return true; }
  a.push(now); hits.set(key, a);
  if (hits.size > 5000) hits.clear();
  return false;
}

export default async (req, context) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: ALLOWED_ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' } : {} });
  }
  const ip = (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || 'unknown';
  const deps = async () => ({ store: await eyesStore(), now: Date.now, key: eyesKey(), hasModel: !!process.env.ANTHROPIC_API_KEY });
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams;
    const job = params.get('job'), roomId = params.get('room');
    if (!job && !roomId) return json({ ok: true }, 200, origin);
    if (limited('get:' + ip, 120)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin);
    try { const r = roomId ? await loadRoom(roomId, await deps()) : await loadLook(job, await deps()); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'That could not be fetched just now.' }, 500, origin); }
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > 2000 + MAX_PICTURES * (MAX_PICTURE_CHARS + 100)) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'Send {"pictures": ["data:image/jpeg;base64,..."]}.' }, 400, origin); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Send {"pictures": [...]}.' }, 400, origin);
  if (body.action === 'room' || body.action === 'join' || body.action === 'reset' || body.action === 'answer') {
    // Joining by number is guessable in principle (six digits, fifteen minutes, one use), so it gets the tightest limit.
    if (limited((body.action === 'join' && body.claim == null ? 'join:' : body.action === 'join' ? 'claim:' : 'room:') + ip, body.action === 'join' ? (body.claim == null ? 8 : 80) : 6)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin);
    try { const d = await deps(); const r = body.action === 'room' ? await openRoom(d) : body.action === 'join' ? await joinRoom({ room: body.room, code: body.code, claim: body.claim }, d) : body.action === 'answer' ? await answerRoom(body.room, body.yes === true, d) : await resetRoom(body.room, d); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'The two screens could not be linked just now.' }, 500, origin); }
  }
  if (limited('look:' + ip, 8)) return json({ ok: false, error: 'Slow down a little. Pearl has one pencil. Try again in a minute.' }, 429, origin);
  try { const r = await openLook({ pictures: body.pictures, note: body.note, room: body.room }, await deps()); return json(r, r.status, origin); }
  catch { return json({ ok: false, error: 'The picture was dropped on the way in. That one is on the chickens.' }, 500, origin); }
};
