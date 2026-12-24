// Rules only: no DOM, no rendering. Distances are paces. Facing a => (sin a, cos a).
export const W = 60, H = 40, TURNS = 8, FREE = 12, HP = 4;
export const TYPES = {
  reedguard: { name: 'Reedguard', kind: 'foot', stands: 3, att: 3, charge: 0, save: 5, move: 11, pts: 60, note: 'Steady spears' },
  fowlers: { name: 'Fowlers', kind: 'foot', stands: 3, att: 2, charge: 0, save: 7, move: 11, pts: 65, range: 30, dice: 2, note: 'Bird-hunters with long bows' },
  lancers: { name: 'Heron Lancers', kind: 'ride', stands: 3, att: 3, charge: 2, save: 5, move: 19, pts: 110, note: 'Devastating on the charge' },
  mortar: { name: 'Tide Mortars', kind: 'engine', stands: 2, att: 1, charge: 0, save: 7, move: 8, pts: 80, range: 55, dice: 3, arc: true, note: 'Lobs shot over anything' },
  sherds: { name: 'Sherd Host', kind: 'foot', stands: 3, att: 3, charge: 1, save: 6, move: 12, pts: 55, note: 'Rough clay, eager to charge' },
  glazed: { name: 'Glazed Wardens', kind: 'foot', stands: 3, att: 4, charge: 0, save: 4, move: 9, pts: 95, note: 'Slow and very hard' },
  hounds: { name: 'Cinder Hounds', kind: 'ride', stands: 3, att: 3, charge: 1, save: 7, move: 19, pts: 70, note: 'Fast and brittle' },
  lobber: { name: 'Slag Lobbers', kind: 'engine', stands: 2, att: 1, charge: 0, save: 6, move: 8, pts: 80, range: 54, dice: 3, arc: true, note: 'Hurls molten slag' },
  ringers: { name: 'Handbell Ringers', kind: 'foot', stands: 3, att: 3, charge: 0, save: 5, move: 11, pts: 60, note: 'Drilled to the beat' },
  tollers: { name: 'Tollers', kind: 'foot', stands: 3, att: 4, charge: 1, save: 5, move: 9, pts: 95, note: 'Two-handed bell hammers' },
  stags: { name: 'Carillon Stags', kind: 'ride', stands: 3, att: 3, charge: 2, save: 5, move: 18, pts: 105, note: 'Antlers hung with chimes' },
  greatbell: { name: 'Great Bell', kind: 'engine', stands: 2, att: 1, charge: 0, save: 6, move: 8, pts: 80, range: 48, dice: 3, arc: true, note: 'Its note cracks bone' },
  silkpikes: { name: 'Silk Pikes', kind: 'foot', stands: 3, att: 3, charge: 0, save: 5, move: 11, pts: 55, note: 'Light and orderly' },
  lampers: { name: 'Lampers', kind: 'foot', stands: 3, att: 2, charge: 0, save: 7, move: 11, pts: 65, range: 30, dice: 2, note: 'Sling burning lanterns' },
  moths: { name: 'Moth Riders', kind: 'ride', stands: 3, att: 3, charge: 2, save: 6, move: 22, pts: 105, note: 'Swift and silent' },
  cocoon: { name: 'Cocoon Slings', kind: 'engine', stands: 2, att: 1, charge: 0, save: 7, move: 8, pts: 80, range: 54, dice: 3, arc: true, note: 'Lobs weighted silk' },
  pitchers: { name: 'Pitchfork Men', kind: 'foot', stands: 3, att: 3, charge: 1, save: 6, move: 11, pts: 55, note: 'Straw, twine and spite' },
  crowmen: { name: 'Crow Callers', kind: 'foot', stands: 3, att: 2, charge: 0, save: 7, move: 11, pts: 65, range: 30, dice: 2, note: 'Send flocks to peck' },
  hares: { name: 'Hare Riders', kind: 'ride', stands: 3, att: 3, charge: 2, save: 5, move: 21, pts: 95, note: 'Bound in, kick hard' },
  marrow: { name: 'Marrow Throwers', kind: 'engine', stands: 2, att: 1, charge: 0, save: 7, move: 8, pts: 80, range: 54, dice: 3, arc: true, note: 'Prize vegetables, at speed' },
  shellbacks: { name: 'Shellbacks', kind: 'foot', stands: 3, att: 3, charge: 0, save: 5, move: 10, pts: 65, note: 'A wall of borrowed shells' },
  pincers: { name: 'Great Pincers', kind: 'foot', stands: 3, att: 4, charge: 0, save: 5, move: 9, pts: 95, note: 'Slow, armoured, crushing' },
  skaters: { name: 'Sand Skaters', kind: 'ride', stands: 3, att: 3, charge: 1, save: 6, move: 18, pts: 85, note: 'Long-legged outriders' },
  geyser: { name: 'Geyser Shells', kind: 'engine', stands: 2, att: 1, charge: 0, save: 6, move: 8, pts: 80, range: 48, dice: 3, arc: true, note: 'Boiling brine in an arc' },
};
export const FEN = 0, KILN = 1, BELL = 2, MOTH = 3, HEDGE = 4, SHELL = 5;
export const ARMIES = [
  { name: 'Saltmarch Levy', trait: 'Mire never slows them', captains: ['Maud Tarn', 'Corin Wick'],
    line: ['lancers', 'reedguard', 'fowlers', 'reedguard', 'mortar', 'reedguard', 'fowlers', 'lancers'] },
  { name: 'The Kilnborn', trait: 'Idle regiments mend one wound', captains: ['Old Ochre', 'Mother Bellows'],
    line: ['hounds', 'sherds', 'glazed', 'sherds', 'lobber', 'sherds', 'glazed', 'hounds'] },
  { name: 'Bellwrights', trait: 'Distance troubles their captains half as much', captains: ['Prior Tamsin', 'Deacon Hurl'],
    line: ['stags', 'ringers', 'tollers', 'ringers', 'greatbell', 'ringers', 'tollers', 'stags'] },
  { name: 'The Moth Court', trait: 'Their riders fly over copses and mire', captains: ['Dame Eventide', 'Lord Pallor'],
    line: ['moths', 'silkpikes', 'lampers', 'silkpikes', 'cocoon', 'silkpikes', 'lampers', 'moths'] },
  { name: 'The Hedge Parish', trait: 'Straw bodies ignore the first hit of each volley', captains: ['Old Stooks', 'Widow Bramble'],
    line: ['hares', 'pitchers', 'crowmen', 'pitchers', 'marrow', 'pitchers', 'crowmen', 'hares'] },
  { name: 'Shellback Clans', trait: 'Frontal charges against them gain no bonus', captains: ['Gran Limpet', 'Uncle Whelk'],
    line: ['skaters', 'shellbacks', 'pincers', 'shellbacks', 'geyser', 'shellbacks', 'pincers', 'skaters'] },
];
export const MAPS = [
  { name: 'Three Barrows', note: 'Hills command an open moor', t: [['hill', 0, 0, 11], ['hill', -34, -7, 9], ['hill', 34, 7, 9], ['copse', -20, 14, 6], ['copse', 20, -14, 6], ['mire', -46, 12, 7], ['mire', 46, -12, 7]] },
  { name: 'Bittern Wood', note: 'Copses hide every flank', t: [['copse', -14, 3, 8], ['copse', 16, -4, 8], ['copse', -40, -8, 7], ['copse', 42, 8, 7], ['hill', 0, 15, 7], ['hill', 0, -15, 7], ['mire', 34, -13, 6], ['mire', -34, 13, 6]] },
  { name: 'The Sump', note: 'Mire chokes the centre', t: [['mire', 0, 0, 12], ['mire', -22, 5, 8], ['mire', 22, -5, 8], ['hill', -44, -2, 9], ['hill', 44, 2, 9], ['copse', -8, -17, 5], ['copse', 8, 17, 5]] },
];
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const typ = r => TYPES[r.type];
export const stands = r => Math.max(0, Math.ceil(r.hp / HP));
export const maxHp = r => typ(r).stands * HP;
export const halfW = r => typ(r).stands * 2, HD = 2;
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
export const alive = (g, side) => g.regs.filter(r => r.hp > 0 && (side === undefined || r.side === side));
export const byId = (g, id) => g.regs.find(r => r.id === id);

