// ─────────────────────────────────────────────────────────────
//  show-maker-background.mjs  —  Netlify background function: the writer writes one show
//
//  The "-background" in the file name makes Netlify run this in the background: the caller gets an empty
//  202 at once and this may run longer than an ordinary function is allowed to. A show takes longer than
//  an ordinary function's time limit, which is why the writer works here.
//
//  POST {id, ticket}. The id and ticket come from show-maker.mjs, which has already cleaned the idea,
//  counted it against the daily caps and stored it. A ticket is a signature made with a server secret, so
//  only the front desk can start a show, and each ticket starts one show. The idea and the drawing are read
//  from the store, never from this request.
// ─────────────────────────────────────────────────────────────
import { runShow, askWriter, sweepMaker, makerKey, makerStore, MAKER_SYSTEM, MAKER_MAX_TOKENS, MAKER_MAX_TOKENS_LONG } from './lib/show-maker.mjs';

// Ledger: one call record per show (services/ledger/codebook.md). Counts, codes and a hash of the writer's
// instructions only; the idea, the drawing and the show never go in. A ledger failure changes nothing.
async function logShow(began, outcome, long) {
  try {
    const { default: ledger } = await import('./lib/ledger.js');
    const ok = !!outcome.show;
    const max = long ? MAKER_MAX_TOKENS_LONG : MAKER_MAX_TOKENS;
    await ledger.recordCall({
      startedAt: began, door: 'show-maker', skill: 'minisode-writer', step: 'generate', model: outcome.model, systemText: MAKER_SYSTEM,
      maxTokensRequested: max, maxTokensUsed: max, usage: outcome.usage,
      status: ok ? 'ok' : 'error', errorCode: ok ? null : (outcome.code || 'bad_reply'),
    });
  } catch { /* never breaks a show */ }
}

export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  let body;
  try { const raw = await req.text(); if (raw.length > 500) throw new Error('too long'); body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  if (!body || typeof body !== 'object') return new Response(null, { status: 400 });
  const began = Date.now();
  try {
    const store = await makerStore();
    let long = false;
    const deps = { store, now: Date.now, key: makerKey(), ask: (job) => { long = !!job.long; return askWriter(job, { key: process.env.ANTHROPIC_API_KEY }); } };
    const r = await runShow(body.id, body.ticket, deps);
    if (r.ok) { await logShow(began, r.outcome, long); await sweepMaker(deps); }
  } catch { /* the page stops waiting by itself and says so */ }
  return new Response(null, { status: 202 });
};
