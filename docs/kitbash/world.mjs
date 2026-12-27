// Geometry of a level: solids, rays, walking surface, path finding, cover points.
// One unit is about 5.5 cm. A trooper stands 1.8 units tall. No browser needed.
export const STEP = .5, R = .45;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Solids: h is the absolute top, y0 the absolute bottom. h2 makes a ramp along local x.
export const box = (x, z, w, d, h, look, o = {}) => ({ t: 'box', x, z, w, d, h, y0: 0, r: 0, look, ...o });
export const cyl = (x, z, rad, h, look, o = {}) => ({ t: 'cyl', x, z, rad, h, y0: 0, r: 0, look, ...o });
export const ramp = (x, z, w, d, h, h2, look, o = {}) => ({ t: 'box', x, z, w, d, h, h2, y0: 0, r: 0, look, ...o });

const topAt = (s, lx) => s.h2 === undefined ? s.h : s.h + (s.h2 - s.h) * clamp(lx / s.w + .5, 0, 1);
export const maxTop = s => Math.max(s.h, s.h2 ?? s.h);
function prep(s) {
  s.c = Math.cos(s.r); s.s = Math.sin(s.r);
  s.br = s.t === 'cyl' ? s.rad : Math.hypot(s.w, s.d) / 2;
  return s;
}
const lx = (s, x, z) => (x - s.x) * s.c - (z - s.z) * s.s, lz = (s, x, z) => (x - s.x) * s.s + (z - s.z) * s.c;
export const toWorld = (s, x, z) => [s.x + x * s.c + z * s.s, s.z - x * s.s + z * s.c];

export function makeWorld(level) {
  const w = { ...level.bounds, solids: level.solids.map(s => prep({ ...s })), traps: level.traps || [] };
  buildNav(w); buildCover(w);
  return w;
}
export function addDynamic(w, s) { prep(s); s.dyn = true; w.solids.push(s); return s; }

// Nearest point on a solid's footprint, with the outward normal and signed distance.
export function nearest(s, x, z) {
  const dx = x - s.x, dz = z - s.z;
  if (s.t === 'cyl') {
    const d = Math.hypot(dx, dz) || 1e-6, nx = dx / d, nz = dz / d;
    return { d: d - s.rad, nx, nz, x: s.x + nx * s.rad, z: s.z + nz * s.rad, top: s.h };
  }
  const px = dx * s.c - dz * s.s, pz = dx * s.s + dz * s.c, hw = s.w / 2, hd = s.d / 2;
  let cx = clamp(px, -hw, hw), cz = clamp(pz, -hd, hd), nx, nz, d;
  if (cx === px && cz === pz) {
    const ex = hw - Math.abs(px), ez = hd - Math.abs(pz);
    if (ex < ez) { nx = Math.sign(px) || 1; nz = 0; cx = nx * hw; d = -ex; } else { nx = 0; nz = Math.sign(pz) || 1; cz = nz * hd; d = -ez; }
  } else { d = Math.hypot(px - cx, pz - cz); nx = (px - cx) / d; nz = (pz - cz) / d; }
  const [wx, wz] = toWorld(s, cx, cz);
  return { d, nx: nx * s.c + nz * s.s, nz: -nx * s.s + nz * s.c, x: wx, z: wz, top: topAt(s, cx) };
}
const inside = (s, x, z) => {
  if (s.t === 'cyl') return (x - s.x) ** 2 + (z - s.z) ** 2 <= s.rad * s.rad;
  return Math.abs(lx(s, x, z)) <= s.w / 2 && Math.abs(lz(s, x, z)) <= s.d / 2;
};
export function ground(w, x, z, y) {
  let g = 0, on = null;
  for (const s of w.solids) {
    if (Math.abs(x - s.x) > s.br || Math.abs(z - s.z) > s.br || s.y0 > y + STEP || !inside(s, x, z)) continue;
    const t = topAt(s, s.t === 'cyl' ? 0 : lx(s, x, z));
    if (t <= y + STEP && t > g) { g = t; on = s; }
  }
  return { y: g, on };
}
// Push a standing body out of anything too tall to step on. Returns the last solid touched.
export function collide(w, u, tall) {
  let hit = null;
  for (let pass = 0; pass < 2; pass++) for (const s of w.solids) {
    if (Math.abs(u.x - s.x) > s.br + R || Math.abs(u.z - s.z) > s.br + R || s.y0 >= u.y + tall) continue;
    const n = nearest(s, u.x, u.z);
    if (n.d >= R || n.top <= u.y + STEP) continue;
    u.x += n.nx * (R - n.d); u.z += n.nz * (R - n.d); hit = s;
  }
  u.x = clamp(u.x, w.x0 + R, w.x1 - R); u.z = clamp(u.z, w.z0 + R, w.z1 - R);
  return hit;
}