export function rand(g) {
  g.rng = (g.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(g.rng ^ (g.rng >>> 15), 1 | g.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const d6 = g => 1 + Math.floor(rand(g) * 6);

export function newGame({ seed = 1, map = 0, armies = [0, 1] } = {}) {
  const g = { rng: seed | 0, map, armies, terrain: MAPS[map].t.map(([kind, x, z, r]) => ({ kind, x, z, r })),
    turn: 1, active: 0, phase: 'orders', regs: [], captains: [], winner: null, broken: false };
  for (const side of [0, 1]) {
    const s = side ? -1 : 1, a = side ? 0 : Math.PI;
    ARMIES[armies[side]].line.forEach((type, i) => g.regs.push({ id: side * 8 + i, side, army: armies[side], type,
      x: (i - 3.5) * 13.5, z: s * (TYPES[type].kind === 'engine' ? 36 : 32), a,
      hp: TYPES[type].stands * HP, orders: 0, charged: false, shot: false, target: null, face: null }));
    ARMIES[armies[side]].captains.forEach((name, i) => g.captains.push({ id: side * 2 + i, side, army: armies[side], name, x: i ? 23 : -23, z: s * 36, silent: false, rode: false }));
  }
  return g;
}
export const terrainAt = (g, x, z, kind) => g.terrain.some(t => t.kind === kind && hyp(x - t.x, z - t.z) < t.r);

function corners(p, w, d) {
  const s = Math.sin(p.a), c = Math.cos(p.a);
  return [[w, d], [-w, d], [-w, -d], [w, -d]].map(([x, z]) => [p.x + x * c + z * s, p.z - x * s + z * c]);
}
// Separating-axis test. Slightly shrunk so touching edges are legal.
export function overlap(p, pw, q, qw) {
  const A = corners(p, pw - .08, HD - .08), B = corners(q, qw - .08, HD - .08);
  for (const a of [p.a, p.a + Math.PI / 2, q.a, q.a + Math.PI / 2]) {
    const ax = Math.sin(a), az = Math.cos(a), pa = A.map(v => v[0] * ax + v[1] * az), pb = B.map(v => v[0] * ax + v[1] * az);
    if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
  }
  return true;
}
const flies = r => r.army === MOTH && typ(r).kind === 'ride';
const onField = (p, w) => corners(p, w, HD).every(([x, z]) => Math.abs(x) <= W && Math.abs(z) <= H);
export function fits(g, r, p, ignore = []) {
  if (!onField(p, halfW(r))) return false;
  if (typ(r).kind !== 'foot' && !flies(r) && terrainAt(g, p.x, p.z, 'copse')) return false;
  return !alive(g).some(o => o !== r && !ignore.includes(o) && overlap(p, halfW(r), o, halfW(o)));
}
function stepCost(g, r, x, z) {
  if (flies(r)) return 1;
  if (terrainAt(g, x, z, 'copse')) return typ(r).kind === 'foot' ? 1.5 : Infinity;
  if (terrainAt(g, x, z, 'mire') && r.army !== FEN) return 2;
  return 1;
}
// Walk toward a point; report the furthest legal stopping place within the move.
export function planMove(g, r, x, z, { keep = false, group = [r] } = {}) {
  const len = hyp(x - r.x, z - r.z);
  if (len < .5) return { ok: false, why: 'Already there' };
  const ux = (x - r.x) / len, uz = (z - r.z) / len, a = keep ? r.a : Math.atan2(ux, uz);
  const cost = group.map(() => 0), dead = o => group.includes(o);
  let best = null;
  for (let s = .5; s <= len + .001; s += .5) {
    let stop = false, good = true;
    for (let i = 0; i < group.length; i++) {
      const m = group[i], p = { x: m.x + ux * s, z: m.z + uz * s, a: keep ? m.a : a };
      cost[i] += .5 * stepCost(g, m, p.x, p.z);
      if (cost[i] > typ(m).move || alive(g, 1 - m.side).some(o => overlap(p, halfW(m), o, halfW(o)))) { stop = true; break; }
      if (!fits(g, m, p, group.filter(dead))) good = false;
    }
    if (stop) break;
    if (good) best = { ok: true, dx: ux * s, dz: uz * s, x: r.x + ux * s, z: r.z + uz * s, a, len: s };
  }
  return best || { ok: false, why: 'No room to move there' };
}
export function planFace(g, r, x, z) {
  const p = { ok: true, x: r.x, z: r.z, a: Math.atan2(x - r.x, z - r.z) };
  return fits(g, r, p) ? p : { ok: false, why: 'No room to turn' };
}
// Which edge of the target the charger approaches.
export function approach(r, t) {
  const d = Math.abs(angDiff(Math.atan2(r.x - t.x, r.z - t.z), t.a));
  return d < 1.05 ? 'front' : d > 2.36 ? 'rear' : 'flank';
}
export function planCharge(g, r, t, limit = typ(r).move) {
  if (typ(r).kind === 'engine') return { ok: false, why: 'Engines cannot charge' };
  if (r.target !== null) return { ok: false, why: 'Already committed' };
  const face = approach(r, t), side = angDiff(Math.atan2(r.x - t.x, r.z - t.z), t.a);
  const n = t.a + (face === 'front' ? 0 : face === 'rear' ? Math.PI : Math.sign(side) * Math.PI / 2);
  const off = (face === 'flank' ? halfW(t) : HD) + HD, nx = Math.sin(n), nz = Math.cos(n);
  const slots = (face === 'flank' ? [0] : [0, 6, -6, 9, -9]).map(k => ({ x: t.x + nx * off + nz * k, z: t.z + nz * off - nx * k, a: n + Math.PI }));
  slots.sort((p, q) => dist(p, r) - dist(q, r));
  let why = 'Out of reach';
  for (const p of slots) {
    if (!fits(g, r, p, [t])) { why = 'No room beside them'; continue; }
    const len = dist(p, r); let cost = 0, clear = true;
    if (len > limit) { why = 'Out of reach'; continue; }
    for (let s = .5; s < len; s += .5) {
      const x = r.x + (p.x - r.x) * s / len, z = r.z + (p.z - r.z) * s / len;
      cost += .5 * stepCost(g, r, x, z);
      if (s < len - 2 && alive(g, t.side).some(o => o !== t && overlap({ x, z, a: p.a }, halfW(r) * .6, o, halfW(o)))) { clear = false; break; }
    }
    if (!clear) { why = 'The way is blocked'; continue; }
    if (cost <= limit) return { ok: true, ...p, face, target: t.id, len };
    why = 'Out of reach';
  }
  return { ok: false, why };
}
export function brigade(g, r) {
  const out = [r];
  for (let i = 0; i < out.length && out.length < 4; i++)
    for (const o of alive(g, r.side)) if (out.length < 4 && !out.includes(o) && o.target === null && typ(o).kind !== 'engine' && Math.abs(angDiff(o.a, r.a)) < .6 && dist(o, out[i]) < 15.5) out.push(o);
  return out;
}
export function chance(g, cap, r, group = [r]) {
  let c = 95 - 20 * Math.max(...group.map(m => m.orders)) - 10 * Math.floor(dist(cap, r) / (r.army === BELL ? 40 : 20)) - 5 * (group.length - 1);
  if (alive(g, 1 - r.side).some(e => dist(e, r) < 15)) c -= 10;
  if (terrainAt(g, r.x, r.z, 'copse')) c -= 5;
  return clamp(c, 10, 95);
}
export function bestCaptain(g, r) {
  return g.captains.filter(c => c.side === r.side && !c.silent).sort((a, b) => dist(a, r) - dist(b, r))[0] || null;
}
export const canFree = (g, r, t) => r.orders === 0 && r.target === null && planCharge(g, r, t, FREE).ok;

// action: {kind:'move',x,z} | {kind:'face',x,z} | {kind:'charge',target}
export function order(g, cap, r, action, group = [r]) {
  if (g.phase !== 'orders' || r.side !== g.active || r.hp <= 0 || r.target !== null) return { ok: false, why: 'Cannot be ordered now' };
  let plan = { ok: true };
  if (action.kind === 'move') plan = planMove(g, r, action.x, action.z, { keep: group.length > 1, group });
  if (action.kind === 'charge') { plan = planCharge(g, r, byId(g, action.target)); group = [r]; }
  if (action.kind === 'face') { plan = planFace(g, r, action.x, action.z); group = [r]; }
  if (!plan.ok) return plan;
  const free = action.kind === 'charge' && canFree(g, r, byId(g, action.target));
  const ev = { ok: true, type: 'order', kind: action.kind, reg: r.id, side: r.side, free, success: true };
  if (!free) {
    if (!cap || cap.silent || cap.side !== r.side) return { ok: false, why: 'No captain can give orders' };
    if (r.orders >= 4) return { ok: false, why: 'Exhausted this turn' };
    ev.cap = cap.id; ev.chance = chance(g, cap, r, group); ev.roll = 1 + Math.floor(rand(g) * 100);
    ev.success = ev.roll <= ev.chance;
    group.forEach(m => m.orders++);
    if (!ev.success) { cap.silent = true; return ev; }
  } else r.orders++;
  if (action.kind === 'face') r.a = plan.a;
  if (action.kind === 'move') for (const m of group) { m.x += plan.dx; m.z += plan.dz; if (group.length === 1) m.a = plan.a; }
  if (action.kind === 'charge') {
    const t = byId(g, action.target);
    Object.assign(r, { x: plan.x, z: plan.z, a: plan.a, target: t.id, face: plan.face, charged: true });
    ev.target = t.id; ev.face = plan.face;
    // Archers charged from the front loose once at the charger.
    if (plan.face === 'front' && typ(t).range && !typ(t).arc && t.target === null) ev.reaction = shootDice(g, t, r, stands(t));
    if (r.hp <= 0) r.target = null;
  }
  return ev;
}
export function ride(g, cap, x, z) {
  if (cap.rode || g.phase !== 'orders' || cap.side !== g.active) return false;
  const d = hyp(x - cap.x, z - cap.z), k = d > 32 ? 32 / d : 1;
  cap.x = clamp(cap.x + (x - cap.x) * k, -W + 1, W - 1); cap.z = clamp(cap.z + (z - cap.z) * k, -H + 1, H - 1);
  return cap.rode = true;
}
function wound(g, r, hits) {
  let n = 0;
  for (let i = 0; i < hits; i++) if (d6(g) < typ(r).save) n++;
  n = Math.min(n, r.hp); r.hp -= n; return n;
}
function shootDice(g, r, t, dice) {
  const need = terrainAt(g, t.x, t.z, 'copse') ? 5 : 4;
  let hits = 0; for (let i = 0; i < dice; i++) if (d6(g) >= need) hits++;
  if (t.army === HEDGE && hits) hits--;
  return { from: r.id, to: t.id, dice, hits, wounds: wound(g, t, hits), dead: t.hp <= 0 };
}
export function canShoot(g, r, t) {
  const T = typ(r);
  if (!T.range || r.shot || r.hp <= 0 || t.hp <= 0 || r.target !== null || t.target !== null) return false;
  if (alive(g).some(o => o.target === r.id || o.target === t.id)) return false;
  if (dist(r, t) > T.range || Math.abs(angDiff(Math.atan2(t.x - r.x, t.z - r.z), r.a)) > .87) return false;
  if (T.arc) return true;
  const len = dist(r, t), high = terrainAt(g, r.x, r.z, 'hill') || terrainAt(g, t.x, t.z, 'hill');
  for (let s = 3; s < len - 3; s++) {
    const x = r.x + (t.x - r.x) * s / len, z = r.z + (t.z - r.z) * s / len;
    if (g.terrain.some(k => hyp(x - k.x, z - k.z) < k.r && (k.kind === 'copse' ? hyp(t.x - k.x, t.z - k.z) >= k.r && hyp(r.x - k.x, r.z - k.z) >= k.r : k.kind === 'hill' && !high))) return false;
    if (!high && alive(g).some(o => o !== r && o !== t && overlap({ x, z, a: r.a }, .5, o, halfW(o)))) return false;
  }
  return true;
}
export const targets = (g, r) => alive(g, 1 - r.side).filter(t => canShoot(g, r, t)).sort((a, b) => dist(a, r) - dist(b, r));
export function shoot(g, r, t) {
  if (g.phase !== 'volley' || r.side !== g.active || !canShoot(g, r, t)) return null;
  r.shot = true;
  const ev = { type: 'shot', ...shootDice(g, r, t, stands(r) * typ(r).dice) };
  if (!ev.dead && ev.wounds >= 4) { const d = dist(r, t); shove(g, t, (t.x - r.x) / d, (t.z - r.z) / d, 3); ev.shoved = true; }
  return ev;
}
function shove(g, r, ux, uz, d) {
  for (let s = 0; s < d; s += .5) {
    const p = { x: r.x + ux * .5, z: r.z + uz * .5, a: r.a };
    if (!onField(p, halfW(r))) { r.hp = 0; r.fled = true; return 'fled'; }
    if (!fits(g, r, p)) { r.hp = Math.max(0, r.hp - 2); return 'crushed'; }
    r.x = p.x; r.z = p.z;
  }
  return 'back';
}
export function toVolley(g) { g.phase = 'volley'; }
export function toMelee(g) { g.phase = 'melee'; g.done = []; }
// Next cluster of regiments joined by charges, or null.
export function nextMelee(g) {
  const live = alive(g), edges = live.filter(r => r.target !== null && byId(g, r.target).hp > 0);
  if (!edges.length) return null;
  const ids = new Set([edges[0].id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const r of edges) if (ids.has(r.id) !== ids.has(r.target)) { ids.add(r.id); ids.add(r.target); grew = true; }
  }
  return { ids: [...ids], bout: 0, over: false, press: null };
}
export function bout(g, m) {
  m.bout++;
  const regs = m.ids.map(id => byId(g, id)).filter(r => r.hp > 0), foes = r => regs.filter(o => o.side !== r.side && (o.target === r.id || r.target === o.id));
  const hits = [], score = [0, 0], ev = { type: 'bout', n: m.bout, ids: regs.map(r => r.id), wounds: [0, 0], support: [0, 0] };
  for (const r of regs) {
    const T = typ(r), f = foes(r); if (!f.length) continue;
    const pinned = r.target === null && f.every(o => o.face !== 'front');
    let n = pinned ? 1 : stands(r), dice = n * T.att, need = 4;
    const t = r.target !== null ? byId(g, r.target) : f[0];
    if (r.target !== null) {
      const hard = m.bout === 1 && (terrainAt(g, t.x, t.z, 'copse') || (terrainAt(g, t.x, t.z, 'hill') && !terrainAt(g, r.x, r.z, 'hill')));
      if (m.bout === 1 && !terrainAt(g, t.x, t.z, 'copse') && !(t.army === SHELL && r.face === 'front')) dice += n * T.charge;
      if (r.face !== 'front') need = 3;
      if (hard) need++;
    }
    if (m.press === r.side) dice += n;
    let h = 0; for (let i = 0; i < dice; i++) if (d6(g) >= need) h++;
    hits.push([t, h]);
  }
  for (const [t, h] of hits) { const w = wound(g, t, h); ev.wounds[1 - t.side] += w; score[1 - t.side] += w; }
  for (const side of [0, 1]) {
    const back = alive(g, side).filter(o => !m.ids.includes(o.id) && regs.some(r => r.side === side && r.hp > 0 && dist(o, r) < 9 && Math.abs(angDiff(Math.atan2(o.x - r.x, o.z - r.z), r.a)) > 2));
    ev.support[side] = Math.min(2, back.length); score[side] += ev.support[side];
  }
  const left = [0, 1].map(s => regs.filter(r => r.side === s && r.hp > 0));
  ev.dead = regs.filter(r => r.hp <= 0).map(r => r.id);
  if (!left[0].length || !left[1].length) { ev.winner = left[0].length ? 0 : left[1].length ? 1 : null; m.over = true; }
  else if (score[0] === score[1] || m.bout >= 5) { ev.winner = null; m.over = true; }
  else { ev.winner = score[0] > score[1] ? 0 : 1; m.push = clamp(Math.abs(score[0] - score[1]) + 1, 2, 6); }
  m.winner = ev.winner; ev.over = m.over;
  if (m.over) finish(g, m);
  return ev;
}
// The winner presses (follow, extra dice next bout) or holds (melee ends).
export function decide(g, m, press) {
  const regs = m.ids.map(id => byId(g, id)).filter(r => r.hp > 0), win = m.winner, ev = { type: 'push', press, winner: win, results: [] };
  for (const l of regs.filter(r => r.side !== win)) {
    const fs = regs.filter(o => o.side === win && (o.target === l.id || l.target === o.id)); if (!fs.length) continue;
    // Straight back from an enemy's front, so neighbouring fights stay aligned.
    const f = fs[0], u = l.target === f.id ? l.a + Math.PI : f.a;
    const x = l.x, z = l.z; m.moving = true;
    const res = shove(g, l, Math.sin(u), Math.cos(u), m.push);
    ev.results.push({ id: l.id, res });
    if (press && l.hp > 0) for (const o of fs) if (!o.followed) {
      const p = { x: o.x + l.x - x, z: o.z + l.z - z, a: o.a };
      if (fits(g, o, p, [l])) { o.x = p.x; o.z = p.z; o.followed = true; }
    }
  }
  regs.forEach(r => delete r.followed);
  if (!press) { m.over = true; finish(g, m); return ev; }
  m.press = win;
  for (const r of regs) if (r.target !== null) {
    const t = byId(g, r.target), grown = { x: r.x + Math.sin(r.a) * .6, z: r.z + Math.cos(r.a) * .6, a: r.a };
    if (r.hp <= 0 || t.hp <= 0 || !overlap(grown, halfW(r), t, halfW(t))) { r.target = null; r.face = null; }
  }
  if (!regs.some(r => r.hp > 0 && r.target !== null)) { m.over = true; finish(g, m); }
  return ev;
}
function finish(g, m) { for (const id of m.ids) Object.assign(byId(g, id), { target: null, face: null, fought: true }); }

export function lost(g, side) { return g.regs.filter(r => r.side === side && r.hp <= 0).length; }
export function points(g, side) {
  return g.regs.filter(r => r.side !== side).reduce((n, r) => n + (r.hp <= 0 ? typ(r).pts : r.hp <= maxHp(r) / 2 ? Math.floor(typ(r).pts / 2) : 0), 0);
}
export function finalScore(g, side) { return points(g, side) + (g.broken && g.winner === side ? 100 + 25 * (TURNS - g.turn) : 0); }
export function checkEnd(g) {
  if (g.winner !== null) return true;
  const b = [0, 1].map(s => lost(g, s) >= 4);
  if (b[0] || b[1]) { g.broken = true; g.winner = b[0] && b[1] ? lead(g) : b[0] ? 1 : 0; g.phase = 'over'; return true; }
  return false;
}
const lead = g => { const a = points(g, 0), b = points(g, 1); return a === b ? -1 : a > b ? 0 : 1; };
export function endTurn(g) {
  if (checkEnd(g)) return [];
  const mended = [];
  for (const r of alive(g, g.active)) if (r.army === KILN && r.orders === 0 && !r.fought && !r.shot && r.hp < maxHp(r)) { r.hp++; mended.push(r.id); }
  if (g.active === 1 && g.turn === TURNS) { g.winner = lead(g); g.phase = 'over'; return mended; }
  if (g.active === 1) g.turn++;
  g.active = 1 - g.active; g.phase = 'orders';
  for (const r of g.regs) Object.assign(r, { orders: 0, shot: false, charged: false, target: null, face: null, fought: false });
  for (const c of g.captains) { c.silent = false; c.rode = false; }
  return mended;
}

// ---------------------------------------------------------------- opponent
const might = r => stands(r) * (typ(r).att + typ(r).charge) * (1 + (7 - typ(r).save) * .22);
function chargeValue(g, r, t, p) {
  const pin = p.face !== 'front', mine = stands(r) * (typ(r).att + typ(r).charge) * (pin ? 1.35 : 1);
  const theirs = (pin ? 1 : stands(t)) * typ(t).att;
  const rough = terrainAt(g, t.x, t.z, 'hill') || terrainAt(g, t.x, t.z, 'copse') ? .75 : 1;
  return mine * rough * (typ(t).save - 1) / 6 - theirs * (typ(r).save - 1) / 6 + typ(t).pts / 60 + (t.hp <= 4 ? 1.5 : 0) + (alive(g).some(o => o.target === t.id) ? 1.5 : 0);
}
export const wantsPress = (g, m) => {
  const n = s => m.ids.map(id => byId(g, id)).filter(r => r.side === s && r.hp > 0).reduce((k, r) => k + might(r), 0);
  return n(m.winner) > n(1 - m.winner) * .8;
};
// Yields each event so the view can show it before the next decision.
export function* aiOrders(g) {
  const side = g.active, tried = new Set();
  for (const c of g.captains.filter(c => c.side === side)) {
    const near = alive(g, side).sort((a, b) => dist(a, c) - dist(b, c)).slice(0, 4); if (!near.length) return;
    const s = side ? 1 : -1, x = near.reduce((n, r) => n + r.x, 0) / near.length, z = near.reduce((n, r) => n + r.z, 0) / near.length;
    if (hyp(x - c.x, z - s * 5 - c.z) > 4) { ride(g, c, x, z - s * 5); yield { type: 'ride', cap: c.id }; }
  }
  for (let guard = 0; guard < 60; guard++) {
    const foes = alive(g, 1 - side), opts = [];
    for (const r of alive(g, side)) {
      if (r.target !== null || r.orders >= 4) continue;
      const cap = bestCaptain(g, r), odds = cap ? chance(g, cap, r) / 100 : 0;
      for (const t of foes) {
        const p = planCharge(g, r, t); if (!p.ok) continue;
        const free = canFree(g, r, t), v = chargeValue(g, r, t, p) - (typ(r).range ? 3 : 0);
        if (v > .3 && (free || odds > .2)) opts.push({ v: 10 + v * (free ? 1.3 : odds) + (free ? 5 : 0), r, cap, act: { kind: 'charge', target: t.id }, group: [r] });
      }
      if (!cap || odds < .45 || tried.has(r.id + ':' + r.orders)) continue;
      const near = [...foes].sort((a, b) => dist(a, r) - dist(b, r))[0]; if (!near) return;
      const T = typ(r), gap = dist(near, r), dir = Math.atan2(near.x - r.x, near.z - r.z);
      if (T.range && gap < T.range) {
        if (foes.some(t => canShoot(g, r, t))) continue;
        if (Math.abs(angDiff(dir, r.a)) > .8) { if (planFace(g, r, near.x, near.z).ok) opts.push({ v: 6 * odds, r, cap, act: { kind: 'face', x: near.x, z: near.z }, group: [r] }); continue; }
      }
      if (gap < 14) { if (Math.abs(angDiff(dir, r.a)) > .8 && planFace(g, r, near.x, near.z).ok) opts.push({ v: 5 * odds, r, cap, act: { kind: 'face', x: near.x, z: near.z }, group: [r] }); continue; }
      const group = r.orders === 0 && T.kind !== 'engine' && g.turn < 4 ? brigade(g, r).filter(m => m.orders === 0) : [r];
      const reach = Math.max(4, Math.min(T.move, gap - (T.range ? T.range - 4 : 13)));
      if (T.kind === 'engine' && r.orders) continue;
      const act = group.length > 1 ? { kind: 'move', x: r.x, z: r.z + (side ? 1 : -1) * Math.min(reach, 11) } : { kind: 'move', x: r.x + Math.sin(dir) * reach, z: r.z + Math.cos(dir) * reach };
      if (planMove(g, r, act.x, act.z, { keep: group.length > 1, group }).ok) opts.push({ v: (3 + group.length - r.orders * 2) * odds, r, cap, act, group });
    }
    const o = opts.sort((a, b) => b.v - a.v)[0]; if (!o) return;
    tried.add(o.r.id + ':' + o.r.orders);
    const ev = order(g, o.cap, o.r, o.act, o.group);
    if (!ev.ok) { if (guard > 40) return; continue; }
    yield ev;
  }
}
export function* aiVolley(g) {
  for (const r of alive(g, g.active)) {
    const t = targets(g, r).sort((a, b) => a.hp - typ(a).pts / 40 - (b.hp - typ(b).pts / 40))[0];
    if (t) { const e = shoot(g, r, t); if (e) yield e; }
  }
}
export function autoTurn(g) {
  const log = [...aiOrders(g)]; toVolley(g); log.push(...aiVolley(g)); toMelee(g);
  for (let m; (m = nextMelee(g));) while (!m.over) { log.push(bout(g, m)); if (!m.over) log.push(decide(g, m, wantsPress(g, m))); }
  endTurn(g); return log;
}
