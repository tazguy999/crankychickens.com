// ─────────────────────────────────────────────────────────────
//  coop-support.mjs  —  Netlify function: the front desk of Coop Support (Service No. 6)
//
//  Reboot takes the question and Scratchy walks the person through it, a turn at a time. This function takes
//  each thing the person says and hands back the chickens' reply when it is ready. It never calls the model itself: a search-backed
//  answer takes longer than this function is allowed to run, so the work is done by
//  coop-support-background.mjs and collected from here.
//
//  POST /.netlify/functions/coop-support   {question, after?, pictures?, video?, device?}
//                                                                 → {ok, question, removed, first, pics, turn, id, ticket} or {…, off}
//       after is the id of the turn this one follows. pictures are JPEG data addresses, at most three.
//       The page then POSTs {id, ticket} to coop-support-background to start Reboot's shift.
//  GET  /.netlify/functions/coop-support?job=ID                   → {ok, state:'working'} or {ok, state:'done', result}
//  POST /.netlify/functions/coop-support   {action:'share', job}  → {ok, id}
//  GET  /.netlify/functions/coop-support?share=ID                 → {ok, result, sharedAt, expiresAt}
//  POST /.netlify/functions/coop-support   {teach:true, after}    → as a question: the next turn is a five-whys lesson
//  POST /.netlify/functions/coop-support   {action:'save-lesson', job} → {ok, id, title}   (kept a year)
//  GET  /.netlify/functions/coop-support?lesson=ID                → {ok, lesson, topic, savedAt}
//  POST /.netlify/functions/coop-support   {action:'room', after?} → {ok, room, code}   link a phone: a long id for the scan code, six digits to type
//  POST /.netlify/functions/coop-support   {action:'join', room} → {ok, room}          the scan link: links at once
//  POST /.netlify/functions/coop-support   {action:'join', code} → {ok, pending, claim} the six numbers: only a claim, until the first screen says yes
//  POST /.netlify/functions/coop-support   {action:'join', code, claim} → {ok, pending} or {ok, room}
//  POST /.netlify/functions/coop-support   {action:'answer', room, yes} → {ok, joined}  the first screen's answer to "Was that you?"
//  POST /.netlify/functions/coop-support   {action:'reset', room} → {ok, epoch}        start over on both screens
//  GET  /.netlify/functions/coop-support?room=ID                  → {ok, turns:[job ids], joined, epoch}
//       A question sent with {room} follows the room's last turn, so both screens share one conversation.
//  GET  /.netlify/functions/coop-support                          → {ok:true}
//
//  What is kept: each turn and its reply for an hour, so the page can collect it and the next turn can follow
//  it. Pictures only until the model has replied. A shared answer for 48 hours. Nothing else. The rules for what Reboot may say are in lib/coop.mjs.
// ─────────────────────────────────────────────────────────────
import { openTicket, openRoom, joinRoom, answerRoom, loadRoom, resetRoom, loadJob, shareJob, loadShare, saveLesson, loadLesson, secretKey, coopStore, MAX_QUESTION, MAX_PICTURES, MAX_PICTURE_CHARS } from './lib/coop.mjs';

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
  const deps = async () => ({ store: await coopStore(), now: Date.now, key: secretKey(), hasModel: !!process.env.ANTHROPIC_API_KEY });
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams;
    const job = params.get('job'), share = params.get('share'), lessonId = params.get('lesson'), roomId = params.get('room');
    if (!job && !share && !lessonId && !roomId) return json({ ok: true }, 200, origin);
    if (limited('get:' + ip, 120)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin);
    try {
      const r = roomId ? await loadRoom(roomId, await deps()) : job ? await loadJob(job, await deps()) : share ? await loadShare(share, await deps()) : await loadLesson(lessonId, await deps());
      return json(r, r.status, origin);
    } catch { return json({ ok: false, error: 'The answer could not be fetched just now.' }, 500, origin); }
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > MAX_QUESTION * 4 + 500 + MAX_PICTURES * (MAX_PICTURE_CHARS + 100)) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'Send {"question": "..."}.' }, 400, origin); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Send {"question": "..."}.' }, 400, origin);
  if (body.action === 'share') {
    if (limited('share:' + ip, 6)) return json({ ok: false, error: 'That is a lot of sharing. Try again in a minute.' }, 429, origin);
    try { const r = await shareJob(body.job, await deps()); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'The answer could not be saved just now.' }, 500, origin); }
  }
  if (body.action === 'room' || body.action === 'join' || body.action === 'reset' || body.action === 'answer') {
    // Joining by number is guessable in principle (six digits, fifteen minutes, one use), so it gets the tightest limit.
    if (limited((body.action === 'join' && body.claim == null ? 'join:' : body.action === 'join' ? 'claim:' : 'room:') + ip, body.action === 'join' ? (body.claim == null ? 8 : 80) : 6)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin);
    try { const d = await deps(); const r = body.action === 'room' ? await openRoom(d, body.after) : body.action === 'join' ? await joinRoom({ room: body.room, code: body.code, claim: body.claim }, d) : body.action === 'answer' ? await answerRoom(body.room, body.yes === true, d) : await resetRoom(body.room, d); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'The two screens could not be linked just now.' }, 500, origin); }
  }
  if (body.action === 'save-lesson') {
    if (limited('share:' + ip, 6)) return json({ ok: false, error: 'That is a lot of saving. Try again in a minute.' }, 429, origin);
    try { const r = await saveLesson(body.job, await deps()); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'The lesson could not be saved just now.' }, 500, origin); }
  }
  if (limited('ask:' + ip, 10)) return json({ ok: false, error: 'Slow down a little. Scratchy is one chicken. Try again in a minute.' }, 429, origin);
  try { const r = await openTicket({ question: body.question, after: body.after, pictures: body.pictures, video: body.video === true, device: body.device, teach: body.teach === true, room: body.room }, await deps()); return json(r, r.status, origin); }
  catch { return json({ ok: false, error: 'The front desk dropped your question. That one is on the chickens.' }, 500, origin); }
};
