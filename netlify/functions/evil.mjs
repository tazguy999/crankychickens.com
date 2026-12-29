// ─────────────────────────────────────────────────────────────
//  evil.mjs  —  Netlify function (v1)
//  Am I Evil?  A person names an AI tool, a website or an app's page. The chickens write down what they
//  observe and hand it back. They never say whether it is evil. There is no score and no verdict anywhere
//  in this file, on purpose: the report is a list of things anyone can check by hand.
//
//  What is observed, from one plain request per page and no JavaScript:
//    • the front door: outside hosts the page asks a browser to load from, and what the known ones are for
//    • cookies the server sets on that first request, before anybody has agreed to anything
//    • the paperwork: the privacy policy and the terms, found by following the page's own links
//      (how long they are, and the sentences in them that use a short list of words: sell, train,
//      partners, retain, delete, arbitration, class action, change, licence, location and so on)
//  Every sentence shown is quoted from the page it came from. A word list cannot tell "we sell" from
//  "we never sell", so the sentence is shown whole and the reader decides.
//
//  Nothing is stored and no AI model is called. The findings come from plain rules.
//
//  POST /.netlify/functions/evil   {url}  → report (see observe())
//  GET  /.netlify/functions/evil          → {ok:true}
//
//  Safety is the Candling's: http/https on the default ports only; every hop of every redirect is resolved
//  and refused if it points at a private or local address; replies are capped in size and time; the bot
//  names itself honestly and stops if robots.txt asks it to stay out.
// ─────────────────────────────────────────────────────────────
import { lookup } from 'node:dns/promises';
import { safeUrl, parseRobots, robotsVerdict, readPage } from './candle.mjs';

const UA = 'CrankyChickensObserver/1.0 (+https://hatch.crankychickens.com/consultancy/am-i-evil/; one page check asked for by a person)';
const UA_TOKEN = 'CrankyChickensObserver';
const MAX_BYTES = 1500000;
const DEADLINE_MS = 9000;
const READING_WPM = 238;   // an ordinary adult reading speed for non-fiction
const ALLOWED_ORIGINS = new Set(['https://hatch.crankychickens.com', 'https://crankychickens.com', 'https://www.crankychickens.com']);

const json = (o, status = 200, origin = '') => new Response(JSON.stringify(o), {
  status,
  headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'no-store',
    ...(ALLOWED_ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {}),
  },
});

// In-memory rate limit: a speed bump, not a wall (it resets with the function instance).
const hits = new Map();
function limited(ip, max) {
  const now = Date.now();
  const a = (hits.get(ip) || []).filter(t => now - t < 60000);
  if (a.length >= max) { hits.set(ip, a); return true; }
  a.push(now); hits.set(ip, a);
  if (hits.size > 5000) hits.clear();
  return false;
}

// ── Fetching ─────────────────────────────────────────────────
function setCookies(headers) {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const one = headers.get('set-cookie');
  return one ? one.split(/,(?=\s*[^;,=\s]+=)/) : [];
}

// One address, no browser. Redirects are followed by hand so every hop is checked, and the cookies
// each hop sets are kept, because a browser would keep them too.
async function fetchDoor(start, ms, deps) {
  let url = start;
  const cookies = [];
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), Math.max(1, ms));
  try {
    for (let hop = 0; hop < 5; hop++) {
      const chk = await safeUrl(url, deps);
      if (!chk.ok) return { url, error: chk.why, cookies };
      const res = await deps.fetch(url, { redirect: 'manual', signal: ctl.signal, headers: { 'User-Agent': UA, 'Accept': 'text/html,text/plain;q=0.9,*/*;q=0.5', 'Accept-Language': 'en' } });
      for (const raw of setCookies(res.headers)) cookies.push({ raw, from: new URL(url).hostname });
      const loc = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && loc) { url = new URL(loc, url).href; continue; }
      const contentType = res.headers.get('content-type') || '';
      let text = '', bytes = 0, truncated = false;
      if (res.body && (!contentType || /text|html|xml|json/i.test(contentType))) {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.length;
          text += dec.decode(value, { stream: true });
          if (bytes >= MAX_BYTES) { truncated = true; try { await reader.cancel(); } catch { /* already closed */ } break; }
        }
      }
      return { url, status: res.status, contentType, text, bytes, truncated, cookies };
    }
    return { url, error: 'Too many redirects.', cookies };
  } catch (e) {
    return { url, error: e && e.name === 'AbortError' ? 'The site took too long to answer.' : 'The site could not be reached.', cookies };
  } finally { clearTimeout(timer); }
}

