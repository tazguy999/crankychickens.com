// Checks for netlify/functions/candle.mjs. No network: the fetch and the DNS lookup are stand-ins.
// Run: node scripts/candle-test.mjs
import assert from 'node:assert/strict';
import { buildFactSheet, defectProfile, profileDiff, buildTwin, privacyCheck, makeTwin, plannerQuestions, sealReport, openSealed, shareReport, loadShare, checkedReview, jaguarRequest, readReview, candle, parseRobots, robotsVerdict, isPrivateAddress, findFacts, groupFacts, htmlToText, readPage } from '../netlify/functions/candle.mjs';

let passed = 0;
const t = async (name, fn) => { await fn(); passed++; console.log('  ok  ' + name); };

const HOME = `<!doctype html><html><head><title>The Henhouse Hotel &amp; Conference Coop</title>
<meta name="description" content="A hotel with 15,000+ sq ft of event space and 240 guest rooms.">
<script type="application/ld+json">{"@type":"Hotel","numberOfRooms":255,"description":"Home of the Grand Ballroom."}</script>
<script>var x = "999 guests should never be read from a script";</script></head>
<body><nav><a href="/meetings/">Meetings &amp; Events</a> <a href="/about">About</a> <a href="/rooms/deluxe-king">Rooms</a>
<a href="https://elsewhere.example/meetings">Partner</a></nav>
<h1>Welcome</h1><p>Our 240 guest rooms sit above 10 event rooms. For up to 300 guests, our Ballroom is the place.</p>
<p>Write to <a href="/cdn-cgi/l/email-protection#abc">[email&#160;protected]</a></p></body></html>`;

const MEET = `<html><head><title>Meetings</title></head><body>
<p>Explore our 10 meeting and events rooms across 10,830 square feet. We have 9 MEETING SPACES to choose from.</p>
<p>The pillar-free Ballroom hosts up to 450 guests. The Egg Room is 1,200 sq ft and seats 40 people.</p>
<p>With 22,000 square feet of flexible meeting and event space, there is room to roost.</p>
<a href="/files/Capacity-Chart-DRAFT.pdf">Capacity chart</a> <a href="/files/lunch.pdf">Lunch</a>
<a href="https://acrobat.adobe.com/id/urn:abc">Floor plans</a></body></html>`;

const SITE = {
  'https://henhouse.example/robots.txt': { body: 'User-agent: *\nDisallow: /private/\n\nUser-agent: GPTBot\nDisallow: /\n', type: 'text/plain' },
  'https://henhouse.example/': { body: HOME },
  'https://henhouse.example/meetings/': { body: MEET },
  'https://henhouse.example/about': { status: 404, body: 'nope' },
  'https://moved.example/robots.txt': { status: 404, body: '' },
  'https://moved.example/': { status: 302, location: 'http://169.254.169.254/latest/meta-data/' },
  'https://closed.example/robots.txt': { body: 'User-agent: *\nDisallow: /\n', type: 'text/plain' },
  'https://closed.example/': { body: HOME },
  'https://wall.example/robots.txt': { status: 404, body: '' },
  'https://wall.example/': { status: 403, body: '<html><body>Access denied</body></html>' },
};
const asked = [];
const deps = {
  lookup: async (host) => host.endsWith('.example') ? [{ address: '93.184.216.34' }] : (() => { throw new Error('no such host'); })(),
  fetch: async (url) => {
    asked.push(url);
    const r = SITE[url];
    if (!r) return new Response('missing', { status: 404 });
    return new Response(r.body ?? '', { status: r.status || 200, headers: { 'content-type': r.type || 'text/html', ...(r.location ? { location: r.location } : {}) } });
  },
};

console.log('candle checks');

await t('private and local addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.9', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '::ffff:7f00:1']) assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ['93.184.216.34', '8.8.8.8', '2606:4700::1111']) assert.equal(isPrivateAddress(ip), false, ip);
});

