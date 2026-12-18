// The Pecking Order: plain rules, no AI, no network.
// Everything here is a pure function so scripts/pecking-order-test.mjs can check it by hand.

// How many square feet one person takes in each setup, when the venue gives no chart.
// These are common planning rules of thumb. A venue's own capacity chart always wins.
export const SETUPS = {
  theater:   { label: 'theater rows',       sqft: 10 },
  classroom: { label: 'classroom tables',   sqft: 18 },
  banquet:   { label: 'banquet rounds',     sqft: 12 },
  reception: { label: 'standing reception', sqft: 9 },
  boardroom: { label: 'one boardroom table', sqft: 30 },
  exhibit:   { label: 'an exhibit floor',    sqft: 30 },
};

// First match wins, so the order matters: "Networking Lunch" is a meal, "Opening Reception" is a reception.
export const TYPES = [
  { id: 'exhibit',      re: /\b(posters?|exhibits?|exhibition|expo|trade ?show)\b/i, setup: 'exhibit', share: 0.5 },
  { id: 'meal',         re: /\b(breakfast|brunch|lunch|luncheon|dinner|banquet|gala)\b/i, setup: 'banquet', share: 0.9 },
  { id: 'reception',    re: /\b(reception|mixer|happy hour|networking|cocktails?|social)\b/i, setup: 'reception', share: 0.7 },
  { id: 'registration', re: /\b(registration|check[- ]?in|badge)/i, setup: null },
  { id: 'break',        re: /\b(breaks?|coffee|refreshments?|recess)\b/i, setup: null },
  { id: 'board',        re: /\b(board|committee|council|advisory)\b(?! certification)/i, setup: 'boardroom', fixed: 16 },
  { id: 'workshop',     re: /\b(workshop|training|lab|hands[- ]on|class|certification|bootcamp)\b/i, setup: 'classroom' },
  { id: 'general',      re: /\b(keynote|general session|plenary|opening|closing|welcome|town hall|all[- ]hands)\b/i, setup: 'theater', share: 1 },
  { id: 'breakout',     re: /\b(breakouts?|panel|track|session|roundtable|talk|seminar|fireside)\b/i, setup: 'theater' },
];
export const TYPE_LABEL = { meal: 'meal', reception: 'reception', registration: 'registration', break: 'break',
  exhibit: 'posters or exhibits', board: 'board meeting', workshop: 'workshop', general: 'general session', breakout: 'breakout' };

// Spaces nobody books a session into.
const NOT_BOOKABLE = /\b(rest\s?rooms?|toilets?|wc|kitchen|pantry|storage|store|service|corridor|hall\s?way|lobby|foyer|pre-?function|concourse|retail|operations?|ramp|bridge|elevators?|lifts?|stairs?|office|coat|loading|dock|mechanical|electrical|janitor|back of house|boh|terrace entrance|entrance|exit)\b/i;
const FOYER = /\b(foyer|pre-?function|lobby|concourse|atrium)\b/i;

export function classify(title) {
  for (const t of TYPES) if (t.re.test(title)) return t;
  return TYPES[TYPES.length - 1];
}

export const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export const num = s => parseInt(String(s).replace(/[^\d]/g, ''), 10);

// ---------- agenda ----------

const T = String.raw`(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?`;
const RANGE = new RegExp(String.raw`(?<![\d:])${T}\s*(?:-|\u2013|\u2014|to|until)\s*${T}(?![\d:])`, 'i');
const START = new RegExp(String.raw`^\s*(\d{1,2}):(\d{2})\s*(a\.?m\.?|p\.?m\.?)?(?!\s*(?:-|\u2013|\u2014))`, 'i');
const DAY = /^\s*(day\s*\d+\b.*|(?:mon|tues|wednes|thurs|fri|satur|sun)day\b.*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b.*)$/i;
const TOTAL = /(?:expected|estimated|total|anticipated|projected)\s+(?:attendance|attendees|headcount|guests)\D{0,12}([\d,]+)|\battendance\s*[:=]\s*([\d,]+)|([\d,]+)\s+(?:attendees|registrants|delegates)\b/i;

const mer = s => (s ? (/p/i.test(s) ? 'p' : 'a') : null);
const to24 = (h, m) => (h % 12) + (m === 'p' ? 12 : 0);
const guess = h => (h >= 7 && h <= 11 ? 'a' : 'p');

// Turns "1:00 - 2:30 PM" style pieces into minutes after midnight.
export function resolveRange(h1, m1, p1, h2, m2, p2) {
  h1 = +h1; h2 = +h2; m1 = +(m1 || 0); m2 = +(m2 || 0);
  p1 = mer(p1); p2 = mer(p2);
  if (!p1 && !p2 && (h1 > 12 || h2 > 12 || h1 === 0)) return [h1 * 60 + m1, h2 * 60 + m2];
  let s, e;
  if (p1 && p2) { s = to24(h1, p1) * 60 + m1; e = to24(h2, p2) * 60 + m2; }
  else if (p2) {
    e = to24(h2, p2) * 60 + m2; s = to24(h1, p2) * 60 + m1;
    if (s >= e) s = to24(h1, p2 === 'p' ? 'a' : 'p') * 60 + m1;
  } else if (p1) {
    s = to24(h1, p1) * 60 + m1; e = to24(h2, p1) * 60 + m2;
    if (e <= s) e += 12 * 60;
  } else {
    s = to24(h1, guess(h1)) * 60 + m1; e = to24(h2, guess(h2)) * 60 + m2;
    if (e <= s) e += 12 * 60;
  }
  return [s, e];
}