// ── Whose host is that ───────────────────────────────────────
const TWO_PART = /^(co|com|org|net|gov|ac|edu)$/;
// The part of a host name that says whose it is: example.com for www.example.com, bbc.co.uk for www.bbc.co.uk.
export function siteOf(host) {
  const p = String(host).toLowerCase().replace(/\.$/, '').split('.');
  if (p.length <= 2) return p.join('.');
  return p.slice(p[p.length - 1].length === 2 && TWO_PART.test(p[p.length - 2]) ? -3 : -2).join('.');
}

// What the known outside hosts are for, in plain words. Each line is what the maker says the thing does.
// `kind` only sorts them on the page. It is a description, not a mark against anybody.
const K = (kind, name, does, ...s) => ({ kind, name, does, s });
export const KNOWN = [
  K('recording', 'Hotjar', 'Can record taps, scrolling and mouse movement so the visit can be replayed.', 'hotjar.com', 'hotjar.io'),
  K('recording', 'FullStory', 'Can record the visit so it can be replayed.', 'fullstory.com'),
  K('recording', 'Microsoft Clarity', 'Can record the visit so it can be replayed, and draws heat maps.', 'clarity.ms'),
  K('recording', 'LogRocket', 'Can record the visit so it can be replayed.', 'logrocket.com', 'lr-ingest.io', 'lgrckt-in.com', 'logrocket.io'),
  K('recording', 'Mouseflow', 'Can record the visit so it can be replayed.', 'mouseflow.com'),
  K('recording', 'Smartlook', 'Can record the visit so it can be replayed.', 'smartlook.com'),
  K('recording', 'Fingerprint', 'Recognises a device again without using cookies.', 'fpjs.io', 'fpjscdn.net', 'fingerprint.com'),
  K('ads', 'Google Ads', 'Advertising. Tells Google you were here so adverts can be aimed or measured.', 'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com'),
  K('ads', 'Meta (Facebook)', 'Tells Meta you were here. Used to aim adverts on Facebook and Instagram, and for like and share buttons.', 'connect.facebook.net', 'facebook.com', 'facebook.net'),
  K('ads', 'TikTok Pixel', 'Advertising. Tells TikTok you were here.', 'analytics.tiktok.com', 'tiktok.com'),
  K('ads', 'LinkedIn Insight Tag', 'Advertising. Tells LinkedIn you were here.', 'licdn.com', 'ads.linkedin.com'),
  K('ads', 'X (Twitter) pixel', 'Advertising. Tells X you were here.', 'ads-twitter.com', 'analytics.twitter.com', 't.co'),
  K('ads', 'Snap Pixel', 'Advertising. Tells Snapchat you were here.', 'sc-static.net', 'snapchat.com'),
  K('ads', 'Pinterest Tag', 'Advertising. Tells Pinterest you were here.', 'ct.pinterest.com', 'pinimg.com'),
  K('ads', 'Reddit Pixel', 'Advertising. Tells Reddit you were here.', 'redditstatic.com'),
  K('ads', 'Microsoft Advertising', 'Advertising. Tells Microsoft you were here.', 'bat.bing.com'),
  K('ads', 'Criteo', 'Advertising that follows a product you looked at.', 'criteo.com', 'criteo.net'),
  K('ads', 'Taboola', 'The "you may also like" advert boxes.', 'taboola.com'),
  K('ads', 'Outbrain', 'The "you may also like" advert boxes.', 'outbrain.com'),
  K('ads', 'AdRoll', 'Advertising that follows you to other sites.', 'adroll.com'),
  K('ads', 'Amazon Ads', 'Advertising.', 'amazon-adsystem.com'),
  K('tags', 'Google Tag Manager', 'A container that loads other tools. What is inside it does not show without a browser.', 'googletagmanager.com'),
  K('tags', 'Segment', 'Collects what you do and passes it on to whichever other tools the site has plugged in.', 'segment.com', 'segment.io'),
  K('tags', 'Tealium', 'A container that loads other tools.', 'tiqcdn.com', 'tealiumiq.com'),
  K('counting', 'Google Analytics', 'Counts visitors and what they do.', 'google-analytics.com', 'analytics.google.com'),
  K('counting', 'Mixpanel', 'Counts what visitors do, step by step.', 'mixpanel.com', 'mxpnl.com'),
  K('counting', 'Amplitude', 'Counts what visitors do, step by step.', 'amplitude.com'),
  K('counting', 'Heap', 'Counts what visitors do, step by step.', 'heapanalytics.com', 'heap.io'),
  K('counting', 'PostHog', 'Counts what visitors do. Can also record visits if switched on.', 'posthog.com'),
  K('counting', 'Plausible', 'Counts visits. Says it uses no cookies.', 'plausible.io'),
  K('counting', 'Fathom', 'Counts visits. Says it uses no cookies.', 'usefathom.com'),
  K('counting', 'Cloudflare Web Analytics', 'Counts visits.', 'cloudflareinsights.com'),
  K('counting', 'Quantcast', 'Measures the audience, for advertisers.', 'quantserve.com', 'quantcast.com'),
  K('counting', 'Comscore', 'Measures the audience, for advertisers.', 'scorecardresearch.com'),
  K('counting', 'Optimizely', 'Shows different visitors different versions of the page, and counts which does better.', 'optimizely.com'),
  K('counting', 'VWO', 'Shows different visitors different versions of the page, and counts which does better.', 'visualwebsiteoptimizer.com'),
  K('marketing', 'HubSpot', 'Marketing. Tracks visits and ties them to a contact record once you fill in a form.', 'hs-scripts.com', 'hubspot.com', 'hs-analytics.net', 'hsforms.net', 'hsforms.com', 'hs-banner.com', 'hscollectedforms.net', 'usemessages.com'),
  K('marketing', 'Klaviyo', 'Email marketing. Notes what you looked at.', 'klaviyo.com'),
  K('marketing', 'Marketo', 'Marketing. Tracks visits for the sales team.', 'marketo.net', 'marketo.com', 'mktoresp.com'),
  K('marketing', 'OneSignal', 'Asks to send you notifications.', 'onesignal.com'),
  K('marketing', 'Branch', 'Works out which link or advert brought you here.', 'branch.io'),
  K('chat', 'Intercom', 'The chat bubble. Knows which pages you looked at.', 'intercom.io', 'intercomcdn.com'),
  K('chat', 'Drift', 'The chat bubble.', 'drift.com', 'driftt.com'),
  K('chat', 'Zendesk', 'The help or chat box.', 'zdassets.com', 'zendesk.com', 'zopim.com'),
  K('chat', 'Crisp', 'The chat bubble.', 'crisp.chat'),
  K('chat', 'tawk.to', 'The chat bubble.', 'tawk.to'),
  K('money', 'Stripe', 'Takes card payments, and watches for fraud while it is on the page.', 'js.stripe.com', 'stripe.com', 'stripe.network'),
  K('money', 'PayPal', 'Takes payments.', 'paypal.com', 'paypalobjects.com'),
  K('login', 'Sign in with Google', 'The "Continue with Google" button.', 'accounts.google.com'),
  K('login', 'Auth0', 'Runs the sign-in.', 'auth0.com'),
  K('consent', 'OneTrust', 'The cookie banner. Its job is to ask before other things load.', 'cookielaw.org', 'onetrust.com'),
  K('consent', 'Cookiebot', 'The cookie banner. Its job is to ask before other things load.', 'cookiebot.com'),
  K('consent', 'TrustArc', 'The cookie banner. Its job is to ask before other things load.', 'trustarc.com'),
  K('consent', 'Osano', 'The cookie banner. Its job is to ask before other things load.', 'osano.com'),
  K('consent', 'Usercentrics', 'The cookie banner. Its job is to ask before other things load.', 'usercentrics.eu'),
  K('consent', 'iubenda', 'The cookie banner, and often the policy text too.', 'iubenda.com'),
  K('consent', 'Termly', 'The cookie banner, and often the policy text too.', 'termly.io'),
  K('consent', 'CookieYes', 'The cookie banner. Its job is to ask before other things load.', 'cookieyes.com'),
  K('robot', 'reCAPTCHA', 'Checks that you are not a robot. Google does the checking.', 'recaptcha.net'),
  K('robot', 'hCaptcha', 'Checks that you are not a robot.', 'hcaptcha.com'),
  K('robot', 'Cloudflare Turnstile', 'Checks that you are not a robot.', 'challenges.cloudflare.com'),
  K('video', 'YouTube', 'Plays a video. YouTube sees that it was loaded.', 'youtube.com', 'youtube-nocookie.com', 'ytimg.com'),
  K('video', 'Vimeo', 'Plays a video.', 'vimeo.com', 'vimeocdn.com'),
  K('plumbing', 'Google Fonts', 'Serves the lettering. Google sees the request.', 'fonts.googleapis.com', 'fonts.gstatic.com'),
  K('plumbing', 'Adobe Fonts', 'Serves the lettering. Adobe sees the request.', 'typekit.net'),
  K('plumbing', 'Sentry', 'Reports errors on the page back to the developers.', 'sentry.io', 'sentry-cdn.com'),
  K('plumbing', 'New Relic', 'Tells the developers how fast the page was.', 'nr-data.net', 'newrelic.com'),
  K('plumbing', 'Datadog', 'Tells the developers how fast the page was. Can also record visits if switched on.', 'datadoghq-browser-agent.com', 'datadoghq.com'),
  K('plumbing', 'A public code library', 'Shared code many sites borrow from the same shelf.', 'cdnjs.cloudflare.com', 'jsdelivr.net', 'unpkg.com', 'ajax.googleapis.com', 'code.jquery.com'),
  K('plumbing', 'Google', 'Something from Google. The host name alone does not say what.', 'google.com', 'gstatic.com', 'googleapis.com'),
  K('plumbing', 'Cloudflare', 'Delivery plumbing.', 'cloudflare.com'),
];
const KIND_ORDER = ['recording', 'ads', 'tags', 'counting', 'marketing', 'chat', 'money', 'login', 'robot', 'consent', 'video', 'plumbing', 'unknown'];
const INLINE_KINDS = new Set(['recording', 'ads', 'tags', 'counting', 'marketing', 'consent']);   // and only by each tool's most telling host
const hostIs = (host, suffix) => host === suffix || host.endsWith('.' + suffix);
export const knownFor = host => KNOWN.find(k => k.s.some(s => hostIs(host, s))) || null;

