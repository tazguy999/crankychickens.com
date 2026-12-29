// Checks for netlify/functions/evil.mjs (Am I Evil?). No network: the fetch and the DNS lookup are stand-ins.
// Run: node scripts/evil-test.mjs
import assert from 'node:assert/strict';
import { observe, outsideHosts, readCookie, pickPaper, readWords, siteOf, knownFor, WORDS } from '../netlify/functions/evil.mjs';

let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('  ok  ' + name); };

const filler = n => Array.from({ length: n }, (_, i) => 'Clause ' + (i + 1) + ' of this privacy policy explains a further thing about the service and how it is run.').join(' ');
export const HOME = `<!doctype html><html><head><title>Wattlebot: the AI that finishes your corn</title>
<link rel="preconnect" href="https://fonts.gstatic.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hen">
<link rel="canonical" href="https://elsewhere.example/ignored"><link rel="stylesheet" href="/own.css">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-1"></script>
<script src="https://static.hotjar.com/c/hotjar-1.js"></script>
<script src="https://cdn.wattlebot.example/app.js"></script>
<script src="https://mystery-pixels.example/p.js"></script>
<!-- <script src="https://commented-out.example/x.js"></script> -->
<script>!function(f,b,e,v){f.fbq=1;t=b.createElement(e);t.src='https://connect.facebook.net/en_US/fbevents.js';}(window,document,'script');
var share = 'https://www.tiktok.com/share?u=';</script>
<script type="application/ld+json">{"@type":"Organization","sameAs":"https://clarity.ms/"}</script></head>
<body><h1>Wattlebot</h1><p>Ask it anything.</p><img src="https://www.facebook.com/tr?id=1&ev=PageView" height="1" width="1">
<img src="data:image/png;base64,AAAA"><iframe src="https://www.youtube.com/embed/abc"></iframe>
<footer><a href="/cookies">Cookie settings</a> <a href="/legal/privacy-policy">Privacy Policy</a> <a href="https://legal.wattlebot.example/terms">Terms of Service</a>
<a href="/blog/our-privacy-journey-a-very-long-story-about-how-we-think-about-privacy-in-general">Read about how we think about privacy and trust and all of that</a></footer></body></html>`;

export const PRIVACY = `<html><head><title>Privacy Policy | Wattlebot</title></head><body><h1>Privacy Policy</h1>
<p>We do not sell your personal information. We may use your content to train and improve our models unless you opt out in settings.</p>
<p>We share information with advertising partners and affiliates. We retain your data for as long as necessary to provide the service.</p>
<p>You may delete your account at any time. We do not collect biometric data. Our service is not directed to children under 13.</p>
<p>${filler(40)}</p></body></html>`;

export const TERMS = `<html><head><title>Terms of Service</title></head><body><h1>Terms</h1>
<p>Any dispute will be resolved by binding arbitration. You waive any right to take part in a class action.</p>
<p>We may modify these terms at any time. You grant us a worldwide, royalty-free, perpetual licence to use your content.</p>
<p>Your subscription will automatically renew until cancelled. Our total liability shall not exceed $100.</p>
<p>${filler(30).replace(/privacy policy/g, 'terms')}</p></body></html>`;