export function fmtTime(min) {
  const h = Math.floor(min / 60) % 24, m = min % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

function pullCount(text) {
  let m = text.match(/\(\s*(?:est\.?|approx\.?|about|~)?\s*([\d,]{1,6})\s*(ppl|pax|people|persons|attendees|guests|seats)?\s*\)/i);
  if (m) {
    const n = num(m[1]);
    if (m[2] || n < 1900 || n > 2100) return { n, text: text.replace(m[0], ' ') };
  }
  m = text.match(/\b([\d,]{1,6})\s*(?:ppl|pax|people|persons|attendees|guests|expected)\b/i)
   || text.match(/\b(?:attendance|expected|est\.?|pax|headcount)\s*[:=]?\s*([\d,]{1,6})\b/i)
   || text.match(/\s{2,}([\d,]{1,6})\s*$/);
  if (m) return { n: num(m[1]), text: text.replace(m[0], ' ') };
  return { n: null, text };
}

// Reads agenda lines. Cells in a line should be joined with two spaces so a trailing count column can be told apart.
export function parseAgenda(lines) {
  const sessions = []; const skipped = [];
  let day = '', dayIndex = 0, total = null, lastTimed = null;
  for (let raw of lines) {
    raw = String(raw).replace(/\t/g, '  ').replace(/\u00a0/g, ' ');
    const line = raw.trim();
    if (!line) continue;
    const r = line.match(RANGE);
    const hasClock = r && (r[2] || r[3] || r[5] || r[6]);
    if (!hasClock) {
      const st = line.match(START);
      if (st) {
        const s0 = to24(+st[1], mer(st[3]) || guess(+st[1])) * 60 + +st[2];
        const rest = pullCount(line.slice(st[0].length));
        const title = clean(rest.text);
        if (title) {
          lastTimed = push(sessions, { day, dayIndex, start: s0, end: null, title, stated: rest.n });
          continue;
        }
      }
      const tot = line.match(TOTAL);
      if (tot && total == null) { total = num(tot[1] || tot[2] || tot[3]); continue; }
      if (DAY.test(line) && line.length <= 70) { day = line.replace(/\s+/g, ' '); dayIndex++; lastTimed = null; continue; }
      const bullet = line.match(/^[\u2022\u25cf\u25aa\u2023*\-\u2013o]\s+(.{3,})$/);
      if (bullet && lastTimed) {
        const rest = pullCount(bullet[1]);
        const child = push(sessions, { day, dayIndex, start: lastTimed.start, end: lastTimed.end, title: clean(rest.text), stated: rest.n });
        child.parent = lastTimed; lastTimed.children = (lastTimed.children || 0) + 1;
        continue;
      }
      if (line.length > 3) skipped.push(line);
      continue;
    }
    const [s, e] = resolveRange(r[1], r[2], r[3], r[4], r[5], r[6]);
    const rest = pullCount(line.replace(r[0], '  '));
    const title = clean(rest.text);
    if (!title) { skipped.push(line); continue; }
    lastTimed = push(sessions, { day, dayIndex, start: s, end: e, title, stated: rest.n });
  }
  // a start time with no end runs to the next start that day, or one hour
  for (const s of sessions) if (s.end == null) {
    const later = sessions.filter(o => o.dayIndex === s.dayIndex && o.start > s.start).map(o => o.start);
    s.end = later.length ? Math.min(...later) : s.start + 60;
  }
  // "10:15 - 11:15 Concurrent Breakouts" followed by bullets is a heading, not a session
  const out = sessions.filter(s => !(s.children && /\b(breakouts?|concurrent|sessions|tracks|workshops)\b/i.test(s.title)));
  out.forEach((s, i) => { delete s.parent; delete s.children; s.id = i + 1; const t = classify(s.title); s.type = t.id; s.setup = t.setup; });
  return { sessions: out, total, skipped };
}
function push(arr, s) { arr.push(s); return s; }
function clean(t) { return t.replace(/\s+/g, ' ').replace(/^[\s|:;,.\-\u2013\u2014]+|[\s|:;,\-\u2013\u2014]+$/g, '').trim(); }

// Fills in a headcount where the agenda gives none. Every guess is marked so the page can say so.
export function estimateCounts(sessions, total) {
  const notes = [];
  for (const s of sessions) { s.count = s.stated; s.estimated = false; s.basis = s.stated != null ? 'stated in the agenda' : ''; }
  if (!total) {
    const known = sessions.filter(s => s.count != null).map(s => s.count);
    if (known.length) { total = Math.max(...known); notes.push(`No total attendance in the agenda, so the largest stated session (${total}) is used as the total.`); }
  }
  for (const s of sessions) {
    if (s.count != null || !s.setup) continue;
    const t = TYPES.find(x => x.id === s.type);
    if (t.fixed) { s.count = t.fixed; s.estimated = true; s.basis = `no count given; ${t.fixed} assumed for a ${TYPE_LABEL[s.type]}`; continue; }
    if (!total) continue;
    if (t.share) { s.count = Math.round(total * t.share); s.estimated = true; s.basis = `no count given; ${Math.round(t.share * 100)}% of ${total} assumed for a ${TYPE_LABEL[s.type]}`; continue; }
    // breakouts and workshops: whoever is left after the stated sessions at that hour, split evenly
    const same = sessions.filter(o => o !== s && o.setup && o.dayIndex === s.dayIndex && o.start < s.end && s.start < o.end);
    const taken = same.filter(o => o.stated != null).reduce((a, o) => a + o.stated, 0);
    const open = same.filter(o => o.stated == null && !TYPES.find(x => x.id === o.type).fixed && !TYPES.find(x => x.id === o.type).share).length + 1;
    s.count = Math.max(10, Math.round(Math.max(0, total * 0.9 - taken) / open));
    s.estimated = true;
    s.basis = `no count given; 90% of ${total}, less ${taken} already placed at that hour, split ${open} way${open > 1 ? 's' : ''}`;
  }
  return { total, notes };
}

// ---------- floor plan text ----------

export const DIMS = /(\d{1,4}(?:\.\d+)?)\s*(?:'|\u2032|\u2019|ft\.?|feet)?\s*(?:\d{1,2}\s*(?:"|\u2033|in\.?))?\s*[x\u00d7X]\s*(\d{1,4}(?:\.\d+)?)\s*(?:'|\u2032|\u2019|ft\.?|feet)?/;
export const SQFT = /([\d,]{2,7})\s*(?:sq\.?\s*\.?\s*f(?:ee)?t\.?|s\.?f\.?\b|square\s+f(?:ee|oo)t)/i;

const COLS = [
  ['dims', /dimen|size|l\s*x\s*w|length/i], ['sqft', /sq|area|s\.?f\.?$/i], ['ceiling', /ceil|height/i],
  ['theater', /theat/i], ['classroom', /class|school/i], ['banquet', /banq|round|dinner/i],
  ['reception', /recep|cocktail|stand/i], ['boardroom', /board|conf/i], ['ushape', /u[\s-]?shape/i],
  ['hollow', /hollow/i], ['name', /room|space|name|venue|salon|hall/i],
];
const SETUP_COLS = ['theater', 'classroom', 'banquet', 'reception', 'boardroom'];

// Finds every capacity chart in a page's lines. Each line is { cells: [{ x0, x1, text }] }.
// A page can be a two-page spread, so a table only owns the stretch of the line its header covers.
export function parseChart(lines) {
  const rooms = [];
  for (let i = 0; i < lines.length; i++) {
    const hits = [];
    for (const cell of lines[i].cells) {
      if (/\d{2,}/.test(cell.text)) continue;
      // tightly set headings can arrive as one run of words: "THEATER* BANQUET** CLASSROOM***"
      const words = cell.text.trim().split(/\s+/), isSetup = w => COLS.some(([k, re]) => SETUP_COLS.includes(k) && re.test(w));
      const parts = words.filter(isSetup).length >= 2
        ? words.map((w, n) => { const at = cell.text.indexOf(w, n ? cell.text.indexOf(words[n - 1]) + words[n - 1].length : 0), per = (cell.x1 - cell.x0) / cell.text.length; return { text: w, x0: cell.x0 + at * per, x1: cell.x0 + (at + w.length) * per }; })
        : [cell];
      for (const c of parts) {
        const k = COLS.find(([, re]) => re.test(c.text));
        hits.push({ key: k ? k[0] : null, x: (c.x0 + c.x1) / 2, x0: c.x0, x1: c.x1, text: c.text });
      }
    }
    // the header is the tightest run of column names; words far off to the side belong to something else
    const cols = hits.filter(h => h.key && h.key !== 'name').sort((a, b) => a.x - b.x);
    let run = [], best = [];
    for (const h of cols) { if (run.length && h.x0 - run[run.length - 1].x1 > 160) run = []; run.push(h); if (score(run) > score(best)) best = run.slice(); }
    if (!best.length) continue;
    const left = best[0].x0, right = best[best.length - 1].x1;
    const nameCell = hits.filter(h => h.key === 'name' && h.x1 <= left && left - h.x1 < 160).pop();
    const head = {}; for (const h of best) if (!(h.key in head)) head[h.key] = h.x;
    if (nameCell) head.name = nameCell.x;
    const setups = SETUP_COLS.filter(k => k in head);
    if (!(setups.length >= 2 || (setups.length >= 1 && ('sqft' in head || 'dims' in head)) || ('name' in head && 'sqft' in head && 'dims' in head))) continue;
    const x0 = (nameCell ? nameCell.x0 : left - 150) - 12, x1 = right + 70;
    const others = hits.filter(h => h.x > left && h.x < x1 && !best.includes(h) || (h.key && best.includes(h) && head[h.key] !== h.x)).map(h => h.x);
    const prefix = nameCell && /salon/i.test(nameCell.text) ? 'Salon ' : '';
    const keys = Object.keys(head).filter(k => k !== 'name');
    let misses = 0, j = i + 1, got = 0;
    for (; j < lines.length && misses < 3; j++) {
      const row = readRow(lines[j].cells.filter(c => c.x0 >= x0 && c.x0 <= x1), head, keys, others);
      if (!row) { misses++; continue; }
      misses = 0; got++; row.name = prefix + row.name; row.cols = setups; row.y = lines[j].y; row.y0 = lines[i].y; row.x0 = x0; row.x1 = x1;
      if (!rooms.some(r => norm(r.name) === norm(row.name))) rooms.push(row);
    }
    if (got) i = j - misses - 1;
  }
  return rooms;
}
const score = run => run.filter(h => SETUP_COLS.includes(h.key) || h.key === 'sqft' || h.key === 'dims').length;

function readRow(cells, head, keys, others) {
  if (cells.length < 2) return null;
  const first = cells[0].text.trim();
  if ('name' in head) { // a named column: room numbers like "101" are names too
    const mid = (cells[0].x0 + cells[0].x1) / 2;
    if (keys.some(k => Math.abs(head[k] - mid) < Math.abs(head.name - mid))) return null;
    if (!/^[A-Za-z0-9]/.test(first) || first.length > 40 || /^[\d,.]{5,}$/.test(first)) return null;
  } else if (!/[a-z]{2,}/i.test(first) || /^\d/.test(first)) return null;
  const room = { name: first.replace(/\s+/g, ' '), caps: {}, from: 'chart' };
  let got = 0; const ints = [];
  for (const c of cells.slice(1)) {
    const d = c.text.match(DIMS);
    if (d && /['\u2032\u2019]|ft|feet/i.test(c.text) && !room.dims) { room.dims = [parseFloat(d[1]), parseFloat(d[2])]; got++; continue; }
    if (d) continue;
    if (/^\s*[\d,]+\s*$/.test(c.text)) ints.push({ v: num(c.text), x: (c.x0 + c.x1) / 2 });
  }
  const setups = keys.filter(k => k in SETUPS).sort((a, b) => head[a] - head[b]);
  const lastCol = setups.length && !keys.some(k => !(k in SETUPS) && head[k] > head[setups[0]]) && !others.some(o => o > head[setups[0]]);
  if (lastCol && ints.length >= setups.length + ('sqft' in head ? 1 : 0)) {
    // the capacity columns are the last ones on the line, so read them off the end in order
    const tail = ints.splice(ints.length - setups.length);
    setups.forEach((k, i) => { room.caps[k] = tail[i].v; got++; });
    if ('sqft' in head && ints.length) { room.sqft = ints[0].v; got++; }
  } else for (const c of ints) {
    let best = null, bd = Infinity;
    for (const k of keys) { const dd = Math.abs(head[k] - c.x); if (dd < bd) { bd = dd; best = k; } }
    if (!best || others.some(o => Math.abs(o - c.x) < bd)) continue;   // sits under a column we do not use
    if (best === 'sqft') { if (!room.sqft) room.sqft = c.v; }
    else if (best in SETUPS && !room.caps[best]) room.caps[best] = c.v;
    got++;
  }
  if (!got) return null;
  if (!room.sqft && room.dims) room.sqft = Math.round(room.dims[0] * room.dims[1]);
  return room;
}

// Reads the phrases printed on the drawing itself: names, and sizes sitting next to a name.
// Each phrase is { text, x0, y0, x1, y1, h } in page pixels.
export function readLabels(phrases) {
  const names = [], sizes = [];
  for (const p of phrases) {
    let text = p.text.replace(/\s+/g, ' ').trim();
    const d = text.match(DIMS), a = text.match(SQFT);
    const size = {};
    if (a) { size.sqft = num(a[1]); text = text.replace(a[0], ' '); }
    if (d) { size.dims = [parseFloat(d[1]), parseFloat(d[2])]; text = text.replace(d[0], ' '); }
    text = text.replace(/^[\s\-:,.()]+|[\s\-:,.()]+$/g, '');
    const isName = ((text.match(/[a-z]/gi) || []).length >= 3 || /^\d{2,4}[A-Z]{0,3}$/i.test(text)) && text.split(' ').length <= 6;
    if (isName) names.push({ ...p, text, ...size, sized: !!(size.dims || size.sqft) });
    else if (size.dims || size.sqft) sizes.push({ ...p, ...size });
  }
  // two-line names: "Grand Roost" over "Ballroom"
  names.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  const merged = [];
  for (const n of names) {
    const up = merged.find(m => !m.sized && Math.abs(m.h - n.h) <= 0.25 * Math.max(m.h, n.h)
      && n.y0 - m.y1 < 0.9 * n.h && n.y0 - m.y1 > -0.4 * n.h
      && Math.abs((m.x0 + m.x1) / 2 - (n.x0 + n.x1) / 2) < Math.max(m.x1 - m.x0, n.x1 - n.x0) * 0.5 + n.h);
    if (up) {
      up.text += ' ' + n.text; up.x0 = Math.min(up.x0, n.x0); up.x1 = Math.max(up.x1, n.x1); up.y1 = n.y1;
      if (n.dims) up.dims = n.dims; if (n.sqft) up.sqft = n.sqft; up.sized = n.sized;
    } else merged.push({ ...n });
  }
  // a size belongs to the nearest name, if it is close
  for (const s of sizes) {
    const sx = (s.x0 + s.x1) / 2, sy = (s.y0 + s.y1) / 2;
    let best = null, bd = Infinity;
    for (const m of merged) {
      const dx = Math.max(m.x0 - sx, 0, sx - m.x1), dy = Math.max(m.y0 - sy, 0, sy - m.y1);
      const dist = Math.hypot(dx, dy);
      if (dist < bd) { bd = dist; best = m; }
    }
    if (best && bd < 4 * Math.max(best.h, s.h)) { if (s.dims && !best.dims) best.dims = s.dims; if (s.sqft && !best.sqft) best.sqft = s.sqft; }
  }
  return merged.map(m => ({ name: m.text, dims: m.dims || null, sqft: m.sqft || (m.dims ? Math.round(m.dims[0] * m.dims[1]) : null),
    cx: (m.x0 + m.x1) / 2, cy: (m.y0 + m.y1) / 2, h: m.h }));
}

// Joins the names on the drawing with the rows of the chart.
// With a big chart, only names the chart knows (and lobbies) are kept: a drawing that size is full of other words.
export function mergeRooms(labels, chart, used = new Set()) {
  const rooms = [], flags = [], strict = chart.length >= 8, seen = new Set();
  for (const l of labels) {
    const bare = l.name.replace(/^(meeting\s+)?room\s+/i, ''), key = norm(bare);
    let row = chart.find(c => norm(c.name) === key);
    if (!row && /[a-z]{3,}/i.test(bare) && !/\d/.test(bare))
      row = chart.find(c => { const n = norm(c.name); return key.length >= 6 && n.length >= 6 && Math.min(n.length, key.length) / Math.max(n.length, key.length) >= 0.6 && (n.includes(key) || key.includes(n)); });
    if (row && (used.has(row) || rooms.some(o => o.row === row))) continue;   // already placed, here or on an earlier floor
    let plain = titleCase(bare);
    if (!row && strict) { // a lobby or concourse: keep one of each, under a clean name
      const m = bare.match(/(grand\s+)?(lobby|foyer|pre-?function|concourse|atrium)/i); if (!m) continue;
      plain = titleCase(m[0].toUpperCase()); if (seen.has(plain)) continue; seen.add(plain);
    }
    const r = { name: row ? row.name : plain, cx: l.cx, cy: l.cy, dims: l.dims, sqft: l.sqft, caps: {}, cols: [], row: row || null, guessed: !!l.guessed, source: l.sqft ? 'printed on the drawing' : '' };
    if (row) {
      r.caps = row.caps; r.cols = row.cols || [];
      if (row.sqft && l.sqft && Math.abs(row.sqft - l.sqft) / row.sqft > 0.05)
        flags.push({ kind: 'two-sizes', room: r.name, text: `${r.name}: the chart says ${row.sqft.toLocaleString()} sq ft and the drawing says ${l.sqft.toLocaleString()} sq ft.` });
      if (row.sqft) { r.sqft = row.sqft; r.source = 'capacity chart'; }
      if (row.dims) r.dims = row.dims;
    }
    r.bookable = !NOT_BOOKABLE.test(r.name); r.foyer = FOYER.test(r.name);
    rooms.push(r);
  }
  return { rooms, flags };
}
const titleCase = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());

// Optical reading swaps look-alike characters. If a token is one swap away from exactly one room in the chart, it is that room.
const LOOKALIKE = { 8: 'B', B: '8', 0: 'OD', O: '0', D: '0', 1: 'IL', I: '1', L: '1', 5: 'S', S: '5', 6: 'G', G: '6', 2: 'Z', Z: '2' };
export function fixName(text, known) {
  const t = text.toUpperCase();
  if (!/^[A-Z0-9]{3,6}$/.test(t) || !/\d/.test(t) || known.has(t.toLowerCase())) return text;
  const hits = new Set();
  for (let i = 0; i < t.length; i++) for (const c of LOOKALIKE[t[i]] || '') { const u = t.slice(0, i) + c + t.slice(i + 1); if (known.has(u.toLowerCase())) hits.add(u); }
  return hits.size === 1 ? [...hits][0] : text;
}

// A divisible room has pieces: 146A, 146B, 146C. When the chart lists pieces the reading missed, and the pieces it did
// find sit alone in one open space, the missing ones are placed by symmetry. These are guesses and are marked as such.
export function inferSiblings(rooms, chart, zone, gw, T) {
  const names = new Set(chart.map(c => norm(c.name))), groups = new Map(), out = [];
  for (const c of chart) { const m = c.name.match(/^(.*[\d\s])([A-I])$/); if (m) { if (!groups.has(m[1])) groups.set(m[1], []); groups.get(m[1]).push(m[2]); } }
  const placed = new Map(rooms.filter(r => r.placed).map(r => [norm(r.name), r]));
  for (const [base, letters] of groups) {
    letters.sort();
    if (letters.length < 2 || letters.length > 3 || !names.has(norm(base + letters.join('')))) continue;
    const got = letters.map(l => placed.get(norm(base + l)) || null), found = got.filter(Boolean);
    if (!found.length || found.length === letters.length) continue;
    const comp = found[0].comp;
    if (found.some(r => r.comp !== comp) || rooms.some(r => r.placed && r.comp === comp && !found.includes(r))) continue;
    const ids = new Set(found.map(r => rooms.indexOf(r) + 1)); let cx = 0, cy = 0, n = 0;
    for (let i = 0; i < zone.length; i++) if (ids.has(zone[i])) { cx += i % gw; cy += (i / gw) | 0; n++; }
    if (!n) continue; cx /= n; cy /= n;
    const S = got.map(r => r && [r.seed % gw, (r.seed / gw) | 0]), add = (k, p) => { got[k] = got[k] || 'new'; out.push({ k, p }); };
    const fresh = out.length;
    if (letters.length === 2) { const f = S[0] ? 0 : 1; add(1 - f, [2 * cx - S[f][0], 2 * cy - S[f][1]]); }
    else if (S[0] && S[1]) add(2, [2 * S[1][0] - S[0][0], 2 * S[1][1] - S[0][1]]);
    else if (S[1] && S[2]) add(0, [2 * S[1][0] - S[2][0], 2 * S[1][1] - S[2][1]]);
    else if (S[0] && S[2]) add(1, [(S[0][0] + S[2][0]) / 2, (S[0][1] + S[2][1]) / 2]);
    else if (S[0]) { add(1, [cx, cy]); add(2, [2 * cx - S[0][0], 2 * cy - S[0][1]]); }
    else if (S[2]) { add(1, [cx, cy]); add(0, [2 * cx - S[2][0], 2 * cy - S[2][1]]); }
    for (let j = out.length - 1; j >= fresh; j--) {
      const { k, p } = out[j], x = Math.round(p[0]), y = Math.round(p[1]);
      if (x < 0 || y < 0 || x >= gw || !ids.has(zone[y * gw + x])) { out.splice(j, 1); continue; }
      out[j] = { name: base + letters[k], cx: (x + 0.5) * T, cy: (y + 0.5) * T, h: T, dims: null, sqft: null, guessed: true };
    }
  }
  return out;
}

// Chart rows that never turned up on a drawing. A row like "146ABC" whose pieces did turn up becomes
// those pieces opened into one room. Anything else can be booked but not walked to.
export function addChartOnly(rooms, chart, used) {
  const byName = new Map(rooms.filter(r => r.placed).map(r => [norm(r.name), r]));
  const chartNames = new Set(chart.map(c => norm(c.name)));
  for (const r of rooms) r.atoms = [norm(r.name)];
  for (const c of chart) {
    if (used.has(c)) continue;
    const r = { name: c.name, cx: null, cy: null, dims: c.dims || null, sqft: c.sqft || null, caps: c.caps, cols: c.cols || [], source: 'capacity chart',
      bookable: !NOT_BOOKABLE.test(c.name), foyer: false, placed: false, offPlan: true, atoms: [norm(c.name)] };
    const m = c.name.replace(/\s+with\s+pre-?function$/i, '').match(/^(.*?)([A-I]{2,})$/);
    if (m) {
      const names = [...m[2]].map(ch => norm(m[1] + ch));
      if (names.every(n => chartNames.has(n) || byName.has(n))) {
        r.atoms = names;
        const parts = names.map(n => byName.get(n));
        if (parts.every(Boolean) && new Set(parts.map(p => p.floor)).size === 1) {
          r.parts = parts; r.placed = true; r.offPlan = false; r.floor = parts[0].floor; r.combined = true;
          r.seed = parts[parts.length >> 1].seed; r.tiles = parts.reduce((a, p) => a + p.tiles, 0);
          r.box = [Math.min(...parts.map(p => p.box[0])), Math.min(...parts.map(p => p.box[1])), Math.max(...parts.map(p => p.box[2])), Math.max(...parts.map(p => p.box[3]))];
          r.mid = [parts.reduce((a, p) => a + p.mid[0] * p.tiles, 0) / r.tiles, parts.reduce((a, p) => a + p.mid[1] * p.tiles, 0) / r.tiles];
        }
      }
    }
    rooms.push(r);
  }
  return rooms;
}

// ---------- the grid ----------

// Decides which tiles are wall. lum is one byte per pixel, skip marks pixels under printed text.
export function buildWalls(lum, skip, W, H, T) {
  const gw = Math.floor(W / T), gh = Math.floor(H / T), wall = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let lo = 255, hi = 0, n = 0;
    for (let y = gy * T; y < gy * T + T; y++) for (let x = gx * T, i = y * W + x; x < gx * T + T; x++, i++) {
      if (skip[i]) continue; const v = lum[i]; n++; if (v < lo) lo = v; if (v > hi) hi = v;
    }
    if (!n) continue;
    const cut = lo < 120 ? 120 : (hi - lo > 70 ? (hi + lo) / 2 : -1);
    if (cut < 0) continue;
    let dark = 0;
    for (let y = gy * T; y < gy * T + T; y++) for (let x = gx * T, i = y * W + x; x < gx * T + T; x++, i++) if (!skip[i] && lum[i] < cut) dark++;
    if (dark >= Math.max(3, T >> 1)) wall[gy * gw + gx] = 1;
  }
  return { wall, gw, gh };
}

// Drops specks: unread lettering, pillars and the dashes of an airwall are not walls you walk into.
export function despeckle(wall, gw, gh, min) {
  const seen = new Uint8Array(gw * gh), q = new Int32Array(gw * gh); let dropped = 0;
  for (let s = 0; s < gw * gh; s++) {
    if (!wall[s] || seen[s]) continue;
    let head = 0, tail = 0; q[tail++] = s; seen[s] = 1;
    while (head < tail) {
      const i = q[head++], x = i % gw, y = (i / gw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx; if (wall[j] && !seen[j]) { seen[j] = 1; q[tail++] = j; }
      }
    }
    if (tail < min) { for (let k = 0; k < tail; k++) wall[q[k]] = 0; dropped++; }
  }
  return dropped;
}

// Cuts the grid down to the part of the page that holds the placed rooms, plus a margin.
export function cropGrid(zone, gw, gh, rooms, pad = 14) {
  const placed = rooms.filter(r => r.placed && r.tiles);
  if (!placed.length) return { zone, gw, gh, dx: 0, dy: 0 };
  const x0 = Math.max(0, Math.min(...placed.map(r => r.box[0])) - pad), y0 = Math.max(0, Math.min(...placed.map(r => r.box[1])) - pad);
  const x1 = Math.min(gw - 1, Math.max(...placed.map(r => r.box[2])) + pad), y1 = Math.min(gh - 1, Math.max(...placed.map(r => r.box[3])) + pad);
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1, out = new Int32Array(nw * nh);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) out[y * nw + x] = zone[(y + y0) * gw + x + x0];
  for (const r of placed) {
    const sx = r.seed % gw - x0, sy = ((r.seed / gw) | 0) - y0; r.seed = sy * nw + sx;
    r.box = [r.box[0] - x0, r.box[1] - y0, r.box[2] - x0, r.box[3] - y0]; r.mid = [r.mid[0] - x0, r.mid[1] - y0];
  }
  return { zone: out, gw: nw, gh: nh, dx: x0, dy: y0 };
}

