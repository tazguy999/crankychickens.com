// Glue for The Pecking Order page: reads the two files in the browser, runs the rules, starts the world.
import * as pdfjs from './vendor/pdf.min.mjs';
import * as PO from './pecking-order.js';
import { createWorld } from './world.js';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.min.mjs', import.meta.url).href;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let world = null, state = null;

// ---------- reading PDFs ----------

async function openPdf(buf) { return pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise; }

// Printed text of one page, as phrases with positions (in PDF points, top-left origin), grouped into lines.
async function pageText(page) {
  const vp = page.getViewport({ scale: 1 }), tc = await page.getTextContent();
  const items = [];
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) continue;
    const m = pdfjs.Util.transform(vp.transform, it.transform), h = Math.hypot(m[2], m[3]) || 8;
    items.push({ text: it.str, x0: m[4], x1: m[4] + it.width, y0: m[5] - h, y1: m[5], h });
  }
  return { ...toLines(items), items, vp };
}
function toLines(items, gap = 0.6) {
  items = items.slice().sort((a, b) => a.y1 - b.y1 || a.x0 - b.x0);
  const lines = [];
  for (const it of items) {
    const line = lines.find(l => Math.abs(l.y - it.y1) < 0.5 * Math.max(l.h, it.h));
    if (line) line.items.push(it); else lines.push({ y: it.y1, h: it.h, items: [it] });
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x0 - b.x0); l.cells = [];
    for (const it of l.items) {
      const last = l.cells[l.cells.length - 1];
      if (last && it.x0 - last.x1 < gap * it.h) { last.text += (it.x0 - last.x1 > 0.15 * it.h && !/\s$/.test(last.text) ? ' ' : '') + it.text; last.x1 = Math.max(last.x1, it.x1); last.y0 = Math.min(last.y0, it.y0); }
      else l.cells.push({ ...it });
    }
    l.text = l.cells.map(c => c.text.trim()).join('  ');
  }
  return { lines, phrases: lines.flatMap(l => l.cells) };
}

// Draws a page (or a box cut from it, given in points) at a scale and hands back its brightness, one byte a pixel.
async function draw(page, scale, box) {
  const v1 = page.getViewport({ scale: 1 }); box = box || [0, 0, v1.width, v1.height];
  const W = Math.max(1, Math.round((box[2] - box[0]) * scale)), H = Math.max(1, Math.round((box[3] - box[1]) * scale));
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  await page.render({ canvasContext: ctx, canvas, viewport: page.getViewport({ scale, offsetX: -box[0] * scale, offsetY: -box[1] * scale }) }).promise;
  return { canvas, ctx, W, H, scale, box };
}
function brightness(d) {
  const px = d.ctx.getImageData(0, 0, d.W, d.H).data, lum = new Uint8Array(d.W * d.H);
  for (let i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8;
  return lum;
}
function mask(skip, W, H, boxes, k, padX = 2, padY = 1) {
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor(b.x0 * k - padX)), x1 = Math.min(W, Math.ceil(b.x1 * k + padX)), y0 = Math.max(0, Math.floor(b.y0 * k - padY)), y1 = Math.min(H, Math.ceil((b.y1 + (b.h || 0) * 0.3) * k + padY));   // room for the tails of g, p and y
    for (let y = y0; y < y1; y++) skip.fill(1, y * W + x0, y * W + x1);
  }
}

// ---------- reading lettering that is drawn, not typed ----------

