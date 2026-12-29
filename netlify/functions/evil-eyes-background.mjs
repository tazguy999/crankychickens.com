// ─────────────────────────────────────────────────────────────
//  evil-eyes-background.mjs  —  Netlify background function: Pearl reads one picture
//
//  The "-background" in the file name makes Netlify run this in the background: the caller gets an empty
//  202 at once and this may run longer than an ordinary function is allowed to.
//
//  POST {id, ticket}. The id and ticket come from evil-eyes.mjs, which has already checked the picture,
//  counted it against the daily cap and stored it. A ticket is a signature made with a server secret, so
//  only the front desk can start a look, and each ticket starts one look. The picture is read from the
//  store, never from this request.
//
//  The body is read as text whatever its content type: the page sends it as text/plain so the browser
//  needs no permission check to post from hatch.crankychickens.com.
// ─────────────────────────────────────────────────────────────
import { runLook, askEyes, sweepLooks, eyesKey, eyesStore, EYES_SYSTEM, EYES_MAX_TOKENS } from './lib/evil-eyes.mjs';

// Ledger: one call record per look (services/ledger/codebook.md). Counts, codes and a hash of her
// instructions only; the picture and what she wrote never go in. A ledger failure changes nothing.
async function logLook(began, outcome) {
  try {
    const { default: ledger } = await import('./lib/ledger.js');
    const ok = !!outcome.look;
    await ledger.recordCall({
      startedAt: began, door: 'am-i-evil', skill: 'pearl-look', step: 'generate', model: outcome.model, systemText: EYES_SYSTEM,
      maxTokensRequested: EYES_MAX_TOKENS, maxTokensUsed: EYES_MAX_TOKENS, usage: outcome.usage,
      status: ok ? 'ok' : 'error', errorCode: ok ? null : outcome.code,
    });
  } catch { /* never breaks a look */ }
}

export default async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  let body;
  try { const raw = await req.text(); if (raw.length > 500) throw new Error('too long'); body = JSON.parse(raw); } catch { return new Response(null, { status: 400 }); }
  if (!body || typeof body !== 'object') return new Response(null, { status: 400 });
  const began = Date.now();
  try {
    const store = await eyesStore();
    const deps = { store, now: Date.now, key: eyesKey(), ask: (look) => askEyes(look, { key: process.env.ANTHROPIC_API_KEY }) };
    const r = await runLook(body.id, body.ticket, deps);
    if (r.ok) { await logLook(began, r.outcome); await sweepLooks(deps); }
  } catch { /* the page stops waiting by itself and says so */ }
  return new Response(null, { status: 202 });
};
