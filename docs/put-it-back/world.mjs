// Quillby: the town as plain data, plus the geometry questions the game asks of it.
// x runs east, z runs south, y is up. One unit is about a stride. No DOM, no Three.js.
export const M = { PLAIN: 0, COBBLE: 1, PLANK: 2, BRICK: 3, TILE: 4, PLASTER: 5, GRASS: 6, GLOW: 7, WATER: 8, LEAF: 9, GLASS: 10, STONE: 11, CLOTH: 12 };
export const SIZE = { x: 40, z: 40, y: 14 };
export const STEP = .42, BODY = 1.1, R = .28, MANTLE = 1.36;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

// Height of a solid's top at a point. Ramps slope between ya and yb along one axis.
export function top(s, x, z) {
  if (!s.ax) return s.y1;
  const t = s.ax === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
  return lerp(s.ya, s.yb, clamp(t, 0, 1));
}

export function makeTown() {
  const solids = [], deco = [], climbs = [], doors = [], lamps = [], houses = [], hides = [], cats = [], pigeons = [];
  const box = (x0, z0, x1, z1, y0, y1, mat, col, o) => { const s = { x0, z0, x1, z1, y0, y1, mat, col, ...o }; solids.push(s); return s; };
  const ramp = (ax, x0, z0, x1, z1, y0, ya, yb, mat, col, o) => box(x0, z0, x1, z1, y0, Math.max(ya, yb), mat, col, { ax, ya, yb, ...o });
  const trim = (x0, z0, x1, z1, y0, y1, mat, col, o) => deco.push({ x0, z0, x1, z1, y0, y1, mat, col, ...o });
  const gable = (x0, z0, x1, z1, y, rise, col, o) => { const m = (z0 + z1) / 2; ramp('z', x0, z0, x1, m, y - .15, y, y + rise, M.TILE, col, o); ramp('z', x0, m, x1, z1, y - .15, y + rise, y, M.TILE, col, o); };
  const crate = (x, z, y, s = 1, h = 1) => box(x, z, x + s, z + s, y, y + h, M.PLANK, 0xa8743f, { crate: 1 });
  const climb = (kind, x, z, nx, nz, y0, y1, to) => climbs.push({ kind, x, z, nx, nz, y0, y1, to });
  const lamp = (x, y, z, r, kind, o) => lamps.push({ id: lamps.length, x, y, z, r, kind, on: true, ...o });
  const post = (x, z, y, r = 5.2) => { box(x - .09, z - .09, x + .09, z + .09, y, y + 2.2, M.PLAIN, 0x3b4a52, { thin: 1 }); lamp(x, y + 2.4, z, r, 'post', { street: 1 }); };

  // One wall, split around its openings. Each opening is { a: centre, w, lo, hi, door }.
  const T = .25;
  function wall(axis, c, a0, a1, y0, y1, mat, col, openings = [], o = {}) {
    const put = (p, q, lo, hi, m = mat, k = col) => { if (q - p < .02 || hi - lo < .02) return; axis === 'x' ? box(p, c, q, c + T, lo, hi, m, k, o) : box(c, p, c + T, q, lo, hi, m, k, o); };
    let at = a0;
    for (const op of [...openings].sort((p, q) => p.a - q.a)) {
      const l = op.a - op.w / 2, r = op.a + op.w / 2, lo = y0 + (op.lo || 0), hi = y0 + (op.hi || 1.8);
      put(at, l, y0, y1); put(l, r, y0, lo); put(l, r, hi, y1); at = r;
      if (op.door) {
        const m = .07, s = axis === 'x' ? box(l, c + m, r, c + T - m, lo, hi, M.PLANK, op.door.col ?? 0x7a4b34, { door: null }) : box(c + m, l, c + T - m, r, lo, hi, M.PLANK, op.door.col ?? 0x7a4b34, { door: null });
        const d = { id: doors.length, axis, x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, y: y0, open: false, shut: 0, solid: s, window: !!op.lo, ...op.door }; s.door = d; doors.push(d);
      }
    }
    put(at, a1, y0, y1);
  }
  // Decorative windows, slightly proud of the wall. side: n s e w
  function panes(h, side, y, list, lit) {
    for (const a of list) {
      const w = .42, e = .05, k = lit ? M.GLOW : M.GLASS, c = lit ? 0xffc766 : 0x35506b, f = 0x5d4334;
      const P = (o, i, lo, hi, m, col) => side === 'n' ? trim(a - i, h.z0 - o, a + i, h.z0, lo, hi, m, col, { b: h.id }) : side === 's' ? trim(a - i, h.z1, a + i, h.z1 + o, lo, hi, m, col, { b: h.id }) : side === 'w' ? trim(h.x0 - o, a - i, h.x0, a + i, lo, hi, m, col, { b: h.id }) : trim(h.x1, a - i, h.x1 + o, a + i, lo, hi, m, col, { b: h.id });
      P(e, w + .1, y - .1, y + 1.05, M.PLANK, f); P(e + .03, w, y, y + .95, k, c); P(e + .05, .04, y, y + .95, M.PLANK, f); P(e + .13, w + .18, y - .2, y - .1, M.PLANK, f);
    }
  }
  const house = (id, x0, z0, x1, z1, floors, roof, name) => { const h = { id, x0, z0, x1, z1, floors, roof, name }; houses.push(h); return h; };
  function slab(h, y, hole, mat = M.PLANK, col = 0x8d6240) {
    const { x0, z0, x1, z1 } = h, o = { b: h.id };
    if (!hole) return box(x0, z0, x1, z1, y - .2, y, mat, col, o);
    box(x0, z0, x1, hole.z0, y - .2, y, mat, col, o); box(x0, hole.z1, x1, z1, y - .2, y, mat, col, o);
    box(x0, hole.z0, hole.x0, hole.z1, y - .2, y, mat, col, o); box(hole.x1, hole.z0, x1, hole.z1, y - .2, y, mat, col, o);
  }
  function shell(h, y0, y1, mat, col, ops = {}) {
    const o = { b: h.id };
    wall('x', h.z0, h.x0, h.x1, y0, y1, mat, col, ops.n, o); wall('x', h.z1 - T, h.x0, h.x1, y0, y1, mat, col, ops.s, o);
    wall('z', h.x0, h.z0 + T, h.z1 - T, y0, y1, mat, col, ops.w, o); wall('z', h.x1 - T, h.z0 + T, h.z1 - T, y0, y1, mat, col, ops.e, o);
  }
  const prop = (h, x0, z0, x1, z1, y0, y1, mat, col) => box(x0, z0, x1, z1, y0, y1, mat, col, { b: h.id });

  // ---- The hill: harbour, square and upper street ----
  box(0, 24, 40, 32, -2, 0, M.COBBLE, 0x8f8b86); box(0, 12, 40, 24, -2, 2, M.COBBLE, 0xa39a88); box(0, 0, 40, 12, -2, 4, M.COBBLE, 0x98a08f);
  box(-.01, 32, 40, 40, -3, -1.2, M.WATER, 0x2d6f86, { water: 1 });
  box(12, 32, 14, 38.4, -.2, 0, M.PLANK, 0x9a7048); for (const z of [33, 35.5, 38]) for (const x of [11.9, 13.9]) trim(x, z, x + .22, z + .22, -1.6, .45, M.PLANK, 0x6b4a34);
  for (const [x0, x1] of [[0, 17], [20, 36], [38.5, 40]]) trim(x0, 23.82, x1, 24, 1.86, 2.08, M.STONE, 0xc0b49b);
  for (const [x0, x1] of [[0, 11.5], [14, 24], [26.5, 40]]) trim(x0, 11.82, x1, 12, 3.86, 4.08, M.STONE, 0xc0b49b);
  trim(0, 31.8, 12, 32, -.1, .1, M.STONE, 0xb5aa94); trim(14, 31.8, 40, 32, -.1, .1, M.STONE, 0xb5aa94);
  const stairs = (x0, z0, x1, z1, hi, lo) => ramp('z', x0, z0, x1, z1, lo - .2, hi, lo, M.STONE, 0xb9ae98, { steps: 1 });
  stairs(17, 24, 20, 27.6, 2, 0); stairs(36, 24, 38.5, 27.6, 2, 0); stairs(11.5, 12, 14, 15.6, 4, 2); stairs(24, 12, 26.5, 15.6, 4, 2);
  box(3, 8.3, 9, 11, 3.9, 4.02, M.GRASS, 0x5f8a4b); box(27, 21, 28.3, 22.4, 1.9, 2.02, M.GRASS, 0x5f8a4b); box(0, 12.2, 1.8, 17, 1.9, 2.02, M.GRASS, 0x5f8a4b); box(21.8, 1, 24.6, 4, 3.9, 4.02, M.GRASS, 0x5f8a4b);

  // ---- Nan's: a flat roof with a chair, a pot plant and a view ----
  const nan = house('nan', 3, 24, 9, 29, [0], 2.8, "Nan's");
  box(3, 24, 9, 29, 0, 2.8, M.PLASTER, 0xe9c9a4, { b: 'nan' }); trim(2.9, 28.8, 9.1, 29.1, 2.7, 2.95, M.PLANK, 0x7d5439); trim(8.8, 24.4, 9.1, 28.8, 2.7, 2.95, M.PLANK, 0x7d5439); trim(2.9, 24.4, 3.2, 28.8, 2.7, 2.95, M.PLANK, 0x7d5439);
  trim(3.3, 24.4, 8.7, 28.7, 2.8, 2.83, M.PLANK, 0xa67b52); panes(nan, 's', .8, [4, 7.8], true); trim(5, 29, 5.9, 29.07, 0, 1.75, M.PLANK, 0x3f6f73);
  climb('ladder', 6.8, 29, 0, 1, 0, 2.8, [6.8, 28.4]); box(3.4, 24.6, 4.2, 25.4, 2.8, 3.3, M.PLAIN, 0xc06a48); trim(3.3, 24.5, 4.3, 25.5, 3.3, 4.1, M.LEAF, 0x6fa05a);
  lamp(8.4, 3.9, 25, 4, 'wall'); trim(8.35, 24.95, 8.45, 25.05, 2.8, 3.8, M.PLAIN, 0x3b4a52);
  // Fishmonger, and the net loft further along
  const fish = house('fish', 10.5, 24, 16, 28.5, [0], 2.7);
  box(10.5, 24, 16, 28.5, 0, 2.7, M.BRICK, 0xb0705a, { b: 'fish' }); gable(10.4, 24, 16.1, 28.6, 2.7, .95, 0x4f8c8a); panes(fish, 's', .8, [11.6, 14.9], false); trim(12.7, 28.5, 13.7, 28.57, 0, 1.75, M.PLANK, 0x8a4b3d); trim(11, 28.5, 15.5, 29.3, 2, 2.1, M.CLOTH, 0xe2876a);
  const loft = house('loft', 21.5, 24, 28, 28.6, [0], 4.2);
  box(21.5, 24, 28, 28.6, 0, 4.2, M.PLANK, 0x9c7b62, { b: 'loft' }); gable(21.4, 24, 28.1, 28.7, 4.2, 1.2, 0x8c5870); panes(loft, 's', 2.4, [23, 26.4], false); panes(loft, 'n', 2.9, [23.4], false); trim(24, 28.6, 25.5, 28.67, 0, 1.9, M.PLANK, 0x6b4a34);
  climb('ladder', 21.5, 26.3, -1, 0, 0, 5.35, [22.1, 26.3]); crate(25, 22.95, 2);
  crate(1.2, 25, 0); crate(1.4, 26.2, 0, .8, .8); crate(19, 30.4, 0); crate(20.1, 30.6, 0, .8, .7); crate(19.1, 30.5, 1, .7, .7);
  climb('ivy', 33, 24, 0, 1, 0, 2, [33, 23.5]);

  // ---- The fog post ----
  const hut = house('hut', 29.5, 27, 34, 31, [0], 2.2, 'The fog post'), LK = { locked: true, pick: true };
  shell(hut, 0, 2.02, M.PLANK, 0x7f9aa0, { n: [{ a: 31, w: 1, hi: 1.7, door: { ...LK, name: 'fog post door', col: 0xc4573f } }], e: [{ a: 29.4, w: 1.1, lo: .75, hi: 1.95, door: { name: 'shutters', col: 0xc4573f } }] });
  box(29.4, 26.9, 34.1, 31.1, 2.02, 2.2, M.PLANK, 0x5a6f78, { b: 'hut' }); prop(hut, 32.5, 27.3, 33.7, 27.9, 0, .8, M.PLANK, 0x8b5d3c); trim(29.75, 27.25, 33.75, 30.75, 0, .02, M.PLANK, 0x8d6240, { b: 'hut' });
  crate(34.3, 27.1, 0); panes(hut, 's', .7, [31.5], true); lamp(33.4, 1.5, 28.2, 3.4, 'table');

  // ---- Blackbird Bakery ----
  const bak = house('bakery', 2, 14.5, 10, 21.5, [2, 4.5], 7, 'Blackbird Bakery'), cream = 0xeed9ae;
  shell(bak, 2, 4.5, M.PLASTER, cream, { s: [{ a: 6, w: 1, hi: 1.8, door: { ...LK, name: 'bakery door', col: 0x3f6f73 } }], e: [{ a: 19, w: 1, hi: 1.8, door: { name: 'yard door', col: 0x3f6f73 } }] });
  shell(bak, 4.5, 7, M.PLASTER, 0xf2e2bd, { n: [{ a: 8.5, w: 1.1, lo: .7, hi: 2, door: { name: 'bedroom shutters', col: 0x3f6f73 } }] });
  trim(2.25, 14.75, 9.75, 21.25, 2, 2.02, M.PLANK, 0xa67b52, { b: 'bakery' }); slab(bak, 4.5, { x0: 3.2, x1: 7, z0: 14.75, z1: 15.95 }); box(2, 14.5, 10, 21.5, 6.85, 7, M.PLANK, 0x6b4a34, { b: 'bakery' });
  ramp('x', 3.2, 14.75, 7, 15.95, 2, 4.5, 2, M.PLANK, 0x94683f, { b: 'bakery', steps: 1 }); gable(1.8, 14.4, 10.2, 21.6, 7, 1.7, 0xc96a4a, { b: 'bakery' });
  box(2, 13.9, 10, 14.5, 4.3, 4.5, M.STONE, 0xc9b28a, { b: 'bakery' }); climb('ivy', 9.3, 13.9, 0, -1, 2, 4.5, [9.3, 14.18]); climb('pipe', 2, 18, -1, 0, 2, 7.05, [2.45, 18]);
  prop(bak, 8, 15, 9.7, 16.6, 2, 3.6, M.BRICK, 0xb56a4d); trim(8.3, 16.6, 9.4, 16.66, 2.3, 3, M.GLOW, 0xff9a3c, { b: 'bakery' }); prop(bak, 5.4, 17.6, 7.6, 18.8, 2, 2.85, M.PLANK, 0xc89a62); trim(5.8, 17.9, 6.5, 18.4, 2.85, 3.05, M.PLAIN, 0xe2ab5f, { b: 'bakery' }); trim(6.8, 18.1, 7.3, 18.5, 2.85, 3.02, M.PLAIN, 0xe2ab5f, { b: 'bakery' });
  prop(bak, 2.3, 20.7, 4.6, 21.2, 2, 3.5, M.PLANK, 0x7a5236); prop(bak, 7.6, 18.6, 9.6, 20.4, 4.5, 5, M.CLOTH, 0x6f9fc0); prop(bak, 2.4, 18.4, 3.2, 20.4, 4.5, 5.9, M.PLANK, 0x7a5236); trim(4, 17, 7, 20, 4.5, 4.52, M.CLOTH, 0xb5604f, { b: 'bakery' });
  box(3.4, 19, 4.2, 19.8, 7, 9.6, M.BRICK, 0xa8604a, { b: 'bakery' }); panes(bak, 's', 5.3, [4, 8], false); panes(bak, 's', 2.8, [3.9, 8.3], true); panes(bak, 'w', 5.3, [16], false); panes(bak, 'e', 5.3, [17, 19.6], false); trim(4.6, 21.5, 7.4, 22.2, 4, 4.1, M.CLOTH, 0xe7b04b, { b: 'bakery' });
  lamp(8.8, 3.1, 17.1, 3.6, 'oven'); 
  for (const f of [[10, 17, 14, 17.15], [10, 21.35, 14, 21.5], [13.85, 17.15, 14, 21.35]]) box(...f, 2, 3.05, M.PLANK, 0xb58a5c); box(10.6, 20.2, 11.8, 21.2, 2, 2.9, M.PLANK, 0x9d6d43); trim(10.5, 20.1, 11.9, 21.3, 2.9, 3.05, M.TILE, 0xc96a4a); trim(10.05, 17.2, 13.8, 21.3, 2, 2.02, M.GRASS, 0x6b9150);

  // ---- The square ----
  box(18.7, 16.7, 21.7, 19.7, 2, 2.5, M.STONE, 0xcfc4aa); trim(18.95, 16.95, 21.45, 19.45, 2.5, 2.53, M.WATER, 0x4d9db0); box(19.8, 17.8, 20.6, 18.6, 2.5, 3.7, M.STONE, 0xcfc4aa); trim(19.5, 17.5, 20.9, 18.9, 3.5, 3.65, M.STONE, 0xddd2b8);
  const stall = (x, z, c) => { box(x, z, x + 2, z + 1, 2, 2.95, M.PLANK, 0xa8743f); trim(x - .2, z - .3, x + 2.2, z + 1.3, 4, 4.14, M.CLOTH, c); for (const [a, b] of [[0, 0], [1.9, 0], [0, .9], [1.9, .9]]) trim(x + a, z + b, x + a + .1, z + b + .1, 2.95, 4, M.PLANK, 0x6b4a34); };
  stall(15.4, 21.6, 0xd9705f); stall(22.6, 20.6, 0x5a9a86); crate(15.2, 20.2, 2, .8, .8); box(16.2, 16.2, 17, 17, 2, 2.4, M.STONE, 0xb9ae98); trim(16.45, 16.45, 16.75, 16.75, 2.4, 4, M.PLANK, 0x6b4a34); trim(15.4, 15.4, 17.8, 17.8, 3.9, 5.4, M.LEAF, 0x5f9a58); trim(15.9, 15.9, 17.3, 17.3, 5.4, 6.2, M.LEAF, 0x74ae62);
  box(21.2, 23.3, 22.8, 23.5, 2, 3.7, M.PLANK, 0x8b5d3c); trim(21.4, 23.24, 22.6, 23.3, 2.7, 3.5, M.PLAIN, 0xeadfc2); trim(21.4, 23.5, 22.6, 23.56, 2.7, 3.5, M.PLAIN, 0xeadfc2);

  // ---- The laundry, with Ida's attic over it ----
  const ida = house('ida', 28.5, 14, 35.5, 20.5, [2, 4.5], 7, 'The laundry');
  shell(ida, 2, 4.5, M.BRICK, 0xc08a76, { w: [{ a: 18, w: 1, hi: 1.8, door: { ...LK, name: 'laundry door', col: 0x5a4a7a } }] });
  shell(ida, 4.5, 7, M.PLASTER, 0xdccfe0, { s: [{ a: 31, w: 1.1, lo: .7, hi: 2, door: { name: 'attic shutters', col: 0x5a4a7a } }] });
  trim(28.75, 14.25, 35.25, 20.25, 2, 2.02, M.STONE, 0x9aa3a0, { b: 'ida' }); slab(ida, 4.5, { x0: 29.5, x1: 33.3, z0: 14.25, z1: 15.45 }); box(28.4, 13.9, 35.6, 20.6, 6.82, 7, M.STONE, 0xb9a9a0, { b: 'ida' });
  ramp('x', 29.5, 14.25, 33.3, 15.45, 2, 4.5, 2, M.PLANK, 0x94683f, { b: 'ida', steps: 1 });
  for (const f of [[28.4, 20.45, 35.6, 20.6], [28.4, 13.9, 28.55, 20.45], [35.45, 13.9, 35.6, 16.4], [35.45, 17.6, 35.6, 20.45], [28.55, 13.9, 32.6, 14.05], [33.4, 13.9, 35.45, 14.05]]) box(...f, 7, 7.3, M.STONE, 0xcbbcb0, { b: 'ida' });
  box(29.8, 20.5, 32.2, 21.6, 4, 4.15, M.CLOTH, 0x8f79b8, { soft: 1 }); crate(32.4, 20.6, 2); climb('pipe', 35.5, 17, 1, 0, 2, 7.05, [34.95, 17]);
  prop(ida, 32, 18.4, 33.4, 19.8, 2, 2.8, M.PLANK, 0x9b8468); prop(ida, 34, 15.8, 35.1, 17.2, 2, 3, M.STONE, 0xb7c3c6); prop(ida, 34.4, 18.6, 35.2, 20.2, 4.5, 5.9, M.PLANK, 0x7a5236); prop(ida, 32.6, 19.2, 33.9, 20.2, 4.5, 5, M.CLOTH, 0xd98f8f); trim(30, 16.4, 33.5, 18.8, 4.5, 4.52, M.CLOTH, 0x7f6fae, { b: 'ida' });
  for (const z of [15.6, 18.6]) { trim(29, z, 29.12, z + .12, 7, 8.9, M.PLANK, 0x6b4a34); trim(34.8, z, 34.92, z + .12, 7, 8.9, M.PLANK, 0x6b4a34); trim(29, z + .04, 34.9, z + .08, 8.8, 8.84, M.PLAIN, 0xe8dcc0); [0xe9e1cf, 0xd9705f, 0x7fb0b5, 0xe7b04b].forEach((c, i) => box(29.6 + i * 1.3, z + .02, 30.5 + i * 1.3, z + .1, 7.6, 8.8, M.CLOTH, c, { sheet: 1 })); }
  panes(ida, 's', 5.3, [34.4], true); panes(ida, 'w', 5.3, [16, 18.6], true); panes(ida, 's', 2.8, [30], false); panes(ida, 'e', 2.8, [19], false); lamp(29.4, 5.7, 19.6, 4, 'table');
  ramp('z', 32.78, 10.9, 33.22, 14.05, 5.45, 5.6, 7, M.PLANK, 0xb58a5c, { rope: 1 });

  // ---- Bell tower: a locked door, or a climb round the outside ----
  const tow = house('tower', 17, 4, 21, 8, [4, 11], 13.2, 'The bell tower');
  shell(tow, 4, 11, M.STONE, 0xb7b6a8, { s: [{ a: 19, w: 1, hi: 1.8, door: { locked: true, pick: false, name: 'tower door', col: 0x5b3a30 } }] });
  slab(tow, 11, { x0: 18.4, x1: 19.6, z0: 4.25, z1: 5.05 }); climb('ladder', 19, 4.25, 0, 1, 4, 11, [19, 5.45]);
  box(16.4, 3.4, 21.6, 4, 7, 7.2, M.STONE, 0xd0cbb6); box(16.4, 8, 21.6, 8.6, 7, 7.2, M.STONE, 0xd0cbb6); box(16.4, 4, 17, 8, 7, 7.2, M.STONE, 0xd0cbb6); box(21, 4, 21.6, 8, 7, 7.2, M.STONE, 0xd0cbb6);
  for (const [x, z] of [[17, 4], [20.5, 4], [17, 7.5], [20.5, 7.5]]) box(x, z, x + .5, z + .5, 11, 13, M.STONE, 0xb7b6a8, { b: 'tower' });
  box(16.8, 3.8, 21.2, 8.2, 13, 13.2, M.STONE, 0xd0cbb6, { b: 'tower' }); for (let i = 0; i < 5; i++) trim(17 + i * .4, 4 + i * .4, 21 - i * .4, 8 - i * .4, 13.2 + i * .45, 13.65 + i * .45, M.TILE, 0x4f7f8c, { b: 'tower' });
  climb('ivy', 16.4, 6, -1, 0, 4, 7.2, [16.72, 6]); climb('pipe', 21, 5, 1, 0, 7.2, 11, [20.35, 5]);
  trim(18.4, 5.4, 19.6, 6.6, 11.7, 12.7, M.PLAIN, 0xc99a3e, { b: 'tower' }); trim(18.9, 5.9, 19.1, 6.1, 12.7, 13, M.PLANK, 0x6b4a34, { b: 'tower' }); trim(17.4, 7.95, 18.4, 8.02, 9, 10, M.PLAIN, 0xeadfc2); trim(19.6, 7.95, 20.6, 8.02, 9, 10, M.PLAIN, 0xeadfc2);
  ramp('x', 21.6, 5.8, 25, 6.2, 7.05, 7.2, 9, M.PLANK, 0xd9c08a, { rope: 1 });

  // ---- Pell House ----
  const pel = house('pell', 25, 1.5, 36, 8, [4, 6.5], 9, 'Pell House'), blue = 0xa9c4c9;
  shell(pel, 4, 6.5, M.PLASTER, blue, { s: [{ a: 29.5, w: 1, hi: 1.8, door: { ...LK, name: 'front door', col: 0x8a3b45 } }], e: [{ a: 5, w: 1.1, lo: .75, hi: 2, door: { name: 'kitchen shutters', col: 0x8a3b45 } }] });
  shell(pel, 6.5, 9, M.PLASTER, 0xbcd2d4, { s: [{ a: 29.5, w: 1, hi: 1.8, door: { name: 'balcony door', col: 0x8a3b45 } }] });
  trim(25.25, 1.75, 35.75, 7.75, 4, 4.02, M.PLANK, 0x8d6240, { b: 'pell' }); slab(pel, 6.5, { x0: 27, x1: 30.8, z0: 1.75, z1: 2.95 }); box(24.9, 1.4, 36.1, 8.1, 8.82, 9, M.STONE, 0x8e9fa3, { b: 'pell' });
  ramp('x', 27, 1.75, 30.8, 2.95, 4, 6.5, 4, M.PLANK, 0x94683f, { b: 'pell', steps: 1 });
  wall('z', 32, 1.75, 7.75, 4, 6.5, M.PLASTER, 0xd9d2bb, [{ a: 5.4, w: 1.2, hi: 1.9 }], { b: 'pell' }); wall('z', 31.4, 1.75, 7.75, 6.5, 9, M.PLASTER, 0xd9d2bb, [{ a: 5.4, w: 1.2, hi: 1.9 }], { b: 'pell' });
  box(27.5, 8, 32, 9.2, 6.3, 6.5, M.STONE, 0xd3cdb9); trim(27.5, 9.1, 32, 9.2, 6.5, 6.9, M.PLAIN, 0x44565e); climb('ivy', 31.2, 9.2, 0, 1, 4, 6.5, [31.2, 8.8]); climb('pipe', 36, 2.6, 1, 0, 4, 9.05, [35.4, 2.6]);
  prop(pel, 25.5, 5.6, 26.3, 7.2, 6.5, 7.3, M.PLANK, 0x6d3f33); trim(25.7, 6, 26.1, 6.4, 7.3, 7.35, M.PLAIN, 0xeadfc2, { b: 'pell' }); prop(pel, 33.6, 6, 35.6, 7.6, 6.5, 7, M.CLOTH, 0x9a4a58); prop(pel, 34.6, 2, 35.6, 3.2, 6.5, 7.3, M.PLANK, 0x6d3f33);
  prop(pel, 33.2, 2, 35.6, 2.7, 4, 4.9, M.STONE, 0xc9c0ae); prop(pel, 26.2, 5.4, 28.2, 6.6, 4, 4.8, M.PLANK, 0x6d3f33); trim(26, 3.8, 30, 7, 6.5, 6.52, M.CLOTH, 0x4d7480, { b: 'pell' }); trim(28.6, 4.4, 31, 7.7, 4, 4.03, M.CLOTH, 0x9a4a58, { b: 'pell' });
  panes(pel, 's', 7.2, [26.4, 34], true); panes(pel, 's', 4.8, [26.8, 33.8], true); panes(pel, 'w', 7.2, [3.6], true); panes(pel, 'n', 7.2, [27.4, 33.6], false); panes(pel, 'n', 4.8, [32.6], false);
  for (const [x, z] of [[26, 2.4], [34, 2.2]]) box(x, z, x + .9, z + .9, 9, 10.6, M.BRICK, 0xa8604a, { b: 'pell' });
  for (const f of [[24.9, 7.95, 36.1, 8.1], [24.9, 1.4, 36.1, 1.55]]) box(...f, 9, 9.3, M.STONE, 0xb3c0c0, { b: 'pell' });
  lamp(27.4, 5.9, 4.6, 4.2, 'table'); lamp(26, 8, 5.2, 4, 'table'); 
  const gw = (a, b, c, d) => box(a, b, c, d, 4, 5.6, M.BRICK, 0xb58372); gw(25, 10.6, 28.9, 10.9); gw(30.1, 10.6, 37.3, 10.9); gw(37, 1.5, 37.3, 10.6); gw(25, 8, 25.3, 10.6);
  for (const x of [28.75, 30.1]) trim(x, 10.5, x + .3, 11, 5.6, 6, M.STONE, 0xd3cdb9); trim(25.3, 8, 37, 10.6, 4, 4.02, M.GRASS, 0x5f8a4b); trim(28.9, 8, 30.1, 10.6, 4.02, 4.03, M.COBBLE, 0xc2b79d);
  for (const [x, z, w] of [[25.5, 9.8, 2.2], [33.4, 9.7, 2.4], [32.6, 8.15, 1.4]]) box(x, z, x + w, z + .7, 4, 4.9, M.LEAF, 0x4f8a55);

  // ---- The watch house and odds and ends ----
  const wat = house('watch', 2, 2, 9, 8, [4], 7); box(2, 2, 9, 8, 4, 7, M.BRICK, 0x8c7f8d, { b: 'watch' }); gable(1.8, 1.9, 9.2, 8.1, 7, 1.5, 0x5d5f86); panes(wat, 's', 4.9, [3.4, 7.6], true); trim(5, 8, 6, 8.07, 4, 5.8, M.PLANK, 0x34506b); trim(4.6, 8, 6.4, 8.1, 6, 6.5, M.PLAIN, 0xe7b04b);
  crate(9.2, 5, 4, 1.1, 1.1); crate(9.2, 6.2, 4, .8, .8); climb('pipe', 9, 3.4, 1, 0, 4, 7.6, [8.4, 3.4]);
  climb('ivy', 38.6, 12, 0, 1, 2, 4, [38.6, 11.5]); climb('ivy', 15.2, 12, 0, 1, 2, 4, [15.2, 11.5]); crate(38.7, 20, 2); crate(37.6, 1, 4, .9, .9); 
  for (const [x, z, y] of [[1, 9.6, 4], [23.4, 2.2, 4], [1, 14.2, 2], [38.9, 6.5, 4], [12.5, 2, 4]]) { box(x - .2, z - .2, x + .2, z + .2, y, y + 1.6, M.PLANK, 0x6b4a34); trim(x - 1, z - 1, x + 1, z + 1, y + 1.5, y + 2.7, M.LEAF, 0x4f8a55); trim(x - .6, z - .6, x + .6, z + .6, y + 2.7, y + 3.5, M.LEAF, 0x62a05e); }

  // ---- Street lamps: the pools of light the watch walks between ----
  post(15.4, 18.6, 2); post(23.4, 17.6, 2); post(20.6, 23.4, 2, 4.6); post(10.2, 30.8, 0); post(23, 31, 0); post(36.2, 29, 0, 4.6); post(36.6, 21.6, 2, 4.4); post(10.6, 10.6, 4, 4.8); post(22.6, 9.4, 4, 4.8); post(28.2, 11.4, 4, 4); post(7.8, 23.4, 2, 4);
  lamp(36.3, 5.6, 7, 3, 'wall', { street: 1 });

  hides.push({ kind: 'hay', x: 14.9, z: 14.3, y: 2 }, { kind: 'barrel', x: 16.7, z: 30.8, y: 0 }, { kind: 'barrel', x: 36.4, z: 13, y: 2 }, { kind: 'hamper', x: 30.2, z: 19.6, y: 2 }, { kind: 'barrel', x: 23.9, z: 7, y: 4 }, { kind: 'hay', x: 35.6, z: 9, y: 4 }, { kind: 'barrel', x: 1, z: 22.6, y: 2 }, { kind: 'wardrobe', x: 35.2, z: 4.4, y: 6.5 }, { kind: 'barrel', x: 28.7, z: 30.3, y: 0 });
  cats.push({ x: 13.2, z: 26.25, y: 3.65, col: 0xd98a45, name: 'Kipper' }, { x: 8, z: 18, y: 8.7, col: 0x3b3f52, name: 'Soot' }, { x: 34.4, z: 14.9, y: 7, col: 0xf0e6d2, name: 'Bubbles' }, { x: 19, z: 3.7, y: 7.2, col: 0x9a9aa8, name: 'Alderman' }, { x: 38.4, z: 8.4, y: 4, col: 0xc9ad7a, name: 'Biscuit' });
  pigeons.push({ x: 25.4, z: 26.3 }, { x: 6.2, z: 16.4 }, { x: 30.6, z: 5.6 }); 
  return index({ solids, deco, climbs, doors, lamps, houses, hides, cats, pigeons });
}