export function dilate(wall, gw, gh, r) {
  let cur = wall;
  for (let k = 0; k < r; k++) {
    const next = new Uint8Array(cur);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) if (cur[y * gw + x]) {
      if (x > 0) next[y * gw + x - 1] = 1; if (x < gw - 1) next[y * gw + x + 1] = 1;
      if (y > 0) next[(y - 1) * gw + x] = 1; if (y < gh - 1) next[(y + 1) * gw + x] = 1;
    }
    cur = next;
  }
  return cur;
}

function components(block, gw, gh) {
  const comp = new Int32Array(gw * gh).fill(-1); const info = []; const q = new Int32Array(gw * gh);
  for (let s = 0; s < gw * gh; s++) {
    if (block[s] || comp[s] >= 0) continue;
    const id = info.length; let head = 0, tail = 0, size = 0, edge = false; q[tail++] = s; comp[s] = id;
    while (head < tail) {
      const i = q[head++], x = i % gw, y = (i / gw) | 0; size++;
      if (x === 0 || y === 0 || x === gw - 1 || y === gh - 1) edge = true;
      if (x > 0 && !block[i - 1] && comp[i - 1] < 0) { comp[i - 1] = id; q[tail++] = i - 1; }
      if (x < gw - 1 && !block[i + 1] && comp[i + 1] < 0) { comp[i + 1] = id; q[tail++] = i + 1; }
      if (y > 0 && !block[i - gw] && comp[i - gw] < 0) { comp[i - gw] = id; q[tail++] = i - gw; }
      if (y < gh - 1 && !block[i + gw] && comp[i + gw] < 0) { comp[i + gw] = id; q[tail++] = i + gw; }
    }
    info.push({ size, edge });
  }
  return { comp, info };
}

