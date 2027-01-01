// Cranky Chickens room relay (Cloudflare Worker + Durable Objects).
//
// Two devices that share a 4-letter room code each open a WebSocket here, and this passes their
// messages to each other. A room stores no game data, reads nothing, and disappears when either
// side leaves. (Family leagues, further down, are the one thing here that does keep data.) Games send small number-only messages (button presses,
// block changes); there are no names and no chat.
//
// Why it exists: the direct device-to-device link (WebRTC) does not open on every home network.
// A relay only needs ordinary HTTPS, so it works anywhere the site itself works, including
// between two different houses.
//
//   wss://<host>/room/<game>-<CODE>?role=host   make a room   (close 4409 = that code is in use)
//   wss://<host>/room/<game>-<CODE>?role=join   join a room   (close 4404 = no such room, 4403 = full)
//   server -> client:  {"_":"room"}  room made      {"_":"up"}  both are here
//   close 4410 = the other side left      4429 = today's budget is used up
//   close 4408 = the room timed out       4420 = a device sent far too fast
//   "ping" -> "pong" keeps an idle connection open without waking the room.
//   GET /status   today's usage against the budget, as JSON.
//
// PARTIES (up to four devices, for games with more than two players):
//   wss://<host>/party/<game>-<CODE>?role=host   make a party     (close 4409 = that code is in use)
//   wss://<host>/party/<game>-<CODE>?role=join   join a party     (close 4404 = no such party, 4403 = full)
//   server -> client:  {"_":"room"}  party made (to the host)      {"_":"up","id":N}  you are in, as device N (1 to 3)
//                      {"_":"join","id":N}  device N arrived         {"_":"left","id":N}  device N left
//   Every message a device sends goes to all the others with the sender's number in front ("0" is the host):
//   a joiner's {"t":"p"} arrives as 1{"t":"p"}. If the host leaves, everyone is closed with 4410.
//
// THE BUDGET. Cloudflare's free plan allows 100,000 Durable Object requests a day and counts every
// 20 incoming WebSocket messages as one request. Past that, Cloudflare itself starts failing requests.
// So this keeps its own running estimate (the Meter object) and acts well before that point:
//   - at DAILY_BUDGET   no new rooms open (matches already running may finish)
//   - at HARD_STOP      running rooms are closed too
//   - at 50%, 80% and 100% of the budget it POSTs one line of text to ALERT_URL, if that is set
// The estimate resets at 00:00 UTC, the same moment Cloudflare's limits do.
// Each room is also bounded on its own: a per-device message rate cap and a time limit.

const ROOM = /^\/room\/([a-z0-9]{2,10}-[A-Z]{4})$/;
const PARTY = /^\/party\/([a-z0-9]{2,10}-[A-Z]{4})$/;
const PARTY_SEATS = ['j1', 'j2', 'j3'];
const MAX_MSG = 16384;
const REPORT_EVERY = 400;                 // messages between reports to the meter (= 20 billed requests)
const RATE_WINDOW_MS = 10000, RATE_MAX = 900;   // per device: 90 messages a second, sustained. Games send about 34.
const WAIT_LIMIT_MS = 30 * 60 * 1000;     // a room nobody joins
const ROOM_LIMIT_MS = 3 * 60 * 60 * 1000; // a room in use

const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : d; };
const today = () => new Date().toISOString().slice(0, 10);