const SITE = {
  'https://wattlebot.example/robots.txt': { body: 'User-agent: *\nDisallow: /admin/\n', type: 'text/plain' },
  'https://wattlebot.example/': { status: 302, location: 'https://www.wattlebot.example/', cookies: ['hop=1; Max-Age=3600; Path=/'] },
  'https://www.wattlebot.example/robots.txt': { status: 404, body: '' },
  'https://www.wattlebot.example/': { body: HOME, cookies: ['_wb_id=abc123; Max-Age=63072000; Path=/; Secure; HttpOnly; SameSite=Lax', 'sess=zzz; Path=/', 'old=; Max-Age=0; Path=/', '_ga=GA1.1; Expires=Wed, 29 Dec 2027 17:00:00 GMT; Domain=.wattlebot.example'] },
  'https://www.wattlebot.example/legal/privacy-policy': { body: PRIVACY },
  'https://legal.wattlebot.example/robots.txt': { status: 404, body: '' },
  'https://legal.wattlebot.example/terms': { body: TERMS },
  'https://closed.example/robots.txt': { body: 'User-agent: *\nDisallow: /\n', type: 'text/plain' },
  'https://closed.example/': { body: HOME },
  'https://wall.example/robots.txt': { status: 404, body: '' },
  'https://wall.example/': { status: 403, body: '<html><body>Access denied</body></html>' },
  'https://moved.example/robots.txt': { status: 404, body: '' },
  'https://moved.example/': { status: 302, location: 'http://169.254.169.254/latest/meta-data/' },
  'https://bare.example/robots.txt': { status: 404, body: '' },
  'https://bare.example/': { body: '<html><head><title>Bare</title></head><body><p>Hello. No links here.</p></body></html>' },
  'https://bare.example/privacy': { body: '<html><head><title>Bare</title></head><body><p>Hello. No links here.</p></body></html>' },
  'https://bare.example/terms': { status: 404, body: 'nope' },
  'https://shy.example/robots.txt': { status: 404, body: '' },
  'https://shy.example/': { body: '<html><body><a href="https://papers.shy.example/privacy">Privacy</a></body></html>' },
  'https://papers.shy.example/robots.txt': { body: 'User-agent: CrankyChickensObserver\nDisallow: /\n', type: 'text/plain' },
  'https://papers.shy.example/privacy': { body: PRIVACY },
  'https://direct.example/robots.txt': { status: 404, body: '' },
  'https://direct.example/privacy': { body: PRIVACY },
  'https://direct.example/terms': { status: 404, body: '' },
};
export const asked = [];
export const deps = {
  lookup: async (host) => host.endsWith('.example') ? [{ address: '93.184.216.34' }] : (() => { throw new Error('no such host'); })(),
  fetch: async (url) => {
    asked.push(url);
    const r = SITE[url];
    if (!r) return new Response('missing', { status: 404 });
    const h = new Headers({ 'content-type': r.type || 'text/html' });
    if (r.location) h.set('location', r.location);
    for (const c of r.cookies || []) h.append('set-cookie', c);
    return new Response(r.status >= 300 && r.status < 400 ? null : (r.body ?? ''), { status: r.status || 200, headers: h });
  },
};