function nearestFree(block, gw, gh, tx, ty, reach) {
  tx = Math.max(0, Math.min(gw - 1, tx)); ty = Math.max(0, Math.min(gh - 1, ty));
  for (let r = 0; r <= reach; r++)
    for (let y = ty - r; y <= ty + r; y++) for (let x = tx - r; x <= tx + r; x++) {
      if (x < 0 || y < 0 || x >= gw || y >= gh) continue;
      if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== r) continue;
      if (!block[y * gw + x]) return y * gw + x;
    }
  return -1;
}

// Finds the ground outside the building. Walls are thickened a lot first so an open entrance does not let the outside in.
export function outside(wall, gw, gh) {
  const R = Math.max(6, Math.round(Math.min(gw, gh) / 18));
  const block = dilate(wall, gw, gh, R);
  const { comp, info } = components(block, gw, gh);
  const out = new Uint8Array(gw * gh); let frontier = [];
  for (let i = 0; i < gw * gh; i++) if (!block[i] && info[comp[i]].edge) { out[i] = 1; frontier.push(i); }
  for (let k = 0; k < R && frontier.length; k++) {
    const next = [];
    for (const i of frontier) {
      const x = i % gw, y = (i / gw) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, y > 0 ? i - gw : -1, y < gh - 1 ? i + gw : -1])
        if (j >= 0 && !out[j] && !wall[j]) { out[j] = 1; next.push(j); }
    }
    frontier = next;
  }
  return out;
}