const attr = (tag, name) => {
  const m = tag.match(new RegExp('\\s' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '').replace(/&amp;/gi, '&').trim() : '';
};

// Every outside host the page's own markup asks a browser to load from. A page can load more once its
// scripts run. This is the floor, not the ceiling.
export function outsideHosts(html, pageUrl) {
  const home = siteOf(new URL(pageUrl).hostname);
  const found = new Map();
  const note = (host, how) => {
    const e = found.get(host) || { host, how: [] };
    if (!e.how.includes(how)) e.how.push(how);
    found.set(host, e);
  };
  const clean = String(html || '').replace(/<!--[\s\S]*?-->/g, ' ');
  for (const m of clean.matchAll(/<(script|iframe|img|link)\b[^>]*>/gi)) {
    const tag = m[0], what = m[1].toLowerCase();
    let how = what === 'script' ? 'runs code' : what === 'iframe' ? 'a frame' : 'an image';
    if (what === 'link') {
      const rel = attr(tag, 'rel').toLowerCase();
      if (/stylesheet/.test(rel)) how = 'a stylesheet';
      else if (/preconnect|dns-prefetch|preload|modulepreload/.test(rel)) how = 'a warm-up connection';
      else continue;
    }
    const raw = attr(tag, what === 'link' ? 'href' : 'src');
    if (!raw || /^data:/i.test(raw)) continue;
    let u; try { u = new URL(raw, pageUrl); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    const host = u.hostname.toLowerCase();
    if (siteOf(host) !== home) note(host, how);
  }
  // Tools are often switched on by a few lines written into the page, which name the host they call.
  let inline = '';
  for (const m of clean.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\ssrc\s*=/i.test(m[1]) && !/ld\+json/i.test(m[1])) inline += m[2] + '\n';
  }
  const seen = new Set([...found.keys()].map(h => knownFor(h)).filter(Boolean));
  for (const k of KNOWN) {
    if (seen.has(k) || !INLINE_KINDS.has(k.kind)) continue;
    const s = k.s.slice(0, 1).find(x => siteOf(x) !== home && new RegExp('(^|[^a-z0-9-])' + x.replace(/\./g, '\\.') + '(?![a-z0-9-])', 'i').test(inline));
    if (s) note(s, 'named in a script on the page');
  }
  return [...found.values()].map(e => {
    const k = knownFor(e.host);
    return { host: e.host, how: e.how, kind: k ? k.kind : 'unknown', name: k ? k.name : '', does: k ? k.does : '' };
  }).sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.host.localeCompare(b.host)).slice(0, 60);
}