let ocrWorker = null;
async function ocr(page, box, status, want = 6) {
  if (!ocrWorker) {
    status('Fetching the reading glasses (about 6 MB, once)&hellip;');
    const T = await import('./vendor/ocr/tesseract.esm.min.js'), at = n => new URL('./vendor/ocr/' + n, import.meta.url).href;
    // the language data is kept as text so any host will serve it: base64 of the gzipped file
    const b64 = await (await fetch(at('eng.traineddata.gz.b64.txt'))).text(), zipped = Uint8Array.from(atob(b64.trim()), c => c.charCodeAt(0));
    const data = new Uint8Array(await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    // handed over as a blob address; the '#' makes the reader's own "/eng.traineddata" suffix a fragment, which a fetch ignores
    ocrWorker = await (T.createWorker || T.default.createWorker)('eng', 1, { workerPath: at('worker.min.js'), corePath: at(''), langPath: URL.createObjectURL(new Blob([data])) + '#', gzip: false, workerBlobURL: false, cacheMethod: 'none' });
    await ocrWorker.setParameters({ tessedit_pageseg_mode: '11' });
  }
  const w = box[2] - box[0], h = box[3] - box[1], scale = Math.min(want, Math.sqrt(22e6 / (w * h)));
  const d = await draw(page, scale, box);
  const { data } = await ocrWorker.recognize(d.canvas, {}, { blocks: true });
  const words = []; ocr.n = (ocr.n || 0) + 1; let ln = 0;
  for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) { ln++; for (const wd of l.words) {
    const text = wd.text.trim(); if (!text) continue;
    words.push({ text, line: ocr.n * 100000 + ln, conf: wd.confidence, x0: box[0] + wd.bbox.x0 / scale, x1: box[0] + wd.bbox.x1 / scale, y0: box[1] + wd.bbox.y0 / scale, y1: box[1] + wd.bbox.y1 / scale, h: (wd.bbox.y1 - wd.bbox.y0) / scale });
  } }
  return words;
}

// ---------- one floor ----------

// Builds the walkable grid for one page from a set of name labels (positions in points).
async function buildFloor(pg, phrases, hide, chart, used, o) {
  const v1 = pg.vp, scale = Math.min(o.render / v1.width, o.render / v1.height);
  const d = pg.grid && pg.grid.scale === scale ? pg.grid : (pg.grid = await draw(pg.page, scale));
  const lum = pg.lum && pg.lumScale === scale ? pg.lum : (pg.lum = brightness(d)); pg.lumScale = scale;
  const skip = new Uint8Array(d.W * d.H); mask(skip, d.W, d.H, hide, scale);
  const labels = PO.readLabels(phrases.map(p => ({ ...p, x0: p.x0 * scale, x1: p.x1 * scale, y0: p.y0 * scale, y1: p.y1 * scale, h: p.h * scale })));
  let T = o.tile, out = null;
  for (let pass = 0; pass < 3; pass++) {
    const { wall, gw, gh } = PO.buildWalls(lum, skip, d.W, d.H, T);
    if (o.speck) PO.despeckle(wall, gw, gh, o.speck);
    let merged = PO.mergeRooms(labels, chart, used);
    let seg = PO.segment(wall, gw, gh, merged.rooms, T);
    if (o.speck) { // pieces of divisible rooms that the reading missed
      const more = PO.inferSiblings(merged.rooms, chart, seg.zone, gw, T).map(l => ({ ...l, name: l.name }));
      if (more.length) { merged = PO.mergeRooms(labels.concat(more), chart, used); seg = PO.segment(wall, gw, gh, merged.rooms, T); }
    }
    const keep = merged.rooms.filter(r => r.placed), remap = new Int32Array(merged.rooms.length + 1);
    merged.rooms.forEach((r, i) => { remap[i + 1] = r.placed ? keep.indexOf(r) + 1 : 0; });
    for (let i = 0; i < seg.zone.length; i++) if (seg.zone[i] > 0) seg.zone[i] = remap[seg.zone[i]];
    const lost = merged.rooms.filter(r => !r.placed).map(r => r.name);
    const c = PO.cropGrid(seg.zone, gw, gh, keep);
    out = { rooms: keep, lost, flags: merged.flags.filter(f => keep.some(r => r.name === f.room)), zone: c.zone, gw: c.gw, gh: c.gh, tile: T };
    if (c.gw * c.gh <= 400000 || !keep.length) break;
    T = Math.ceil(T * Math.sqrt(c.gw * c.gh / 400000));            // too big to draw as one world: use coarser tiles
  }
  const sc = PO.applyScale(out.rooms); if (!o.speck) out.flags.push(...sc.flags); out.perTile = sc.perTile;
  if (out.rooms.length) { const doors = PO.openDoors(out.zone, out.gw, out.gh, out.rooms); out.door = doors.door; out.start = doors.start; out.doorsCut = doors.cut; }
  return out;
}