// Gives every named room the tiles it owns.
// zone: -2 wall, -1 outside, 0 shared indoor floor, n room number n (1-based index into rooms).
export function segment(wall, gw, gh, rooms, T) {
  const out = outside(wall, gw, gh);
  let best = null;
  for (const r of [2, 1, 3]) {
    const block = dilate(wall, gw, gh, r);
    const { comp, info } = components(block, gw, gh);
    const seeds = rooms.map(rm => rm.cx == null ? -1 : nearestFree(block, gw, gh, Math.floor(rm.cx / T), Math.floor(rm.cy / T), 6));
    const byComp = new Map();
    seeds.forEach((s, i) => { if (s < 0 || out[s]) return; const c = comp[s]; if (!byComp.has(c)) byComp.set(c, []); byComp.get(c).push(i); });
    const alone = [...byComp.values()].filter(v => v.length === 1).length;
    if (!best || alone > best.alone) best = { r, block, comp, info, seeds, byComp, alone };
    if (alone === rooms.filter(rm => rm.cx != null).length) break;
  }
  const { block, comp, info, seeds, byComp } = best;
  const zone = new Int32Array(gw * gh);
  for (let i = 0; i < gw * gh; i++) zone[i] = block[i] ? -2 : (out[i] ? -1 : 0);
  rooms.forEach(rm => { rm.placed = false; rm.shared = false; });
  for (const [c, list] of byComp) {
    for (const i of list) { rooms[i].placed = true; rooms[i].shared = list.length > 1; rooms[i].seed = seeds[i]; rooms[i].comp = c; }
    for (let t = 0; t < gw * gh; t++) {
      if (comp[t] !== c || block[t] || out[t]) continue;
      if (list.length === 1) { zone[t] = list[0] + 1; continue; }
      const x = t % gw, y = (t / gw) | 0; let bi = list[0], bd = Infinity;
      for (const i of list) { const sx = seeds[i] % gw, sy = (seeds[i] / gw) | 0, d = (sx - x) ** 2 + (sy - y) ** 2; if (d < bd) { bd = d; bi = i; } }
      zone[t] = bi + 1;
    }
  }
  // give back the floor that thickening the walls took away
  let frontier = [];
  for (let i = 0; i < gw * gh; i++) if (zone[i] >= -1) frontier.push(i);
  while (frontier.length) {
    const next = [];
    for (const i of frontier) {
      const x = i % gw, y = (i / gw) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, y > 0 ? i - gw : -1, y < gh - 1 ? i + gw : -1]) {
        if (j < 0 || zone[j] !== -2 || wall[j]) continue;
        zone[j] = zone[i]; next.push(j);
      }
    }
    frontier = next;
  }
  rooms.forEach((rm, i) => {
    let n = 0, sx = 0, sy = 0, x0 = gw, y0 = gh, x1 = 0, y1 = 0;
    for (let t = 0; t < gw * gh; t++) if (zone[t] === i + 1) { const x = t % gw, y = (t / gw) | 0; n++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    rm.tiles = n; if (n) { rm.box = [x0, y0, x1, y1]; rm.mid = [sx / n, sy / n]; }
  });
  return { zone, thick: best.r };
}