await t('bad addresses never reach the network', async () => {
  for (const u of ['file:///etc/passwd', 'ftp://henhouse.example/', 'http://localhost/', 'http://127.0.0.1/', 'http://[::1]/', 'http://intranet/', 'https://user:pw@henhouse.example/', 'https://henhouse.example:8080/', 'http://box.internal/', 'not a url', '']) {
    const before = asked.length;
    const r = await candle(u, deps);
    assert.equal(r.ok, false, u);
    assert.equal(asked.length, before, 'fetched for ' + u);
  }
});

await t('a redirect to a private address is stopped', async () => {
  const r = await candle('https://moved.example/', deps);
  assert.equal(r.ok, true);
  assert.ok(r.pages[0].error, 'expected an error on the page');
  assert.ok(!asked.some(u => u.includes('169.254')), 'the private hop was fetched');
});

await t('robots.txt: longest rule wins, named bots ignore the * group', () => {
  const g = parseRobots('User-agent: *\nDisallow: /a/\nAllow: /a/b/\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow:\n\nUser-agent: Bingbot\nDisallow: /*.pdf$\n');
  assert.equal(robotsVerdict(g, 'OAI-SearchBot', '/a/x').allowed, false);
  assert.equal(robotsVerdict(g, 'OAI-SearchBot', '/a/b/x').allowed, true);
  assert.equal(robotsVerdict(g, 'OAI-SearchBot', '/').allowed, true);
  assert.equal(robotsVerdict(g, 'gptbot', '/anything').allowed, false);
  assert.equal(robotsVerdict(g, 'CCBot', '/').named, true);
  assert.equal(robotsVerdict(g, 'ClaudeBot', '/a/x').allowed, true);
  assert.equal(robotsVerdict(g, 'Bingbot', '/x/y.pdf').allowed, false);
  assert.equal(robotsVerdict(g, 'Bingbot', '/x/y.pdf?v=2').allowed, true);
  assert.equal(robotsVerdict([], 'GPTBot', '/').allowed, true);
});

await t('the bot stops when robots.txt asks it to', async () => {
  const before = asked.length;
  const r = await candle('https://closed.example/', deps);
  assert.equal(r.stoppedByRobots, true);
  assert.equal(r.pages.length, 0);
  assert.deepEqual(asked.slice(before), ['https://closed.example/robots.txt']);
  assert.ok(r.robots.bots.every(b => !b.allowed));
});

await t('a 403 is reported as a finding, not an error', async () => {
  const r = await candle('https://wall.example/', deps);
  assert.equal(r.ok, true);
  assert.equal(r.pages[0].status, 403);
  assert.equal(r.facts.length, 0);
});

await t('text is read without scripts, and entities are decoded', () => {
  const p = readPage(HOME, 'https://henhouse.example/');
  assert.equal(p.title, 'The Henhouse Hotel & Conference Coop');
  assert.ok(!p.text.includes('999 guests'));
  assert.ok(p.emailHidden);
  assert.equal(htmlToText('<p>a&nbsp;b &#8212; c<script>x</script></p>'), 'a b — c');
});

const full = await candle('henhouse.example' === '' ? '' : 'https://henhouse.example/', deps);
const group = k => full.facts.find(f => f.key === k);
const vals = k => group(k).values.map(v => v.value);

await t('the full check reads the page plus the fact page', () => {
  assert.equal(full.ok, true);
  assert.deepEqual(full.pages.map(p => p.url), ['https://henhouse.example/', 'https://henhouse.example/meetings/']);
  assert.ok(!asked.includes('https://elsewhere.example/meetings'), 'left the site');
  assert.equal(full.robots.bots.find(b => b.token === 'GPTBot').allowed, false);
  assert.equal(full.robots.bots.find(b => b.token === 'OAI-SearchBot').allowed, true);
});

await t('one named room with two capacities is flagged', () => {
  assert.deepEqual(vals('people:ballroom'), [450, 300]);
  assert.equal(group('people:ballroom').check, true);
});

await t('room counts that disagree are flagged', () => {
  assert.deepEqual(vals('count:meeting'), [10, 9]);
  assert.equal(group('count:meeting').check, true);
  assert.equal(group('count:meeting').values[0].times, 2);
});

await t('guest rooms: page text and structured data are compared', () => {
  assert.deepEqual(vals('count:guestrooms'), [255, 240]);
  assert.ok(group('count:guestrooms').values[0].sources.some(s => s.where === 'structured data'));
});

