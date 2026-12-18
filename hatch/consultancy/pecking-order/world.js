// The walkable floor plan. Draws the grid from pecking-order.js as a top-down world and lets Scratchy walk it.
// The ground is drawn in chunks as you reach them, so a convention center costs no more than a hotel.
import { fmtTime, route, walk } from './pecking-order.js';

const P = 16;            // world pixels per tile
const CH = 24;           // tiles per chunk side
const VIEW_W = 960, VIEW_H = 600, ZOOM = 2;
const CARPETS = ['#a8485c', '#4b6fb8', '#7f58b3', '#b9812f', '#38938a', '#a5528a', '#5f8f3f', '#b8644a', '#4a8fb0', '#8f7a3a'];
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

export function createWorld(canvas, model, hooks = {}) {
  const { gw, gh, zone, door, rooms } = model;
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W; canvas.height = VIEW_H;
  const vw = VIEW_W / ZOOM, vh = VIEW_H / ZOOM, WW = gw * P, WH = gh * P;
  const at = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh) ? -1 : zone[y * gw + x];

  // ----- the ground -----
  function tile(b, x, y, px, py) {
    const i = y * gw + x, z = zone[i], h = hash(x, y);
    if (z === -1) {
      b.fillStyle = h < 0.5 ? '#4c9c3c' : '#479637'; b.fillRect(px, py, P, P);
      if (h > 0.86) { b.fillStyle = '#3a8430'; b.fillRect(px + 3, py + 9, 2, 4); b.fillRect(px + 6, py + 7, 2, 6); b.fillRect(px + 9, py + 10, 2, 3); }
      else if (h < 0.03) { b.fillStyle = '#f4e9a0'; b.fillRect(px + 6, py + 6, 3, 3); b.fillStyle = '#e88a9a'; b.fillRect(px + 7, py + 7, 1, 1); }
    } else if (z === -2) {
      b.fillStyle = '#7a7f9c'; b.fillRect(px, py, P, P);
      b.fillStyle = '#8d92ae'; b.fillRect(px, py, P, 2);
      b.fillStyle = '#6a6f8c'; b.fillRect(px + ((y & 1) ? 4 : 11), py + 3, 1, 6);
      if (at(x, y + 1) !== -2) { b.fillStyle = '#454a6b'; b.fillRect(px, py + 9, P, 7); b.fillStyle = '#383c5a'; b.fillRect(px + ((x & 1) ? 3 : 10), py + 10, 1, 5); }
    } else {
      if (door[i]) { b.fillStyle = '#a9743c'; b.fillRect(px, py, P, P); b.fillStyle = '#8c5d2c'; for (let k = 3; k < P; k += 5) b.fillRect(px, py + k, P, 1); }
      else if (z === 0 || !rooms[z - 1].bookable) {
        const warm = z === 0 || rooms[z - 1].foyer;
        b.fillStyle = warm ? ((x + y) & 1 ? '#dcca9c' : '#d3c08f') : ((x + y) & 1 ? '#aab3bd' : '#9fa8b3'); b.fillRect(px, py, P, P);
        if (at(x, y - 1) === -2 && at(x - 1, y) !== -2 && at(x + 1, y) !== -2 && hash(x * 3, y * 5) < 0.05) { // a potted plant against the wall
          b.fillStyle = 'rgba(0,0,0,0.2)'; b.fillRect(px + 2, py + 12, 12, 3); b.fillStyle = '#a5562f'; b.fillRect(px + 4, py + 7, 8, 7);
          b.fillStyle = '#2f7a2b'; b.fillRect(px + 2, py, 12, 8); b.fillStyle = '#48a23f'; b.fillRect(px + 5, py + 1, 5, 4);
        }
      } else {
        const c = CARPETS[(z - 1) % CARPETS.length];
        b.fillStyle = c; b.fillRect(px, py, P, P);
        if (((x & 3) === 1 && (y & 3) === 1) || ((x & 3) === 3 && (y & 3) === 3)) { b.fillStyle = shade(c, 0.86); b.fillRect(px + 6, py + 6, 4, 4); }
      }
      if (at(x, y - 1) === -2) { b.fillStyle = 'rgba(0,0,0,0.18)'; b.fillRect(px, py, P, 4); }
    }
  }
  const chunks = new Map();
  function chunk(cx, cy) {
    const key = cy * 4096 + cx; let c = chunks.get(key);
    if (!c) {
      if (chunks.size > 80) chunks.delete(chunks.keys().next().value);
      c = document.createElement('canvas'); c.width = c.height = CH * P; const b = c.getContext('2d');
      for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) { const tx = cx * CH + x, ty = cy * CH + y; if (tx < gw && ty < gh) tile(b, tx, ty, x * P, y * P); }
      chunks.set(key, c);
    }
    return c;
  }
  // trees on open grass, away from anything indoors
  const trees = [];
  for (let y = 2; y < gh - 2; y += 3) for (let x = 2; x < gw - 2; x += 3) {
    if (hash(x * 7, y * 13) > 0.17) continue;
    let ok = true; for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2; dx++) if (at(x + dx, y + dy) !== -1) { ok = false; break; }
    if (ok) trees.push(y * gw + x);
  }
  const treeAt = new Set(trees);
  const blocked = (tx, ty) => tx < 0 || ty < 0 || tx >= gw || ty >= gh || zone[ty * gw + tx] === -2 || treeAt.has(ty * gw + tx);

  // a small map of the whole level
  const mk = Math.min(170 / gw, 120 / gh), mini = document.createElement('canvas');
  mini.width = Math.max(1, Math.round(gw * mk)); mini.height = Math.max(1, Math.round(gh * mk));
  {
    const m = mini.getContext('2d'), img = m.createImageData(mini.width, mini.height);
    for (let y = 0; y < mini.height; y++) for (let x = 0; x < mini.width; x++) {
      const z = at(Math.min(gw - 1, Math.floor(x / mk)), Math.min(gh - 1, Math.floor(y / mk)));
      const c = z === -1 ? [76, 156, 60] : z === -2 ? [70, 74, 107] : z === 0 || !rooms[z - 1].bookable ? [216, 197, 150] : parseInt(CARPETS[(z - 1) % CARPETS.length].slice(1), 16);
      const rgb = Array.isArray(c) ? c : [c >> 16, (c >> 8) & 255, c & 255], o = (y * mini.width + x) * 4;
      img.data[o] = rgb[0]; img.data[o + 1] = rgb[1]; img.data[o + 2] = rgb[2]; img.data[o + 3] = 255;
    }
    m.putImageData(img, 0, 0);
  }

  // ----- state -----
  const st = { x: (model.start % gw + 0.5) * P, y: (Math.floor(model.start / gw) + 0.5) * P, dir: 1, moving: false, t: 0,
    view: model.view0 === 'slant' ? 'slant' : 'top', slot: 0, room: -1, banner: null, goal: -1, field: null, target: null, seen: new Set(), keys: new Set(), pad: { x: 0, y: 0 }, live: [] };
  let sets = [], crowd = [];

  // ----- furniture and attendees for the hour on the clock -----
  // Each setup is a lattice of pieces. Pieces are drawn only where the screen is; people are placed once per hour.
  const LAT = {
    theater:   { sx: 1, sy: 2, ox: 1, oy: 6, m: 1 },
    classroom: { sx: 4, sy: 3, ox: 2, oy: 4, m: 1, wide: 2 },
    banquet:   { sx: 5, sy: 5, ox: 3, oy: 3, m: 2 },
    reception: { sx: 6, sy: 6, ox: 3, oy: 3, m: 2 },
    exhibit:   { sx: 6, sy: 4, ox: 3, oy: 3, m: 1, wide: 3 },
  };
  function setFor(a) {
    const room = a.room, s = a.session, ids = new Set((room.parts || [room]).map(r => rooms.indexOf(r) + 1));
    const [x0, y0, x1, y1] = room.box, w = x1 - x0 + 1, has = (x, y) => ids.has(at(x, y)) && !door[y * gw + x];
    const inside = (x, y, m) => { for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) if (!has(x + dx, y + dy)) return false; return true; };
    const L = LAT[s.setup], aisle = Math.round(x0 + w / 2), mid = [Math.round(room.mid[0]), Math.round(room.mid[1])];
    const boardLen = Math.max(3, Math.min(w - 6, Math.ceil((s.count || 12) / 2)));
    const ok = (x, y) => inside(x, y, L.m) && (!L.wide || inside(x + L.wide, y, L.m)) && !(s.setup === 'theater' && Math.abs(x - aisle) < 1);
    // every lattice point in a tile range
    const each = (rx0, ry0, rx1, ry1, fn) => {
      if (!L) return;
      const sy0 = y0 + L.oy + Math.max(0, Math.ceil((ry0 - y0 - L.oy) / L.sy)) * L.sy;
      for (let y = sy0; y <= Math.min(ry1, y1 - L.m); y += L.sy) {
        const off = s.setup === 'reception' && ((y - y0 - L.oy) / L.sy) % 2 ? 3 : 0, bx = x0 + L.ox + off;
        for (let x = bx + Math.max(0, Math.ceil((rx0 - bx) / L.sx)) * L.sx; x <= Math.min(rx1, x1 - L.m); x += L.sx) if (ok(x, y)) fn(x, y);
      }
    };
    const spots = [];
    if (L) each(x0, y0, x1, y1, (x, y) => {
      const cx = x * P + 8, cy = y * P + 8;
      if (s.setup === 'theater') spots.push([cx, cy - 2]);
      else if (s.setup === 'classroom') for (let k = 0; k < 3; k++) spots.push([(x + k) * P + 8, y * P + 18]);
      else if (s.setup === 'banquet') for (let k = 0; k < 8; k++) spots.push([cx + Math.cos(k * 0.785) * 22, cy + Math.sin(k * 0.785) * 22]);
      else if (s.setup === 'reception') for (let k = 0; k < 5; k++) spots.push([cx + Math.cos(k * 1.257 + x) * 18, cy + Math.sin(k * 1.257 + x) * 18]);
      else for (let k = 0; k < 3; k++) spots.push([(x + k * 1.5) * P + 8, y * P + 22]);
    });
    else if (s.setup === 'boardroom') for (let k = 0; k < boardLen; k++) { const bx = Math.round(mid[0] - boardLen / 2) + k; spots.push([bx * P + 8, mid[1] * P - 14]); spots.push([bx * P + 8, mid[1] * P + 24]); }
    if (!spots.length) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (has(x, y) && inside(x, y, 1) && hash(x + s.id, y) < 0.02) spots.push([x * P + 8, y * P + 8]);
    const want = Math.max(2, Math.min(spots.length, 160, Math.round((s.count || 40) / 4))), step = spots.length / want;
    for (let k = 0; k < want && spots.length; k++) { const p = spots[Math.floor(k * step)]; crowd.push({ x: p[0], y: p[1], ph: hash(p[0] | 0, p[1] | 0) * 6.3, tint: hash(k, s.id) }); }
    return {
      box: room.box, setup: s.setup, each, stage: s.setup === 'theater' ? [x0 + w * 0.3, y0 + 2, x0 + w * 0.7, y0 + 4] : null,
      table: s.setup === 'boardroom' ? [Math.round(mid[0] - boardLen / 2), mid[1] - 0.4, Math.round(mid[0] - boardLen / 2) + boardLen, mid[1] + 1] : !s.setup ? [mid[0] - 1.5, mid[1], mid[0] + 1.5, mid[1] + 0.6] : null,
      draw(f, rx0, ry0, rx1, ry1) {
        if (s.setup === 'theater') { // a stage at the top of the room
          const sy = y0 + 2; f.fillStyle = '#5a3d7a'; f.fillRect((x0 + w * 0.3) * P, sy * P, w * 0.4 * P, 2 * P); f.fillStyle = '#e8d27a'; f.fillRect((x0 + w * 0.5) * P - 4, sy * P + 6, 8, 12);
        } else if (s.setup === 'boardroom') {
          const bx = Math.round(mid[0] - boardLen / 2); f.fillStyle = '#6b4526'; f.fillRect(bx * P, mid[1] * P - 6, boardLen * P, 22); f.fillStyle = '#8a5c34'; f.fillRect(bx * P + 2, mid[1] * P - 4, boardLen * P - 4, 4);
        } else if (!s.setup) { f.fillStyle = '#7a5230'; f.fillRect(mid[0] * P - 24, mid[1] * P, 48, 10); f.fillStyle = '#f2ead0'; f.fillRect(mid[0] * P - 20, mid[1] * P + 2, 40, 3); }
        each(rx0 - 4, ry0 - 2, rx1 + 1, ry1 + 2, (x, y) => {
          const cx = x * P + 8, cy = y * P + 8;
          if (s.setup === 'theater') { f.fillStyle = '#2c2f48'; f.fillRect(x * P + 3, y * P + 5, 10, 8); }
          else if (s.setup === 'classroom') { f.fillStyle = '#e9e2cf'; f.fillRect(x * P, y * P, 3 * P, 8); f.fillStyle = '#b9b09a'; f.fillRect(x * P, y * P + 8, 3 * P, 2); }
          else if (s.setup === 'banquet') { f.fillStyle = 'rgba(0,0,0,0.2)'; f.beginPath(); f.arc(cx + 2, cy + 3, 15, 0, 7); f.fill(); f.fillStyle = '#f4efe2'; f.beginPath(); f.arc(cx, cy, 15, 0, 7); f.fill(); f.fillStyle = '#d8b45a'; f.fillRect(cx - 2, cy - 2, 4, 4); }
          else if (s.setup === 'reception') { f.fillStyle = '#f4efe2'; f.beginPath(); f.arc(cx, cy, 8, 0, 7); f.fill(); f.fillStyle = '#c94f4f'; f.fillRect(cx - 1, cy - 2, 3, 3); }
          else { f.fillStyle = '#2f3550'; f.fillRect(x * P, y * P + 2, 4 * P, 5); f.fillStyle = '#e9e2cf'; f.fillRect(x * P + 3, y * P - 6, 4 * P - 6, 9); f.fillStyle = '#7fa6d8'; f.fillRect(x * P + 6, y * P - 4, 14, 5); f.fillStyle = '#d88a7f'; f.fillRect(x * P + 30, y * P - 4, 18, 5); }
        });
      },
    };
  }

  function setSlot(n) {
    st.slot = Math.max(0, Math.min(model.slots.length - 1, n));
    const slot = model.slots[st.slot]; crowd = [];
    st.live = slot ? model.assignments.filter(a => a.room && a.room.placed && (a.room.parts ? a.room.parts[0] : a.room).floor === model.floor
      && a.session.dayIndex === slot.dayIndex && a.session.start <= slot.start && slot.start < a.session.end) : [];
    sets = st.live.map(setFor);
    if (slot && hooks.onSlot) hooks.onSlot(slot, st.live);
    announce();
  }

  // ----- sprites -----
  function chicken(c, x, y, o = {}) {
    const body = o.body || '#f7f3e8', line = o.line || '#c9c2ad', k = o.big ? 1 : 0.72, flip = o.flip ? -1 : 1, bob = o.bob || 0;
    c.save(); c.translate(Math.round(x), Math.round(y - bob)); c.scale(flip * k, k);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-6, 5 + bob / k, 12, 3);
    c.fillStyle = '#e0902a'; c.fillRect(-3, 4, 2, 3 - (o.step ? 1 : 0)); c.fillRect(2, 4, 2, 3 - (o.step ? 0 : 1));
    c.fillStyle = line; c.fillRect(-7, -5, 13, 10);
    c.fillStyle = body; c.fillRect(-6, -4, 11, 8); c.fillRect(-8, -2, 2, 4);
    c.fillStyle = line; c.fillRect(1, -11, 8, 8); c.fillStyle = body; c.fillRect(2, -10, 6, 7);
    c.fillStyle = '#d63a2f'; c.fillRect(3, -13, 2, 3); c.fillRect(5, -14, 2, 4); c.fillRect(6, -4, 2, 3);
    c.fillStyle = '#f08a1c'; c.fillRect(8, -7, 3, 2);
    c.fillStyle = '#1b1b1b'; c.fillRect(5, -8, 2, 2);
    if (o.cranky) { c.fillRect(3, -10, 4, 1); c.fillRect(5, -9, 2, 1); }
    c.restore();
  }
  function tree(c, px, py) {
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(px - 8, py + 10, 30, 6);
    c.fillStyle = '#6b4a2a'; c.fillRect(px + 4, py + 2, 6, 12);
    c.fillStyle = '#2f7a2b'; c.fillRect(px - 8, py - 16, 30, 20); c.fillRect(px - 4, py - 22, 22, 8);
    c.fillStyle = '#3f9438'; c.fillRect(px - 4, py - 18, 10, 8); c.fillRect(px + 8, py - 10, 8, 6);
  }

  // ----- movement -----
  const free = (x, y) => !blocked(Math.floor((x - 5) / P), Math.floor((y - 3) / P)) && !blocked(Math.floor((x + 5) / P), Math.floor((y - 3) / P))
    && !blocked(Math.floor((x - 5) / P), Math.floor((y + 5) / P)) && !blocked(Math.floor((x + 5) / P), Math.floor((y + 5) / P));
  const tileOf = () => Math.floor(st.y / P) * gw + Math.floor(st.x / P);

  function step(dt) {
    let dx = 0, dy = 0; const k = st.keys;
    if (k.has('ArrowLeft') || k.has('a')) dx--; if (k.has('ArrowRight') || k.has('d')) dx++;
    if (k.has('ArrowUp') || k.has('w')) dy--; if (k.has('ArrowDown') || k.has('s')) dy++;
    dx += st.pad.x; dy += st.pad.y;
    if (st.view === 'slant' && (dx || dy)) { const sx = dx, sy = dy; dx = sy + sx; dy = sy - sx; }   // up the screen is up the slope
    if (dx || dy) st.target = null;
    else if (st.target && st.target.length) { // walking to a tapped spot
      const n = st.target[0], tx = (n % gw + 0.5) * P, ty = (Math.floor(n / gw) + 0.5) * P;
      if (Math.hypot(tx - st.x, ty - st.y) < 3) st.target.shift(); else { dx = tx - st.x; dy = ty - st.y; }
    }
    const len = Math.hypot(dx, dy); st.moving = len > 0.01;
    if (st.moving) {
      const sp = (k.has('Shift') ? 220 : 130) * dt; dx = dx / len * sp; dy = dy / len * sp;
      if (free(st.x + dx, st.y)) st.x += dx; if (free(st.x, st.y + dy)) st.y += dy;
      const face = st.view === 'slant' ? dx - dy : dx; if (Math.abs(face) > 0.05) st.dir = face > 0 ? 1 : -1;
      st.t += dt;
    }
    const z = at(Math.floor(st.x / P), Math.floor(st.y / P)), r = z > 0 ? z - 1 : -1;
    if (r !== st.room) { st.room = r; if (r >= 0) { st.seen.add(r); st.banner = { text: rooms[r].name, until: performance.now() + 2200 }; } announce(); }
    if (st.goal >= 0 && st.room === st.goal) { st.goal = -1; st.field = null; hooks.onArrive && hooks.onArrive(); }
  }

  function announce() {
    if (!hooks.onRoom) return;
    const room = st.room >= 0 ? rooms[st.room] : null;
    hooks.onRoom(room, room ? st.live.filter(a => a.room === room || (a.room.parts && a.room.parts.includes(room))) : [], { seen: st.seen.size, of: rooms.filter(r => r.placed).length });
  }

  // ----- drawing -----
  function camera() {
    return { ox: WW < vw ? (vw - WW) / 2 : -Math.max(0, Math.min(WW - vw, st.x - vw / 2)), oy: WH < vh ? (vh - WH) / 2 : -Math.max(0, Math.min(WH - vh, st.y - vh / 2)) };
  }
  function draw(now) { const at = st.view === 'slant' ? sceneSlant(now) : sceneTop(now); hud(now, at); }

  // ----- the slanted view: the same grid seen from above one corner, walls standing up -----
  const WALL = 14, pr = (wx, wy) => [wx - wy, (wx + wy) / 2];
  function slantCam() { const p = pr(st.x, st.y); return { ox: vw / 2 - p[0], oy: vh / 2 - p[1] + 14 }; }
  function diamond(c, X, Y) { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 16, Y + 8); c.lineTo(X, Y + 16); c.lineTo(X - 16, Y + 8); c.closePath(); c.fill(); }
  // a box standing on the floor, given in tile units, h pixels tall
  function block(c, x0, y0, x1, y1, h, top, left, right) {
    const a = pr(x0 * P, y0 * P), b = pr(x1 * P, y0 * P), d = pr(x1 * P, y1 * P), e = pr(x0 * P, y1 * P);
    c.fillStyle = left; c.beginPath(); c.moveTo(e[0], e[1] - h); c.lineTo(d[0], d[1] - h); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
    c.fillStyle = right; c.beginPath(); c.moveTo(d[0], d[1] - h); c.lineTo(b[0], b[1] - h); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fill();
    c.fillStyle = top; c.beginPath(); c.moveTo(a[0], a[1] - h); c.lineTo(b[0], b[1] - h); c.lineTo(d[0], d[1] - h); c.lineTo(e[0], e[1] - h); c.closePath(); c.fill();
  }
  function ground(x, y) {
    const i = y * gw + x, z = zone[i], k = (x + y) & 1;
    if (z === -1) return k ? '#4c9c3c' : '#479637';
    if (door[i]) return '#a9743c';
    if (z === 0 || !rooms[z - 1].bookable) return (z === 0 || rooms[z - 1].foyer) ? (k ? '#dcca9c' : '#d3c08f') : (k ? '#aab3bd' : '#9fa8b3');
    const c = CARPETS[(z - 1) % CARPETS.length]; return ((x & 3) === 1 && (y & 3) === 1) ? shade(c, 0.86) : k ? c : shade(c, 0.95);
  }
  function sceneSlant(now) {
    const { ox, oy } = slantCam(), R = 30, ptx = Math.floor(st.x / P), pty = Math.floor(st.y / P);
    const on = (X, Y, m = 24) => X + ox > -m && X + ox < vw + m && Y + oy > -m - WALL && Y + oy < vh + m;
    ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#3d8a31'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save(); ctx.scale(ZOOM, ZOOM); ctx.translate(Math.round(ox), Math.round(oy));
    const x0 = Math.max(0, ptx - R), x1 = Math.min(gw - 1, ptx + R), y0 = Math.max(0, pty - R), y1 = Math.min(gh - 1, pty + R), things = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = (x - y) * 16, Y = (x + y) * 8; if (!on(X, Y)) continue;
      if (zone[y * gw + x] !== -2) { ctx.fillStyle = ground(x, y); diamond(ctx, X, Y); if (at(x, y - 1) === -2 || at(x - 1, y) === -2) { ctx.fillStyle = 'rgba(0,0,0,0.14)'; diamond(ctx, X, Y); } }
      else things.push({ d: x + y + 1, f: () => {   // a wall block; hidden faces are skipped
        if (at(x, y + 1) !== -2) { ctx.fillStyle = '#5b6083'; ctx.beginPath(); ctx.moveTo(X - 16, Y + 8 - WALL); ctx.lineTo(X, Y + 16 - WALL); ctx.lineTo(X, Y + 16); ctx.lineTo(X - 16, Y + 8); ctx.closePath(); ctx.fill(); }
        if (at(x + 1, y) !== -2) { ctx.fillStyle = '#454a6b'; ctx.beginPath(); ctx.moveTo(X, Y + 16 - WALL); ctx.lineTo(X + 16, Y + 8 - WALL); ctx.lineTo(X + 16, Y + 8); ctx.lineTo(X, Y + 16); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = (x + y) & 1 ? '#8d92ae' : '#868ba8'; diamond(ctx, X, Y - WALL);
      } });
    }
    if (st.field) { // the seed trail
      let n = tileOf();
      for (let i = 0; i < 400 && n >= 0 && st.field.prev[n] >= 0; i++, n = st.field.prev[n]) if (i > 1 && i % 2 === 0) {
        const q = pr((n % gw + 0.5) * P, (Math.floor(n / gw) + 0.5) * P); ctx.fillStyle = (i + Math.floor(now / 180)) % 6 < 2 ? '#fff6b0' : '#e8c93a'; ctx.fillRect(q[0] - 2, q[1] - 1, 4, 3);
      }
    }
    for (const s of sets) {
      if (s.box[0] > x1 || s.box[2] < x0 || s.box[1] > y1 || s.box[3] < y0) continue;
      if (s.stage) things.push({ d: s.stage[2] + s.stage[3], f: () => block(ctx, s.stage[0], s.stage[1], s.stage[2], s.stage[3], 5, '#6a4a8c', '#5a3d7a', '#48305f') });
      if (s.table) things.push({ d: s.table[2] + s.table[3], f: () => block(ctx, s.table[0], s.table[1], s.table[2], s.table[3], 7, '#8a5c34', '#6b4526', '#573619') });
      s.each(x0, y0, x1, y1, (x, y) => {
        const q = pr((x + 0.5) * P, (y + 0.5) * P); if (!on(q[0], q[1], 40)) return;
        if (s.setup === 'theater') things.push({ d: x + y + 0.9, f: () => block(ctx, x + 0.2, y + 0.3, x + 0.8, y + 0.8, 5, '#3a3e5c', '#2c2f48', '#22243a') });
        else if (s.setup === 'classroom') things.push({ d: x + y + 3.4, f: () => block(ctx, x, y, x + 3, y + 0.5, 6, '#f1ebda', '#cfc7b2', '#b9b09a') });
        else if (s.setup === 'exhibit') things.push({ d: x + y + 4.2, f: () => { block(ctx, x, y + 0.1, x + 4, y + 0.3, 15, '#f1ebda', '#e9e2cf', '#b9b09a'); const a = pr(x * P, (y + 0.3) * P); ctx.fillStyle = '#7fa6d8'; ctx.fillRect(a[0] + 8, a[1] - 9, 10, 5); ctx.fillStyle = '#d88a7f'; ctx.fillRect(a[0] + 30, a[1] + 2, 12, 5); } });
        else { const big = s.setup === 'banquet', rx = big ? 21 : 10, h = big ? 6 : 9;
          things.push({ d: x + y + (big ? 1.9 : 1.3), f: () => { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(q[0], q[1] + 2, rx, rx / 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#b9b09a'; ctx.fillRect(q[0] - 2, q[1] - h, 4, h);
            ctx.fillStyle = '#d9d2bf'; ctx.beginPath(); ctx.ellipse(q[0], q[1] - h + 1.5, rx, rx / 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#f4efe2'; ctx.beginPath(); ctx.ellipse(q[0], q[1] - h, rx, rx / 2, 0, 0, 7); ctx.fill(); ctx.fillStyle = big ? '#d8b45a' : '#c94f4f'; ctx.fillRect(q[0] - 2, q[1] - h - 2, 4, 3); } }); }
      });
    }
    for (const c of crowd) { const q = pr(c.x, c.y); if (on(q[0], q[1])) things.push({ d: (c.x + c.y) / P + 0.2, f: () => chicken(ctx, q[0], q[1], { bob: Math.sin(now / 400 + c.ph) > 0.6 ? 1 : 0, flip: c.tint > 0.5, body: c.tint < 0.2 ? '#d9b98a' : c.tint < 0.35 ? '#5a5a66' : '#f7f3e8', line: c.tint < 0.2 ? '#a88a5e' : c.tint < 0.35 ? '#3a3a44' : '#c9c2ad' }) }); }
    for (const t of trees) { const x = t % gw, y = Math.floor(t / gw); if (x < x0 || x > x1 || y < y0 || y > y1) continue; const q = pr((x + 0.5) * P, (y + 0.5) * P); if (on(q[0], q[1], 40)) things.push({ d: x + y + 1, f: () => tree(ctx, q[0] - 7, q[1] - 12) }); }
    { // Scratchy flies low here, with a shadow on the floor under him
      const q = pr(st.x, st.y), lift = 7 + Math.round(Math.sin(now / 260) * 1.5);
      things.push({ d: (st.x + st.y) / P + 0.3, f: () => { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(q[0], q[1] + 4, 8, 4, 0, 0, 7); ctx.fill();
        chicken(ctx, q[0], q[1] - lift, { big: true, cranky: true, body: '#f5e642', line: '#c8a800', flip: st.dir < 0, step: Math.floor(now / 110) % 2, bob: 0 }); } });
    }
    things.sort((a, b) => a.d - b.d).forEach(t => t.f());
    ctx.restore();
    return (wx, wy) => { const q = pr(wx, wy); return [(q[0] + ox) * ZOOM, (q[1] + oy - WALL) * ZOOM]; };
  }

  function sceneTop(now) {
    const { ox, oy } = camera();
    const tx0 = Math.max(0, Math.floor(-ox / P)), ty0 = Math.max(0, Math.floor(-oy / P)), tx1 = Math.min(gw - 1, Math.ceil((-ox + vw) / P)), ty1 = Math.min(gh - 1, Math.ceil((-oy + vh) / P));
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#479637'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.save(); ctx.scale(ZOOM, ZOOM); ctx.translate(Math.round(ox), Math.round(oy));
    for (let cy = Math.floor(ty0 / CH); cy <= Math.floor(ty1 / CH); cy++) for (let cx = Math.floor(tx0 / CH); cx <= Math.floor(tx1 / CH); cx++) ctx.drawImage(chunk(cx, cy), cx * CH * P, cy * CH * P);
    for (const s of sets) if (s.box[0] <= tx1 + 4 && s.box[2] >= tx0 - 4 && s.box[1] <= ty1 + 4 && s.box[3] >= ty0 - 4) s.draw(ctx, tx0, ty0, tx1, ty1);
    if (st.field) { // a trail of seed to follow, from where you stand
      let n = tileOf();
      for (let i = 0; i < 400 && n >= 0 && st.field.prev[n] >= 0; i++, n = st.field.prev[n]) if (i > 1 && i % 2 === 0) {
        ctx.fillStyle = (i + Math.floor(now / 180)) % 6 < 2 ? '#fff6b0' : '#e8c93a'; ctx.fillRect((n % gw) * P + 6, Math.floor(n / gw) * P + 6, 4, 4);
      }
    }
    const seen = (x, y) => x > -ox - 30 && x < -ox + vw + 30 && y > -oy - 30 && y < -oy + vh + 40;
    const things = [];
    for (const c of crowd) if (seen(c.x, c.y)) things.push({ y: c.y, f: () => chicken(ctx, c.x, c.y, { bob: Math.sin(now / 400 + c.ph) > 0.6 ? 1 : 0, flip: c.tint > 0.5, body: c.tint < 0.2 ? '#d9b98a' : c.tint < 0.35 ? '#5a5a66' : '#f7f3e8', line: c.tint < 0.2 ? '#a88a5e' : c.tint < 0.35 ? '#3a3a44' : '#c9c2ad' }) });
    for (const t of trees) { const x = t % gw, y = Math.floor(t / gw); if (seen(x * P, y * P)) things.push({ y: y * P + 12, f: () => tree(ctx, x * P, y * P) }); }
    things.push({ y: st.y, f: () => chicken(ctx, st.x, st.y, { big: true, cranky: true, body: '#f5e642', line: '#c8a800', flip: st.dir < 0, step: st.moving && Math.floor(st.t * 9) % 2, bob: st.moving && Math.floor(st.t * 9) % 2 ? 1 : 0 }) });
    things.sort((a, b) => a.y - b.y).forEach(t => t.f());
    ctx.restore();
    return (wx, wy) => [(wx + ox) * ZOOM, (wy + oy) * ZOOM];
  }

  function hud(now, scr) {
    // room names, drawn sharp on top
    ctx.font = '600 13px "DM Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    rooms.forEach((r, i) => {
      if (!r.placed || !r.tiles || i === st.room) return;
      const [sx, sy] = scr((r.seed % gw + 0.5) * P, (Math.floor(r.seed / gw) + 0.5) * P);
      if (sx < -150 || sx > VIEW_W + 150 || sy < 20 || sy > VIEW_H) return;
      const w = ctx.measureText(r.name).width + 16;
      ctx.fillStyle = 'rgba(13,13,13,0.82)'; ctx.fillRect(sx - w / 2, sy - 11, w, 22);
      ctx.fillStyle = st.goal === i ? '#f0b860' : st.live.some(a => a.room === r || (a.room.parts && a.room.parts.includes(r))) ? '#c8f060' : '#e8e8e0'; ctx.fillText(r.name, sx, sy + 1);
    });

    // clock, map and banner
    const slot = model.slots[st.slot];
    if (slot) {
      const text = `${slot.day ? slot.day.replace(/[:,].*$/, '') + '  ' : ''}${fmtTime(slot.start)}`;
      ctx.font = '600 15px "DM Mono", ui-monospace, monospace'; ctx.textAlign = 'left';
      const w = ctx.measureText(text).width + 24; ctx.fillStyle = 'rgba(13,13,13,0.85)'; ctx.fillRect(12, 12, w, 30);
      ctx.strokeStyle = '#c8f060'; ctx.lineWidth = 2; ctx.strokeRect(12, 12, w, 30); ctx.fillStyle = '#c8f060'; ctx.fillText(text, 24, 28);
    }
    const mx = VIEW_W - mini.width - 14, my = 14;
    ctx.fillStyle = 'rgba(13,13,13,0.85)'; ctx.fillRect(mx - 4, my - 4, mini.width + 8, mini.height + 8);
    ctx.globalAlpha = 0.9; ctx.drawImage(mini, mx, my); ctx.globalAlpha = 1;
    if (st.goal >= 0 && rooms[st.goal].mid) { ctx.fillStyle = '#f0b860'; ctx.fillRect(mx + rooms[st.goal].mid[0] * mk - 3, my + rooms[st.goal].mid[1] * mk - 3, 6, 6); }
    ctx.fillStyle = Math.floor(now / 300) % 2 ? '#ffffff' : '#f5e642'; ctx.fillRect(mx + st.x / P * mk - 2, my + st.y / P * mk - 2, 5, 5);
    if (st.banner && now < st.banner.until) {
      const a = Math.min(1, (st.banner.until - now) / 500);
      ctx.globalAlpha = a; ctx.font = 'italic 700 34px Fraunces, Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText(st.banner.text, VIEW_W / 2 + 2, 92); ctx.fillStyle = '#fff'; ctx.fillText(st.banner.text, VIEW_W / 2, 90); ctx.globalAlpha = 1;
    }
  }

  // ----- input -----
  const keyOf = e => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const moveKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd']);
  const down = e => { const k = keyOf(e); if (moveKeys.has(k) || k === 'Shift') { st.keys.add(k); if (moveKeys.has(k)) e.preventDefault(); } else if (k === 'v') { st.view = st.view === 'slant' ? 'top' : 'slant'; st.target = null; hooks.onView && hooks.onView(st.view); } else if (k === '[' || k === ',') setSlot(st.slot - 1); else if (k === ']' || k === '.') setSlot(st.slot + 1); };
  const up = e => st.keys.delete(keyOf(e));
  const blur = () => st.keys.clear();
  const tap = e => {
    canvas.focus({ preventScroll: true });
    const r = canvas.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * vw, py = (e.clientY - r.top) / r.height * vh;
    let tx, ty;
    if (st.view === 'slant') { const c = slantCam(), X = px - c.ox, Y = py - c.oy; tx = Math.floor((Y + X / 2) / P); ty = Math.floor((Y - X / 2) / P); }
    else { const c = camera(); tx = Math.floor((px - c.ox) / P); ty = Math.floor((py - c.oy) / P); }
    if (blocked(tx, ty)) return;
    st.target = route(zone, gw, gh, tileOf(), ty * gw + tx).slice(1);
  };
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', down); canvas.addEventListener('keyup', up); canvas.addEventListener('blur', blur); canvas.addEventListener('pointerdown', tap);

  let raf = 0, last = performance.now(), stopped = false;
  function frame(now) { if (stopped) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); draw(now); raf = requestAnimationFrame(frame); }
  setSlot(model.slot0 || 0); raf = requestAnimationFrame(frame);

  return {
    setSlot, get slot() { return st.slot; },
    pad(x, y) { st.pad.x = x; st.pad.y = y; },
    setView(v) { st.view = v === 'slant' ? 'slant' : 'top'; st.target = null; }, get view() { return st.view; },
    guideTo(room) {
      if (room.parts) room = room.parts[room.parts.length >> 1];
      const i = rooms.indexOf(room); if (i < 0 || !room.placed) return false;
      st.goal = i; st.field = walk(zone, gw, gh, room.seed, 0);      // one pass from the room; the trail follows it back from wherever you are
      canvas.focus({ preventScroll: true }); return true;
    },
    stop() {
      stopped = true; cancelAnimationFrame(raf);
      canvas.removeEventListener('keydown', down); canvas.removeEventListener('keyup', up); canvas.removeEventListener('blur', blur); canvas.removeEventListener('pointerdown', tap);
    },
    // for tests: advance the world without waiting for the screen
    _tick(n = 1, dt = 0.033) { for (let i = 0; i < n; i++) step(dt); draw(performance.now()); },
    _state: st,
  };
}
