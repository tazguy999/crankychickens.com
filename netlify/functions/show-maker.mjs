// ─────────────────────────────────────────────────────────────
//  show-maker.mjs  —  Netlify function: the front desk for Cannon Master's Show Maker (maker.html)
//
//  A kid says, types or draws an idea and gets a minisode back. This function takes the idea, counts it
//  against the daily caps and hands back the show when it is ready. It never calls the model itself: that is
//  done by show-maker-background.mjs and collected from here. The rules are in lib/show-maker.mjs.
//
//  POST {idea, picture?, room?, device}            → {ok, id, ticket}     a new show
//  POST {show, change, room?, device}              → {ok, id, ticket}     a change to a show he has
//       The page then POSTs {id, ticket} to show-maker-background.
//  GET  ?job=ID                                    → {ok, state:'working'} or {ok, state:'done', result}
//  POST {action:'room', device}                    → {ok, room}           the big screen opens a link for a phone
//  POST {action:'join', room}                      → {ok, room}           the phone, after scanning the code
//  GET  ?room=ID                                   → {ok, turns:[job ids], joined}
//  POST {action:'send', show, said, by}            → {ok, id}             send to Uncle Nick (and ping his phone)
//  POST {action:'ask', words, by, checkup, agent}   → {ok, thread, fix, say}   Ask Scratchy: he picks one fix from a fixed list
//  POST {action:'ask', thread, worked, checkup}    → {ok, fix, say, done}     yes: solved. no: the next fix, or Uncle Nick (and a ping)
//  POST {action:'help', by, pick, words, checkup, agent} → {ok, id}   Coop Support: a kid's check-up, sent to Uncle Nick (and a ping)
//  GET  ?tv=1                                      → {ok, shows:[{id, title, at}]}   Cranky Kids TV: only shows Nick said yes to
//  GET  ?watch=ID                                  → {ok, show}           one show from Cranky Kids TV
//
//  With Uncle Nick's key (the Mission Control key, header x-mc-key):
//  GET  ?pile=1                                    → {ok, shows:[...]}    everything sent, newest first
//  GET  ?watch=ID                                  → a waiting show too
//  GET  ?logshow=ID                                → {ok, show}           one show from the logbook (the pile lists the logbook)
//  POST {action:'decide', id, yes}                 → {ok, state}
//  POST {action:'helped', id}                      → {ok}                 a help note is dealt with
//  POST {action:'phone', sub}                      → {ok}                 ping this phone when a show is sent
//
//  What is kept: a drawing until the writer has replied, then it is deleted. The idea and the show, for a day.
//  A logbook line for everything made (the words, the show, never the drawing), thirty days, for Nick's key only.
//  A phone link, for sixteen hours. A sent show, until Nick decides: a yes is kept, a no for thirty days.
// ─────────────────────────────────────────────────────────────
import { openShow, loadShow, openMakerRoom, joinMakerRoom, loadMakerRoom, sendShow, listSent, decideShow, listTv, saveHelp, closeHelp, loadLogShow, askScratchy, askHelper, HELP_SYSTEM, HELP_MAX_TOKENS, watchShow, saveNickPhone, nickPhones, dropNickPhones, makerStore, makerKey, nickOk } from './lib/show-maker.mjs';
import { MAX_PICTURE_CHARS } from './lib/coop.mjs';

const ALLOWED_ORIGINS = new Set(['https://crankychickens.com', 'https://www.crankychickens.com']);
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

// One ping to each of Nick's phones. A phone that has gone away is forgotten. A failed ping never fails the send.
async function pingNick(note, deps) {
  try {
    const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
    const phones = await nickPhones(deps);
    if (!pub || !priv || !phones.length) return 0;
    const mod = await import('web-push');
    const webpush = mod.default || mod;
    webpush.setVapidDetails('mailto:nick@crankychickens.com', pub, priv);
    const payload = JSON.stringify({ ...note, url: '/maker.html?review=1' });
    let sent = 0; const dead = [];
    for (const s of phones) {
      try { await webpush.sendNotification(s, payload); sent++; }
      catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) dead.push(s.endpoint); }
    }
    await dropNickPhones(dead, deps);
    return sent;
  } catch { return 0; }
}

