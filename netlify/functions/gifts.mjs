// ─────────────────────────────────────────────────────────────
//  gifts.mjs  —  Netlify function (v2) + Netlify Blobs
//  Cranky Chickens Delivery Service: each person on the gift page picks what they want, inside a budget.
//  Their order is kept here so the gift-giver can read the list and buy the gifts.
//
//  Anyone who has the page can place or change an order for a name on it. Only the list code can read
//  every order or mark one as bought. The list code is not in this repo: only its SHA-256 is.
//  An email address, and where to send a cash gift, are only ever shown to the list code.
//  A person may also have a private link (see LINK_SHA256). An order made from it can only be changed from it.
//  Once an order is marked bought it is locked, so nobody changes it after the gift is on its way.
//
//  POST /.netlify/functions/gifts   (same-origin JSON)
//    {action:'status'}                               → {done:[{person, bought, confirmed}]}   who has ordered, nothing else
//  "confirmed" means the person said, on the page, that the order under their name is their own.
//    {action:'mine', person}                         → {order|null}        without the email address
//    {action:'order', person, name, items, note, email, pay} → {order}     without the email address or pay details
//    {action:'list', key}                            → {orders}            list code only
//    {action:'bought', key, person, bought}          → {order}             list code only
//    {action:'unlink', key, person}                  → {order}             list code only: forget their self-made link
//    {action:'claim', person}                        → {token, order}      make their own private link, once
//  GET  /.netlify/functions/gifts                    → {ok:true, storage:true}   health check
// ─────────────────────────────────────────────────────────────
import { getStore } from '@netlify/blobs';
import { createHash, timingSafeEqual } from 'node:crypto';

const STORE = 'gift-orders';
export const BUDGET = 100;
const STEP = 5;
const MAX_PEOPLE = 12;
const MAX_BODY = 6000;
const LIST_KEY_SHA256 = '3993dee27cd1c994238dab020b9b956ebacd6bdade47f6d4bed8ae387a0dc746';

// Each person can have a private link: the page address ending in #<name>-<code>. Only the SHA-256 of each code is here.
// An order made from a private link is "verified": it can then only be changed from that link, and that link
// alone is shown the email address and cash details saved with it.
const LINK_SHA256 = {
  "dejon": "385d51560d87590209a2a5b752752814317ce8cb7109a4ea8e162c7c8bea0a74",
  "melvin": "7d85bc929089c390b076870daac00ffa94ecde2c4f7f71d17d66eb9520ef7b11",
  "mike": "08cfa2c7af74d3d686f5bbcbdb78825d5981d50c01b6b7deddd3964a8b96a406",
  "corey": "c7d6e76b8be453e0dd08fc9a613ce38b0b43567b2937423fe82162404372afc1",
  "jeannette": "75c4fdaaa96d78d16d02e7f2596171aff462a56504327f92ced3e1b228e9482d",
  "farrah": "99cb15aa347688482b4d2e4e8f5f82015598a6a6b94a82d016baff6031244555"
};
// A person can also make their own link from the finished screen ("claim"). Its SHA-256 is kept in the store
// under link/<person>, never the code itself, which is shown once to the browser that asked for it.
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function rand(n) { const b = new Uint8Array(n); crypto.getRandomValues(b); let s = ''; for (const x of b) s += ALPHA[x % ALPHA.length]; return s; }
const sha = token => createHash('sha256').update(token.toUpperCase().replace(/[^A-Z0-9]/g, '')).digest();
async function linkOk(person, token, store) {
  if (typeof token !== 'string' || token.length > 40) return false;
  const got = sha(token);
  const fixed = LINK_SHA256[person];
  if (fixed && timingSafeEqual(got, Buffer.from(fixed, 'hex'))) return true;
  const rec = await store.get('link/' + person, { type: 'json' });
  return !!(rec && rec.hash && timingSafeEqual(got, Buffer.from(rec.hash, 'hex')));
}

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

// In-memory rate limit: a speed bump, not a wall (it resets with the function instance).
const hits = new Map();
function limited(ip, bucket, max) {
  const k = bucket + ':' + ip, now = Date.now();
  const a = (hits.get(k) || []).filter(t => now - t < 60000);
  if (a.length >= max) { hits.set(k, a); return true; }
  a.push(now); hits.set(k, a);
  if (hits.size > 5000) hits.clear();
  return false;
}

