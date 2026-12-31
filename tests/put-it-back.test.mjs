import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../docs/put-it-back/sim.mjs';
import * as W from '../docs/put-it-back/world.mjs';
import { ITEMS, NOTES, CLUES, PEOPLE, ENDINGS, HOME } from '../docs/put-it-back/story.mjs';

const DT = 1 / 30, idle = { mx: 0, mz: 0 };
const empty = () => { const g = S.newGame(); g.npcs = []; g.pigeons = []; g.goose = { x: 12, z: 18.6, y: 2, a: 0, tx: 12, tz: 18.6, wait: 1e9, honk: 1e9, phase: 0 }; return g; };
const place = (g, x, z, y) => { Object.assign(g.p, { x, z, y, state: 'ground', wait: 0, push: 0, edge: 0 }); return g; };
const drive = (g, s, I) => { for (let i = 0; i < s / DT; i++) S.step(g, DT, typeof I === 'function' ? I(i * DT) : I); return g; };

// Explore the town with real movement: every place found was walked, climbed or leapt to.
function explore({ climbs = true, open = d => !d.locked, hatches = false, from = HOME } = {}) {
  const g = empty(), p = g.p, seen = new Map(), key = q => `${Math.floor(q.x * 2)},${Math.floor(q.z * 2)},${Math.round(q.y * 2.5)}`, start = { x: from.x, y: from.y, z: from.z, par: null }, todo = [start];
  if (!climbs) g.w.climbs.length = 0; for (const d of g.w.doors) d.open = open(d); seen.set(key(start), start);
  const add = (n, par, i) => { const q = { x: p.x, y: p.y, z: p.z, par: n, by: i }, k = key(q); if (!seen.has(k)) { seen.set(k, q); todo.push(q); } };
  for (let h = 0; h < todo.length; h++) {
    const n = todo[h];
    for (let a = 0; a < 8; a++) for (const m of [.55, 1]) {
      place(g, n.x, n.z, n.y); p.safe = { x: n.x, y: n.y, z: n.z }; const I = { mx: Math.sin(a * Math.PI / 4) * m, mz: Math.cos(a * Math.PI / 4) * m };
      for (let i = 0; i < 240; i++) { S.movePlayer(g, DT, I); if (p.state === 'ground' && !p.push && !p.edge && Math.hypot(p.x - n.x, p.z - n.z) > .5) break; if (i > 40 && p.state === 'ground' && !p.edge) break; }
      for (let i = 0; i < 60 && p.state === 'air'; i++) S.movePlayer(g, DT, idle); g.events.length = 0; if (p.state === 'ground') add(n, n, [a, m]);
    }
    if (hatches) for (const o of S.HATCHES) if (Math.hypot(o.x - n.x, o.z - n.z) < .9 && Math.abs(o.y - n.y) < .5) { place(g, o.to[0], o.to[1], o.to[2]); add(n, n, 'hatch'); }
  }
  return { size: seen.size, has: t => [...seen.values()].some(q => S.reaches(g.w, q, t)) };
}
const spots = Object.entries(ITEMS).flatMap(([k, i]) => Object.entries(i.spots).map(([id, s]) => ({ name: `${k}/${id}`, ...s })));