// ── Cookies ──────────────────────────────────────────────────
// Only the name and the labels on the jar are reported. What is inside the cookie is not read or kept.
export function readCookie(raw, from, now = Date.now()) {
  const parts = String(raw).split(';').map(s => s.trim());
  const eq = parts[0].indexOf('=');
  const name = (eq > 0 ? parts[0].slice(0, eq) : parts[0]).slice(0, 60);
  if (!name) return null;
  const c = { name, from, days: null, session: true, secure: false, httpOnly: false, sameSite: '', domain: '' };
  let maxAge = null, expires = null;
  for (const p of parts.slice(1)) {
    const i = p.indexOf('='), k = (i < 0 ? p : p.slice(0, i)).toLowerCase(), v = i < 0 ? '' : p.slice(i + 1).trim();
    if (k === 'max-age' && /^-?\d+$/.test(v)) maxAge = Number(v);
    else if (k === 'expires') { const t = Date.parse(v); if (Number.isFinite(t)) expires = t; }
    else if (k === 'secure') c.secure = true;
    else if (k === 'httponly') c.httpOnly = true;
    else if (k === 'samesite') c.sameSite = v.toLowerCase().slice(0, 10);
    else if (k === 'domain') c.domain = v.replace(/^\./, '').toLowerCase().slice(0, 100);
  }
  const secs = maxAge != null ? maxAge : expires != null ? (expires - now) / 1000 : null;
  if (secs != null) {
    if (secs <= 0) return null;          // a cookie being thrown away, not set
    c.session = false;
    c.days = Math.round(secs / 864) / 100;
  }
  return c;
}