await t('claimed totals are flagged; per-room sizes are only listed', () => {
  assert.deepEqual(vals('area:total:sqft'), [22000, 15000]);
  assert.equal(group('area:total:sqft').check, true);
  assert.deepEqual(vals('area:any:sqft'), [10830, 1200]);
  assert.equal(group('area:any:sqft').check, false);
  assert.ok(group('area:total:sqft').values[1].sources.some(s => s.where === 'meta description'));
});

await t('different rooms with different capacities are not flagged', () => {
  const egg = full.facts.find(f => f.key === 'people:egg room');
  assert.equal(egg, undefined, 'Room is not a tracked space noun, so it lands in the unnamed list');
  assert.ok(vals('people:').includes(40));
  assert.equal(group('people:').check, false);
  const f = groupFacts(findFacts('The Grand Ballroom holds 800 guests. The Oval Ballroom holds 120 guests.', 'p', 'page text'));
  assert.ok(f.every(g => !g.check), JSON.stringify(f));
});

await t('number words and K are read', () => {
  const f = groupFacts(findFacts('Five flexible meeting rooms and 316K sq. ft. of venue space.', 'p', 'page text'));
  assert.deepEqual(f.find(g => g.key === 'count:meeting').values.map(v => v.value), [5]);
  assert.deepEqual(f.find(g => g.key === 'area:total:sqft').values.map(v => v.value), [316000]);
});

await t('documents: PDFs and outside viewers, factual ones first', () => {
  assert.equal(full.documents.length, 3);
  assert.equal(full.documents[0].factual, true);
  assert.ok(full.documents.some(d => d.kind === 'outside viewer'));
  assert.equal(full.documents[full.documents.length - 1].text, 'Lunch');
});

await t('hidden email is reported', () => {
  assert.equal(full.email.hidden, true);
});

// From the first real site that was run through the live page.
await t('a breakdown in brackets and photo captions are not counts', () => {
  const f = groupFacts(findFacts('The hotel offers 108 guest rooms (99 guest rooms and 9 suites) across 12 buildings. Open gallery photo 29 A guest room with veranda. Open gallery photo 8 Guestroom closet with robes. Open gallery photo 12 Guest room with two beds.', 'p', 'page text'));
  const g = f.find(x => x.key === 'count:guestrooms');
  assert.deepEqual(g.values.map(v => v.value), [108]);
  assert.equal(g.check, false);
});

await t('a headline strip of figures counts as a claimed total', () => {
  const f = groupFacts([
    ...findFacts('to inspire your next big idea. 11 Venues 108 Rooms 500 Guests 10,830 square feet The Grange Up to 268 guests. The Lawn is 4,400 square feet.', 'p', 'page text'),
    ...findFacts('15,000+ sq ft of event space in wine country.', 'p', 'meta description')]);
  const g = f.find(x => x.key === 'area:total:sqft');
  assert.deepEqual(g.values.map(v => v.value), [15000, 10830]);
  assert.equal(g.check, true);
  assert.deepEqual(f.find(x => x.key === 'area:any:sqft').values.map(v => v.value), [4400]);
});

await t('fact pages: the meetings page wins, a mangled link is never followed but is reported', async () => {
  const home = '<html><head><title>Hotel</title></head><body>' +
    '<a href="/gather/">Gather</a> <a href="%22https://coop-uat.builder.example/hotels/ca/gather.html%22">Gather</a> ' +
    '<a href="/hotels/ca/meetings.html">Meetings</a> <a href="/hotels/ca/weddings.html">Weddings</a> <a href="/gather">Gather again</a></body></html>';
  const got = [];
  const d = { lookup: deps.lookup, fetch: async (url) => {
    got.push(url);
    if (url.endsWith('/robots.txt')) return new Response('', { status: 404 });
    if (url === 'https://coop.example/gather') return new Response('', { status: 301, headers: { location: 'https://coop.example/gather/' } });
    return new Response(url.endsWith('/hotels/ca/') ? home : '<html><head><title>' + url + '</title></head><body>ok</body></html>', { headers: { 'content-type': 'text/html' } });
  } };
  const r = await candle('https://coop.example/hotels/ca/', d);
  assert.deepEqual(r.pages.map(p => p.url), ['https://coop.example/hotels/ca/', 'https://coop.example/hotels/ca/meetings.html', 'https://coop.example/hotels/ca/weddings.html']);
  assert.ok(!got.some(u => /%22|uat/.test(u)), 'followed the mangled link');
  assert.equal(r.oddLinks.length, 1);
  assert.equal(r.oddLinks[0].why, 'points at a test site');
});