// First solid met by a ray (unit direction). Returns {t, s} or null.
export function ray(w, ox, oy, oz, dx, dy, dz, max, skip) {
  let best = max, who = null;
  for (const s of w.solids) {
    if (s === skip || s.ghost) continue;
    // Quick reject against the bounding circle.
    const rx = s.x - ox, rz = s.z - oz, h2 = dx * dx + dz * dz, along = h2 > 1e-9 ? clamp((rx * dx + rz * dz) / h2, 0, best) : 0;
    if ((rx - dx * along) ** 2 + (rz - dz * along) ** 2 > s.br * s.br) continue;
    let a = 0, b = best;
    const slab = (o, d, lo, hi) => {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) b = -1; return; }
      let p = (lo - o) / d, q = (hi - o) / d; if (p > q) [p, q] = [q, p];
      if (p > a) a = p; if (q < b) b = q;
    };
    slab(oy, dy, s.y0, maxTop(s)); if (a > b) continue;
    if (s.t === 'cyl') {
      const px = ox - s.x, pz = oz - s.z, B = px * dx + pz * dz, C = px * px + pz * pz - s.rad * s.rad;
      if (h2 < 1e-9) { if (C > 0) continue; } else {
        const D = B * B - h2 * C; if (D < 0) continue; const q = Math.sqrt(D);
        a = Math.max(a, (-B - q) / h2); b = Math.min(b, (-B + q) / h2);
      }
    } else {
      const px = lx(s, ox, oz), pz = lz(s, ox, oz), ex = dx * s.c - dz * s.s, ez = dx * s.s + dz * s.c;
      slab(px, ex, -s.w / 2, s.w / 2); slab(pz, ez, -s.d / 2, s.d / 2);
      if (s.h2 !== undefined) {
        // Clip by the sloping top: f(t) = y - top(x) must be <= 0.
        const k = (s.h2 - s.h) / s.w, f = oy - (s.h + (px / s.w + .5) * (s.h2 - s.h)), m = dy - k * ex;
        if (Math.abs(m) < 1e-9) { if (f > 0) continue; } else if (m > 0) b = Math.min(b, -f / m); else a = Math.max(a, -f / m);
      }
    }
    if (a <= b && a < best && b > 0) { best = a; who = s; }
  }
  return who && { t: best, s: who };
}
export function clear(w, a, ay, b, by) {
  const dx = b.x - a.x, dy = by - ay, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-6;
  return !ray(w, a.x, ay, a.z, dx / d, dy / d, dz / d, d);
}