export default async (req, context) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: ALLOWED_ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type, x-mc-key', 'Vary': 'Origin' } : {} });
  }
  const ip = (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || 'unknown';
  const deps = async () => ({ store: await makerStore(), now: Date.now, key: makerKey(), hasModel: !!process.env.ANTHROPIC_API_KEY });
  const given = req.headers.get('x-mc-key') || '';
  // A wrong key is counted hard, so the key cannot be guessed at speed.
  const isNick = () => { if (!given) return false; if (limited('key:' + ip, 10)) return false; return nickOk(given); };
  const NOT_NICK = { ok: false, error: 'That needs Uncle Nick\u2019s key.' };

  if (req.method === 'GET') {
    const q = new URL(req.url).searchParams;
    const job = q.get('job'), room = q.get('room'), watch = q.get('watch');
    if (!job && !room && !watch && !q.get('tv') && !q.get('pile') && !q.get('logshow')) return json({ ok: true }, 200, origin);
    if (limited('get:' + ip, 150)) return json({ ok: false, error: 'Slow down a little.' }, 429, origin);
    try {
      const d = await deps();
      if (q.get('pile')) { if (!isNick()) return json(NOT_NICK, 401, origin); const r = await listSent(d); return json(r, r.status, origin); }
      if (q.get('logshow')) { if (!isNick()) return json(NOT_NICK, 401, origin); const r = await loadLogShow(q.get('logshow'), d); return json(r, r.status, origin); }
      const r = job ? await loadShow(job, d) : room ? await loadMakerRoom(room, d) : watch ? await watchShow(watch, d, isNick()) : await listTv(d);
      return json(r, r.status, origin);
    } catch { return json({ ok: false, error: 'That could not be fetched just now.' }, 500, origin); }
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > 60000 + MAX_PICTURE_CHARS) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'Send {"idea": "..."}.' }, 400, origin); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ ok: false, error: 'Send {"idea": "..."}.' }, 400, origin);

  try {
    if (body.action === 'room' || body.action === 'join') {
      if (limited('room:' + ip, 8)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin);
      const d = await deps();
      const r = body.action === 'room' ? await openMakerRoom({ device: body.device }, d) : await joinMakerRoom(body.room, d);
      return json(r, r.status, origin);
    }
    if (body.action === 'send') {
      if (limited('send:' + ip, 6)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin);
      const d = await deps();
      const r = await sendShow({ show: body.show, said: body.said, by: body.by }, d);
      if (r.ok && !r.already) r.pinged = await pingNick({ title: '🎬 ' + r.by + ' sent a show', body: '"' + r.title + '" is waiting for your yes.' }, d);
      return json(r, r.status, origin);
    }
    if (body.action === 'ask') {
      if (limited('ask:' + ip, 12)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin);
      const d = await deps();
      // One small, fast call, so it is made here and not in the background. If it fails, word matching answers.
      const ask = async (words, checkup, tried) => {
        const began = Date.now();
        const out = await askHelper(words, checkup, tried, { key: process.env.ANTHROPIC_API_KEY });
        try {
          const { default: ledger } = await import('./lib/ledger.js');
          await ledger.recordCall({ startedAt: began, door: 'show-maker', skill: 'maker-help', step: 'generate', model: out.model, systemText: HELP_SYSTEM,
            maxTokensRequested: HELP_MAX_TOKENS, maxTokensUsed: HELP_MAX_TOKENS, usage: out.usage, status: out.pick ? 'ok' : 'error', errorCode: out.pick ? null : (typeof out.code === 'number' ? out.code : out.code || 'bad_reply') });
        } catch { /* the ledger never breaks a request */ }
        return out;
      };
      const r = await askScratchy({ thread: body.thread, worked: body.worked, words: body.words, by: body.by, checkup: body.checkup, agent: body.agent }, { ...d, ask });
      if (r.ok && r.nick) r.pinged = await pingNick({ title: '🔧 ' + r.by + ' needs Coop Support', body: 'Scratchy could not fix: ' + String(r.words).slice(0, 80) }, d);
      return json(r, r.status, origin);
    }
    if (body.action === 'help') {
      if (limited('help:' + ip, 4)) return json({ ok: false, error: 'Slow down a little. Try again in a minute.' }, 429, origin);
      const d = await deps();
      const r = await saveHelp({ by: body.by, pick: body.pick, words: body.words, checkup: body.checkup, agent: body.agent }, d);
      if (r.ok) r.pinged = await pingNick({ title: '🔧 ' + r.by + ' needs Coop Support', body: r.pick + '. The check-up is in your pile.' }, d);
      return json(r, r.status, origin);
    }
    if (body.action === 'decide' || body.action === 'phone' || body.action === 'helped') {
      if (!isNick()) return json(NOT_NICK, 401, origin);
      const d = await deps();
      const r = body.action === 'decide' ? await decideShow(body.id, body.yes === true, d) : body.action === 'helped' ? await closeHelp(body.id, d) : await saveNickPhone(body.sub, d);
      return json(r, r.status, origin);
    }
    if (body.action != null) return json({ ok: false, error: 'This desk does not do that.' }, 400, origin);
    if (limited('make:' + ip, 8)) return json({ ok: false, error: 'Slow down a little. The writers have one pencil. Try again in a minute.' }, 429, origin);
    const r = await openShow({ idea: body.idea, picture: body.picture, room: body.room, device: body.device, change: body.change, show: body.show, by: body.by, checkup: body.checkup }, await deps());
    return json(r, r.status, origin);
  } catch { return json({ ok: false, error: 'That got dropped on the way in. That one is on the chickens.' }, 500, origin); }
};
