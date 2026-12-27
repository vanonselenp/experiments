import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../docs/kitbash/sim.mjs';
import { makeWorld, findPath, ground, cell, box, cyl, ramp, ray, dist, nearest } from '../docs/kitbash/world.mjs';
import { LEVELS } from '../docs/kitbash/levels.mjs';

const field = (solids = [], o = {}) => ({ bounds: { x0: -30, x1: 30, z0: -30, z1: 30 }, start: { x: 0, z: 0, a: 0 }, solids, items: [], groups: [], objectives: [{ k: 'reach', x: 29, z: 29, r: 1, text: 'x' }], ...o });
const alone = (solids, o) => { const g = S.newMission(field(solids, o)); g.units = [g.player]; return g; };
const run = (g, s, I) => { for (let i = 0; i < s * 30; i++) S.step(g, 1 / 30, typeof I === 'function' ? I(i) : I); };

test('geometry: rays, ramps and walking heights', () => {
  const w = makeWorld(field([box(0, 5, 4, 2, 1.3, 'x'), cyl(10, 0, 2, 5, 'x'), ramp(-10, 0, 8, 3, 0, 3, 'x'), box(-3, 0, 6, 3, 3, 'x')]));
  assert.ok(Math.abs(ray(w, 1, 1, 0, 0, 0, 1, 50).t - 4) < 1e-6); assert.equal(ray(w, 1, 1.5, 0, 0, 0, 1, 50), null);
  assert.ok(Math.abs(ray(w, 5, 1, 0, 1, 0, 0, 50).t - 3) < 1e-6); assert.ok(Math.abs(ground(w, -10, 0, 1.6).y - 1.5) < 1e-6);
  const p = findPath(w, { x: -18, z: 0, y: 0 }, { x: -2, z: 0, y: 3 }); assert.ok(p.reached); assert.ok(p.length < 6);
});
test('low cover stops shots at a crouching trooper and not at a standing one', () => {
  for (const hide of [true, false]) {
    const g = alone([box(0, 2, 6, 1, 1.3, 'x')]), p = g.player, e = S.addUnit(g, 'bowman', 0, 14, Math.PI); g.player.z = 1;
    if (hide) { S.step(g, 1 / 30, { ...S.noInput(), cover: true }); assert.ok(p.cover?.low && p.crouch); }
    e.spd = 0; e.alert = true; for (let i = 0; i < 90; i++) { e.act = null; e.stun = 1; S.step(g, 1 / 30); if (i % 20 === 0) { e.stun = 0; e.cd = 0; S.shoot(g, e, p.x, p.y + 1.55, p.z, 0); } }
    assert.equal(p.hp === p.maxHp, hide);
  }
});
test('rear and unaware hits do more; parry stuns; shields need flanking', () => {
  const hit = (type, a, alert) => { const g = alone([]), e = S.addUnit(g, type, 0, 1.5, a); e.alert = alert; e.ai.think = 9; e.ai.cdm = 9; e.spd = 0; const hp = e.hp; g.player.a = 0; S.swing(g, g.player, e); for (let i = 0; i < 6; i++) { e.a = a; S.step(g, 1 / 30); } return hp - Math.max(0, e.hp); };
  assert.ok(hit('orc', 0, true) >= hit('orc', Math.PI, true) * 1.9); assert.ok(hit('orc', Math.PI, false) >= hit('orc', Math.PI, true) * 2.8);
  assert.equal(hit('shield', Math.PI, true), 0); assert.ok(hit('shield', 0, true) > 0);
  const g = alone([]), p = g.player, e = S.addUnit(g, 'orc', 0, 1.5, Math.PI); p.block = 1; p.blockT = .1; S.hurt(g, p, 20, { x: 0, z: 1.5, by: e, kind: 'melee', heavy: true }); assert.equal(p.hp, p.maxHp); assert.ok(e.stun > 1);
});
test('orders put the squad behind cover facing the enemy', () => {
  const g = S.newMission(field([box(0, 8, 8, 1.4, 1.3, 'x')])); const e = S.addUnit(g, 'slinger', 0, 24, Math.PI); assert.ok(S.order(g, 'move', { x: 0, z: 6 }));
  for (const m of S.mates(g)) assert.ok(m.order.spot.z < 8 && !m.order.spot.open); e.hp = 9999; run(g, 4); assert.ok(S.mates(g).every(m => dist(m, m.order.spot) < 2)); run(g, 8);
  assert.ok(e.hp < 9999); assert.ok(S.order(g, 'charge', { target: e })); e.hp = 60; run(g, 12); assert.ok(!S.up(e));
});
test('spent corks can be collected, and an empty gun stays empty', () => {
  const g = alone([box(0, 10, 8, 2, 6, 'x')]), p = g.player, I = { ...S.noInput(), aim: true, fire: true, aimPt: { x: 0, y: 1, z: 9 } }; run(g, 20, I); assert.equal(p.ammo, 0);
  const left = g.items.filter(i => i.k === 'spent'); assert.ok(left.length >= 2); p.x = left[0].x; p.z = left[0].z; S.step(g, 1 / 30); assert.ok(p.ammo > 0);
});
test('a fallen sergeant is rebuilt by the squad, and lost without one', () => {
  const g = S.newMission(field()); S.hurt(g, g.player, 999, { x: 1, z: 1 }); assert.equal(g.player.state, 'down'); run(g, 6); assert.ok(S.up(g.player));
  const h = alone([]); S.hurt(h, h.player, 999, {}); S.step(h, 1 / 30); assert.equal(h.over.win, false);
});
test('household hazards hurt whoever is there', () => {
  const g = alone([], { traps: [{ x: 5, z: 5, r: 0 }] }), e = S.addUnit(g, 'goblin', 5, 5); S.step(g, 1 / 30); assert.ok(!S.up(e)); assert.ok(!g.traps[0].set);
  const h = alone([], { hazards: [{ k: 'vacuum', path: [[0, -8], [0, 20]] }] }); h.hazards[0].i = 1; run(h, 4); assert.ok(h.player.hp < 100);
  const s = alone([], { hazards: [{ k: 'sprinkler', x: 0, z: 8, r: 15 }] }); run(s, 9); assert.ok(s.player.hp < 100);
});
test('levels are sound: everything stands on open, reachable floor', () => {
  for (const L of LEVELS) {
    const w = makeWorld(L), from = { ...L.start, y: 0 };
    const check = (what, x, z, y) => { const p = findPath(w, from, { x, z, y: y ?? ground(w, x, z, 5).y }), e = p.at(-1) || from; assert.ok(Math.hypot(e.x - x, e.z - z) < 2.2, `${L.id}: ${what} at ${x},${z} cannot be reached (${e.x},${e.z})`); };
    for (const gr of [...L.groups, ...L.objectives.flatMap(o => o.waves || [])]) for (const [t, x, z] of gr.units) { check(t, x, z); assert.ok(!w.solids.some(s => s.y0 < 1 && nearest(s, x, z).d < 0 && s.h > ground(w, x, z, 5).y + .5), `${L.id}: ${t} ${x},${z} inside something`); }
    for (const [t, x, z] of L.calls || []) check(t, x, z);
    for (const i of L.items) check(i.k, i.x, i.z, i.high ? 3 : 0);
    for (const o of L.objectives) { if (o.cp) check('checkpoint', o.cp.x, o.cp.z); (o.points || []).forEach(q => check(q.label, q.x, q.z, 0)); }
    for (const h of L.hazards || []) if (h.path) h.path.forEach(([x, z], i) => { const [a, b] = h.path[(i + 1) % h.path.length]; for (let t = 0; t <= 1; t += .02) { const X = x + (a - x) * t, Z = z + (b - z) * t, s = w.solids.find(s => s.y0 < 1.3 && nearest(s, X, Z).d < 3); assert.ok(!s, `${L.id}: vacuum hits ${s?.look} near ${X.toFixed(1)},${Z.toFixed(1)}`); } });
  }
});