// Works out feet per tile from the rooms whose size is printed, then measures the rest off the drawing.
export function applyScale(rooms) {
  const flags = [];
  const known = rooms.filter(r => r.placed && !r.shared && r.sqft && r.tiles > 3);
  if (!known.length) return { perTile: null, flags };
  const ratios = known.map(r => r.sqft / r.tiles).sort((a, b) => a - b);
  const perTile = ratios[ratios.length >> 1];
  for (const r of rooms) {
    if (!r.placed || !r.tiles) continue;
    r.measured = Math.round(r.tiles * perTile / 10) * 10;
    if (!r.sqft) { r.sqft = r.measured; r.source = 'measured off the drawing'; }
    else if (!r.shared && known.length >= 3 && Math.abs(r.measured - r.sqft) / r.sqft > 0.3)
      flags.push({ kind: 'drawing-disagrees', room: r.name, text: `${r.name}: stated as ${r.sqft.toLocaleString()} sq ft, but it measures about ${r.measured.toLocaleString()} sq ft on the drawing, going by the scale of the other rooms.` });
  }
  return { perTile, flags };
}

class Heap {
  constructor() { this.k = []; this.v = []; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v);
    while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, top = V[0], k = K.pop(), v = V.pop(), n = K.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; }
    return top; }
  get size() { return this.k.length; }
}