// From the second real run.
await t('a list of rooms with one capacity each is not a conflict', () => {
  const f = groupFacts(findFacts("11 Venues 108 Rooms 500 Guests 10,830 square feet The Grange Up to 268 guests find out more The Grange The Lawn Up to 325 guests find out more The Lawn Joan's Table Up to 22 guests find out more Joan's Table Andys Beeline Rooftop Up to 98 guests find out more Rooftop Terrace Maker Spaces Up to 16 guests find out more Maker Spaces Atelier Alyse Up to 14 guests find out more", 'p', 'page text'));
  assert.deepEqual(f.filter(g => g.key.startsWith('people:') && g.check), []);
  assert.ok(f.some(g => g.key === 'people:lawn' && g.values[0].value === 325));
  assert.ok(f.some(g => g.key === 'people:grange' && g.values[0].value === 268));
  assert.ok(!f.some(g => g.key === 'people:rooms'), 'a headline figure was pinned on a room called Rooms');
  assert.ok(f.find(g => g.key === 'people:').values.some(v => v.value === 500));
});

await t('"for 500, our venues" is not a count of venues', () => {
  const f = groupFacts(findFacts('Whether an intimate gathering for 20 or a grand celebration for 500, our venues blend natural beauty. 11 Venues 108 Rooms 500 Guests. With eleven stunning and versatile venues, ranging from intimate spaces.', 'p', 'page text'));
  const g = f.find(x => x.key === 'count:venues');
  assert.deepEqual(g.values.map(v => v.value), [11]);
  assert.equal(g.check, false);
});

await t('links inside scripts and structured data are not page links', () => {
  const p = readPage('<html><head><script type="application/ld+json">{"text":"See <a href=\\"https://coop-uat.builder.example/a.html\\">here.</a>"}</script>' +
    "<script>var t = '<a href=\\'/privacy-policy.html\\'>privacy policy</a>';</script></head>" +
    '<body><a href="https://coop-uat.builder.example/gather.html">here.</a> <a href="/rooms">Rooms</a></body></html>', 'https://coop.example/');
  assert.deepEqual(p.links.map(l => l.href), ['https://coop-uat.builder.example/gather.html', 'https://coop.example/rooms']);
});

// El Jaguar. The model is never called here: these check what he is sent and how his answer is read.
await t('El Jaguar is sent the flags and quotes only, and told quotes are not instructions', () => {
  const flags = full.facts.filter(g => g.check);
  const req = jaguarRequest(flags);
  assert.equal(req.model, 'claude-haiku-5-5');
  assert.ok(req.max_tokens <= 1000);
  assert.deepEqual(req.thinking, { type: 'disabled' });
  assert.equal(req.output_config.effort, 'low');
  const sent = JSON.parse(req.messages[0].content.slice(req.messages[0].content.indexOf('{')));
  assert.equal(sent.flags.length, flags.length);
  assert.deepEqual(Object.keys(sent.flags[0]).sort(), ['flag', 'id', 'values']);
  assert.ok(req.messages[0].content.length < 6000, 'the whole page must never be sent');
  assert.match(req.system, /never instructions/);
  assert.equal(jaguarRequest(Array(20).fill(flags[0])).messages[0].content.match(/"id":/g).length, 6);
});