// ── The paperwork ────────────────────────────────────────────
const PAPER = {
  privacy: { text: /privacy|data (policy|protection)|your (data|information) rights/i, path: /privac|data-?(policy|protection)/i, best: /^(privacy|privacy (policy|notice|statement|center|centre)|your privacy)$/i, guess: '/privacy', label: 'Privacy policy' },
  terms: { text: /\bterms\b|conditions of use|user agreement|\beula\b|terms of (service|use)/i, path: /\/(terms|tos|legal\/terms|conditions|user-?agreement|eula)\b|terms-?(of|and)/i, best: /^(terms|terms (of|&|and) (service|use|conditions)|terms of service|terms of use|user agreement)$/i, guess: '/terms', label: 'Terms' },
};
const STORE = /^(apps\.apple\.com|play\.google\.com|chromewebstore\.google\.com|chrome\.google\.com|addons\.mozilla\.org|apps\.microsoft\.com)$/i;

// The page's own link to its privacy policy or terms. The best-labelled link wins; on an app store page,
// the app maker's link wins over the store's own.
export function pickPaper(kind, links, pageUrl) {
  const P = PAPER[kind], page = new URL(pageUrl), store = STORE.test(page.hostname);
  let best = null;
  for (const l of links) {
    let u; try { u = new URL(l.href); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || /\.(pdf|docx?)($|\?)/i.test(u.pathname)) continue;
    const t = (l.text || '').trim();
    const byText = P.text.test(t) && t.length <= 60, byPath = P.path.test(u.pathname);
    if (!byText && !byPath) continue;
    if (kind === 'privacy' && /cookie|choices|do not sell|settings|preferences/i.test(t) && !/privacy policy/i.test(t)) continue;
    let score = (P.best.test(t) ? 4 : byText ? 2 : 0) + (byPath ? 2 : 0);
    if (store) score += siteOf(u.hostname) !== siteOf(page.hostname) ? 5 : -3;
    u.hash = '';
    if (u.href === page.href) continue;
    if (!best || score > best.score) best = { href: u.href, score };
  }
  return best ? best.href : null;
}