// Cheapest walk from one tile to every other. Walls can be crossed at a high price, which is how doors get cut.
export function walk(zone, gw, gh, from, wallCost) {
  const dist = new Float64Array(gw * gh).fill(Infinity), prev = new Int32Array(gw * gh).fill(-1), h = new Heap();
  dist[from] = 0; h.push(0, from);
  while (h.size) {
    const i = h.pop(), d = dist[i], x = i % gw, y = (i / gw) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, y > 0 ? i - gw : -1, y < gh - 1 ? i + gw : -1]) {
      if (j < 0) continue;
      const z = zone[j]; if (z === -2 && !wallCost) continue;
      const nd = d + (z === -2 ? wallCost : z === -1 ? 3 : 1);
      if (nd < dist[j]) { dist[j] = nd; prev[j] = i; h.push(nd, j); }
    }
  }
  return { dist, prev };
}

// Picks where the player starts and makes sure every room can be walked to.
// Where the drawing shows a closed door, a doorway is cut through it. door[i] = 1 marks those tiles.
export function openDoors(zone, gw, gh, rooms) {
  const door = new Uint8Array(gw * gh);
  let start = -1;
  const foyer = rooms.findIndex(r => r.placed && r.foyer);
  if (foyer >= 0) start = rooms[foyer].seed;
  if (start < 0) { // biggest patch of shared indoor floor
    const block = new Uint8Array(gw * gh); for (let i = 0; i < gw * gh; i++) block[i] = zone[i] !== 0 ? 1 : 0;
    const { comp, info } = components(block, gw, gh); let bi = -1;
    info.forEach((c, i) => { if (bi < 0 || c.size > info[bi].size) bi = i; });
    if (bi >= 0) { let sx = 0, sy = 0, n = 0; for (let i = 0; i < gw * gh; i++) if (comp[i] === bi) { sx += i % gw; sy += (i / gw) | 0; n++; }
      start = nearestFree(block, gw, gh, Math.round(sx / n), Math.round(sy / n), Math.max(gw, gh)); }
  }
  if (start < 0) { const r = rooms.find(r => r.placed); start = r ? r.seed : zone.findIndex(z => z > -2); }
  const { prev } = walk(zone, gw, gh, start, 40);
  let cut = 0;
  for (const r of rooms) {
    if (!r.placed) continue;
    for (let i = r.seed; i >= 0 && i !== start; i = prev[i]) if (zone[i] === -2) { door[i] = 1; cut++; }
  }
  for (let i = 0; i < gw * gh; i++) if (door[i]) zone[i] = 0;
  return { door, start, cut };
}