// A plain player: pins the nearest enemy with the squad, runs in and hits things.
export function bot(g, B) {
  const I = S.noInput(), p = g.player; if (!S.up(p)) return I; B.t = (B.t || 0) + 1;
  const near = g.units.filter(e => e.side === 1 && S.up(e)).sort((a, b) => dist(a, p) - dist(b, p)), e = near[0], d = e ? dist(e, p) : 99;
  const down = S.mates(g).find(m => m.state === 'down'), glue = p.hp < p.maxHp * .5 && g.items.filter(i => i.k === 'glue').sort((a, b) => dist(a, p) - dist(b, p))[0];
  const O = g.level.objectives[g.obj]; let goal = S.objectiveSpot(g), stop = .5; if (O.k === 'hold') stop = 3; if (O.k === 'use') stop = 1.4;
  if (B.t % 60 === 1) { const t = near.find(e => e.alert && dist(e, p) < 24); if (t) S.order(g, B.t % 120 === 1 ? 'fire' : 'charge', { target: t }); else S.order(g, 'follow'); }
  if (e && d < 14 && (e.alert || O.k === 'clear')) { goal = e; stop = 1.5; }
  if (glue && dist(glue, p) < 30 && d > 5) { goal = glue; stop = .2; } else if (down && d > 7) { goal = down; stop = 1.2; if (dist(down, p) < 2) { I.use = true; return I; } }
  const u = S.useTarget(g); if (u?.k === 'point' && d > 4) { I.use = true; return I; }
  if (e && d < 3.4 && Math.abs(e.y - p.y) < 1.6) {
    I.yaw = Math.atan2(e.x - p.x, e.z - p.z); const threat = near.find(o => dist(o, p) < 3.6 && o.act?.k === 'swing' && !o.act.hit && o.act.wind - o.act.t < .2);
    if (threat) { I.yaw = Math.atan2(threat.x - p.x, threat.z - p.z); p.a = I.yaw; I.block = true; } else I.swing = true; return I;
  }
  if (e?.alert && d > 6 && d < 20 && p.ammo > 0 && Math.abs(e.y - p.y) > 1.6) { I.aim = I.fire = true; I.aimPt = { x: e.x, y: S.chest(e), z: e.z }; I.yaw = Math.atan2(e.x - p.x, e.z - p.z); }
  if (goal && dist(goal, p) > stop) { if (!B.path?.length || B.t % 20 === 0) B.path = findPath(g.w, p, goal, true); while (B.path.length > 1 && dist(B.path[0], p) < .6) B.path.shift(); const n = B.path[0] || goal, a = Math.atan2(n.x - p.x, n.z - p.z); I.mx = Math.sin(a); I.mz = Math.cos(a); if (!I.aim) I.yaw = a; I.sprint = d > 8; }
  return I;
}
test('an automatic player finishes every mission', () => {
  for (const L of LEVELS) { let wins = 0, bits = 0; const log = [], kit = L.id === 'yard' ? { plate: true, caps: true, blade: 'sabre' } : {}; // Bought or found on the way
    for (let seed = 1; seed <= 8; seed++) {
      const g = S.newMission(L, { seed, kit }), B = {}; let tm = 0; for (; tm < 900 && !g.over; tm += 1 / 30) { S.step(g, 1 / 30, bot(g, B)); for (const u of g.units) assert.ok(Number.isFinite(u.x + u.y + u.z), 'positions stay finite'); g.ev.length = 0; }
      log.push(`${g.over ? g.over.win ? 'W' : 'L' : 'T'}${g.obj}@${tm | 0}s`); wins += !!g.over?.win; bits += g.stats.bits / 8;
    }
    console.log(L.id, wins, `${bits | 0} bits`, log.join(' ')); assert.ok(wins >= 3, `${L.id}: ${wins} of 8`);
  }
});
