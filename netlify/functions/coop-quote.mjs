// ─────────────────────────────────────────────────────────────
//  coop-quote.mjs  —  Netlify function behind the rough quote on the Small Coop pitch page (unlisted).
//
//  POST /.netlify/functions/coop-quote  {text}  → {ok, by:'ai'|'rules', lines, hours, build, yearly, compare, …}
//       One small model call says which standard parts the description asks for. Rules price them. See lib/coop-quote.mjs.
//  GET  /.netlify/functions/coop-quote          → {ok:true, ai:true|false, rate}
//
//  What is kept: one daily counter. The description is not kept.
// ─────────────────────────────────────────────────────────────
import { makeQuote, quoteStore, MAX_NOTE, RATE } from './lib/coop-quote.mjs';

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
  if (req.method === 'GET') return json({ ok: true, ai: !!process.env.ANTHROPIC_API_KEY, rate: RATE }, 200, origin);
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  const ip = (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || 'unknown';
  if (limited('quote:' + ip, 6)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > MAX_NOTE * 4 + 2000) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'Send JSON.' }, 400, origin); }
  try {
    const r = await makeQuote(body, { store: await quoteStore(), now: Date.now, key: process.env.ANTHROPIC_API_KEY || '' });
    return json(r, r.status, origin);
  } catch { return json({ ok: false, error: 'That did not go through. That one is on the chickens.' }, 500, origin); }
};