test('every home, note, cat, hatch and hiding place can be reached without a key or lockpick', () => {
  const e = explore();
  for (const s of spots) assert.ok(e.has(s), s.name);
  for (const n of NOTES) assert.ok(e.has(n), n.id);
  const w = W.makeTown(); for (const c of w.cats) assert.ok(e.has(c), c.name); for (const h of w.hides) assert.ok(e.has(h), `${h.kind} ${h.x}`); for (const h of S.HATCHES) assert.ok(e.has(h), `hatch ${h.x}`); for (const a of S.ACORNS) assert.ok(e.has(a), `acorns ${a.x}`);
});
test('each house also has a way in through its doors, with no ivy, ladders or pipes', () => {
  const e = explore({ climbs: false, open: d => !d.window }); for (const s of spots.filter(s => s.name !== 'bell/tower')) assert.ok(e.has(s), s.name);
});
test('creeping never steps off an edge; running leaps the gap to the fishmonger', () => {
  const g = place(empty(), 8, 26.5, 2.8); drive(g, 3, { mx: .5, mz: 0 }); assert.ok(g.p.y > 2.7 && g.p.x < 9.2);
  drive(g, .75, { mx: 1, mz: 0 }); assert.ok(g.p.x > 10.4 && g.p.y > 2.6, `${g.p.x} ${g.p.y}`);
});
test('crates are scrambled up and ladders climbed both ways', () => {
  const g = place(empty(), 24.4, 23.45, 2); drive(g, 1.6, { mx: .5, mz: 0 }); assert.equal(+g.p.y.toFixed(1), 3);
  place(g, 6.8, 29.8, 0); drive(g, 3.5, { mx: 0, mz: -.5 }); assert.ok(g.p.y > 2.7); drive(g, 5, { mx: 0, mz: .5 }); assert.ok(g.p.y < .1, `${g.p.y}`);
});
test('light: lamps make pools, walls stop them and acorns put them out', () => {
  const g = place(empty(), 15.4, 20, 2), lit = g.light.at(15.4, 2.7, 19.4); assert.ok(lit > .4); assert.ok(g.light.at(9.2, 5.2, 16) < .1);
  const l = g.w.lamps.find(l => Math.abs(l.x - 15.4) < .01); S.step(g, DT, { ...idle, toss: { x: l.x, y: l.y, z: l.z, lamp: l.id } }); drive(g, 1, idle); assert.equal(l.on, false); assert.ok(g.light.at(15.4, 2.7, 19.4) < lit / 2); assert.equal(g.p.acorns, 4);
});
const face = (dx, dz, dy = 0, dark) => { const g = S.newGame(); g.npcs = g.npcs.filter(n => n.id === 'dot'); const n = g.npcs[0]; Object.assign(n, { x: 18, z: 21, y: 2, a: 0 }); place(g, 18 + dx, 21 + dz, 2 + dy); g.p.lit = dark ? 0 : .8; return S.lookAt(g, n); };
test('eyes: lit and in front is seen; dark, behind or overhead is not', () => {
  assert.ok(face(0, 2.4) > 0); assert.equal(face(0, 2.4, 0, true), 0); assert.equal(face(0, -3), 0); assert.equal(face(0, 2.4, 2.5), 0);
});
test('being caught walks you home and keeps what you have done', () => {
  const g = S.newGame({ placed: { book: 'ida' }, clues: ['sleep'] }); const n = g.npcs[0]; place(g, n.x, n.z + 1.6, n.y); g.p.lit = 1; n.a = 0; n.wait = 9; let caught = false;
  for (let i = 0; i < 300 && !caught; i++) { S.step(g, DT, idle); caught = g.caught > 0; } assert.ok(caught); drive(g, 2, idle); assert.ok(W.dist(g.p, HOME) < .1); assert.equal(g.placed.book, 'ida'); assert.equal(g.spotted, 1); assert.equal(g.fade, 0);
});
test('the watch keeps to its rounds for five minutes and never gets stuck', () => {
  const g = S.newGame(); g.p.state = 'hide'; g.p.hide = {}; g.p.hideT = 0; const legs = new Map(); for (let i = 0; i < 300 / DT; i++) { S.step(g, DT, idle); for (const n of g.npcs) if (n.d.route) { if (!legs.has(n.id)) legs.set(n.id, new Set()); if (n.wait > 0) { legs.get(n.id).add(n.leg); const r = n.d.route[n.leg]; assert.ok(Math.hypot(n.x - r[0], n.z - r[1]) < .8 && Math.abs(n.y - r[2]) < .5, `${n.id} ${n.leg}: ${n.x},${n.y},${n.z}`); } } }
  for (const [id, s] of legs) { const r = PEOPLE.find(p => p.id === id).route; assert.equal(s.size, r.filter(q => q[3]).length, id); }
});
test('acorns buy the goose, and running past it does not', () => {
  const g = S.newGame(); g.npcs = []; place(g, 13, 19, 2); let honks = 0; for (let i = 0; i < 90; i++) { S.step(g, DT, { mx: Math.sin(i / 5), mz: 0 }); honks += g.events.filter(e => e.k === 'honk').length; g.events.length = 0; } assert.ok(honks > 0); drive(g, 1, idle);
  S.step(g, DT, { ...idle, toss: { x: 11, y: 2, z: 18 } }); drive(g, 2.5, idle); g.events.length = 0; drive(g, 3, idle); assert.ok(!g.events.some(e => e.k === 'honk'));
});
test('keys come off a belt only from behind, and open the tower', () => {
  const g = S.newGame(), h = g.npcs.find(n => n.id === 'hobb'); g.npcs = [h]; h.wait = 5; h.a = 0; h.d = { ...h.d, route: [[h.x, h.z, h.y, 99, 0]] }; place(g, h.x, h.z - .8, h.y); S.step(g, DT, idle); assert.equal(g.prompt.kind, 'keys'); S.step(g, DT, { ...idle, act: true }); assert.ok(g.keys);
  place(g, 19, 8.7, 4); S.step(g, DT, idle); assert.equal(g.prompt.kind, 'door'); S.step(g, DT, { ...idle, act: true }); drive(g, .8, idle); assert.ok(g.w.doors.find(d => d.name === 'tower door').open);
});
test('a whole night: place all three, tell Nan, and the save round-trips', () => {
  const g = empty(); for (const s of [ITEMS.bell.spots.tower, ITEMS.book.spots.ida, ITEMS.letters.spots.pell]) { place(g, s.x, s.z, s.y); S.step(g, DT, idle); assert.equal(g.prompt?.kind, 'place', s.label); S.step(g, DT, { ...idle, act: true }); }
  assert.ok(S.allPlaced(g)); const h = S.newGame(JSON.parse(JSON.stringify(S.saveOf(g)))); assert.deepEqual(h.placed, g.placed); const nan = h.npcs.find(n => n.id === 'nan'); place(h, nan.x + .8, nan.z + .3, nan.y); S.step(h, DT, idle); assert.equal(h.prompt.kind, 'nan'); S.step(h, DT, { ...idle, act: true }); assert.ok(h.over);
  for (const [k, id] of Object.entries(g.placed)) assert.ok(ENDINGS[k][id]);
});
test('clues refer to real things and every second home can be discovered', () => {
  for (const n of NOTES) assert.ok(CLUES[n.id]); for (const p of PEOPLE) if (p.clue) assert.ok(CLUES[p.clue]);
  for (const k of Object.keys(ITEMS)) { const g = S.newGame(); assert.equal(S.secondHome(g, k), null); const s = Object.values(ITEMS[k].spots).find(s => s.needs); S.learn(g, s.needs[0]); assert.ok(S.secondHome(g, k)); }
});

