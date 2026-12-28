// ─────────────────────────────────────────────────────────────
//  coop-support-background.mjs  —  Netlify background function: Reboot's shift
//
//  The "-background" in the file name makes Netlify run this in the background: the caller gets an empty
//  202 at once and this may run for minutes. It needs that because one answer is a model call with up to
//  two web searches inside it.
//
//  POST {id, ticket}. The id and ticket come from coop-support.mjs, which has already cleaned the question,
//  counted it against the daily cap and stored it. A ticket is a signature made with a server secret, so
//  only the front desk can start a shift, and each ticket starts one shift. The question is read from the
//  store, never from this request.
//
//  The body is read as text whatever its content type: the page sends it as text/plain so the browser
//  needs no permission check to post from hatch.crankychickens.com.
// ─────────────────────────────────────────────────────────────
import { runJob, askReboot, sweep, secretKey, coopStore, REBOOT_SYSTEM, ANSWER_MAX_TOKENS } from './lib/coop.mjs';

// Ledger: one call record per answer attempt (services/ledger/codebook.md). Counts, codes and a hash of
// his instructions only; the question and the answer never go in. A ledger failure changes nothing.
// The record's cost covers model tokens. The search fee (per search) is not in it.
async function logAnswer(began, outcome) {
  try {
    const { default: ledger } = await import('./lib/ledger.js');
    const ok = !!outcome.answer;
    await ledger.recordCall({
      startedAt: began, door: 'coop-support', skill: 'reboot-answer', step: 'generate', model: outcome.model, systemText: REBOOT_SYSTEM,
      maxTokensRequested: ANSWER_MAX_TOKENS, maxTokensUsed: ANSWER_MAX_TOKENS, usage: outcome.usage,
      status: ok ? 'ok' : 'error', errorCode: ok ? null : outcome.code,
    });
  } catch { /* never breaks an answer */ }
}

export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  let body;
  try { const raw = await req.text(); if (raw.length > 500) throw new Error('too long'); body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  if (!body || typeof body !== 'object') return new Response(null, { status: 400 });
  const began = Date.now();
  try {
    const store = await coopStore();
    const deps = {
      store, now: Date.now, key: secretKey(),
      ask: (question, first) => askReboot(question, first, { key: process.env.ANTHROPIC_API_KEY }),
    };
    const r = await runJob(body.id, body.ticket, deps);
    if (r.ok) { await logAnswer(began, r.outcome); await sweep(deps); }
  } catch { /* the page stops waiting by itself and says so */ }
  return new Response(null, { status: 202 });
};
