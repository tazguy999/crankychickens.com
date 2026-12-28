// ─────────────────────────────────────────────────────────────
//  coop-support.mjs  —  Netlify function: the front desk of Coop Support (Service No. 6)
//
//  Reboot, a rooster, answers the questions the family's computer person gets asked. This function takes
//  the question and hands back the answer when it is ready. It never calls the model itself: a search-backed
//  answer takes longer than this function is allowed to run, so the work is done by
//  coop-support-background.mjs and collected from here.
//
//  POST /.netlify/functions/coop-support   {question}             → {ok, question, removed, first, id, ticket} or {…, off}
//       The page then POSTs {id, ticket} to coop-support-background to start Reboot's shift.
//  GET  /.netlify/functions/coop-support?job=ID                   → {ok, state:'working'} or {ok, state:'done', result}
//  POST /.netlify/functions/coop-support   {action:'share', job}  → {ok, id}
//  GET  /.netlify/functions/coop-support?share=ID                 → {ok, result, sharedAt, expiresAt}
//  GET  /.netlify/functions/coop-support                          → {ok:true}
//
//  What is kept: a question and its answer for an hour, so the page can collect it. A shared answer for
//  48 hours. Nothing else. The rules for what Reboot may say are in lib/coop.mjs.
// ─────────────────────────────────────────────────────────────
import { openTicket, loadJob, shareJob, loadShare, secretKey, coopStore, MAX_QUESTION } from './lib/coop.mjs';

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
    const job = params.get('job'), share = params.get('share');
    if (!job && !share) return json({ ok: true }, 200, origin);
    if (limited('get:' + ip, 90)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin);
    try {
      const r = job ? await loadJob(job, await deps()) : await loadShare(share, await deps());
      return json(r, r.status, origin);
    } catch { return json({ ok: false, error: 'The answer could not be fetched just now.' }, 500, origin); }
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > MAX_QUESTION * 4 + 500) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'Send {"question": "..."}.' }, 400, origin); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Send {"question": "..."}.' }, 400, origin);
  if (body.action === 'share') {
    if (limited('share:' + ip, 6)) return json({ ok: false, error: 'That is a lot of sharing. Try again in a minute.' }, 429, origin);
    try { const r = await shareJob(body.job, await deps()); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'The answer could not be saved just now.' }, 500, origin); }
  }
  if (limited('ask:' + ip, 4)) return json({ ok: false, error: 'One question at a time. Reboot is one rooster. Try again in a minute.' }, 429, origin);
  try { const r = await openTicket(body.question, await deps()); return json(r, r.status, origin); }
  catch { return json({ ok: false, error: 'The front desk dropped your question. That one is on the chickens.' }, 500, origin); }
};