async function readBook(buf, status) {
  const doc = await openPdf(buf), n = Math.min(doc.numPages, 24), pages = [], chart = [];
  for (let i = 1; i <= n; i++) {
    status(`Reading page ${i} of ${n}&hellip;`);
    const page = await doc.getPage(i), text = await pageText(page), rows = PO.parseChart(text.lines);
    for (const r of rows) if (!chart.some(c => PO.norm(c.name) === PO.norm(r.name))) chart.push(r);
    pages.push({ no: i, page, ...text, rows });
  }
  const used = new Set(), floors = [], flags = [], lost = []; let words = 0, drawn = 0;
  for (const pg of pages) {
    words += pg.items.length;
    // is there a drawing on this page at all? look for ink that is not typed text
    const low = await draw(pg.page, Math.min(900 / pg.vp.width, 900 / pg.vp.height)), ll = brightness(low), sk = new Uint8Array(low.W * low.H);
    mask(sk, low.W, low.H, pg.items, low.scale, 3, 3);
    let ink = 0, x0 = low.W, y0 = low.H, x1 = 0, y1 = 0;
    for (let y = 0; y < low.H; y++) for (let x = 0; x < low.W; x++) { const i = y * low.W + x; if (!sk[i] && ll[i] < 140) { ink++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (ink / (low.W * low.H) < 0.004) continue;
    status(`Looking at the drawing on page ${pg.no}&hellip;`);
    // typed names first; table cells are not room labels
    const ty0 = pg.rows.length ? Math.min(...pg.rows.map(r => r.y0)) - 6 : 0, ty1 = pg.rows.length ? Math.max(...pg.rows.map(r => r.y)) + 6 : -1;
    const typed = pg.phrases.filter(p => p.y1 < ty0 || p.y0 > ty1);
    let f = await buildFloor(pg, typed, pg.items, chart, used, { render: 1760, tile: 12 });
    let how = 'typed';
    if (f.rooms.filter(r => r.bookable).length < 2) {
      status(`Page ${pg.no}: the room names are drawn, not typed. Reading them off the picture&hellip;`);
      const box = [Math.max(0, x0 / low.scale - 4), Math.max(0, y0 / low.scale - 4), Math.min(pg.vp.width, x1 / low.scale + 4), Math.min(pg.vp.height, y1 / low.scale + 4)];
      const known = new Set(chart.map(c => PO.norm(c.name)));
      const tidy = ws => ws.map(w => ({ ...w, text: w.text.toUpperCase().replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, '') })).filter(w => w.text).map(w => ({ ...w, text: PO.fixName(w.text, known) }));
      let seen = tidy(await ocr(pg.page, box, status, 6));
      const roomsIn = ws => new Set(ws.filter(w => w.conf >= 45 && known.has(w.text.toLowerCase())).map(w => w.text)).size;
      if (roomsIn(seen) >= 3 || !chart.length) {
        // a second look, closer in, in two halves: each pass misses different rooms
        const mid = (box[0] + box[2]) / 2;
        for (const half of [[box[0], box[1], Math.min(box[2], mid + 40), box[3]], [Math.max(box[0], mid - 40), box[1], box[2], box[3]]]) {
          status(`Page ${pg.no}: taking a closer look&hellip;`);
          for (const w of tidy(await ocr(pg.page, half, status, 8.4))) {
            const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
            const dup = seen.find(o => cx > o.x0 && cx < o.x1 && cy > o.y0 && cy < o.y1);
            if (!dup) seen.push(w); else if (known.has(w.text.toLowerCase()) && !known.has(dup.text.toLowerCase())) Object.assign(dup, w);
          }
        }
      }
      // words the reader put on one line make one name, unless they sit far apart
      const read = []; let cur = null;
      for (const w of seen.filter(w => w.conf >= 45).sort((a, b) => a.line - b.line || a.x0 - b.x0)) {
        if (cur && cur.line === w.line && w.x0 - cur.x1 < 1.0 * Math.max(cur.h, w.h)) { cur.text += ' ' + w.text; cur.x1 = w.x1; cur.y0 = Math.min(cur.y0, w.y0); cur.y1 = Math.max(cur.y1, w.y1); }
        else read.push(cur = { ...w });
      }
      const g = await buildFloor(pg, read, [...pg.items, ...seen.filter(w => w.conf >= 25)], chart, used, { render: 5200, tile: 8, speck: 9 });
      g.read = read.map(p => p.text);
      if (g.rooms.filter(r => r.bookable).length > f.rooms.filter(r => r.bookable).length) { f = g; how = 'read off the picture'; }
    }
    if (f.rooms.filter(r => r.bookable).length < (pg.rows.length ? 4 : chart.length ? 1 : 2)) continue;   // a small diagram beside a chart is not a floor
    drawn++;
    const top = pg.lines.slice().sort((a, b) => a.y - b.y).slice(0, 6);
    const title = (top.find(l => /level|floor/i.test(l.text) && l.text.length < 40) || top[0] || { text: '' }).text.replace(/\s+/g, ' ').trim();
    f.index = floors.length; f.page = pg.no; f.how = how; f.name = (title || `Page ${pg.no}`).toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
    for (const r of f.rooms) { r.floor = f.index; if (r.row) used.add(r.row); }
    flags.push(...f.flags); lost.push(...f.lost);
    floors.push(f);
  }
  const rooms = PO.addChartOnly(floors.flatMap(f => f.rooms), chart, used);
  return { pages: n, more: doc.numPages > n, words, floors, rooms, chart, flags, lost: [...new Set(lost)] };
}

async function readAgenda(file) {
  const buf = await file.arrayBuffer();
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    const doc = await openPdf(buf), lines = [];
    for (let i = 1; i <= Math.min(doc.numPages, 40); i++) lines.push(...(await pageText(await doc.getPage(i))).lines.map(l => l.text));
    return lines;
  }
  return new TextDecoder().decode(buf).split(/\r?\n/).map(l => l.replace(/","|",|,"/g, '  ').replace(/^"|"$/g, ''));
}