const str = (v, max) => typeof v === 'string' ? v.replace(/[\x00-\x1F\x7F<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
const personOk = v => typeof v === 'string' && /^[a-z]{2,12}$/.test(v);
const emailOk = v => typeof v === 'string' && v.length <= 120 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(v);
// What the gift page may see of an order: everything but the email address.
const pub = o => { if (!o) return null; const { email, pay, ...rest } = o; return { ...rest, hasEmail: !!email, payMethod: (pay && pay.method) || '' }; };
// How to send a cash gift: a method and, for the apps, the phone number, email or username to send to.
// Anything that looks like a card or account number is refused, so it is never stored.
const PAY_METHODS = new Set(['apple', 'venmo', 'zelle', 'inperson']);
export function cleanPay(p) {
  if (p == null) return null;
  if (typeof p !== 'object' || !PAY_METHODS.has(p.method)) return 'Tap how you want your cash sent.';
  const handle = p.method === 'inperson' ? '' : str(p.handle, 60);
  if (p.method !== 'inperson' && !handle) return 'Type where to send it, or pick "Hand it to me".';
  if (handle.replace(/\D/g, '').length >= 12) return 'That looks like a card or account number. Do not type that here. We only need a phone number, email or username.';
  return { method: p.method, handle };
}

function keyOk(key) {
  if (typeof key !== 'string' || key.length > 40) return false;
  const got = createHash('sha256').update(key.toUpperCase().replace(/[^A-Z0-9]/g, '')).digest();
  return timingSafeEqual(got, Buffer.from(LIST_KEY_SHA256, 'hex'));
}

// Turn whatever the page sent into a clean list of items. Returns a string (the problem) if it is not usable.
export function cleanItems(items) {
  if (!Array.isArray(items) || !items.length) return 'Pick at least one thing.';
  if (items.length > 8) return 'That is too many things.';
  const seen = new Set(), out = [];
  let total = 0;
  for (const it of items) {
    const id = it && typeof it.id === 'string' && /^[a-z][a-z0-9-]{1,23}$/.test(it.id) ? it.id : '';
    const name = str(it && it.name, 60), amount = it && it.amount;
    if (!id || !name || seen.has(id)) return 'That order did not look right. Reload the page and try again.';
    if (!Number.isInteger(amount) || amount < STEP || amount > BUDGET || amount % STEP) return 'That amount did not look right.';
    seen.add(id); total += amount; out.push({ id, name, amount });
  }
  if (total > BUDGET) return 'That is over the $' + BUDGET + ' budget.';
  return { items: out, total };
}

export async function handle(method, origin, host, text, store, ip) {
  if (method === 'GET') {
    await store.setJSON('_health', { t: Date.now() });
    return json({ ok: true, storage: !!(await store.get('_health', { type: 'json' })) });
  }
  if (method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (origin) { let h = ''; try { h = new URL(origin).host; } catch {} if (h !== host) return json({ error: 'Wrong origin' }, 403); }
  if (limited(ip, 'all', 60)) return json({ error: 'Too many requests. Slow down!' }, 429);
  if (text.length > MAX_BODY) return json({ error: 'That is too big.' }, 413);
  let body; try { body = JSON.parse(text); } catch { return json({ error: 'Invalid JSON' }, 400); }
  if (!body || typeof body !== 'object') return json({ error: 'Invalid JSON' }, 400);
  const { action } = body;

  if (action === 'list' || action === 'bought' || action === 'unlink') {
    if (!keyOk(body.key)) {
      if (limited(ip, 'badkey', 8)) return json({ error: 'Too many tries. Wait a minute.' }, 429);
      return json({ error: 'That list link is not right.' }, 403);
    }
    if (action === 'list') {
      const { blobs } = await store.list({ prefix: 'order/' });
      const orders = [];
      for (const b of blobs.slice(0, MAX_PEOPLE)) { const o = await store.get(b.key, { type: 'json' }); if (o) orders.push(o); }
      return json({ orders });
    }
    if (!personOk(body.person)) return json({ error: 'Who?' }, 400);
    const order = await store.get('order/' + body.person, { type: 'json' });
    if (!order) return json({ error: 'No order from them yet.' }, 404);
    if (action === 'unlink') {
      await store.delete('link/' + body.person);
      order.verified = false; order.linkedAt = 0;
      await store.setJSON('order/' + body.person, order);
      return json({ order });
    }
    order.bought = !!body.bought; order.boughtAt = order.bought ? Date.now() : 0;
    await store.setJSON('order/' + body.person, order);
    return json({ order });
  }

  if (action === 'status') {
    const { blobs } = await store.list({ prefix: 'order/' });
    const done = [];
    for (const b of blobs.slice(0, MAX_PEOPLE)) { const o = await store.get(b.key, { type: 'json' }); if (o) done.push({ person: o.person, bought: !!o.bought, confirmed: !!o.confirmed, verified: !!o.verified }); }
    return json({ done });
  }

  if (!personOk(body.person)) return json({ error: 'Pick your name again.' }, 400);
  const name = 'order/' + body.person;
  const old = await store.get(name, { type: 'json' });

  // A private link code, when sent, must be right. With it the person sees and changes their own saved details.
  const hasToken = typeof body.token === 'string' && body.token !== '';
  if (hasToken && !(await linkOk(body.person, body.token, store))) {
    if (limited(ip, 'badlink', 8)) return json({ error: 'Too many tries. Wait a minute.' }, 429);
    return json({ error: 'That private link is not right. Ask Nick to send it again.', badLink: true }, 403);
  }
  const mine = o => hasToken ? (o ? { ...o, hasEmail: !!o.email, payMethod: (o.pay && o.pay.method) || '' } : null) : pub(o);

  if (action === 'mine') return json({ order: mine(old), linked: hasToken });

  // Make this person's own private link. Only once per order, and only while nobody has one for it yet.
  if (action === 'claim') {
    if (limited(ip, 'claim', 6)) return json({ error: 'Too many tries. Wait a minute.' }, 429);
    if (!old) return json({ error: 'Send your order first.' }, 400);
    if (old.verified || (await store.get('link/' + body.person, { type: 'json' }))) return json({ error: 'There is already a private link for this order. If you lost it, ask Nick for help.', order: pub(old) }, 409);
    const token = rand(16);
    await store.setJSON('link/' + body.person, { hash: sha(token).toString('hex'), at: Date.now() });
    old.verified = true; old.linkedAt = Date.now();
    await store.setJSON(name, old);
    return json({ token, order: { ...old, hasEmail: !!old.email, payMethod: (old.pay && old.pay.method) || '' } });
  }

  if (action === 'order') {
    if (limited(ip, 'order', 12)) return json({ error: 'Too many orders. Wait a minute.' }, 429);
    if (old && old.bought) return json({ error: 'Your gift is already on its way, so the order is locked. Ask Nick if you need a change.', order: mine(old) }, 409);
    if (old && old.verified && !hasToken) return json({ error: 'This order was made from a private link, so only that link can change it. Open your private link.', order: pub(old) }, 409);
    const clean = cleanItems(body.items);
    if (typeof clean === 'string') return json({ error: clean }, 400);
    if (!old) { const { blobs } = await store.list({ prefix: 'order/' }); if (blobs.length >= MAX_PEOPLE) return json({ error: 'The order book is full.' }, 429); }
    const typed = typeof body.email === 'string' ? body.email.trim() : '';
    if (typed && !emailOk(typed)) return json({ error: 'That email address does not look right. Check it for a typo.' }, 400);
    const pay = cleanPay(body.pay);
    if (typeof pay === 'string') return json({ error: pay }, 400);
    const order = { person: body.person, name: str(body.name, 24) || body.person, items: clean.items, total: clean.total, note: str(body.note, 240), email: typed || (old && old.email) || '', pay, verified: hasToken, confirmed: body.confirmed === true, at: Date.now(), bought: false, boughtAt: 0 };
    await store.setJSON(name, order);
    return json({ order: mine(order) });
  }
  return json({ error: 'Unknown action' }, 400);
}

export default async (req, context) => {
  const url = new URL(req.url), origin = req.headers.get('origin') || '', ip = (context && context.ip) || 'unknown';
  const text = req.method === 'POST' ? await req.text() : '';
  try {
    return await handle(req.method, origin, url.host, text, getStore({ name: STORE, consistency: 'strong' }), ip);
  } catch (e) {
    if (e && e.name === 'BlobsConsistencyError') {
      try { return await handle(req.method, origin, url.host, text, getStore(STORE), ip); }
      catch (e2) { console.error('gifts', e2); return json({ error: 'Server error' }, 500); }
    }
    console.error('gifts', e);
    return json({ error: 'Server error' }, 500);
  }
};
