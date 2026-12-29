// ─────────────────────────────────────────────────────────────
//  gantt-funeral.mjs  —  Netlify function: the front desk of The Gantt Funeral (Service No. 7, drill 1 of The Molt)
//
//  Takes a pasted plan and three answers, cleans them, counts them and hands back a ticket. It never calls
//  the model itself: the service is held by gantt-funeral-background.mjs and collected from here.
//
//  POST /.netlify/functions/gantt-funeral   {plan, who?, change?, ended?, sample?}  → {ok, counts, removed, id, ticket} or {…, off}
//       The page then POSTs {id, ticket} to gantt-funeral-background to start the service.
//  GET  /.netlify/functions/gantt-funeral?job=ID                          → {ok, state:'working'} or {ok, state:'done', result}
//  POST /.netlify/functions/gantt-funeral   {action:'kept', job}           → {ok}   they copied, downloaded or printed the spec
//  GET  /.netlify/functions/gantt-funeral?tally=1                         → {ok, days:[{day, asked, buried, failed, notaplan, kept, sample}]}
//  GET  /.netlify/functions/gantt-funeral                                 → {ok:true}
//
//  What is kept: the pasted plan until the model has replied (minutes), the reply for an hour, and daily
//  counts. Nothing else. The rules for what the chickens may say are in lib/funeral.mjs.
// ─────────────────────────────────────────────────────────────
import { openTicket, loadJob, markKept, readTally, secretKey, funeralStore, MAX_PLAN } from './lib/funeral.mjs';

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
  const deps = async () => ({ store: await funeralStore(), now: Date.now, key: secretKey(), hasModel: !!process.env.ANTHROPIC_API_KEY });
  if (req.method === 'GET') {
    const params = new URL(req.url).searchParams;
    const job = params.get('job'), wantTally = params.get('tally');
    if (!job && !wantTally) return json({ ok: true }, 200, origin);
    if (limited('get:' + ip, 120)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin);
    try { const r = job ? await loadJob(job, await deps()) : await readTally(await deps()); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'That could not be fetched just now.' }, 500, origin); }
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > MAX_PLAN * 4 + 4000) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'That was too long, or not in a form the front desk can read. Trim the plan to about ' + MAX_PLAN + ' characters.' }, 400, origin); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'Send {"plan": "..."}.' }, 400, origin);
  if (body.action === 'kept') {
    if (limited('kept:' + ip, 20)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin);
    try { const r = await markKept(body.job, await deps()); return json(r, r.status, origin); }
    catch { return json({ ok: false, error: 'Not counted.' }, 500, origin); }
  }
  if (limited('ask:' + ip, 6)) return json({ ok: false, error: 'One funeral at a time. Try again in a minute.' }, 429, origin);
  try { const r = await openTicket({ plan: body.plan, who: body.who, change: body.change, ended: body.ended, sample: body.sample === true }, await deps()); return json(r, r.status, origin); }
  catch { return json({ ok: false, error: 'The front desk dropped your plan. That one is on the chickens.' }, 500, origin); }
};
