// Checks for the Small Coop quote rules. No network, no model calls.
// Run: node scripts/coop-quote-test.mjs
import { cleanRead, rulesRead, price, makeQuote, quoteRequest, PARTS, RATE, QUOTES_A_DAY, COMPARE, SUPPORT_HOURS_A_MONTH } from '../netlify/functions/lib/coop-quote.mjs';

let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; } else { fail++; console.log('  \u274c ' + name); } };
const fakeStore = () => { const m = new Map(); return { m, get: async k => (m.has(k) ? m.get(k) : null), set: async (k, v) => { m.set(k, v); } }; };
const deps = (extra = {}) => ({ store: extra.store || fakeStore(), now: () => Date.parse('2026-12-31T18:00:00Z'), key: 'k', ...extra });
const modelSays = (text, status = 200) => async () => ({ ok: status === 200, status, json: async () => ({ content: [{ type: 'text', text }] }) });
const NOTE = 'I run a dog grooming shop with 3 people. I want customers to get text reminders, pay online, and I spend 6 hours a week on the phone booking appointments.';

{ // reading
  const good = cleanRead(JSON.stringify({ summary: 'Booking and reminders for a grooming shop.', parts: [{ id: 'texts', qty: 1, quote: 'text reminders' }, { id: 'payments', qty: 1, quote: 'pay online' }, { id: 'calendar', qty: 1, quote: 'booking appointments' }], users: 3, hours_per_week: 6, ask: ['How many bookings a week?'] }), NOTE);
  ok('a clean read keeps its three parts', good && good.parts.length === 3);
  ok('users and hours are kept', good.users === 3 && good.hours === 6);
  ok('a code fence is tolerated', !!cleanRead('```json\n{"parts":[]}\n```', NOTE));
  ok('prose is refused', cleanRead('Sure, about $5,000!', NOTE) === null);
  ok('broken JSON is refused', cleanRead('{"parts":[', NOTE) === null);
  const lied = cleanRead(JSON.stringify({ parts: [{ id: 'sensitive', quote: 'patient health records' }, { id: 'texts', quote: 'text reminders' }] }), NOTE);
  ok('a part whose quote is not in the description is dropped', lied.parts.length === 1 && lied.parts[0].id === 'texts');
  const odd = cleanRead(JSON.stringify({ parts: [{ id: 'yacht', quote: 'text reminders' }, { id: 'base', quote: 'dog grooming shop' }, { id: 'texts', quote: 'text reminders' }, { id: 'texts', quote: 'pay online' }, { id: 'workflow', qty: 99, quote: 'dog grooming shop' }], users: 9000, hours_per_week: -4, ask: ['a', 'b', 'c', 'd'] }), NOTE);
  ok('unknown parts and always-parts are ignored', !odd.parts.some(p => p.id === 'yacht' || p.id === 'base'));
  ok('a part is counted once', odd.parts.filter(p => p.id === 'texts').length === 1);
  ok('workflow count is capped at six', odd.parts.find(p => p.id === 'workflow').qty === 6);
  ok('silly users and hours are dropped', odd.users === null && odd.hours === null);
  ok('at most three questions', odd.ask.length === 3);
  ok('a quote may not be half a word', cleanRead(JSON.stringify({ parts: [{ id: 'texts', quote: 'ext reminder' }] }), NOTE).parts.length === 0);
  ok('markup is stripped from the summary', !/[<>]/.test(cleanRead(JSON.stringify({ summary: '<img onerror=x> hello', parts: [] }), NOTE).summary));
  ok('the request turns thinking off and carries the note', quoteRequest(NOTE).thinking.type === 'disabled' && quoteRequest(NOTE).messages[0].content.includes('dog grooming'));
}
{ // keyword reader
  const r = rulesRead(NOTE);
  ok('keywords find texts, payments and calendar', ['texts', 'payments', 'calendar'].every(id => r.parts.some(p => p.id === id)));
  ok('keywords find users and hours', r.users === 3 && r.hours === 6);
  ok('nothing asked, nothing added', rulesRead('We sell handmade candles at a market stall on weekends.').parts.length === 0);
}
{ // pricing
  const bare = price({ summary: '', parts: [], users: null, hours: null, ask: [] }, 'rules');
  const base = PARTS.filter(p => p.always);
  ok('the smallest job is the always-parts', bare.hours.lo === base.reduce((n, p) => n + p.lo, 0) && bare.lines.length === base.length);
  ok('build price is hours times the rate', bare.build.lo === Math.round(bare.hours.lo * RATE / 100) * 100);
  ok('yearly fee is cash plus support hours', bare.yearly === Math.round(12 * (45 + SUPPORT_HOURS_A_MONTH * RATE) / 100) * 100);
  const big = price({ summary: '', parts: [{ id: 'workflow', qty: 3, quote: 'x' }, { id: 'sensitive', qty: 1, quote: 'y' }, { id: 'privacy', qty: 1, quote: 'z' }], users: 4, hours: null, ask: [] }, 'ai');
  ok('three workflows cost three times one', big.lines.find(l => l.id === 'workflow').lo === 9);
  ok('regulated data adds outside costs and monthly cash', big.outside && big.monthlyCash === 135);
  ok('the app comparison scales with users', big.compare.app.lo === 4 * COMPARE.app.lo * 12 && !big.compare.app.assumedUsers);
  ok('custom parts are listed as what an app may not cover', big.compare.app.missing.length === 2);
  ok('freelancer low end uses the same hours', big.compare.freelancer.lo === Math.round(big.hours.lo * COMPARE.freelancer.lo / 100) * 100);
  ok('what was not asked for is listed', bare.notIncluded.length === PARTS.filter(p => !p.always).length && big.notIncluded.length === bare.notIncluded.length - 3);
  ok('with no user count, one user is assumed and flagged', bare.compare.app.assumedUsers && bare.compare.app.users === 1);
}
{ // the whole thing
  const short = await makeQuote({ text: 'an app' }, deps());
  ok('a few words is not enough', short.status === 400);
  ok('a very long note is refused', (await makeQuote({ text: 'x'.repeat(5000) }, deps())).status === 400);
  const ai = await makeQuote({ text: NOTE }, deps({ fetch: modelSays(JSON.stringify({ summary: 'Booking.', parts: [{ id: 'texts', quote: 'text reminders' }], users: 3 })) }));
  ok('a model answer is priced by the rules', ai.ok && ai.by === 'ai' && ai.lines.some(l => l.id === 'texts') && ai.build.lo > 0);
  const sneaky = await makeQuote({ text: NOTE }, deps({ fetch: modelSays(JSON.stringify({ parts: [], build: { lo: 1, hi: 2 }, yearly: 5, rate: 1 })) }));
  const bare2 = price({ summary: '', parts: [], users: null, hours: null, ask: [] }, 'ai');
  ok('the model cannot set a price', sneaky.build.lo === bare2.build.lo && sneaky.yearly === bare2.yearly && sneaky.rate === RATE);
  const noKey = await makeQuote({ text: NOTE }, deps({ key: '' }));
  ok('no key falls back to keywords', noKey.ok && noKey.by === 'rules' && noKey.lines.some(l => l.id === 'payments'));
  ok('a failed model falls back to keywords', (await makeQuote({ text: NOTE }, deps({ fetch: modelSays('', 500) }))).by === 'rules');
  ok('nonsense from the model falls back to keywords', (await makeQuote({ text: NOTE }, deps({ fetch: modelSays('I think about five thousand dollars.') }))).by === 'rules');
  ok('a slow model falls back to keywords', (await makeQuote({ text: NOTE }, deps({ timeoutMs: 20, fetch: (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(new Error('aborted')))) }))).by === 'rules');
  const store = fakeStore(); store.m.set('count:quote:2026-12-31', String(QUOTES_A_DAY));
  let called = false;
  const capped = await makeQuote({ text: NOTE }, deps({ store, fetch: async () => { called = true; return {}; } }));
  ok('over the daily cap the model is not called', capped.by === 'rules' && !called);
  const s2 = fakeStore(); await makeQuote({ text: NOTE }, deps({ store: s2, fetch: modelSays('{"parts":[]}') }));
  ok('the description is not stored', [...s2.m.keys()].join() === 'count:quote:2026-12-31' && ![...s2.m.values()].some(v => String(v).includes('grooming')));
}
console.log('\nResults: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
