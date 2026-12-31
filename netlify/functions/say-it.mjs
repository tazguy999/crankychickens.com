// ─────────────────────────────────────────────────────────────
//  say-it.mjs  —  Netlify function behind "Say it. See it. Send it." (a private scheduling demo, unlisted)
//
//  POST /.netlify/functions/say-it  {action:'read', text, context:{today, schedule}}  → {ok, changes:[…]} or {ok:false, fallback:true}
//       One small model call reads a front-desk note into plain fields. The page checks them and asks before it acts.
//  POST /.netlify/functions/say-it  {action:'room'}                        → {ok, room, key, visiting, other, expiresAt}
//  POST /.netlify/functions/say-it  {action:'push', room, key, role, items} → {ok}     the desk sends to one phone
//  POST /.netlify/functions/say-it  {action:'say', room, tok, text, choice?} → {ok}    a phone replies
//  POST /.netlify/functions/say-it  {action:'end', room, key}              → {ok, ended}
//  GET  /.netlify/functions/say-it?room=ID&tok=T                           → {ok, role, feed, mine}   one phone's own side only
//  GET  /.netlify/functions/say-it?room=ID&key=K                           → {ok, joined, inbox}      the desk
//  GET  /.netlify/functions/say-it                                         → {ok:true, reader:true|false}
//
//  What is kept: a linked session's messages for one hour, or until the desk ends it, then deleted. Two daily
//  counters. The note sent to be read is not kept. Every family in this demo is made up. Rules are in lib/say-it.mjs.
// ─────────────────────────────────────────────────────────────
import { readNote, openRoom, pushItems, phoneSays, phoneView, deskView, endRoom, sayItStore, MAX_NOTE } from './lib/say-it.mjs';

const ALLOWED_ORIGINS = new Set(['https://hatch.crankychickens.com', 'https://crankychickens.com', 'https://www.crankychickens.com']);
const json = (o, status = 200, origin = '') => new Response(JSON.stringify(o), {
  status,
  headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store',
    ...(ALLOWED_ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {}),
  },
});

// In-memory rate limit: a speed bump, not a wall (it resets with the function instance). The daily caps are the wall.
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
  const deps = async () => ({ store: await sayItStore(), now: Date.now, key: process.env.ANTHROPIC_API_KEY || '' });
  if (req.method === 'GET') {
    const p = new URL(req.url).searchParams, room = p.get('room');
    if (!room) return json({ ok: true, reader: !!process.env.ANTHROPIC_API_KEY }, 200, origin);
    if (limited('get:' + ip, 150)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin);
    try { const d = await deps(); const r = p.get('key') ? await deskView(room, p.get('key'), d) : await phoneView(room, p.get('tok'), d); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'The session could not be read just now.' }, 500, origin); }
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > MAX_NOTE * 4 + 6000) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'Send JSON.' }, 400, origin); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Send JSON.' }, 400, origin);
  if (!['read', 'room', 'push', 'say', 'end'].includes(body.action)) return json({ ok: false, error: 'Unknown action.' }, 400, origin);
  try {
    const d = await deps(); let r;
    if (body.action === 'read') { if (limited('read:' + ip, 8)) return json({ ok: false, error: 'Slow down a little.', fallback: true }, 429, origin); r = await readNote(body, d); }
    else if (body.action === 'room') { if (limited('room:' + ip, 4)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin); r = await openRoom(d); }
    else if (body.action === 'push') { if (limited('push:' + ip, 60)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin); r = await pushItems(body, d); }
    else if (body.action === 'say') { if (limited('say:' + ip, 30)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin); r = await phoneSays(body, d); }
    else r = await endRoom(body, d);
    return json(r, r.status, origin);
  } catch { return json({ ok: false, error: 'That did not go through. That one is on the chickens.' }, 500, origin); }
};