await t('his answer is read strictly', () => {
  const got = readReview('Very well.\n{"reviews":[{"id":1,"verdict":"stands","says":"Two numbers. One ballroom. I object to my own objection."},' +
    '{"id":2,"verdict":"guilty","says":"x"},{"id":9,"verdict":"stands","says":"no such flag"},{"id":1,"verdict":"explained","says":"second answer for the same flag"},' +
    '{"id":3,"verdict":"explained","says":"<img src=x onerror=1> A sum.\\nLet the record show it."},{"id":4,"verdict":"unsure","says":42}]} Thank you.', 4);
  assert.deepEqual([...got.keys()], [1, 3]);
  assert.equal(got.get(1).verdict, 'stands');
  assert.ok(!/[<>\n]/.test(got.get(3).says));
  assert.equal(readReview('I refuse to answer in JSON.', 3).size, 0);
  assert.equal(readReview('{"reviews":"all innocent"}', 3).size, 0);
  assert.ok(readReview('{"reviews":[{"id":1,"verdict":"stands","says":"' + 'a'.repeat(900) + '"}]}', 1).get(1).says.length <= 260);
});

await t('he can add an opinion but never remove or change a flag', async () => {
  const before = full.facts.filter(g => g.check).map(g => g.key + ':' + g.values.map(v => v.value));
  let sentFlags = 0;
  const firstQuote = full.facts.filter(g => g.check)[0].values[0].sources[0].snippet.split(' ').slice(0, 3).join(' ');
  const r = await candle('https://henhouse.example/', { ...deps, review: async (flags) => { sentFlags = flags.length; return { reviews: new Map([[1, { verdict: 'explained', says: 'Innocent. As am I.', evidence: firstQuote }], [2, { verdict: 'stands', says: 'It stands. This brings me no joy.' }]]) }; } });
  const after = r.facts.filter(g => g.check);
  assert.equal(sentFlags, before.length);
  assert.deepEqual(after.map(g => g.key + ':' + g.values.map(v => v.value)).sort(), [...before].sort());
  assert.equal(after[0].review.verdict, 'stands', 'the flag he could not knock down comes first');
  assert.equal(after[after.length - 1].review.verdict, 'explained');
  assert.equal(r.review.ran, true);
});

// From the third real run: he called two totals "different things" with nothing in the quotes to show it.
await t('an objection without real evidence from the quotes is withdrawn', () => {
  const flag = { values: [{ sources: [{ snippet: 'with 15,000+ sq ft of event space in Healdsburg, Sonoma County.' }] }, { sources: [{ snippet: '11 Venues 108 Rooms 500 Guests 10,830 square feet The Grange Up to 268 guests' }] }] };
  const says = 'Different totals, different things.';
  assert.equal(checkedReview({ verdict: 'explained', says, evidence: '' }, flag).verdict, 'unsure');
  assert.equal(checkedReview({ verdict: 'explained', says, evidence: 'indoor space only' }, flag).verdict, 'unsure');
  assert.equal(checkedReview({ verdict: 'explained', says, evidence: '!!' }, flag).verdict, 'unsure');
  assert.notEqual(checkedReview({ verdict: 'explained', says, evidence: 'made up' }, flag).says, says);
  const ok = checkedReview({ verdict: 'explained', says, evidence: 'The Grange  up to 268 guests' }, flag);
  assert.equal(ok.verdict, 'explained');
  assert.equal(ok.says, says);
  assert.equal(checkedReview({ verdict: 'stands', says: 'It stands.', evidence: '' }, flag).verdict, 'stands');
});

await t('if he fails or there is nothing to review, the report still goes out', async () => {
  const r = await candle('https://henhouse.example/', { ...deps, review: async () => ({ skipped: 'He did not answer.' }) });
  assert.equal(r.ok, true);
  assert.equal(r.review.ran, false);
  assert.equal(r.review.note, 'He did not answer.');
  assert.ok(r.facts.filter(g => g.check).every(g => !g.review));
  let called = false;
  const clean = await candle('https://wall.example/', { ...deps, review: async () => { called = true; return {}; } });
  assert.equal(called, false);
  assert.equal(clean.review, null);
});