if (process.argv[1] && process.argv[1].endsWith('evil-test.mjs')) {
  console.log('am i evil checks');

  await t('bad addresses never reach the network', async () => {
    for (const u of ['file:///etc/passwd', 'http://localhost/', 'http://127.0.0.1/', 'http://[::1]/', 'https://user:pw@wattlebot.example/', 'https://wattlebot.example:8080/', 'not a url', '']) {
      const before = asked.length;
      const r = await observe(u, deps);
      assert.equal(r.ok, false, u);
      assert.equal(asked.length, before, 'fetched for ' + u);
    }
  });

  await t('a redirect to a private address is stopped', async () => {
    const r = await observe('https://moved.example/', deps);
    assert.ok(r.door.error);
    assert.ok(!asked.some(u => u.includes('169.254')));
  });

  await t('whose host: the owning part of a name', () => {
    assert.equal(siteOf('www.example.com'), 'example.com');
    assert.equal(siteOf('a.b.bbc.co.uk'), 'bbc.co.uk');
    assert.equal(siteOf('example.com'), 'example.com');
    assert.equal(knownFor('static.hotjar.com').name, 'Hotjar');
    assert.equal(knownFor('nothotjar.com'), null);
  });

  await t('outside hosts: found, named, and the page\'s own hosts left out', () => {
    const h = outsideHosts(HOME, 'https://www.wattlebot.example/');
    const by = Object.fromEntries(h.map(x => [x.host, x]));
    assert.deepEqual(by['www.googletagmanager.com'].how, ['runs code']);
    assert.equal(by['static.hotjar.com'].kind, 'recording');
    assert.equal(by['mystery-pixels.example'].kind, 'unknown');
    assert.equal(by['fonts.googleapis.com'].how[0], 'a stylesheet');
    assert.equal(by['fonts.gstatic.com'].how[0], 'a warm-up connection');
    assert.equal(by['www.youtube.com'].how[0], 'a frame');
    assert.equal(by['www.facebook.com'].how[0], 'an image');
    assert.ok(!by['cdn.wattlebot.example'], 'own subdomain listed');
    assert.ok(!by['commented-out.example'], 'a commented-out script was read');
    assert.ok(!by['elsewhere.example'], 'a canonical link is not a load');
    assert.ok(!h.some(x => /tiktok/.test(x.host)), 'a share link in a script was read as a tracker');
    assert.ok(!h.some(x => /clarity/.test(x.host)), 'structured data was read as a script');
    assert.ok(!by['connect.facebook.net'], 'Meta is already listed by its image, so not listed twice');
    assert.equal(h[0].kind, 'recording', 'sorted by kind');
  });

  await t('a tool switched on by an inline snippet is seen', () => {
    const h = outsideHosts(`<script>(function(h,o,t,j){h.hj=1;a=o.createElement('script');a.src='https://static.hotjar.com/c/hotjar-'+1+'.js';})(window,document);</script>`, 'https://x.example/');
    assert.equal(h.length, 1);
    assert.equal(h[0].name, 'Hotjar');
    assert.deepEqual(h[0].how, ['named in a script on the page']);
  });

  await t('cookies: name and lifetime only, thrown-away cookies skipped', () => {
    const now = Date.parse('2026-12-29T17:00:00Z');
    const a = readCookie('_wb_id=abc123; Max-Age=63072000; Path=/; Secure; HttpOnly; SameSite=Lax', 'x.example', now);
    assert.equal(a.name, '_wb_id'); assert.equal(a.days, 730); assert.equal(a.session, false);
    assert.equal(a.secure, true); assert.equal(a.httpOnly, true); assert.equal(a.sameSite, 'lax');
    assert.ok(!JSON.stringify(a).includes('abc123'), 'the value was kept');
    assert.equal(readCookie('sess=zzz; Path=/', 'x.example', now).session, true);
    assert.equal(readCookie('old=; Max-Age=0', 'x.example', now), null);
    assert.equal(readCookie('e=1; Expires=Wed, 29 Dec 2027 17:00:00 GMT', 'x.example', now).days, 365);
  });

  await t('the paperwork link: the best-labelled one wins', () => {
    const links = [
      { href: 'https://a.example/cookies', text: 'Cookie settings' },
      { href: 'https://a.example/blog/privacy-thoughts', text: 'Read about how we think about privacy and trust and all of that and more besides' },
      { href: 'https://a.example/legal/privacy-policy', text: 'Privacy Policy' },
      { href: 'https://a.example/privacy.pdf', text: 'Privacy Policy' },
      { href: 'https://a.example/tos', text: 'Terms' },
    ];
    assert.equal(pickPaper('privacy', links, 'https://a.example/'), 'https://a.example/legal/privacy-policy');
    assert.equal(pickPaper('terms', links, 'https://a.example/'), 'https://a.example/tos');
    assert.equal(pickPaper('terms', [], 'https://a.example/'), null);
  });

  await t('on a store page the app maker\'s policy wins over the store\'s', () => {
    const links = [
      { href: 'https://www.apple.com/legal/privacy/', text: 'Privacy Policy' },
      { href: 'https://wattlebot.example/privacy', text: 'Developer\u2019s Privacy Policy' },
    ];
    assert.equal(pickPaper('privacy', links, 'https://apps.apple.com/us/app/wattlebot/id1'), 'https://wattlebot.example/privacy');
  });

  await t('the words: quoted whole, counted, and the missing ones listed', () => {
    const r = readWords([{ kind: 'privacy', url: 'p', text: 'We do not sell your personal information. We sell data to nobody. Hens are nice.' }]);
    const sell = r.noticed.find(n => n.id === 'sell');
    assert.equal(sell.count, 2);
    assert.equal(sell.quotes[0].text, 'We do not sell your personal information.');
    assert.equal(sell.quotes[0].hasNot, true);
    assert.equal(sell.quotes[1].hasNot, false);
    assert.equal(r.noticed.length, 1);
    assert.equal(r.absent.length, WORDS.length - 1);
  });

  await t('"AI" must be the word, not the letters', () => {
    const none = readWords([{ kind: 'privacy', url: 'p', text: 'We improve the garden so the hens remain happy and well fed.' }]);
    assert.ok(!none.noticed.find(n => n.id === 'train'));
    const some = readWords([{ kind: 'privacy', url: 'p', text: 'We use your chats to improve our AI.' }]);
    assert.ok(some.noticed.find(n => n.id === 'train'));
  });

  await t('a full observation: door, hosts, cookies, both papers, every word', async () => {
    const r = await observe('https://wattlebot.example/', deps);
    assert.equal(r.ok, true);
    assert.equal(r.verdict, null);
    assert.equal(r.door.url, 'https://www.wattlebot.example/');
    assert.deepEqual(r.cookies.map(c => c.name), ['hop', '_wb_id', 'sess', '_ga']);
    assert.ok(r.hosts.length >= 6);
    assert.deepEqual(r.papers.map(p => [p.kind, p.url, p.how]), [
      ['privacy', 'https://www.wattlebot.example/legal/privacy-policy', 'linked from the page'],
      ['terms', 'https://legal.wattlebot.example/terms', 'linked from the page']]);
    assert.ok(r.papers.every(p => p.minutes >= 1 && p.words > 150));
    assert.deepEqual(r.noticed.map(n => n.id).sort(), WORDS.map(w => w.id).sort());
    assert.equal(r.absent.length, 0);
    assert.equal(r.noticed.find(n => n.id === 'liability').quotes[0].text, 'Our total liability shall not exceed $100.');
    assert.equal(r.noticed.find(n => n.id === 'arbitration').quotes[0].kind, 'terms');
    assert.ok(JSON.stringify(r).length < 60000);
  });

  await t('no report ever carries a verdict or a score', async () => {
    for (const u of ['https://wattlebot.example/', 'https://bare.example/', 'https://wall.example/', 'https://closed.example/']) {
      const r = await observe(u, deps);
      assert.equal(r.verdict, null, u);
      assert.ok(!/"(score|grade|rating|evil)"\s*:/i.test(JSON.stringify(r)), u);
    }
  });

  await t('robots.txt is obeyed at the door and at the paperwork', async () => {
    const before = asked.length;
    const closed = await observe('https://closed.example/', deps);
    assert.equal(closed.stoppedByRobots, true);
    assert.deepEqual(asked.slice(before), ['https://closed.example/robots.txt']);
    const shy = await observe('https://shy.example/', deps);
    assert.match(shy.papers[0].note, /robots\.txt/);
    assert.ok(!asked.includes('https://papers.shy.example/privacy'));
  });

  await t('a wall is reported as a wall', async () => {
    const r = await observe('https://wall.example/', deps);
    assert.equal(r.door.status, 403);
    assert.equal(r.hosts.length, 0);
    assert.equal(r.papers.length, 0);
  });

  await t('no links: the usual addresses are tried, and a look-alike page is not counted', async () => {
    const r = await observe('https://bare.example/', deps);
    assert.equal(r.papers.length, 2);
    assert.ok(r.papers.every(p => /usual address/.test(p.how) && p.note && !p.minutes));
    assert.equal(r.noticed.length, 0);
  });

  await t('a policy address given directly is read as the policy', async () => {
    const r = await observe('https://direct.example/privacy', deps);
    assert.equal(r.papers[0].how, 'the page you gave us');
    assert.ok(r.noticed.find(n => n.id === 'sell'));
  });

  console.log(passed + ' checks passed');
}