// Plan each leg by exploring, then play it for real: stick and action button only, with the
// whole town awake. When somebody notices, start the night again and wait somewhere sooner.
test('a patient player can finish the whole night unseen', () => {
  const stroll = (p, n, I, step) => { for (let i = 0; i < 240; i++) { step(I); if (p.state === 'ground' && !p.push && !p.edge && Math.hypot(p.x - n.x, p.z - n.z) > .5) break; if (i > 40 && p.state === 'ground' && !p.edge) break; } for (let i = 0; i < 60 && p.state === 'air'; i++) step(idle); };
  const plan = (from, goal) => {
    const g = empty(), p = g.p, key = q => `${Math.floor(q.x * 2)},${Math.floor(q.z * 2)},${Math.round(q.y * 2.5)}`, st = { x: from.x, y: from.y, z: from.z }, todo = [st], seen = new Set([key(st)]); for (const d of g.w.doors) d.open = !d.locked;
    for (let h = 0; h < todo.length; h++) { const n = todo[h]; if (S.reaches(g.w, n, goal)) { const path = []; for (let e = n; e.par; e = e.par) path.unshift(e); return path; }
      for (const m of [.55, 1]) for (let a = 0; a < 8; a++) { place(g, n.x, n.z, n.y); p.foot = 0; p.safe = { x: n.x, y: n.y, z: n.z }; const I = { mx: Math.sin(a * Math.PI / 4) * m, mz: Math.cos(a * Math.PI / 4) * m }; stroll(p, n, I, i => S.movePlayer(g, DT, i)); const wet = g.events.some(e => e.k === 'splash'); g.events.length = 0; if (wet || p.state !== 'ground') continue; const q = { x: p.x, y: p.y, z: p.z, par: n, I }, k = key(q); if (!seen.has(k)) { seen.add(k); todo.push(q); } } }
  };
  let at = HOME; const all = []; for (const s of [ITEMS.book.spots.bakery, ITEMS.bell.spots.tower, ITEMS.letters.spots.pell, { x: 4.9, y: 2.8, z: 25.3 }]) { const path = plan(at, s); path.forEach((q, i) => all.push({ q, act: i === path.length - 1 })); at = path.at(-1); }
  const night = waits => { const g = S.newGame(), p = g.p, step = I => { S.step(g, DT, { ...I, act: I !== idle && g.prompt?.kind === 'door' && !g.prompt.ref.locked }); g.events.length = 0; };
    for (let i = 0; i < all.length; i++) { const { q, act } = all[i]; for (let j = 0; j < (waits[i] || 0) / DT; j++) step(idle); while (p.wait > 0) step(idle); p.push = p.edge = 0; stroll(p, q.par, q.I, step); if (g.spotted) return { g, i }; assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < .05, 'the real walk matches the plan'); if (act) { while (p.wait > 0) step(idle); step(idle); S.step(g, DT, { ...idle, act: true }); } } return { g, i: all.length }; };
  let seed = 1, waits = {}, r = night(waits); const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let n = 0; n < 400 && r.i < all.length; n++) { const w = { ...waits, [Math.max(0, r.i - Math.floor(rnd() * 7))]: rnd() * 22 }, s = night(w); if (s.i >= r.i) { r = s; waits = w; } }
  assert.ok(r.g.over, `stuck at ${r.i} of ${all.length}`); assert.equal(r.g.spotted, 0); assert.deepEqual(r.g.placed, { book: 'bakery', bell: 'tower', letters: 'pell' });
});
