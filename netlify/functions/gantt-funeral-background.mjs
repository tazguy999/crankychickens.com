// ─────────────────────────────────────────────────────────────
//  gantt-funeral-background.mjs  —  Netlify background function: one funeral
//
//  The "-background" in the file name makes Netlify run this in the background: the caller gets an empty
//  202 at once and this may run for minutes. One funeral is one model call that writes a page of text,
//  which can take longer than an ordinary function is allowed.
//
//  POST {id, ticket}. Both come from gantt-funeral.mjs, which has already cleaned the plan, counted it
//  against the daily cap and stored it. A ticket is a signature made with a server secret, so only the
//  front desk can start a service, and each ticket starts one. The plan is read from the store, never
//  from this request.
//
//  The body is read as text whatever its content type: the page sends it as text/plain so the browser
//  needs no permission check to post from hatch.crankychickens.com.
// ─────────────────────────────────────────────────────────────
import { runJob, askFuneral, sweep, secretKey, funeralStore, FUNERAL_SYSTEM, FUNERAL_MAX_TOKENS } from './lib/funeral.mjs';

// Ledger: one call record per funeral (services/ledger/codebook.md). Counts, codes and a hash of the
// instructions only; the plan and the spec never go in. A ledger failure changes nothing.
async function logFuneral(began, outcome) {
  try {
    const { default: ledger } = await import('./lib/ledger.js');
    const ok = !!outcome.reply;
    await ledger.recordCall({
      startedAt: began, door: 'gantt-funeral', skill: 'funeral-spec', step: 'generate', model: outcome.model, systemText: FUNERAL_SYSTEM,
      maxTokensRequested: FUNERAL_MAX_TOKENS, maxTokensUsed: FUNERAL_MAX_TOKENS, usage: outcome.usage,
      status: ok ? 'ok' : 'error', errorCode: ok ? null : outcome.code,
    });
  } catch { /* never breaks a funeral */ }
}

export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  let body;
  try { const raw = await req.text(); if (raw.length > 500) throw new Error('too long'); body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  if (!body || typeof body !== 'object') return new Response(null, { status: 400 });
  const began = Date.now();
  try {
    const store = await funeralStore();
    const deps = { store, now: Date.now, key: secretKey(), ask: (job) => askFuneral(job, { key: process.env.ANTHROPIC_API_KEY }) };
    const r = await runJob(body.id, body.ticket, deps);
    if (r.ok) { await logFuneral(began, r.outcome); await sweep(deps); }
  } catch { /* the page stops waiting by itself and says so */ }
  return new Response(null, { status: 202 });
};