// ---------- the run ----------

function build(book, agendaLines, totalTyped) {
  const ag = PO.parseAgenda(agendaLines);
  const est = PO.estimateCounts(ag.sessions, totalTyped || ag.total);
  const assignments = PO.assign(book.rooms, ag.sessions);
  const seen = new Set(), slots = [];
  for (const s of ag.sessions.slice().sort((a, b) => a.dayIndex - b.dayIndex || a.start - b.start)) {
    const k = s.dayIndex + ':' + s.start; if (!seen.has(k)) { seen.add(k); slots.push({ dayIndex: s.dayIndex, day: s.day, start: s.start }); }
  }
  return { ...book, agenda: ag, total: est.total, notes: est.notes, assignments, slots };
}

async function run(planFile, agendaFile) {
  const out = $('out'), go = $('go'), demo = $('demo');
  const status = t => { out.innerHTML = `<p class="fine">${t}</p>`; };
  go.disabled = demo.disabled = true; status('Reading the floor plan&hellip;');
  try {
    const book = await readBook(await planFile.arrayBuffer(), status);
    if (!book.floors.length) throw new Error('No rooms were found on any drawing in this PDF. It needs room names on the drawing, and walls around them.');
    status('Reading the agenda&hellip;');
    const lines = await readAgenda(agendaFile);
    state = { book, lines };
    show(build(book, lines, PO.num($('total').value) || 0));
  } catch (e) {
    console.error(e);
    out.innerHTML = `<p class="err">${esc(e && e.message ? e.message : 'Something went wrong reading those files.')}</p>`;
  } finally { go.disabled = demo.disabled = false; }
}