// ---- Queries ----
function index(w) {
  w.cells = Array.from({ length: 40 * 40 }, () => []);
  for (const s of w.solids) for (let z = Math.max(0, Math.floor(s.z0 - .4)); z <= Math.min(39, Math.floor(s.z1 + .4)); z++) for (let x = Math.max(0, Math.floor(s.x0 - .4)); x <= Math.min(39, Math.floor(s.x1 + .4)); x++) w.cells[z * 40 + x].push(s);
  for (const p of w.pigeons) p.y = support(w, p.x, p.z, 99);
  return w;
}
export const near = (w, x, z) => w.cells[clamp(Math.floor(z), 0, 39) * 40 + clamp(Math.floor(x), 0, 39)];
const solid = s => !(s.door && s.door.open);
// Highest surface at a point that is no higher than `max`.
export function support(w, x, z, max, pad = .1, out) {
  let best = -9;
  for (const s of near(w, x, z)) if (solid(s) && !s.sheet && x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad) { const t = top(s, x, z); if (t <= max && t > best) { best = t; if (out) out.s = s; } }
  return best;
}
// Can a body stand here? Ignores doors when `through` is set (for people with keys).
export function fits(w, x, z, y, r = .2, through) {
  if (x < .4 || z < .4 || x > 39.6 || z > 39.4) return false;
  for (const s of near(w, x, z)) {
    if (!solid(s) || s.sheet || (through && s.door)) continue;
    const cx = clamp(x, s.x0, s.x1), cz = clamp(z, s.z0, s.z1);
    if ((x - cx) ** 2 + (z - cz) ** 2 < r * r && s.y0 < y + BODY && top(s, cx, cz) > y + STEP) return false;
  }
  return true;
}
export function inSolid(w, x, y, z, skipDoors) {
  if (x < 0 || z < 0 || x > 40 || z > 40) return null;
  for (const s of near(w, x, z)) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && !s.thin && y < top(s, x, z) && solid(s) && !(skipDoors && s.door)) return s;
  return null;
}
// March from a to b. Returns the distance travelled before something solid, or Infinity.
export function march(w, ax, ay, az, bx, by, bz, stopShort = 0, step = .16) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz), n = Math.ceil((d - stopShort) / step);
  for (let i = 1; i < n; i++) { const t = i * step / d; if (inSolid(w, ax + dx * t, ay + dy * t, az + dz * t)) return i * step; }
  return Infinity;
}
export const sees = (w, a, b) => march(w, a.x, a.y, a.z, b.x, b.y, b.z) === Infinity;