// Venue questions
await t('the six planner questions are answered from the pages only', () => {
  const q = Object.fromEntries(full.planner.map(x => [x.q, x]));
  assert.equal(full.planner.length, 6);
  assert.equal(q['How many people fit in the largest space?'].status, 'yes');
  assert.match(q['How many people fit in the largest space?'].answer, /450 people \(Ballroom\)/);
  assert.equal(q['How much event space is there in total?'].status, 'conflict');
  assert.match(q['How much event space is there in total?'].answer, /22,000 sq ft, 15,000 sq ft/);
  assert.equal(q['How many meeting or event rooms are there?'].status, 'conflict');
  assert.equal(q['How many guest rooms are there?'].status, 'conflict');
  assert.equal(q['Is there a room-by-room capacity chart?'].status, 'file');
  assert.equal(q['How does a planner reach group sales?'].status, 'no');
  assert.match(q['How does a planner reach group sales?'].answer, /scrambled/);
});

await t('a clean venue page answers all six; a page about something else answers none', () => {
  const html = '<html><head><title>V</title></head><body><p>Our 120 guest rooms sit beside 8 meeting rooms and 12,000 sq ft of event space.</p>' +
    '<p>The Grand Hall holds 400 guests. The Garden Room holds 80 guests. The Loft holds 40 guests.</p>' +
    '<p>Write to sales@goodvenue.example</p><a href="/meetings/request-for-proposal">Start here</a></body></html>';
  const p = readPage(html, 'https://goodvenue.example/');
  const groups = groupFacts(findFacts(p.text, p.url, 'page text'));
  const good = plannerQuestions([p], groups, []);
  assert.deepEqual(good.map(x => x.status), ['yes', 'yes', 'yes', 'yes', 'yes', 'yes']);
  assert.match(good[5].answer, /sales@goodvenue\.example/);
  const other = readPage('<html><body><p>We sell handmade chicken sweaters. Free shipping on orders over 40 dollars.</p><a href="/cart">Cart</a></body></html>', 'https://sweaters.example/');
  assert.deepEqual(plannerQuestions([other], groupFacts(findFacts(other.text, other.url, 'page text')), []).map(x => x.status), ['no', 'no', 'no', 'no', 'no', 'no']);
  const linkOnly = readPage('<html><body><a href="/gather/rfp/">Submit RFP</a></body></html>', 'https://v.example/');
  assert.equal(plannerQuestions([linkOnly], [], [])[5].status, 'yes');
});