function okOrigin(origin, env){
  if (/^https:\/\/([a-z0-9-]+\.)?crankychickens\.com$/.test(origin)) return true;
  if (env.ALLOW_ORIGINS && env.ALLOW_ORIGINS.split(',').map(s => s.trim()).includes(origin)) return true;
  if (env.ALLOW_LOCAL === '1' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return false;
}
const meter = env => env.METER.get(env.METER.idFromName('meter'));
function refuse(code, why){
  const pair = new WebSocketPair();
  pair[1].accept(); pair[1].close(code, why);
  return new Response(null, { status: 101, webSocket: pair[0] });
}

export default {
  async fetch(req, env, ctx){
    const url = new URL(req.url);
    if (url.pathname === '/') return new Response('Cranky Chickens room relay.\n', { headers: { 'content-type': 'text/plain' } });
    if (url.pathname === '/status'){
      // Cached for a minute at the edge, so looking at it (or hammering it) barely touches the budget.
      const key = new Request(url.origin + '/status'), hit = await caches.default.match(key);
      if (hit) return hit;
      const r = await meter(env).fetch('https://meter/status');
      const out = new Response(await r.text(), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' } });
      ctx.waitUntil(caches.default.put(key, out.clone()));
      return out;
    }
    if (url.pathname.startsWith('/league/')) return leagueRoute(req, env, url);
    const m = url.pathname.match(ROOM), pm = m ? null : url.pathname.match(PARTY);
    if (!m && !pm) return new Response('not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
    if (!okOrigin(req.headers.get('Origin') || '', env)) return new Response('forbidden', { status: 403 });
    const role = url.searchParams.get('role');
    if (role !== 'host' && role !== 'join') return new Response('bad role', { status: 400 });
    // One connection costs about 3 requests: the room, this check, and the join that follows.
    const gate = await (await meter(env).fetch('https://meter/add?n=3')).json();
    if (!gate.open) return refuse(4429, 'budget');
    return env.ROOMS.get(env.ROOMS.idFromName(m ? m[1] : 'party:' + pm[1])).fetch(req);
  }
};

// ── FAMILY LEAGUES ──────────────────────────────────────────────────────────────────────────────
// A league is a small set of saved documents that a few devices share, so a family can each run a
// team in the same football universe without being online together. Unlike rooms, this DOES store
// data: the league's game state (teams, made-up players, scores), a nickname and a short PIN per
// claimed team, and each coach's game plan. No real names are asked for, and there is no chat.
// A league nobody touches for 180 days deletes itself.
//
// The relay does not know the rules of any game. It only keeps versioned documents, so new ways to
// play can be added in the game without touching this file:
//   core   the shared game state. Written whole, and only if the writer has the latest version.
//   film   an optional second shared document that rides along with a core write (replays).
//   seat   one small document per claimed team, writable only by that team's coach.
//
//   POST /league/new            {name, handle, pin, team, core}   -> {code, token}
//   POST /league/<CODE>/join    {handle, pin, team}               -> {token}    (same handle+pin signs back in)
//   GET  /league/<CODE>/sync?core=<v>&film=<v>                    -> {meta, coreV, core?, filmV, film?, seats}
//   POST /league/<CODE>/seat    {token, doc}                      -> {ok}
//   POST /league/<CODE>/core    {token, baseV, core, film?}       -> {coreV}    (409 if baseV is stale)
// Bodies are JSON sent as text/plain. core and film are strings (the game's own JSON).
const LEAGUE = /^\/league\/(new|[A-Z]{5})(?:\/(join|sync|seat|core))?$/;
const LG_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LG_MAX = { core: 900000, film: 600000, seat: 40000, body: 1600000 };
const LG_CHUNK = 60000, LG_IDLE_MS = 180 * 24 * 3600 * 1000, LG_TEAMS = 64;
const clean = (v, n) => String(v == null ? '' : v).replace(/[^\p{L}\p{N} '!._-]/gu, '').trim().slice(0, n);
function cors(req, env){
  const o = req.headers.get('Origin') || '';
  return okOrigin(o, env) ? { 'access-control-allow-origin': o, 'vary': 'Origin', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } : null;
}
async function leagueRoute(req, env, url){
  const h = cors(req, env);
  if (!h) return new Response('forbidden', { status: 403 });
  const out = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: Object.assign({ 'content-type': 'application/json', 'cache-control': 'no-store' }, h) });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  const m = url.pathname.match(LEAGUE);
  if (!m) return out({ error: 'not found' }, 404);
  const isNew = m[1] === 'new', op = isNew ? 'new' : m[2];
  if (!op || (op === 'sync') !== (req.method === 'GET')) return out({ error: 'bad request' }, 400);
  const gate = await (await meter(env).fetch('https://meter/add?n=2')).json();
  if (isNew ? !gate.open : gate.hard) return out({ error: 'resting' }, 429);
  let body = null;
  if (req.method === 'POST'){
    const text = await req.text();
    if (text.length > LG_MAX.body) return out({ error: 'too big' }, 413);
    try { body = JSON.parse(text); } catch (e){ return out({ error: 'bad json' }, 400); }
    if (!body || typeof body !== 'object') return out({ error: 'bad json' }, 400);
  }
  const call = async (code, op2) => env.LEAGUES.get(env.LEAGUES.idFromName(code)).fetch('https://league/' + op2 + url.search, { method: req.method, body: body ? JSON.stringify(body) : undefined });
  if (isNew){
    for (let tries = 0; tries < 6; tries++){
      const r = crypto.getRandomValues(new Uint8Array(5)); let code = '';
      for (const b of r) code += LG_ALPHA[b % LG_ALPHA.length];
      const res = await call(code, 'new'), j = await res.json();
      if (res.status === 409 && j.error === 'exists') continue;
      if (res.ok) j.code = code;
      return out(j, res.status);
    }
    return out({ error: 'try again' }, 503);
  }
  const res = await call(m[1], op);
  return out(await res.json(), res.status);
}

// One per league code.
export class League {
  constructor(state, env){ this.state = state; this.env = env; this.meta = undefined; }
  async load(){ if (this.meta === undefined) this.meta = (await this.state.storage.get('meta')) || null; return this.meta; }
  async touch(){ await this.state.storage.put('meta', this.meta); await this.state.storage.setAlarm(Date.now() + LG_IDLE_MS); }
  async alarm(){ await this.state.storage.deleteAll(); this.meta = null; }
  // Big documents are stored in pieces, so one value never gets near the storage size limit.
  async putDoc(name, text){
    const old = this.meta[name + 'N'] || 0, n = Math.ceil(text.length / LG_CHUNK), batch = {};
    for (let i = 0; i < n; i++) batch[name + ':' + i] = text.slice(i * LG_CHUNK, (i + 1) * LG_CHUNK);
    const keys = Object.keys(batch);
    for (let i = 0; i < keys.length; i += 100){ const part = {}; for (const k of keys.slice(i, i + 100)) part[k] = batch[k]; await this.state.storage.put(part); }
    for (let i = n; i < old; i++) await this.state.storage.delete(name + ':' + i);
    this.meta[name + 'N'] = n; this.meta[name + 'V'] = (this.meta[name + 'V'] || 0) + 1;
  }
  async getDoc(name){
    const n = this.meta[name + 'N'] || 0; if (!n) return null;
    const keys = []; for (let i = 0; i < n; i++) keys.push(name + ':' + i);
    let text = '';
    for (let i = 0; i < keys.length; i += 100){ const got = await this.state.storage.get(keys.slice(i, i + 100)); for (const k of keys.slice(i, i + 100)) text += got.get(k) || ''; }
    return text;
  }
  seatOf(token){ if (!token || typeof token !== 'string') return null; for (const t in this.meta.seats) if (this.meta.seats[t].token === token) return t; return null; }
  pub(){ const seats = {}; for (const t in this.meta.seats){ const s = this.meta.seats[t]; seats[t] = { handle: s.handle, commish: !!s.commish }; } return { name: this.meta.name, created: this.meta.created, seats }; }
  claim(b, first){
    const handle = clean(b.handle, 14), pin = String(b.pin == null ? '' : b.pin).slice(0, 12), team = String(parseInt(b.team, 10));
    if (!handle || pin.length < 3 || !(+team >= 0 && +team < LG_TEAMS)) return { error: 'bad seat' };
    const seats = this.meta.seats, low = handle.toLowerCase();
    for (const t in seats) if (seats[t].handle.toLowerCase() === low){                 // signing back in (maybe from another device)
      if (seats[t].pin !== pin) return { error: 'wrong pin' };
      return { token: seats[t].token, team: +t };
    }
    if (seats[team]) return { error: 'taken' };
    const token = [...crypto.getRandomValues(new Uint8Array(18))].map(x => x.toString(16).padStart(2, '0')).join('');
    seats[team] = { handle, pin, token, commish: !!first };
    return { token, team: +team };
  }
  async fetch(req){
    const url = new URL(req.url), op = url.pathname.slice(1), J = (o, s) => Response.json(o, { status: s || 200 });
    const b = req.method === 'POST' ? await req.json() : null;
    await this.load();
    if (op === 'new'){
      if (this.meta) return J({ error: 'exists' }, 409);
      if (typeof b.core !== 'string' || !b.core || b.core.length > LG_MAX.core) return J({ error: 'bad core' }, 400);
      this.meta = { name: clean(b.name, 24) || 'Family League', created: Date.now(), seats: {}, coreV: 0, coreN: 0, filmV: 0, filmN: 0 };
      const c = this.claim(b, true);
      if (c.error){ this.meta = null; return J(c, 400); }
      await this.putDoc('core', b.core); await this.touch();
      return J(c);
    }
    if (!this.meta) return J({ error: 'no league' }, 404);
    if (op === 'join'){
      const c = this.claim(b, false);
      if (c.error) return J(c, c.error === 'bad seat' ? 400 : 403);
      await this.touch();
      return J(c);
    }
    if (op === 'sync'){
      const o = { meta: this.pub(), coreV: this.meta.coreV, filmV: this.meta.filmV, seats: {} };
      if (String(this.meta.coreV) !== url.searchParams.get('core')) o.core = await this.getDoc('core');
      if (this.meta.filmV && String(this.meta.filmV) !== url.searchParams.get('film')) o.film = await this.getDoc('film');
      const got = await this.state.storage.list({ prefix: 'seat:' });
      for (const [k, v] of got) o.seats[k.slice(5)] = v;
      return J(o);
    }
    const team = this.seatOf(b.token);
    if (team == null) return J({ error: 'not a coach here' }, 403);
    if (op === 'seat'){
      const text = JSON.stringify(b.doc === undefined ? null : b.doc);
      if (text.length > LG_MAX.seat) return J({ error: 'too big' }, 413);
      await this.state.storage.put('seat:' + team, text); await this.touch();
      return J({ ok: true });
    }
    if (op === 'core'){
      if (b.baseV !== this.meta.coreV) return J({ error: 'stale', coreV: this.meta.coreV }, 409);
      if (typeof b.core !== 'string' || !b.core || b.core.length > LG_MAX.core) return J({ error: 'bad core' }, 400);
      if (b.film != null && (typeof b.film !== 'string' || b.film.length > LG_MAX.film)) return J({ error: 'bad film' }, 400);
      await this.putDoc('core', b.core);
      if (typeof b.film === 'string') await this.putDoc('film', b.film);
      await this.touch();
      return J({ coreV: this.meta.coreV, filmV: this.meta.filmV });
    }
    return J({ error: 'bad request' }, 400);
  }
}

// One per room code. Holds the two sockets and passes messages across.
export class Room {
  constructor(state, env){
    this.state = state; this.env = env;
    this.unreported = 0;          // messages not yet counted by the meter
    this.rate = new Map();        // socket -> [window start, count]
    this.gone = new WeakSet();    // sockets this side has already closed (each is closed exactly once)
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  one(tag){ return this.state.getWebSockets(tag)[0] || null; }
  shut(ws, code, why){ if (this.gone.has(ws)) return; this.gone.add(ws); try { ws.close(code, why); } catch (e){} }
  closeAll(code, why){ for (const ws of this.state.getWebSockets()) this.shut(ws, code, why); }
  who(ws){ return this.state.getTags(ws).find(t => t === 'host' || PARTY_SEATS.includes(t)) || ''; }
  toParty(text, except){ for (const o of this.state.getWebSockets('party')) if (o !== except && !this.gone.has(o)) try { o.send(text); } catch (e){} }
  async partyJoin(role){
    const host = this.one('host');
    let tag = 'host';
    if (role === 'host'){ if (host) return refuse(4409, 'taken'); }
    else {
      if (!host) return refuse(4404, 'no room');
      tag = PARTY_SEATS.find(t => !this.one(t));
      if (!tag) return refuse(4403, 'full');
    }
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    this.state.acceptWebSocket(server, [tag, 'party']);
    if (role === 'host'){ server.send('{"_":"room"}'); await this.state.storage.setAlarm(Date.now() + WAIT_LIMIT_MS); }
    else {
      const id = tag[1];
      server.send('{"_":"up","id":' + id + '}');
      this.toParty('{"_":"join","id":' + id + '}', server);
      await this.state.storage.setAlarm(Date.now() + ROOM_LIMIT_MS);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  async fetch(req){
    const url = new URL(req.url), role = url.searchParams.get('role');
    if (url.pathname.startsWith('/party/')) return this.partyJoin(role);
    const host = this.one('host'), guest = this.one('join');
    if (role === 'host'){ if (host) return refuse(4409, 'taken'); }
    else { if (!host) return refuse(4404, 'no room'); if (guest) return refuse(4403, 'full'); }
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    this.state.acceptWebSocket(server, [role]);
    if (role === 'host'){ server.send('{"_":"room"}'); await this.state.storage.setAlarm(Date.now() + WAIT_LIMIT_MS); }
    else { server.send('{"_":"up"}'); try { host.send('{"_":"up"}'); } catch (e){} await this.state.storage.setAlarm(Date.now() + ROOM_LIMIT_MS); }
    return new Response(null, { status: 101, webSocket: client });
  }
  async alarm(){ this.closeAll(4408, 'time'); }
  async report(){
    const n = this.unreported; this.unreported = 0;
    if (!n) return;
    try {
      const r = await (await meter(this.env).fetch('https://meter/add?n=' + (Math.ceil(n / 20) + 1))).json();   // +1: this call is a request too
      if (r.hard) this.closeAll(4429, 'budget');
    } catch (e){}
  }
  async webSocketMessage(ws, msg){
    if (this.gone.has(ws) || typeof msg !== 'string' || msg.length > MAX_MSG || msg.startsWith('{"_"')) return;   // control messages only come from here
    const now = Date.now(); let r = this.rate.get(ws);
    if (!r || now - r[0] > RATE_WINDOW_MS){ r = [now, 0]; this.rate.set(ws, r); }
    if (++r[1] > RATE_MAX){ this.closeAll(4420, 'too fast'); return; }
    if (this.state.getTags(ws).includes('party')){ const me = this.who(ws); this.toParty((me === 'host' ? '0' : me[1]) + msg, ws); }
    else {
      const other = this.one(this.state.getTags(ws)[0] === 'host' ? 'join' : 'host');
      if (other) try { other.send(msg); } catch (e){}
    }
    if (++this.unreported >= REPORT_EVERY) await this.report();
  }
  async end(ws){
    this.rate.delete(ws);
    if (this.state.getTags(ws).includes('party')){
      const me = this.who(ws);
      this.shut(ws, 1000, 'bye');
      if (me === 'host'){ this.closeAll(4410, 'left'); await this.state.storage.deleteAlarm(); }
      else if (me) this.toParty('{"_":"left","id":' + me[1] + '}', ws);
      await this.report();
      return;
    }
    const other = this.one(this.state.getTags(ws)[0] === 'host' ? 'join' : 'host');
    this.shut(ws, 1000, 'bye');
    if (other) this.shut(other, 4410, 'left');
    await this.state.storage.deleteAlarm();
    await this.report();
  }
  async webSocketClose(ws){ await this.end(ws); }
  async webSocketError(ws){ await this.end(ws); }
}

// One for the whole relay. Keeps today's estimated request count and decides whether rooms may open.
export class Meter {
  constructor(state, env){ this.state = state; this.env = env; this.s = null; }
  async load(){
    if (!this.s) this.s = (await this.state.storage.get('s')) || { day: today(), used: 0, alerted: 0 };
    if (this.s.day !== today()) this.s = { day: today(), used: 0, alerted: 0 };
    return this.s;
  }
  view(s){
    const budget = num(this.env.DAILY_BUDGET, 60000), hardStop = Math.max(budget, num(this.env.HARD_STOP, 85000));
    return { day: s.day, used: s.used, budget, hardStop, percent: Math.round(s.used / budget * 100), open: s.used < budget, hard: s.used >= hardStop, resets: '00:00 UTC' };
  }
  async fetch(req){
    const url = new URL(req.url), s = await this.load();
    if (url.pathname === '/add'){
      s.used += 1 + Math.min(num(url.searchParams.get('n'), 0), 100000);     // +1: calling the meter is a request too
      const v = this.view(s), level = v.percent >= 100 ? 3 : v.percent >= 80 ? 2 : v.percent >= 50 ? 1 : 0;
      if (level > s.alerted){ s.alerted = level; await this.alert(v, level); }
      await this.state.storage.put('s', s);
      return Response.json(v);
    }
    return Response.json(this.view(s));
  }
  async alert(v, level){
    if (!this.env.ALERT_URL) return;
    const text = level === 3
      ? 'Cranky Chickens rooms: today\'s budget is used up (' + v.used + ' of ' + v.budget + '). No new rooms until ' + v.resets + '.'
      : 'Cranky Chickens rooms: ' + (level === 2 ? '80' : '50') + '% of today\'s budget used (' + v.used + ' of ' + v.budget + ').';
    try { await fetch(this.env.ALERT_URL, { method: 'POST', headers: { 'content-type': 'text/plain', 'Title': 'Cranky Chickens rooms' }, body: text }); } catch (e){}
  }
}