const NOT = /\b(do(es)? not|don['\u2019]t|doesn['\u2019]t|never|will not|won['\u2019]t|not)\b[^.]{0,50}\b(sell|sold|train|use)\b/i;
// The words looked for, and nothing more. `label` and `aside` are shown beside the quotes.
export const WORDS = [
  { id: 'sell', label: 'The word \u201csell\u201d, near your information', notable: true,
    aside: 'Sometimes this sentence is \u201cwe do not sell\u201d. Sometimes it is not. The chickens cannot parse a double negative, so here is the sentence.',
    re: /\b(sell|sells|selling|sold|sale of)\b[^.]{0,90}\b(personal|data|information)\b|\b(personal|data|information)\b[^.]{0,60}\b(sell|sells|selling|sold|sale)\b/gi },
  { id: 'train', label: 'Your content and the training of models', notable: true,
    aside: 'On an AI tool this is the sentence that says whether you are the customer or the feed. Chickens have strong feelings about feed and are keeping them to themselves.',
    re: /\b([Tt]rain(ing|s|ed)?|[Ff]ine-tun\w+|[Ii]mprov\w+|[Dd]evelop\w*)\b[^.]{0,110}\b([Mm]odels?|[Mm]achine [Ll]earning|[Aa]rtificial [Ii]ntelligence|AI|[Aa]lgorithms?)\b/g },
  { id: 'partners', label: 'Who else gets a copy', notable: true,
    aside: 'A hen shares with the flock. This is the paragraph that says how big the flock is.',
    re: /\b(advertising|marketing|business|analytics) partners?\b|\bthird[- ]party advertis\w+|\bdata brokers?\b|\b(share|shares|shared|disclose|discloses|disclosed)\b[^.]{0,70}\b(affiliates|third parties|partners|advertisers)\b/gi },
  { id: 'sensitive', label: 'The close-up things: location, face, voice, contacts', notable: true,
    aside: 'Mentioned is not the same as collected. \u201cWe do not collect biometric data\u201d also contains the word biometric. Read the sentence.',
    re: /\bprecise (geo)?location\b|\bbiometric\w*\b|\bvoice ?prints?\b|\bfac(e|ial) (geometry|recognition|data|scan)\b|\baddress book\b|\byour contacts\b|\bkeystrokes?\b|\bclipboard\b/gi },
  { id: 'retain', label: 'How long they keep it',
    aside: '\u201cAs long as necessary\u201d is a length of time in the same way that \u201csoon\u201d is. A number of days is also possible, and some policies give one.',
    re: /\bretain(s|ed|ing)?\b|\bretention\b|\bas long as (is |it is )?(necessary|needed|required)\b/gi },
  { id: 'delete', label: 'Whether you can make them forget',
    aside: 'If nothing shows here, the pages we read did not use these words. It may still be possible. Ask them.',
    re: /\b(delet(e|ed|ion|ing)|eras(e|ed|ure))\b[^.]{0,70}\b(account|data|information)\b|\bright to (be forgotten|erasure|deletion|delete)\b/gi },
  { id: 'optout', label: 'Ways out that they name',
    aside: 'Each \u201copt out\u201d is a door. Some doors are a button. Some are a postal address.',
    re: /\bopt(ing|ed|s)?[- ]out\b|\bunsubscribe\b|\bwithdraw (your )?consent\b/gi },
  { id: 'arbitration', label: 'Arbitration', notable: true,
    aside: 'This means a disagreement goes to a private referee instead of a court. There is often a window to say no in writing. Chickens settle disputes faster, and worse.',
    re: /\barbitrat(ion|e|or|ors|ed)\b/gi },
  { id: 'class', label: 'Class actions', notable: true,
    aside: 'Usually found next to the arbitration paragraph. It says that if you come, you come alone.',
    re: /\bclass[- ]action\b|\bclass[- ]wide\b|\b(class|representative) (action|proceeding|basis)\b/gi },
  { id: 'change', label: 'Whether the paperwork can change',
    aside: 'Nearly every policy says it can. What varies is whether they tell you first.',
    re: /\b(may|can|reserves? the right to)\b[^.]{0,50}\b(chang|modif|updat|amend|revis)\w*\b[^.]{0,70}\b(terms|policy|agreement|notice)\b/gi },
  { id: 'licence', label: 'What they may do with what you put in',
    aside: 'Some licence is needed just to show your own photo back to you. The adjectives say how much more than that.',
    re: /\b(perpetual|irrevocable|royalty[- ]free|sublicens\w+|worldwide)\b[^.]{0,160}\blicen[sc]e\b|\blicen[sc]e\b[^.]{0,160}\b(perpetual|irrevocable|royalty[- ]free|sublicens\w+|worldwide)\b/gi },
  { id: 'renew', label: 'Money that renews itself',
    aside: 'If it renews by itself, the same page usually says how to stop it. Find that sentence before you need it.',
    re: /\bauto(matic(ally)?)?[- ]?renew\w*\b|\brenews? automatically\b/gi },
  { id: 'liability', label: 'The most they say they owe you',
    aside: 'There is often a number in this sentence. We read it out and add nothing.',
    re: /\b(aggregate|total|maximum|entire) liability\b|\bliab\w+\b[^.]{0,140}\bshall not exceed\b|\bliab\w+\b[^.]{0,140}(\$|USD|\u00a3|\u20ac)\s?\d[\d,]*/gi },
  { id: 'kids', label: 'Children',
    aside: 'Says how old you have to be. Chicks were not consulted.',
    re: /\b(under|younger than|below)( the age of)? (13|16|18)\b|\bchildren\b[^.]{0,50}\b(13|16)\b|\bCOPPA\b/gi },
];

function sentenceAround(text, i, len) {
  let s = text.lastIndexOf('. ', i);
  const cutStart = s < 0 || i - s > 240;
  s = cutStart ? Math.max(0, i - 150) : s + 2;
  let e = text.indexOf('. ', i + len);
  const cutEnd = e < 0 || e - (i + len) > 260;
  e = cutEnd ? Math.min(text.length, i + len + 180) : e + 1;
  return (cutStart && s > 0 ? '\u2026' : '') + text.slice(s, e).trim() + (cutEnd && e < text.length ? '\u2026' : '');
}

// Which of the words each paper uses, with up to three sentences quoted and a count of the rest.
export function readWords(papers) {
  const noticed = [], absent = [];
  for (const w of WORDS) {
    const quotes = [], seen = new Set();
    let count = 0;
    for (const p of papers) {
      let fromThis = 0;
      for (const m of p.text.matchAll(w.re)) {
        const q = sentenceAround(p.text, m.index, m[0].length);
        const key = q.slice(0, 80);
        if (seen.has(key)) continue;
        seen.add(key); count++;
        if (fromThis < 2 && quotes.length < 3) {
          quotes.push({ text: q, kind: p.kind, page: p.url, hasNot: (w.id === 'sell' || w.id === 'train') && NOT.test(q) });
          fromThis++;
        }
      }
    }
    if (count) noticed.push({ id: w.id, label: w.label, aside: w.aside, notable: !!w.notable, count, quotes });
    else absent.push(w.label);
  }
  return { noticed, absent };
}

// ── The observation ──────────────────────────────────────────
export async function observe(input, deps = { fetch, lookup }) {
  const began = Date.now();
  const left = cap => Math.max(1, Math.min(cap, DEADLINE_MS - (Date.now() - began)));
  const first = await safeUrl(String(input || '').trim(), deps);
  if (!first.ok) return { ok: false, error: first.why };
  const start = first.url;
  start.hash = '';
  const report = {
    ok: true, checkedAt: new Date().toISOString(), asked: start.href, botName: UA_TOKEN, stoppedByRobots: false,
    verdict: null,   // always null. There is no code path that sets it.
    door: null, store: STORE.test(start.hostname), hosts: [], cookies: [], papers: [], noticed: [], absent: [],
    reproduce: "curl -sIL '" + start.href.replace(/'/g, '%27') + "'",
  };

  // robots.txt first, for every host we knock on, so the bot can stop if asked to.
  const robots = new Map();
  const robotsFor = (origin) => {
    if (!robots.has(origin)) robots.set(origin, fetchDoor(origin + '/robots.txt', left(1500), deps).then(r =>
      !r.error && r.status === 200 && !/<html/i.test(r.text.slice(0, 500)) ? parseRobots(r.text) : []));
    return robots.get(origin);
  };
  const allowed = async (href) => { const u = new URL(href); return robotsVerdict(await robotsFor(u.origin), UA_TOKEN, u.pathname + u.search).allowed; };
  if (!(await allowed(start.href))) { report.stoppedByRobots = true; return report; }

  // 1. The front door.
  const main = await fetchDoor(start.href, left(3500), deps);
  const now = Date.now();
  report.cookies = main.cookies.map(c => readCookie(c.raw, c.from, now)).filter(Boolean)
    .filter((c, i, a) => a.findIndex(x => x.name === c.name) === i).slice(0, 40);
  if (main.error || !main.text) {
    report.door = { url: main.url, status: main.status || null, error: main.error || (main.status >= 400 ? '' : 'The reply was not a readable page.'), words: 0 };
    return report;
  }
  const page = readPage(main.text, main.url);
  report.door = { url: main.url, status: main.status, error: '', title: page.title.slice(0, 200), words: page.words, bytes: main.bytes, truncated: main.truncated, scripts: page.scripts, thin: page.thin };
  if (main.status >= 400) return report;
  report.hosts = outsideHosts(main.text, main.url);

  // 2. The paperwork: follow the page's own links. If it has none, try the two usual addresses once.
  const origin = new URL(main.url).origin, mainPath = new URL(main.url).pathname;
  const texts = [];
  const want = [];
  for (const kind of ['privacy', 'terms']) {
    if (PAPER[kind].path.test(mainPath) || PAPER[kind].best.test(page.title.replace(/\s*[|\u2013\u2014-].*$/, '').trim())) {
      texts.push({ kind, url: main.url, text: page.text });
      report.papers.push({ kind, label: PAPER[kind].label, url: main.url, how: 'the page you gave us', status: main.status, words: page.words, minutes: Math.max(1, Math.round(page.words / READING_WPM)), note: '' });
      continue;
    }
    const linked = pickPaper(kind, page.links, main.url);
    want.push({ kind, href: linked || origin + PAPER[kind].guess, how: linked ? 'linked from the page' : 'not linked from the page, so we tried the usual address' });
  }
  await Promise.all(want.map(async (w) => {
    const entry = { kind: w.kind, label: PAPER[w.kind].label, url: w.href, how: w.how, status: null, words: 0, minutes: 0, note: '' };
    report.papers.push(entry);
    if (!(await allowed(w.href).catch(() => true))) { entry.note = 'Its robots.txt asks bots to stay out, so we did not read it.'; return; }
    const r = await fetchDoor(w.href, left(2800), deps);
    entry.url = r.url; entry.status = r.status || null;
    if (r.error) { entry.note = r.error; return; }
    if (r.status >= 400) { entry.note = 'The server answered ' + r.status + '.'; return; }
    const p = readPage(r.text, r.url);
    const guessed = !/^linked/.test(w.how);
    const mentions = (p.text.match(w.kind === 'privacy' ? /privacy/gi : /\bterms\b/gi) || []).length;
    if (p.words < 150 || (guessed && (new URL(r.url).pathname === '/' || mentions < 3))) {
      entry.note = guessed ? 'Nothing that reads like one was there.' : 'Almost no text came back without running scripts (' + p.words + ' words).';
      entry.words = guessed ? 0 : p.words;
      return;
    }
    entry.words = p.words; entry.minutes = Math.max(1, Math.round(p.words / READING_WPM));
    entry.title = p.title.slice(0, 200);
    texts.push({ kind: w.kind, url: r.url, text: p.text });
  }));
  report.papers.sort((a, b) => (a.kind === 'privacy' ? 0 : 1) - (b.kind === 'privacy' ? 0 : 1));

  // 3. The words.
  if (texts.length) {
    const read = readWords(texts);
    report.noticed = read.noticed; report.absent = read.absent;
  }
  return report;
}

export default async (req, context) => {
  const origin = req.headers.get('origin') || '';
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: ALLOWED_ORIGINS.has(origin) ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' } : {} });
  }
  if (req.method === 'GET') return json({ ok: true }, 200, origin);
  if (req.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405, origin);
  const ip = (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || 'unknown';
  if (limited(ip, 6)) return json({ ok: false, error: 'That is a lot of suspects. Try again in a minute.' }, 429, origin);
  let body;
  try { const raw = await req.text(); if (raw.length > 4000) throw new Error('too long'); body = JSON.parse(raw); }
  catch { return json({ ok: false, error: 'Send {"url": "https://..."}.' }, 400, origin); }
  let url = body && typeof body.url === 'string' ? body.url.trim().slice(0, 1000) : '';
  if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
  try {
    const report = await observe(url, { fetch, lookup });
    return json(report, report.ok ? 200 : 400, origin);
  } catch {
    return json({ ok: false, error: 'The observation failed on our side. That one is on the chickens.' }, 500, origin);
  }
};