export function route(zone, gw, gh, from, to) {
  const { prev, dist } = walk(zone, gw, gh, from, 0);
  if (!isFinite(dist[to])) return [];
  const path = []; for (let i = to; i >= 0; i = prev[i]) { path.push(i); if (i === from) break; }
  return path.reverse();
}

// ---------- who gets which room ----------

export function capacity(room, setup) {
  if (room.caps && room.caps[setup]) return { n: room.caps[setup], from: 'chart' };
  // the chart has a column for this setup and leaves this room blank: the venue does not offer it there
  if (room.cols && room.cols.includes(setup)) return { n: 0, from: 'chart' };
  if (!room.sqft) return { n: 0, from: 'none' };
  return { n: Math.floor(room.sqft / SETUPS[setup].sqft), from: 'rule' };
}

// Biggest sessions pick first. Each takes the smallest free room that holds it.
export function assign(rooms, sessions) {
  const bookable = rooms.filter(r => r.bookable && r.sqft);
  const foyer = rooms.find(r => r.foyer) || null;
  const taken = new Map(bookable.map(r => [r, []]));
  const busy = [];                                             // { atoms, session }: a divided room blocks its pieces and the reverse
  const atomsOf = r => r.atoms || [norm(r.name)];
  const out = [];
  const order = sessions.filter(s => s.setup && s.count != null).sort((a, b) => b.count - a.count || a.dayIndex - b.dayIndex || a.start - b.start || a.id - b.id);
  let pick = 0;
  for (const s of order) {
    pick++;
    const clash = new Set(busy.filter(b => b.s.dayIndex === s.dayIndex && b.s.start < s.end && s.start < b.s.end).flatMap(b => b.atoms));
    const free = bookable.filter(r => !atomsOf(r).some(a => clash.has(a)));
    const opts = free.map(r => ({ room: r, cap: capacity(r, s.setup) })).filter(o => o.cap.n > 0).sort((a, b) => a.cap.n - b.cap.n || a.room.sqft - b.room.sqft);
    const fits = opts.filter(o => o.cap.n >= s.count);
    const a = { session: s, pick, room: null, cap: null, flags: [], why: '' };
    const need = `${s.count} people in ${SETUPS[s.setup].label}`;
    if (fits.length) {
      let choice = fits[0];
      if (s.type === 'board') choice = fits.find(o => /board|conference/i.test(o.room.name)) || choice;
      a.room = choice.room; a.cap = choice.cap;
      const smaller = opts.filter(o => o.cap.n < s.count).pop();
      a.why = `${need}. ${choice.room.name} holds ${choice.cap.n.toLocaleString()} that way (${capWhy(choice, s.setup)}). `
        + (smaller ? `The next smaller free room, ${smaller.room.name}, holds ${smaller.cap.n.toLocaleString()}.` : 'No smaller room was free.');
      const fill = s.count / choice.cap.n;
      if (fill > 0.9) a.flags.push({ kind: 'tight', text: `Tight: ${Math.round(fill * 100)}% of what the room holds.` });
      else if (fill < 0.35) a.flags.push({ kind: 'roomy', text: `Roomy: only ${Math.round(fill * 100)}% full. It was the smallest room free at that hour.` });
    } else if (opts.length) {
      const choice = opts[opts.length - 1];
      a.room = choice.room; a.cap = choice.cap;
      a.why = `${need}. No free room holds that. ${choice.room.name} is the largest one free and holds ${choice.cap.n.toLocaleString()} (${capWhy(choice, s.setup)}).`;
      a.flags.push({ kind: 'short', text: `Short by ${(s.count - choice.cap.n).toLocaleString()} ${s.setup === 'reception' ? 'people' : 'seats'}.` });
    } else {
      a.why = `${need}. Every room that can be set that way is already taken at that hour.`;
      a.flags.push({ kind: 'none', text: 'No room free.' });
    }
    if (a.room) { taken.get(a.room).push(s); busy.push({ atoms: atomsOf(a.room), s }); }
    out.push(a);
  }
  for (const s of sessions) {
    if (s.setup && s.count == null) out.push({ session: s, pick: null, room: null, cap: null, flags: [{ kind: 'none', text: 'No headcount, so no room picked.' }], why: 'The agenda gives no count for this session and no total attendance to estimate from.' });
    if (!s.setup) out.push({ session: s, pick: null, room: foyer, cap: null, flags: [], why: foyer ? `A ${TYPE_LABEL[s.type]} does not get a meeting room. It goes in the ${foyer.name}.` : `A ${TYPE_LABEL[s.type]} does not get a meeting room.`, unroomed: true });
  }
  // the same room changing setup with little time to reset
  for (const [room, list] of taken) {
    list.sort((a, b) => a.dayIndex - b.dayIndex || a.start - b.start);
    for (let i = 1; i < list.length; i++) {
      const p = list[i - 1], n = list[i];
      if (p.dayIndex === n.dayIndex && p.setup !== n.setup && n.start - p.end < 30) {
        const a = out.find(o => o.session === n);
        a.flags.push({ kind: 'flip', text: `Room flip: ${room.name} goes from ${SETUPS[p.setup].label} to ${SETUPS[n.setup].label} in ${n.start - p.end} minutes.` });
      }
    }
  }
  out.sort((a, b) => a.session.dayIndex - b.session.dayIndex || a.session.start - b.session.start || a.session.id - b.session.id);
  return out;
}
function capWhy(o, setup) {
  return o.cap.from === 'chart' ? "the venue's own chart" : `${o.room.sqft.toLocaleString()} sq ft at ${SETUPS[setup].sqft} sq ft a person`;
}

export function toCSV(assignments) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Day', 'Start', 'End', 'Session', 'Type', 'People', 'Count from', 'Setup', 'Room', 'Room holds', 'Notes']];
  for (const a of assignments) {
    const s = a.session;
    rows.push([s.day, fmtTime(s.start), fmtTime(s.end), s.title, TYPE_LABEL[s.type], s.count ?? '', s.estimated ? 'estimated' : (s.count != null ? 'agenda' : ''),
      s.setup ? SETUPS[s.setup].label : '', a.room ? a.room.name : '', a.cap ? a.cap.n : '', a.flags.map(f => f.text).join(' ')]);
  }
  return rows.map(r => r.map(q).join(',')).join('\n');
}