// ---------- the page ----------

const tag = (kind, text) => `<span class="tag ${kind}">${esc(text)}</span>`;
const FLAGKIND = { short: 'bad', none: 'bad', flip: 'warn', tight: 'warn', roomy: 'dim' };
const list = (names, max = 12) => names.slice(0, max).join(', ') + (names.length > max ? ` and ${names.length - max} more` : '');

function show(m) {
  const out = $('out');
  if (world) { world.stop(); world = null; }
  const placed = m.rooms.filter(r => r.placed && !r.combined), bookable = m.rooms.filter(r => r.bookable && r.sqft);
  const offPlan = m.rooms.filter(r => r.offPlan && r.bookable);
  const roomed = m.assignments.filter(a => a.session.setup), ok = roomed.filter(a => a.room && !a.flags.some(f => f.kind === 'short'));
  const look = roomed.filter(a => a.flags.some(f => FLAGKIND[f.kind] !== 'dim')).length;
  const guessed = m.agenda.sessions.filter(s => s.estimated).length;

  if (!bookable.length) {
    out.innerHTML = `<p class="err">The drawing has room names but no sizes, and there is no capacity chart in the PDF, so there is nothing to work capacity out from.</p>
      <p class="fine">Tell us the size of one room and the rest will be measured off the drawing at the same scale.</p>
      <div class="row" style="margin-top:.8rem"><select id="kroom">${placed.map((r, i) => `<option value="${i}">${esc(r.name)}</option>`).join('')}</select>
      <input id="ksq" type="text" inputmode="numeric" placeholder="square feet" style="flex:0 1 9rem"><button id="kgo" type="button">Measure the rest</button></div>`;
    $('kgo').onclick = () => {
      const v = PO.num($('ksq').value), r = placed[+$('kroom').value]; if (!(v > 0) || !r) return;
      r.sqft = v; r.source = 'typed in by you';
      for (const f of m.floors) PO.applyScale(f.rooms);
      show(build(state.book, state.lines, PO.num($('total').value) || 0));
    };
    return;
  }
  if (!m.agenda.sessions.length) { out.innerHTML = '<p class="err">No sessions were found in the agenda. Each session needs a time range on its line, like &ldquo;9:00 AM - 10:00 AM Opening Keynote (400)&rdquo;.</p>'; return; }

  const checks = [];
  for (const f of m.flags) checks.push(f.text);
  const read = m.floors.filter(f => f.how !== 'typed');
  if (read.length) checks.push(`The room names on ${read.length === 1 ? 'page ' + read[0].page : 'pages ' + read.map(f => f.page).join(', ')} are drawn, not typed, so they were read off the picture. That misses some and can misread a digit. Check the room list against the drawing.`);
  if (offPlan.length) checks.push(`${offPlan.length} rooms are in the capacity chart but were not found on a drawing: ${list(offPlan.map(r => r.name))}. They can still be assigned, but you cannot walk to them.`);
  const shared = placed.filter(r => r.shared);
  if (shared.length) checks.push(`${shared.length} rooms sit in an open space with other names and no solid wall between them, as with airwalls. Each such space was split between its names by nearest name: ${list(shared.map(r => r.name))}.`);
  const guess = placed.filter(r => r.guessed);
  if (guess.length) checks.push(`${guess.length} rooms were not read off the drawing but are in the chart as pieces of a divisible room, so they were placed by symmetry next to the pieces that were read: ${list(guess.map(r => r.name))}. Their position is a guess.`);
  for (const n of m.notes) checks.push(n);
  if (!m.total && m.agenda.sessions.some(s => s.setup && s.count == null)) checks.push('Some sessions have no headcount and the agenda gives no total attendance. Type a total above and run it again.');

  const floorOf = r => { const p = r.parts ? r.parts[0] : r; return r.placed && m.floors.length > 1 ? m.floors[p.floor].name : ''; };
  const days = [...new Set(m.assignments.map(a => a.session.dayIndex))];
  const rows = d => m.assignments.filter(a => a.session.dayIndex === d).map(a => {
    const s = a.session, i = m.assignments.indexOf(a);
    return `<tr><td>${esc(PO.fmtTime(s.start))}<br><span class="src">to ${esc(PO.fmtTime(s.end))}</span></td>
      <td><b>${esc(s.title)}</b><br><span class="src">${esc(PO.TYPE_LABEL[s.type])}${s.setup ? ' &middot; ' + esc(PO.SETUPS[s.setup].label) : ''}</span>
        <details><summary>why</summary><p class="src">${esc(a.why)}${s.basis && s.estimated ? ' Headcount: ' + esc(s.basis) + '.' : ''}${a.pick ? ` It picked ${ordinal(a.pick)} of ${roomed.length}.` : ''}</p></details></td>
      <td class="n">${s.count != null ? s.count.toLocaleString() : '&mdash;'}${s.estimated ? '<br>' + tag('dim', 'guess') : ''}</td>
      <td>${a.room ? `<b>${esc(a.room.name)}</b>${floorOf(a.room) ? `<br><span class="src">${esc(floorOf(a.room))}</span>` : ''}` : '<b>&mdash;</b>'}${a.cap ? `<br><span class="src">holds ${a.cap.n.toLocaleString()}${a.cap.from === 'chart' ? ', by the chart' : ', by rule'}</span>` : ''}
        ${a.flags.map(f => '<br>' + tag(FLAGKIND[f.kind] || 'dim', f.kind === 'none' ? 'no room' : f.kind) + ` <span class="src">${esc(f.text)}</span>`).join('')}
        ${a.room && a.room.placed ? `<br><button class="ghost" type="button" data-lead="${i}">Lead me there</button>` : ''}</td></tr>`;
  }).join('');
  const roomRows = m.rooms.filter(r => r.bookable || r.placed).map(r => `<tr><td>${esc(r.name)}</td><td>${r.dims ? esc(r.dims[0] + "' x " + r.dims[1] + "'") : '&mdash;'}</td><td class="n">${r.sqft ? r.sqft.toLocaleString() : '&mdash;'}</td>
    <td><span class="src">${esc(r.source || 'no size found')}${r.bookable ? '' : ' &middot; not a meeting room'}${r.combined ? ' &middot; ' + r.parts.length + ' rooms opened into one' : ''}${!r.placed ? ' &middot; not on the map' : floorOf(r) ? ' &middot; ' + esc(floorOf(r)) : ''}${r.measured && !r.shared && r.source !== 'measured off the drawing' ? ' &middot; measures about ' + r.measured.toLocaleString() + ' on the drawing' : ''}</span></td></tr>`).join('');

  out.innerHTML = `
    <div class="stats">
      <div class="stat"><b>${bookable.length}</b><span>ways to book a room</span></div>
      <div class="stat"><b>${m.agenda.sessions.length}</b><span>sessions read</span></div>
      <div class="stat"><b>${ok.length}/${roomed.length}</b><span>fit a room</span></div>
      <div class="stat ${look ? 'hot' : ''}"><b>${look}</b><span>need a look</span></div>
      <div class="stat ${guessed ? 'hot' : ''}"><b>${guessed}</b><span>headcounts guessed</span></div>
    </div>
    <div class="block">
      <h2>Walk it</h2>
      <p>Your floor plan, as a place. Arrow keys or WASD to walk, or tap where you want to go. Rooms fill up for the hour on the clock. Press V to switch between the two views.</p>
      ${m.floors.length > 1 ? `<div class="floors" role="tablist" aria-label="Level">${m.floors.map((f, i) => `<button type="button" role="tab" class="ghost" data-floor="${i}">${esc(f.name)}</button>`).join('')}</div>` : ''}
      <div class="floors" role="group" aria-label="View"><button type="button" class="ghost" data-view="top">Top-down</button><button type="button" class="ghost" data-view="slant">Zaxxon-style</button></div>
      <div class="stage"><canvas id="world" aria-label="A top-down, walkable drawing of the floor plan. Every room and assignment it shows is also in the tables below."></canvas>
        <div class="pad" aria-hidden="true"><button type="button" data-pad="0,-1" style="grid-area:u">&#9650;</button><button type="button" data-pad="-1,0" style="grid-area:l">&#9664;</button><button type="button" data-pad="1,0" style="grid-area:r">&#9654;</button><button type="button" data-pad="0,1" style="grid-area:d">&#9660;</button></div>
      </div>
      <div class="clock"><button type="button" id="prev" class="ghost">&#9664; earlier</button><div id="when" class="mono"></div><button type="button" id="next" class="ghost">later &#9654;</button></div>
      <div id="say" class="say" aria-live="polite"></div>
    </div>
    ${checks.length ? `<div class="block"><h2>Check these</h2>${checks.map(c => `<div class="card check"><p class="src">${esc(c)}</p></div>`).join('')}</div>` : ''}
    <div class="block">
      <h2>Who gets which room</h2>
      <p>Biggest sessions pick first. Each takes the smallest free room that holds it. Open &ldquo;why&rdquo; on any row to see the sum.</p>
      ${days.map(d => `<h3 class="day">${esc(m.assignments.find(a => a.session.dayIndex === d).session.day || 'Agenda')}</h3><div class="scroll"><table><thead><tr><th>When</th><th>Session</th><th>People</th><th>Room</th></tr></thead><tbody>${rows(d)}</tbody></table></div>`).join('')}
      <div class="share"><button type="button" id="copy">Copy as a spreadsheet</button><span class="src" id="copied"></span></div>
    </div>
    <div class="block">
      <h2>The rooms we read</h2>
      <details ${m.rooms.length > 30 ? '' : 'open'}><summary>${m.rooms.filter(r => r.bookable || r.placed).length} rooms and room combinations</summary>
      <div class="scroll"><table class="roomlist"><thead><tr><th>Room</th><th>Size</th><th>Sq ft</th><th>Where the size came from</th></tr></thead><tbody>${roomRows}</tbody></table></div></details>
      <p class="fine">Read ${m.pages} page${m.pages > 1 ? 's' : ''}${m.more ? ' (the first 24 only)' : ''}: ${m.floors.length} drawing${m.floors.length > 1 ? 's' : ''} with rooms (${m.floors.map(f => 'page ' + f.page).join(', ')})${m.chart.length ? ` and a capacity chart of ${m.chart.length} rows` : '. No capacity chart was found, so capacities come from square feet'}. ${m.floors.some(f => f.doorsCut) ? 'Some doors are drawn shut, so doorways were cut where the walk to each room is shortest. They may not be where the real doors are.' : ''}</p>
      ${m.agenda.skipped.length ? `<details><summary>${m.agenda.skipped.length} agenda lines that were not read as sessions</summary><pre>${esc(m.agenda.skipped.join('\n'))}</pre></details>` : ''}
    </div>`;

  let floor = 0, slot = 0, view = 'top';
  const showView = v => { view = v; out.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); };
  const hooks = {
    onView: showView,
    onSlot(s) { $('when').textContent = `${s.day ? s.day + ' \u00b7 ' : ''}${PO.fmtTime(s.start)}`; slot = m.slots.indexOf(s); $('prev').disabled = slot === 0; $('next').disabled = slot === m.slots.length - 1; },
    onRoom(room, live, seen) {
      const say = $('say'); if (!say) return;
      if (!room) { say.innerHTML = `<span class="who">Scratchy</span><p>Walk into a room to see who is in it. ${seen.seen} of ${seen.of} rooms scouted on this level.</p>`; return; }
      const size = `${room.dims ? room.dims[0] + "' x " + room.dims[1] + "', " : ''}${room.sqft ? room.sqft.toLocaleString() + ' sq ft' : 'size unknown'}`;
      const now = live.length ? live.map(a => `<b>${esc(a.session.title)}</b>${a.room !== room ? ` (in ${esc(a.room.name)}, opened up)` : ''}${a.session.count != null ? `, ${a.session.count.toLocaleString()} people${a.session.setup ? ' in ' + esc(PO.SETUPS[a.session.setup].label) : ''}` : ''}${a.cap ? `. The room holds ${a.cap.n.toLocaleString()} that way` : ''}.`).join(' ') : (room.bookable ? 'Empty at this hour.' : 'Not a meeting room.');
      say.innerHTML = `<span class="who">${esc(room.name)} &middot; ${esc(size)}</span><p>${now} <span class="src">${seen.seen} of ${seen.of} rooms scouted on this level.</span></p>`;
    },
  };
  const mount = k => {
    if (world) world.stop();
    floor = k; const f = m.floors[k];
    world = createWorld($('world'), { gw: f.gw, gh: f.gh, zone: f.zone, door: f.door, rooms: f.rooms, start: f.start, floor: k, assignments: m.assignments, slots: m.slots, slot0: slot, view0: view }, hooks);
    out.querySelectorAll('[data-floor]').forEach(b => b.setAttribute('aria-selected', +b.dataset.floor === k));
    window.__pecking = { model: m, world, floor: k };
  };
  mount(0); showView('top');
  out.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { world.setView(b.dataset.view); showView(b.dataset.view); $('world').focus({ preventScroll: true }); });
  out.querySelectorAll('[data-floor]').forEach(b => b.onclick = () => mount(+b.dataset.floor));
  $('prev').onclick = () => world.setSlot(world.slot - 1);
  $('next').onclick = () => world.setSlot(world.slot + 1);
  out.querySelectorAll('[data-lead]').forEach(btn => btn.onclick = () => {
    const a = m.assignments[+btn.dataset.lead], k = m.slots.findIndex(s => s.dayIndex === a.session.dayIndex && s.start === a.session.start);
    if (k >= 0) slot = k;
    const fl = (a.room.parts ? a.room.parts[0] : a.room).floor; if (fl !== floor) mount(fl); else world.setSlot(slot);
    world.guideTo(a.room); $('world').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  out.querySelectorAll('[data-pad]').forEach(btn => {
    const [x, y] = btn.dataset.pad.split(',').map(Number);
    btn.onpointerdown = e => { e.preventDefault(); world.pad(x, y); }; btn.onpointerup = btn.onpointerleave = btn.onpointercancel = () => world.pad(0, 0);
  });
  $('copy').onclick = async () => {
    const csv = PO.toCSV(m.assignments);
    try { await navigator.clipboard.writeText(csv); $('copied').textContent = 'Copied. Paste it into any spreadsheet.'; }
    catch { $('copied').innerHTML = `Copy it from here:<pre>${esc(csv)}</pre>`; }
  };
}
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

$('f').addEventListener('submit', e => {
  e.preventDefault();
  const p = $('plan').files[0], a = $('agenda').files[0];
  if (!p || !a) { $('out').innerHTML = '<p class="err">Pick both files first: the floor plan and the agenda.</p>'; return; }
  run(p, a);
});
$('demo').addEventListener('click', async () => {
  try {
    const [p, a] = await Promise.all(['sample-floor-plan.pdf', 'sample-agenda.pdf'].map(async n => { const r = await fetch(new URL('./' + n, import.meta.url)); if (!r.ok) throw new Error(); return new File([await r.blob()], n, { type: 'application/pdf' }); }));
    run(p, a);
  } catch { $('out').innerHTML = '<p class="err">The sample files did not load.</p>'; }
});