// ---- Light: a half-unit grid shared by the simulation and the renderer ----
export const G = { nx: 80, ny: 30, nz: 80, s: .5 };
export function makeLight(w) {
  const sum = new Float32Array(G.nx * G.ny * G.nz), parts = [];
  for (const l of w.lamps) {
    const c = p => Math.floor(p / G.s), x0 = Math.max(0, c(l.x - l.r)), x1 = Math.min(G.nx - 1, c(l.x + l.r)), y0 = Math.max(0, c(l.y - l.r)), y1 = Math.min(G.ny - 1, c(l.y + l.r)), z0 = Math.max(0, c(l.z - l.r)), z1 = Math.min(G.nz - 1, c(l.z + l.r)), idx = [], val = [];
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = (x + .5) * G.s, py = (y + .5) * G.s, pz = (z + .5) * G.s, d = Math.hypot(px - l.x, py - l.y, pz - l.z); if (d > l.r) continue;
      if (d > .5 && march(w, l.x, l.y, l.z, px, py, pz, .36, .2) !== Infinity) continue;
      const k = 1 - d / l.r; idx.push((z * G.ny + y) * G.nx + x); val.push(Math.min(1, k * 1.5) * (.35 + .65 * k));
    }
    parts.push({ idx, val });
  }
  const L = { sum, rev: 0, build() { sum.fill(0); w.lamps.forEach((l, i) => { if (l.on) { const p = parts[i]; for (let j = 0; j < p.idx.length; j++) sum[p.idx[j]] += p.val[j]; } }); L.rev++; },
    at(x, y, z) { const gx = clamp(x / G.s - .5, 0, G.nx - 1.01), gy = clamp(y / G.s - .5, 0, G.ny - 1.01), gz = clamp(z / G.s - .5, 0, G.nz - 1.01), i = gx | 0, j = gy | 0, k = gz | 0, a = gx - i, b = gy - j, c = gz - k, v = (p, q, r) => sum[((k + r) * G.ny + j + q) * G.nx + i + p];
      return clamp(lerp(lerp(lerp(v(0, 0, 0), v(1, 0, 0), a), lerp(v(0, 1, 0), v(1, 1, 0), a), b), lerp(lerp(v(0, 0, 1), v(1, 0, 1), a), lerp(v(0, 1, 1), v(1, 1, 1), a), b), c), 0, 1); } };
  L.build(); return L;
}