// ---- Path finding on a one-unit grid with one walking height per cell. ----
function buildNav(w) {
  const nx = w.nx = Math.ceil(w.x1 - w.x0), nz = w.nz = Math.ceil(w.z1 - w.z0), n = nx * nz;
  w.ch = new Float32Array(n); w.ok = new Uint8Array(n); w.risk = new Uint8Array(n);
  w.gs = new Float32Array(n); w.from = new Int32Array(n); w.seen = new Uint32Array(n); w.shut = new Uint32Array(n); w.stamp = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = w.x0 + i + .5, z = w.z0 + j + .5, k = j * nx + i; let h = 0;
    for (const s of w.solids) if (s.y0 < 2.2 && inside(s, x, z)) h = Math.max(h, topAt(s, s.t === 'cyl' ? 0 : lx(s, x, z)));
    let ok = 1;
    for (const s of w.solids) {
      if (s.y0 >= h + 2.2 || Math.hypot(x - s.x, z - s.z) > s.br + R) continue;
      const q = nearest(s, x, z); if (q.d < R * .9 && q.top > h + STEP) { ok = 0; break; }
    }
    w.ch[k] = h; w.ok[k] = ok;
    if (w.traps.some(t => Math.hypot(t.x - x, t.z - z) < 2.4)) w.risk[k] = 1;
  }
}
export const cell = (w, x, z) => clamp(Math.floor(z - w.z0), 0, w.nz - 1) * w.nx + clamp(Math.floor(x - w.x0), 0, w.nx - 1);
const cx = (w, k) => w.x0 + k % w.nx + .5, cz = (w, k) => w.z0 + Math.floor(k / w.nx) + .5;
const pass = (w, a, b) => { const d = w.ch[b] - w.ch[a]; return w.ok[b] && d <= STEP && d > -5; };
export function openCell(w, x, z, y = 0) {
  const k = cell(w, x, z); if (w.ok[k] && Math.abs(w.ch[k] - y) < 1.2) return k;
  let best = k, bd = 1e9; const i0 = k % w.nx, j0 = Math.floor(k / w.nx);
  for (let j = Math.max(0, j0 - 3); j <= Math.min(w.nz - 1, j0 + 3); j++) for (let i = Math.max(0, i0 - 3); i <= Math.min(w.nx - 1, i0 + 3); i++) {
    const q = j * w.nx + i, d = Math.hypot(cx(w, q) - x, cz(w, q) - z) + Math.abs(w.ch[q] - y) * 2;
    if (w.ok[q] && d < bd) { bd = d; best = q; }
  }
  return best;
}
export function straight(w, a, b, careful) {
  const d = dist(a, b), n = Math.ceil(d / .4); let k = cell(w, a.x, a.z); if (!w.ok[k]) return false;
  for (let i = 1; i <= n; i++) {
    const q = cell(w, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n);
    if (q !== k && (!pass(w, k, q) || careful && w.risk[q])) return false; k = q;
  }
  return true;
}
export function findPath(w, a, b, careful = false) {
  const start = openCell(w, a.x, a.z, a.y), goal = openCell(w, b.x, b.z, b.y ?? 0), nx = w.nx, stamp = ++w.stamp;
  const gx = goal % nx, gz = Math.floor(goal / nx), hf = k => { const dx = Math.abs(k % nx - gx), dz = Math.abs(Math.floor(k / nx) - gz); return Math.max(dx, dz) + .41 * Math.min(dx, dz); };
  const heap = [], pri = [];
  const push = (k, p) => { let i = heap.length; heap.push(k); pri.push(p); while (i) { const q = (i - 1) >> 1; if (pri[q] <= p) break; heap[i] = heap[q]; pri[i] = pri[q]; i = q; } heap[i] = k; pri[i] = p; };
  const pop = () => {
    const top = heap[0], k = heap.pop(), p = pri.pop(), n = heap.length; if (!n) return top; let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && pri[c + 1] < pri[c]) c++; if (pri[c] >= p) break; heap[i] = heap[c]; pri[i] = pri[c]; i = c; }
    heap[i] = k; pri[i] = p; return top;
  };
  w.seen[start] = stamp; w.gs[start] = 0; w.from[start] = -1; push(start, hf(start));
  let best = start, bh = hf(start), left = 12000;
  while (heap.length && left--) {
    const k = pop(); if (k === goal) { best = k; break; }
    if (w.shut[k] === stamp) continue; w.shut[k] = stamp;
    const h = hf(k); if (h < bh) { bh = h; best = k; }
    const i = k % nx, j = Math.floor(k / nx);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj || i + di < 0 || i + di >= nx || j + dj < 0 || j + dj >= w.nz) continue;
      const q = k + dj * nx + di; if (!pass(w, k, q)) continue;
      if (di && dj && !(pass(w, k, k + di) && pass(w, k, k + dj * nx))) continue;
      const c = w.gs[k] + (di && dj ? 1.41 : 1) + (careful && w.risk[q] ? 25 : 0);
      if (w.seen[q] === stamp && w.gs[q] <= c) continue;
      w.seen[q] = stamp; w.gs[q] = c; w.from[q] = k; push(q, c + hf(q));
    }
  }
  const cells = []; for (let k = best; k !== -1; k = w.from[k]) cells.push({ x: cx(w, k), z: cz(w, k) });
  cells.reverse();
  const out = []; let at = cells[0];
  for (let i = 1; i < cells.length;) { let j = i; while (j + 1 < cells.length && straight(w, at, cells[j + 1], careful)) j++; out.push(at = cells[j]); i = j + 1; }
  out.reached = best === goal; return out;
}

// ---- Cover points around every solid that is tall enough to hide behind. ----
function buildCover(w) {
  w.cover = [];
  for (const s of w.solids) {
    if (s.h2 !== undefined || s.nocover || s.y0 > .3) continue;
    const pts = [];
    if (s.t === 'cyl') { const n = Math.max(6, Math.round(s.rad * 4)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([Math.sin(a), Math.cos(a), s.x + Math.sin(a) * s.rad, s.z + Math.cos(a) * s.rad]); } }
    else for (const [ax, az, len, off] of [[1, 0, s.d, s.w / 2], [-1, 0, s.d, s.w / 2], [0, 1, s.w, s.d / 2], [0, -1, s.w, s.d / 2]]) {
      const n = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i < n; i++) {
        const t = ((i + .5) / n - .5) * Math.max(.1, len - .3), [px, pz] = toWorld(s, ax * off + (az ? t : 0), az * off + (ax ? t : 0));
        pts.push([ax * s.c + az * s.s, -ax * s.s + az * s.c, px, pz]);
      }
    }
    for (const [nx, nz, px, pz] of pts) {
      const x = px + nx * (R + .08), z = pz + nz * (R + .08);
      if (x < w.x0 + R || x > w.x1 - R || z < w.z0 + R || z > w.z1 - R) continue;
      const k = openCell(w, x, z), y = w.ch[cell(w, x, z)], up = s.h - y;
      if (up < 1 || Math.hypot(cx(w, k) - x, cz(w, k) - z) > 1.2 || y > 6) continue;
      if (w.solids.some(o => o !== s && o.y0 < y + 1 && maxTop(o) > y + STEP && Math.hypot(o.x - x, o.z - z) < o.br + R && nearest(o, x, z).d < R * .8)) continue;
      w.cover.push({ x, z, y, nx, nz, low: up < 1.5, top: s.h, s });
    }
  }
}