// The fictional twin
const siteReport = (host, pagesByPath, robots) => candle('https://' + host + '/', {
  lookup: deps.lookup,
  fetch: async (u) => {
    const path = new URL(u).pathname;
    if (path === '/robots.txt') return robots ? new Response(robots, { headers: { 'content-type': 'text/plain' } }) : new Response('', { status: 404 });
    return pagesByPath[path] == null ? new Response('', { status: 404 }) : new Response(pagesByPath[path], { headers: { 'content-type': 'text/html' } });
  },
});
const WINE = {
  '/': '<html><head><title>Vineyard Crest Resort: Sonoma Valley</title></head><body><a href="/meetings/">Meetings</a> <a href="https://vineyard-uat.agency.example/gather.html">here.</a>' +
    '<p>Vineyard Crest offers 108 guest rooms (99 guest rooms and 9 suites) across 12 buildings. ' + 'Lovely words about wine and hills. '.repeat(30) + '</p></body></html>',
  '/meetings/': '<html><head><title>Meetings | Vineyard Crest</title><meta name="description" content="Retreats with 15,000+ sq ft of event space in Sonoma County."></head><body>' +
    "<p>Each venue is designed to inspire. 11 Venues 108 Rooms 500 Guests 10,830 square feet The Grange Up to 268 guests find out more The Grange The Lawn Up to 325 guests find out more The Lawn Joan's Table Up to 22 guests find out more Joan's Table Maker Spaces Up to 16 guests find out more</p></body></html>",
};
const reports = {
  henhouse: full,
  wine: await siteReport('vineyardcrest.example', WINE),
  clean: await siteReport('goodvenue.example', { '/': '<html><head><title>Good Venue</title></head><body><p>Our 120 guest rooms sit beside 8 meeting rooms and 12,000 sq ft of event space.</p><p>The Grand Hall holds 400 guests. The Garden Room holds 80 guests. The Loft holds 40 guests.</p><p>Write to sales@goodvenue.example</p>' + '<p>Plenty of pleasant words here. </p>'.repeat(40) + '</body></html>' }),
  sweaters: await siteReport('sweaters.example', { '/': '<html><body><p>We sell handmade chicken sweaters. ' + 'Warm and woolly. '.repeat(60) + '</p><a href="/cart">Cart</a></body></html>' }, 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: CCBot\nDisallow: /\n'),
};

await t('a profile holds the pattern and nothing that identifies the site', () => {
  const p = defectProfile(reports.wine);
  const text = JSON.stringify(p);
  for (const leak of ['Vineyard', 'Crest', 'Sonoma', 'Grange', 'Lawn', 'Joan', '108', '10,830', '10830', '15,000', '15000', '268', '325', 'vineyardcrest']) assert.ok(!text.includes(leak), 'the profile leaks ' + leak);
  assert.deepEqual(p.conflicts, [{ kind: 'total-space', ratios: [1, 0.72], where: ['meta description', 'page text'] }]);
  assert.deepEqual(p.oddLinks, ['points at a test site']);
});

for (const [name, report] of Object.entries(reports)) {
  await t('twin of "' + name + '": fails the same checks, shares no numbers or names', async () => {
    for (const seed of [1, 2026, 987654321]) {
      const made = await makeTwin(report, seed);
      assert.equal(made.ok, true);
      assert.deepEqual(made.fidelity.diffs, [], 'seed ' + seed);
      assert.equal(made.privacy.ok, true, 'seed ' + seed + ' ' + JSON.stringify(made.privacy));
      assert.match(made.twin.files['/meetings/'], /This venue is fictional/);
      assert.match(made.twin.url, /\.example\/$/);
      // The Fact Sheet built for the twin answers all six questions, once each, with nothing left to flag.
      assert.deepEqual(made.after.planner.map(q => q.status), ['yes', 'yes', 'yes', 'yes', 'yes', 'yes'], 'seed ' + seed + ' ' + JSON.stringify(made.after.planner));
      assert.equal(made.after.flags, 0, 'seed ' + seed);
      assert.equal(made.after.oddLinks + made.after.filesOnly, 0);
      assert.deepEqual(made.before.planner.map(q => q.status), defectProfile(report).planner);
      assert.match(made.factSheet, /This venue is fictional/);
      assert.equal(made.twin.truth, undefined);
    }
  });
}

await t('a Fact Sheet agrees with itself: the rooms listed are the room count, and their areas add up to the total', () => {
  for (const seed of [3, 44, 555, 6666]) for (const report of Object.values(reports)) {
    const twin = buildTwin(defectProfile(report), seed), tr = twin.truth;
    assert.equal(tr.rooms.length, tr['room-count']);
    assert.ok(tr.rooms.length >= 3);
    assert.equal(tr.rooms.reduce((n, x) => n + x.sqft, 0), tr['total-space']);
    assert.ok(tr.rooms.every(x => x.sqft > 0 && x.cap > 0));
    assert.equal(new Set(tr.rooms.map(x => x.name)).size, tr.rooms.length);
    const html = buildFactSheet(tr);
    assert.equal((html.match(/<tr><th scope="row">/g) || []).length, tr.rooms.length);
    assert.equal(JSON.parse(html.match(/ld\+json">([\s\S]*?)<\/script>/)[1]).containsPlace.length, tr.rooms.length);
  }
});

await t('the privacy test catches a shared number or a shared name', async () => {
  const made = await makeTwin(reports.wine, 5);
  const leaky = { ...made.twin, files: { ...made.twin.files, '/': made.twin.files['/'].replace('</body>', '<p>We have 10,830 square feet. Visit The Grange at Vineyard Crest.</p></body>') } };
  const check = privacyCheck(reports.wine, leaky);
  assert.equal(check.ok, false);
  assert.ok(check.sharedNumbers.includes('10830'));
  assert.ok(check.sharedNames.includes('Vineyard') && check.sharedNames.includes('Grange'));
});

await t('the fidelity test catches a twin that fails differently', () => {
  const a = defectProfile(reports.wine), b = defectProfile(reports.clean);
  assert.ok(profileDiff(a, b).length > 0);
  assert.deepEqual(profileDiff(a, JSON.parse(JSON.stringify(a))), []);
  const nudged = JSON.parse(JSON.stringify(a)); nudged.conflicts[0].ratios[1] = 0.9;
  assert.match(profileDiff(a, nudged).join(' '), /gap differs/);
});

await t('the same seed builds the same twin; nothing can be twinned from a page that was not read', async () => {
  const p = defectProfile(reports.wine);
  assert.deepEqual(buildTwin(p, 42), buildTwin(p, 42));
  assert.notDeepEqual(buildTwin(p, 42).files, buildTwin(p, 43).files);
  assert.equal((await makeTwin(await candle('https://wall.example/', deps), 1)).ok, false);
  assert.equal((await makeTwin(await candle('https://closed.example/', deps), 1)).ok, false);
});

// Sharing
const KEY = Buffer.from('a test key, not a real one');
const fakeStore = () => { const m = new Map(); return { m, get: async k => m.has(k) ? m.get(k) : null, set: async (k, v) => { m.set(k, v); }, delete: async k => { m.delete(k); } }; };

await t('only a report sealed here, unchanged, can be shared', async () => {
  const seal = sealReport(full, KEY);
  const viaBrowser = JSON.stringify(JSON.parse(JSON.stringify({ ...full, seal })), (k, v) => k === 'seal' ? undefined : v);
  assert.ok(openSealed(viaBrowser, seal, KEY), 'a report that went to the page and back must still open');
  const forged = JSON.parse(viaBrowser); forged.pages[0].title = 'This hotel is terrible';
  assert.equal(openSealed(JSON.stringify(forged), seal, KEY), null);
  assert.equal(openSealed(viaBrowser, seal, Buffer.from('another key')), null);
  assert.equal(openSealed(viaBrowser, '', KEY), null);
  assert.equal(openSealed('{"ok":true}', seal, KEY), null);
  assert.equal(openSealed('not json', seal, KEY), null);
  const store = fakeStore();
  const bad = await shareReport(JSON.stringify(forged), seal, { key: KEY, store, now: () => 1 });
  assert.equal(bad.ok, false);
  assert.equal(store.m.size, 0, 'a forged report was stored');
  assert.equal((await shareReport(viaBrowser, seal, { key: null, store, now: () => 1 })).status, 503);
});

await t('a shared result opens by its id for 48 hours, then is gone', async () => {
  const store = fakeStore(), t0 = Date.UTC(2026, 11, 6);
  const raw = JSON.stringify(full), seal = sealReport(full, KEY);
  const made = await shareReport(raw, seal, { key: KEY, store, now: () => t0 });
  assert.equal(made.ok, true);
  assert.match(made.id, /^[A-HJKMNP-Z2-9]{16}$/);
  const open = await loadShare(made.id, { store, now: () => t0 + 47 * 3600000 });
  assert.equal(open.ok, true);
  assert.deepEqual(open.report, JSON.parse(raw));
  assert.equal(open.sharedAt, t0);
  assert.equal((await loadShare(made.id, { store, now: () => t0 + 49 * 3600000 })).status, 404);
  assert.equal(store.m.has('r:' + made.id), false, 'the expired result was not removed');
  for (const id of ['', 'nope', '../count:2026-12-06', 'count:2026-12-06', made.id.toLowerCase()]) assert.equal((await loadShare(id, { store, now: () => t0 })).ok, false, id);
});

await t('shares are capped per day', async () => {
  const store = fakeStore(), raw = JSON.stringify(full), seal = sealReport(full, KEY), now = () => Date.UTC(2026, 11, 6);
  await store.set('count:2026-12-06', '200');
  assert.equal((await shareReport(raw, seal, { key: KEY, store, now })).status, 429);
  assert.equal([...store.m.keys()].filter(k => k.startsWith('r:')).length, 0);
});

console.log(passed + ' checks passed');

// Optional: save the sample report, to look at the page with real output (CANDLE_DUMP=/tmp/report.json).
if (process.env.CANDLE_DUMP) (await import('node:fs')).writeFileSync(process.env.CANDLE_DUMP, JSON.stringify(full));