// ---- Walking graph for the townsfolk: stairs yes, climbing no ----
export function makeNav(w) {
  const cols = Array.from({ length: 6400 }, () => []), nodes = [];
  for (let j = 0; j < 80; j++) for (let i = 0; i < 80; i++) {
    const x = (i + .5) * .5, z = (j + .5) * .5, seen = [];
    for (const s of near(w, x, z)) if (!s.door && !s.water && !s.sheet && !s.rope && !s.crate && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) { const y = top(s, x, z); if (seen.some(v => Math.abs(v - y) < .2) || !fits(w, x, z, y, .24, true) || support(w, x, z, y + STEP, 0) > y + .01) continue; seen.push(y); const n = { id: nodes.length, x, y, z, i, j, links: [] }; nodes.push(n); cols[j * 80 + i].push(n); }
  }
  const find = (i, j, y) => i < 0 || j < 0 || i > 79 || j > 79 ? null : cols[j * 80 + i].find(n => Math.abs(n.y - y) < .4);
  for (const n of nodes) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = find(n.i + a, n.j + b, n.y); if (m && (!(a && b) || (find(n.i + a, n.j, n.y) && find(n.i, n.j + b, n.y)))) n.links.push([m, a && b ? .707 : .5]); }
  // Number the connected areas so nobody plots a course to a rooftop.
  let area = 0; for (const n of nodes) { if (n.area) continue; area++; const q = [n]; n.area = area; while (q.length) for (const [m] of q.pop().links) if (!m.area) { m.area = area; q.push(m); } }
  const nearest = (x, y, z, inArea) => { let b = null, bd = 1e9; for (const n of nodes) { if (inArea && n.area !== inArea) continue; const d = (n.x - x) ** 2 + (n.z - z) ** 2 + ((n.y - y) * 2.5) ** 2; if (d < bd) { bd = d; b = n; } } return b; };
  let stamp = 0;
  function path(from, to) {
    const a = nearest(from.x, from.y, from.z); if (!a) return []; const b = nearest(to.x, to.y ?? from.y, to.z, a.area); stamp++;
    const heap = [[0, a]], put = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (; ;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    a.g = 0; a.s = stamp; a.p = null; a.done = 0;
    while (heap.length) { const n = pop()[1]; if (n.done === stamp) continue; n.done = stamp; if (n === b) break; for (const [m, c] of n.links) { const g = n.g + c; if (m.s !== stamp || g < m.g) { m.s = stamp; m.g = g; m.p = n; put([g + Math.hypot(m.x - b.x, m.z - b.z), m]); } } }
    const out = []; for (let n = b; n; n = n.p) out.push({ x: n.x, y: n.y, z: n.z }); return out.reverse();
  }
  return { nodes, nearest, path };
}
