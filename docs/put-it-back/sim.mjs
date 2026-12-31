// The rules: movement, climbing, light and noise, and the people who mind. DOM-free.
import { makeTown, makeLight, makeNav, support, fits, near, top, march, sees, inSolid, clamp, lerp, dist, angDiff, STEP, BODY, R, MANTLE, M } from './world.mjs';
import { HOME, ITEMS, CLUES, NOTES, PEOPLE, BARKS, NAN } from './story.mjs';

export const CREEP_AT = .6, RANGE = 7.5, HALF = .85, THROW = 9.5, MAX_ACORNS = 6;
const WALK = { patrol: 1.15, relight: 1.15, curious: 1.7, search: 1.6, chase: 3.25 };
export const ACORNS = [{ x: 16.6, z: 17.35, y: 2 }, { x: 1, z: 10.2, y: 4 }, { x: 23.4, z: 2.8, y: 4 }, { x: 38.9, z: 7.1, y: 4 }, { x: 4.6, z: 25, y: 2.8 }, { x: 1, z: 14.8, y: 2 }, { x: 12.5, z: 2.6, y: 4 }];
export const HATCHES = [{ x: 33.2, z: 17.4, y: 7, to: [33.2, 17.4, 4.5] }, { x: 32, z: 29.5, y: 2.2, to: [32, 29.5, 0] }, { x: 33, z: 5.2, y: 9, to: [33, 5.2, 6.5] }];

export function newGame(save) {
  const w = makeTown(), g = { w, light: makeLight(w), nav: makeNav(w), t: 0, events: [], clues: new Set(save?.clues), placed: { ...save?.placed }, cats: new Set(save?.cats), spotted: save?.spotted || 0, caught: save?.caught || 0, clock: save?.clock || 0, keys: !!save?.keys, over: false, fade: 0, tip: 0, seed: 7 };
  g.p = { x: HOME.x, y: HOME.y, z: HOME.z, a: HOME.a, state: 'ground', creep: true, speed: 0, push: 0, wait: 0, foot: 0, acorns: 5, lit: 0, seen: 0, phase: 0, safe: { x: HOME.x, y: HOME.y, z: HOME.z } };
  g.npcs = PEOPLE.map(d => ({ d, id: d.id, kind: d.kind, name: d.name, x: d.route ? d.route[0][0] : d.x, z: d.route ? d.route[0][1] : d.z, y: d.route ? d.route[0][2] : d.y, a: d.a ?? 0, state: d.route ? 'patrol' : 'still', leg: 0, wait: 0, sus: 0, path: null, timer: 0, moving: 0, phase: 0, line: 0, lineT: 1, stir: 0, sees: false }));
  g.goose = { x: 12, z: 18.6, y: 2, a: 0, tx: 12, tz: 18.6, wait: 1, honk: 0, treat: null, phase: 0, moving: 0 };
  g.pigeons = w.pigeons.map(p => ({ ...p, gone: 0 })); g.throws = []; g.prompt = null; prompt(g); return g;
}
export const saveOf = g => ({ v: 1, clues: [...g.clues], placed: g.placed, cats: [...g.cats], spotted: g.spotted, caught: g.caught, clock: g.clock, keys: g.keys });
export const allPlaced = g => Object.keys(ITEMS).every(k => g.placed[k]);
const emit = (g, k, o) => g.events.push({ k, ...o });
const rnd = g => (g.seed = (g.seed * 16807) % 2147483647) / 2147483647;
const pick = (g, a) => a[Math.floor(rnd(g) * a.length)];
const say = (g, n, text, t = 2.6) => emit(g, 'say', { who: n.id, name: n.name, text, t });
const eye = n => ({ x: n.x, y: n.y + 1.05, z: n.z });
const body = p => ({ x: p.x, y: p.y + (p.creep ? .5 : .8), z: p.z });

// ---- Noise ----
export function noise(g, x, y, z, r, kind) {
  emit(g, 'noise', { x, y, z, r, kind });
  for (const n of g.npcs) {
    if (n.kind === 'nan' || n.kind === 'fisher') continue; const d = Math.hypot(n.x - x, (n.y - y) * 1.2, n.z - z); if (d > r) continue;
    if (d > r * .55 && !sees(g.w, eye(n), { x, y: y + .6, z })) continue;
    if (n.kind === 'sleeper') { if (n.state === 'awake') continue; n.stir += kind === 'step' ? .22 : .45; if (n.stir >= 1) { n.state = 'awake'; n.timer = 9; n.stir = 0; say(g, n, pick(g, BARKS.wake)); alarm(g, n); } else emit(g, 'stir', { who: n.id }); }
    else if (n.kind === 'resident') { if (n.state === 'patrol') { n.a = Math.atan2(x - n.x, z - n.z); n.wait = Math.max(n.wait, 2); if (n.sus < .3) say(g, n, 'Hm?', 1.4); n.sus = Math.max(n.sus, .3); } }
    else if (n.state !== 'chase') investigate(g, n, { x, y, z }, .4);
  }
}
function alarm(g, who) { emit(g, 'alarm', { x: who.x, y: who.y, z: who.z }); for (const n of g.npcs) if (n.kind === 'guard' && dist(n, who) < 17 && n.state !== 'chase') investigate(g, n, { x: g.p.x, y: g.p.y, z: g.p.z }, .6); }
function investigate(g, n, at, sus) { if (n.state === 'patrol' || n.state === 'relight') { say(g, n, pick(g, BARKS.curious)); emit(g, 'huh', { who: n.id }); n.pause = .7; } n.state = 'curious'; n.goal = { ...at }; n.path = null; n.timer = 14; n.sus = Math.max(n.sus, sus); n.a = Math.atan2(at.x - n.x, at.z - n.z); }

// ---- The player ----
function air(g, to, h, T, o = {}) { const p = g.p; p.state = 'air'; p.air = { fx: p.x, fy: p.y, fz: p.z, tx: to.x, ty: to.y, tz: to.z, h, T, t: 0, ...o }; }
function push(g, x, z, y) { // slide a circle out of anything that blocks it
  let hit = null;
  for (let i = 0; i < 3; i++) for (const s of near(g.w, x, z)) {
    if (s.sheet || (s.door && s.door.open)) continue; const cx = clamp(x, s.x0, s.x1), cz = clamp(z, s.z0, s.z1), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    if (d >= R || s.y0 >= y + BODY || top(s, cx, cz) <= y + STEP) continue;
    if (d > 1e-5) { x = cx + dx / d * R; z = cz + dz / d * R; hit = { s, nx: dx / d, nz: dz / d, x: cx, z: cz }; }
    else { const e = [[x - s.x0, -1, 0], [s.x1 - x, 1, 0], [z - s.z0, 0, -1], [s.z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; x += e[1] * (e[0] + R); z += e[2] * (e[0] + R); hit = { s, nx: e[1], nz: e[2], x, z }; }
  }
  return { x: clamp(x, .4, 39.6), z: clamp(z, .4, 39.3), hit };
}
function land(g, fall, soft) {
  const p = g.p, o = {}; support(g.w, p.x, p.z, p.y + .1, .1, o);
  if (o.s?.water) { emit(g, 'splash', { x: p.x, z: p.z }); noise(g, p.x, 0, p.z, 7, 'splash'); Object.assign(p, p.safe); p.state = 'ground'; p.wait = .5; emit(g, 'toast', { text: 'Cold. You climb out where you went in.' }); return; }
  soft = soft || o.s?.soft; emit(g, 'land', { x: p.x, y: p.y, z: p.z, fall, soft }); if (soft) return;
  if (fall > 1) noise(g, p.x, p.y, p.z, Math.min(9, 2.5 + fall * 1.5), 'land'); if (fall > 3) p.wait = .45;
}
export function movePlayer(g, dt, I) {
  const p = g.p, mag = Math.min(1, Math.hypot(I.mx, I.mz)), dx = mag > .08 ? I.mx / Math.hypot(I.mx, I.mz) : 0, dz = mag > .08 ? I.mz / Math.hypot(I.mx, I.mz) : 0, w = g.w; p.speed = 0;
  if (p.wait > 0) { p.wait -= dt; return; }
  if (p.state === 'air') {
    const a = p.air; a.t = Math.min(1, a.t + dt / a.T); const e = a.t; p.x = lerp(a.fx, a.tx, a.climb ? clamp(e * 1.6 - .6, 0, 1) : e); p.z = lerp(a.fz, a.tz, a.climb ? clamp(e * 1.6 - .6, 0, 1) : e); p.y = a.climb ? lerp(a.fy, a.ty, clamp(e * 1.6, 0, 1)) : a.drop ? lerp(a.fy, a.ty, e * e) : lerp(a.fy, a.ty, e) + Math.sin(e * Math.PI) * a.h;
    if (a.t >= 1) { p.state = 'ground'; p.y = a.ty; if (!a.climb) land(g, a.fy - a.ty, a.quiet); } return;
  }
  if (p.state === 'hide') { p.hideT += dt; if (mag > .35 && p.hideT > .5) unhide(g); return; }
  if (p.state === 'pick') { if (mag > .3) { p.state = 'ground'; p.pick = null; return; } p.pick.t += dt / (g.keys ? .45 : 2.4); if (p.pick.t >= 1) { p.pick.d.locked = false; p.state = 'ground'; openDoor(g, p.pick.d); p.pick = null; emit(g, 'unlock', {}); } return; }
  if (p.state === 'climb') {
    const c = p.climb, up = -(dx * c.nx + dz * c.nz); p.a = Math.atan2(-c.nx, -c.nz); if (mag > .2 && Math.abs(up) > .25) { const v = (p.creep = mag < CREEP_AT) ? 1.3 : 2.2; p.y += Math.sign(up) * v * dt; p.speed = v; p.phase += dt * v * 3; p.foot += dt * v; if (p.foot > .6) { p.foot = 0; emit(g, 'grip', { kind: c.kind }); } }
    if (p.y >= c.y1 - .05) { p.y = c.y1 - .05; air(g, { x: c.to[0], y: support(w, c.to[0], c.to[1], c.y1 + .5), z: c.to[1] }, 0, .32, { climb: 1 }); } else if (p.y <= c.y0) { p.y = c.y0; p.state = 'ground'; const q = push(g, c.x + c.nx * .5, c.z + c.nz * .5, p.y); p.x = q.x; p.z = q.z; } return;
  }
  const under = support(w, p.x, p.z, p.y + STEP); if (under < p.y - .5) { air(g, { x: p.x, y: under, z: p.z }, 0, Math.sqrt((p.y - under) / 7), { drop: 1 }); return; } p.y = under;
  if (!mag || mag <= .08) { p.push = 0; p.edge = 0; const q = push(g, p.x, p.z, p.y); p.x = q.x; p.z = q.z; return; }
  p.creep = mag < CREEP_AT; const v = p.creep ? lerp(.9, 1.7, mag / CREEP_AT) : 3.7; p.a += angDiff(p.a, Math.atan2(dx, dz)) * Math.min(1, dt * 14);
  for (const c of w.climbs) { // take hold of ivy, ladders and pipes
    const ox = p.x - c.x, oz = p.z - c.z, out = ox * c.nx + oz * c.nz, side = Math.abs(ox * c.nz - oz * c.nx), into = -(dx * c.nx + dz * c.nz);
    if (into > .7 && side < .55 && out > -.2 && out < .55 && p.y > c.y0 - .45 && p.y < c.y1 - .7) { grab(g, c, Math.max(p.y, c.y0) + .06); return; }
    if (p.creep && into < -.7 && Math.abs(p.y - c.y1) < .75 && Math.hypot(p.x - c.to[0], p.z - c.to[1]) < .75 && support(w, p.x + dx * .4, p.z + dz * .4, p.y + STEP) < p.y - .5) { grab(g, c, c.y1 - .2); return; }
  }
  const nx = p.x + dx * v * dt, nz = p.z + dz * v * dt, q = push(g, nx, nz, p.y);
  const drop = (x, z) => support(w, x, z, p.y + STEP) < p.y - .5;
  if (q.hit && -(dx * q.hit.nx + dz * q.hit.nz) > .55) { // push into something low: scramble up
    p.push += dt; if (p.push > .16) for (const e of [.12, .3, .5]) { const mx = q.hit.x - q.hit.nx * e, mz = q.hit.z - q.hit.nz * e, y = support(w, mx, mz, p.y + MANTLE, .02); if (y > p.y + STEP && fits(w, mx, mz, y) && fits(w, p.x, p.z, y, .12)) { p.push = 0; air(g, { x: mx, y, z: mz }, 0, .34, { climb: 1 }); emit(g, 'mantle', {}); return; } }
  } else p.push = 0;
  if (drop(q.x, q.z)) {
    if (p.creep) { if (!drop(q.x, p.z)) p.x = q.x; else if (!drop(p.x, q.z)) p.z = q.z; else { p.speed = 0; p.edge = .2; return; } p.speed = v * .7; p.phase += dt * v * 3; return; }
    for (let d = .8; d <= 3.3; d += .15) { const x = p.x + dx * d, z = p.z + dz * d, y = support(w, x, z, p.y + .95, 0), o = {}; support(w, x, z, p.y + .95, 0, o); if (y < p.y - 2.3 || o.s?.water || !fits(w, x, z, y, .24)) continue; if (march(w, p.x, p.y + 1, p.z, x, Math.max(y, p.y) + 1, z, .1) !== Infinity) break; if (y < p.y - 1.2 && d < 1.3) continue; air(g, { x, y, z }, .35 + d * .16, .24 + d * .1); emit(g, 'leap', {}); return; }
    const x = p.x + dx * .62, z = p.z + dz * .62, y = support(w, x, z, p.y + STEP), f = p.y - y; p.edge = (p.edge || 0) + dt; if (f > 5.6) { if (p.edge < .1) emit(g, 'toast', { text: 'Too far to drop. Look for a way down.' }); return; } if (f > 3 && p.edge < .45) return;
    if (fits(w, x, z, y, .2)) { p.edge = 0; air(g, { x, y, z }, 0, Math.sqrt(f / 7), { drop: 1 }); } return;
  }
  p.edge = 0; p.speed = Math.hypot(q.x - p.x, q.z - p.z) / dt; p.x = q.x; p.z = q.z; p.phase += dt * p.speed * 3; const o = {}; p.y = support(w, p.x, p.z, p.y + STEP, .1, o); p.surf = o.s?.mat; if (!o.s?.water && fits(w, p.x, p.z, p.y)) p.safe = { x: p.x, y: p.y, z: p.z };
  p.foot += p.speed * dt; if (p.foot > (p.creep ? .8 : 1.3)) { p.foot = 0; emit(g, 'step', { mat: p.surf, creep: p.creep }); if (!p.creep) noise(g, p.x, p.y, p.z, p.surf === M.GRASS || p.surf === M.CLOTH ? 2.4 : p.surf === M.TILE ? 5.2 : 4.4, 'step'); }
}
function grab(g, c, y) { const p = g.p; p.state = 'climb'; p.climb = c; p.x = c.x + c.nx * .24; p.z = c.z + c.nz * .24; p.y = Math.min(y, c.y1 - .1); emit(g, 'grip', { kind: c.kind }); }
function unhide(g) { const p = g.p; p.state = 'ground'; Object.assign(p, p.back); p.hide = null; emit(g, 'rustle', {}); }
function openDoor(g, d, npc) { if (d.open) return; d.open = true; d.shut = npc ? 2.2 : 0; emit(g, 'door', { x: d.x, z: d.z, y: d.y, open: true }); }

// ---- What is in reach ----
// Reach needs a clear line, so nothing can be used through a wall.
export const reaches = (w, p, o, r = 1.05, dy = .9) => Math.abs(o.y - p.y) < dy && Math.hypot(o.x - p.x, o.z - p.z) < r && march(w, p.x, p.y + 1.02, p.z, o.x, o.y + 1.02, o.z, .3, .08) === Infinity;
export function secondHome(g, item) { const e = Object.entries(ITEMS[item].spots).find(([, s]) => s.needs); return e[1].needs.some(c => g.clues.has(c)) ? e[1] : null; }
function prompt(g) {
  const p = g.p; g.prompt = null; if (p.state === 'hide') { g.prompt = { kind: 'unhide', label: 'Climb out' }; return; } if (p.state !== 'ground' || g.fade > 0) return;
  let best = null, bs = 1e9; const offer = (kind, label, o, r = 1.05, bias = 0, dy = .9) => { if (Math.abs(o.y - p.y) > dy) return; if (!['door', 'close', 'lamp'].includes(kind) && !reaches(g.w, p, o, r, dy)) return; const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < r && d + bias < bs) { bs = d + bias; best = { kind, label, ref: o, x: o.x, y: o.y, z: o.z }; } };
  const hunted = g.npcs.some(n => n.state === 'chase' && n.sees);
  for (const [k, it] of Object.entries(ITEMS)) if (!g.placed[k]) for (const [id, s] of Object.entries(it.spots)) { if (k === 'letters' && id === 'nan' && !secondHome(g, k)) continue; offer('place', s.label, Object.assign(s, { item: k, id }), 1.2, -1.2); }
  for (const n of NOTES) if (!g.clues.has(n.id)) offer('note', n.label, n, 1.15, -.8);
  for (const c of g.w.cats) if (!g.cats.has(c.name)) offer('cat', `Pet ${c.name}`, c, 1.1, -.5);
  for (const n of g.npcs) { if (n.d.keys && !g.keys && n.state === 'patrol' && !n.sees && Math.abs(angDiff(n.a, Math.atan2(p.x - n.x, p.z - n.z))) > 1.5) offer('keys', 'Lift the keys', n, 1.15, -1); if (n.kind === 'nan') offer('nan', allPlaced(g) ? 'Tell Nan it is done' : 'Talk to Nan', n, 1.4, allPlaced(g) ? -2 : 0); }
  const room = indoors(g.w, p), inside = d => room && d.x > room.h.x0 - .1 && d.x < room.h.x1 + .1 && d.z > room.h.z0 - .1 && d.z < room.h.z1 + .1;
  for (const d of g.w.doors) { const o = d; if (d.open) { if (!d.shut && Math.hypot(d.x - p.x, d.z - p.z) > .55) offer('close', 'Close', o, .95, .6, 1.3); } else offer('door', d.locked && inside(d) ? `Unbolt ${d.name}` : d.locked ? (g.keys ? `Unlock ${d.name}` : d.pick ? `Pick ${d.name}` : 'Locked: needs a key') : `Open ${d.name}`, o, 1.1, 0, 1.3); }
  if (!hunted) for (const h of g.w.hides) offer('hide', `Hide in ${h.kind}`, h, 1.1, .1);
  for (const h of HATCHES) offer('hatch', 'Drop through the hatch', h, .9);
  if (p.acorns < MAX_ACORNS) for (const a of ACORNS) offer('acorns', 'Gather acorns', a, 1.05, .3);
  for (const l of g.w.lamps) if (l.on && l.kind !== 'oven') { const f = l.y - (l.kind === 'post' ? 2.4 : l.y - p.y); if (l.y - p.y < 2.5 && l.y > p.y) offer('lamp', 'Put out the lamp', { ...l, y: f, lamp: l }, 1, .4); }
  g.prompt = best;
}
export function learn(g, id) { if (g.clues.has(id)) return; g.clues.add(id); emit(g, 'clue', { id }); }
export function setLamp(g, l, on) { if (l.on === on) return; l.on = on; l.off = g.t; g.light.build(); emit(g, 'lamp', { x: l.x, y: l.y, z: l.z, on }); }
function act(g) {
  const p = g.p, q = g.prompt; if (!q) return; const o = q.ref;
  if (q.kind === 'unhide') unhide(g);
  else if (q.kind === 'place') { g.placed[o.item] = o.id; emit(g, 'placed', { item: o.item, spot: o.id, text: o.done, last: allPlaced(g) }); }
  else if (q.kind === 'note') learn(g, o.id);
  else if (q.kind === 'cat') { g.cats.add(o.name); emit(g, 'cat', { name: o.name, n: g.cats.size, of: g.w.cats.length }); }
  else if (q.kind === 'keys') { g.keys = true; emit(g, 'keys', {}); }
  else if (q.kind === 'nan') { if (allPlaced(g)) { g.over = true; emit(g, 'over', {}); } else say(g, o, NAN.idle[g.tip++ % NAN.idle.length], 4.5); }
  else if (q.kind === 'door') { if (q.label.startsWith('Unbolt')) o.locked = false; if (!o.locked) openDoor(g, o); else if (o.pick || g.keys) { p.state = 'pick'; p.pick = { d: o, t: 0 }; p.a = Math.atan2(o.x - p.x, o.z - p.z); emit(g, 'picking', {}); } else emit(g, 'toast', { text: 'Too old a lock to pick. The sergeant has a key, or there is the outside.' }); }
  else if (q.kind === 'close') { o.open = false; emit(g, 'door', { x: o.x, z: o.z, y: o.y, open: false }); }
  else if (q.kind === 'hide') { p.back = { x: p.x, y: p.y, z: p.z }; p.state = 'hide'; p.hide = o; p.hideT = 0; p.x = o.x; p.z = o.z; emit(g, 'rustle', {}); }
  else if (q.kind === 'hatch') { air(g, { x: o.to[0], y: o.to[2], z: o.to[1] }, 0, .6, { drop: 1, quiet: 1 }); emit(g, 'door', { x: o.x, z: o.z, y: o.y, open: true }); }
  else if (q.kind === 'acorns') { p.acorns = MAX_ACORNS; emit(g, 'acorns', {}); }
  else if (q.kind === 'lamp') setLamp(g, o.lamp, false);
}
function toss(g, at) {
  const p = g.p; if (p.state !== 'ground' && p.state !== 'climb') return; if (!p.acorns) { emit(g, 'toast', { text: 'No acorns left. Try under a tree.' }); return; }
  let { x, y, z, lamp } = at; const d = Math.hypot(x - p.x, z - p.z); if (d > THROW) { if (lamp != null) { emit(g, 'toast', { text: 'Too far to hit from here.' }); return; } x = p.x + (x - p.x) / d * THROW; z = p.z + (z - p.z) / d * THROW; y = support(g.w, x, z, p.y + 4); }
  p.acorns--; if (p.state === 'ground') p.a = Math.atan2(x - p.x, z - p.z);
  let block = march(g.w, p.x, p.y + 1, p.z, x, y + (lamp != null ? 0 : .5), z, .3); if (lamp == null && block !== Infinity) block = Infinity; // lobbed over things
  if (block !== Infinity) { const D = Math.hypot(x - p.x, y - p.y - 1, z - p.z), k = Math.max(0, block - .3) / D; x = lerp(p.x, x, k); z = lerp(p.z, z, k); y = support(g.w, x, z, p.y + 1); lamp = null; }
  g.throws.push({ fx: p.x, fy: p.y + 1, fz: p.z, x, y, z, lamp, t: 0, T: .25 + d * .045 }); emit(g, 'throw', {});
}

// ---- Eyes ----
// Nan's own roof is safe. You live there, and it is no crime to stand on it.
export const atHome = p => p.x > 2.9 && p.x < 9.1 && p.z > 23.9 && p.z < 29.1 && p.y > 2.3;
export function lookAt(g, n) { // how fast this person is noticing the player, 0 for not at all
  const p = g.p; if (p.state === 'hide' || g.fade > 0 || atHome(p)) return 0; const d = Math.hypot(p.x - n.x, p.z - n.z), dy = p.y - n.y, hot = n.state === 'chase';
  if (d > (hot ? RANGE + 3 : RANGE) || dy < -4 || (dy > (hot ? 6 : 2) && !(n.kind === 'resident' && dy < 3))) return 0;
  const off = Math.abs(angDiff(n.a, Math.atan2(p.x - n.x, p.z - n.z))); if (off > (hot ? 1.5 : HALF) && !(d < 1.1 && !p.creep && Math.abs(dy) < 1)) return 0;
  const lit = clamp(p.lit + (n.kind === 'guard' ? Math.max(0, 1 - d / 2.8) * .6 : 0), 0, 1); if (!hot && lit < .17 && d > 1.8) return 0;
  if (!sees(g.w, eye(n), body(p))) return 0; return (.25 + lit * 1.7) * (p.creep ? .8 : 1.2) * (1.25 - Math.min(d, RANGE) / RANGE) * 1.15;
}
function go(g, n, to, speed, dt) { // follow a path; true once there
  if (!n.path || !n.goalKey || Math.hypot(to.x - n.goalKey.x, to.z - n.goalKey.z) > .6) { n.path = smooth(g, g.nav.path(n, to)); n.goalKey = { x: to.x, z: to.z }; n.pi = n.path.length > 1 ? 1 : 0; }
  const t = n.path[n.pi]; if (!t) return true; const dx = t.x - n.x, dz = t.z - n.z, d = Math.hypot(dx, dz), s = speed * dt; n.moving = speed; n.phase += s * 3;
  if (d > .05) n.a += angDiff(n.a, Math.atan2(dx, dz)) * Math.min(1, dt * 7);
  if (d <= s) { n.x = t.x; n.z = t.z; n.pi++; } else { n.x += dx / d * s; n.z += dz / d * s; }
  const y = support(g.w, n.x, n.z, n.y + STEP + .1, 0); if (y > n.y - 1) n.y = y;
  for (const o of g.w.doors) if (!o.open && !o.window && Math.abs(o.y - n.y) < .6 && Math.hypot(o.x - n.x, o.z - n.z) < .95) openDoor(g, o, true);
  return n.pi >= n.path.length;
}
function smooth(g, a) {
  const out = [a[0]]; let i = 0; if (!a.length) return a;
  while (i < a.length - 1) { let j = Math.min(a.length - 1, i + 24); for (; j > i + 1; j--) if (clear(g, a[i], a[j])) break; out.push(a[j]); i = j; } return out;
}
function clear(g, a, b) { const d = dist(a, b), n = Math.ceil(d / .2); let y = a.y; for (let i = 1; i <= n; i++) { const x = lerp(a.x, b.x, i / n), z = lerp(a.z, b.z, i / n), h = support(g.w, x, z, y + .3, 0); if (Math.abs(h - y) > .25 || !fits(g.w, x, z, h, .24, true)) return false; for (const o of near(g.w, x, z)) if (o.door && x > o.x0 - .1 && x < o.x1 + .1 && z > o.z0 - .1 && z < o.z1 + .1 && Math.abs(o.door.y - h) < 1) return false; y = h; } return Math.abs(y - b.y) < .3; }

function person(g, n, dt) {
  const p = g.p; n.moving = 0; if (n.kind === 'nan' || n.kind === 'fisher') { talk(g, n, dt); return; }
  if (n.kind === 'sleeper') { n.stir = Math.max(0, n.stir - dt * .06); if (n.state === 'awake') { n.timer -= dt; if (n.timer <= 0) { n.state = 'still'; say(g, n, 'Zzz...'); } } else talk(g, n, dt); return; }
  const rate = lookAt(g, n); n.sees = rate > 0; if (n.sees) { n.sus = Math.min(1, n.sus + rate * dt); n.last = { x: p.x, y: p.y, z: p.z }; } else if (n.state !== 'chase') n.sus = Math.max(n.state === 'curious' || n.state === 'search' ? .3 : 0, n.sus - dt * .3); p.seen = Math.max(p.seen, n.sees ? n.sus : 0);
  if (n.pause > 0) { n.pause -= dt; return; }
  if (n.kind === 'resident') {
    if (n.state === 'yelp') { n.timer -= dt; if (n.last) n.a += angDiff(n.a, Math.atan2(n.last.x - n.x, n.last.z - n.z)) * dt * 6; if (n.timer <= 0) { n.state = 'patrol'; n.sus = 0; say(g, n, 'I am sure I locked that.'); } return; }
    if (n.sus >= 1) { n.state = 'yelp'; n.timer = 6; n.path = null; g.spotted++; say(g, n, pick(g, BARKS.yelp)); emit(g, 'spotted', { who: n.id }); alarm(g, n); return; }
    if (n.sus > .4 && n.sees) { n.a += angDiff(n.a, Math.atan2(p.x - n.x, p.z - n.z)) * dt * 3; return; }
  } else {
    if (n.sus >= 1 && n.state !== 'chase') { n.state = 'chase'; n.timer = 0; n.path = null; n.pause = .45; g.spotted++; say(g, n, pick(g, BARKS.chase)); emit(g, 'spotted', { who: n.id }); return; }
    if (n.sus > .45 && n.sees && n.state === 'patrol') { investigate(g, n, n.last, n.sus); return; }
    if (n.state === 'chase' && atHome(p)) { n.state = 'patrol'; n.sus = 0; n.path = null; n.up = 0; n.upSaid = 0; say(g, n, pick(g, BARKS.home)); emit(g, 'calm', { who: n.id }); return; }
    if (n.state === 'chase') {
      n.timer = n.sees ? 0 : n.timer + dt; const high = p.y > n.y + 1.4; if (high) { n.timer += dt * .8; n.up = (n.up || 0) + dt; if (n.up > 1.6 && !n.upSaid) { n.upSaid = 1; say(g, n, pick(g, BARKS.up)); } } else n.up = 0;
      if (dist(n, p) < .72 && Math.abs(p.y - n.y) < 1 && p.state !== 'hide') { g.caught++; g.fade = 1.6; emit(g, 'caught', { who: n.id }); return; }
      const lim = n.up > 6 || n.timer > 3.2; if (lim) { n.state = 'search'; n.timer = 6; n.sus = .5; n.path = null; n.upSaid = 0; n.up = 0; n.goal = n.last; return; }
      n.rep = (n.rep || 0) - dt; if (n.rep <= 0) { n.rep = .3; n.path = null; } const to = n.last || p; if (!high || dist(n, p) > 1.6) go(g, n, to, WALK.chase, dt); if (n.sees) n.a = Math.atan2(p.x - n.x, p.z - n.z); return;
    }
    if (n.state === 'curious' || n.state === 'search') { n.timer -= dt; if (n.sees && n.last) n.goal = { ...n.last }; const near2 = dist(n, n.goal) < 1.3; if (near2 || go(g, n, n.goal, WALK[n.state], dt)) { n.a += Math.sin(g.t * 1.7 + n.x) * dt * 2.4; n.timer -= dt * 2.4; } if (n.timer <= 0) { n.state = 'patrol'; n.sus = 0; n.path = null; say(g, n, pick(g, BARKS.lost)); emit(g, 'calm', { who: n.id }); } return; }
    if (n.state === 'relight') { if (n.fix.on) { n.state = 'patrol'; n.path = null; return; } if (go(g, n, { x: n.fix.x, y: n.y, z: n.fix.z }, WALK.relight, dt) || Math.hypot(n.x - n.fix.x, n.z - n.fix.z) < .8) { n.timer -= dt; n.moving = 0; if (n.timer <= 0) { setLamp(g, n.fix, true); say(g, n, pick(g, BARKS.lamp)); n.state = 'patrol'; n.path = null; } } return; }
    const l = g.w.lamps.find(l => l.street && !l.on && g.t - l.off > 25 && Math.hypot(l.x - n.x, l.z - n.z) < 3.2 && Math.abs(l.y - n.y) < 3); if (l) { n.state = 'relight'; n.fix = l; n.timer = 1.2; n.path = null; return; }
  }
  const r = n.d.route[n.leg], to = { x: r[0], z: r[1], y: r[2] };
  if (n.wait > 0) { n.wait -= dt; if (r[4] != null && n.sus < .3) n.a += angDiff(n.a, r[4] + Math.sin(g.t * .9 + n.leg) * .35) * Math.min(1, dt * 4); if (n.wait <= 0) { n.leg = (n.leg + 1) % n.d.route.length; n.path = null; } }
  else if (go(g, n, to, n.kind === 'resident' ? .9 : WALK.patrol, dt)) { if (r[3]) n.wait = r[3]; else { n.leg = (n.leg + 1) % n.d.route.length; n.path = null; } }
  talk(g, n, dt);
}
function talk(g, n, dt) { // mutterings, heard by anyone close enough and quiet enough
  const L = n.d.talk; if (!L?.length || n.line >= L.length || g.fade > 0) return; const d = Math.hypot(n.x - g.p.x, n.z - g.p.z); if (d > 5.5 || Math.abs(n.y - g.p.y) > 3.2 || n.sus > .3) return;
  n.lineT -= dt; if (n.lineT > 0) return; let s = L[n.line++], who = n; if (s[0] === '@') { s = s.slice(1); who = g.npcs.find(m => m.id === n.d.partner); } say(g, who, s, 3.1); n.lineT = 3.4; if (n.line === L.length && n.d.clue) learn(g, n.d.clue);
}
function goose(g, dt) {
  const o = g.goose, p = g.p, d = Math.hypot(p.x - o.x, p.z - o.z); o.honk -= dt; o.moving = 0; const inYard = p.x > 9.6 && p.x < 14.4 && p.z > 16.6 && p.z < 21.9 && Math.abs(p.y - o.y) < 1.3 && p.state !== 'hide';
  if (o.treat) { o.tx = o.treat.x; o.tz = o.treat.z; if (Math.hypot(o.x - o.tx, o.z - o.tz) < .3) { o.eat = true; o.treat.t -= dt; if (o.treat.t <= 0) { o.treat = null; o.eat = false; } return; } }
  else if (inYard && (d < 1.3 || (d < 3.4 && !p.creep))) { o.tx = p.x; o.tz = p.z; if (o.honk <= 0) { o.honk = 3.2; emit(g, 'honk', { x: o.x, y: o.y, z: o.z }); say(g, { id: 'goose', name: 'Goose' }, pick(g, BARKS.goose), 1.4); noise(g, o.x, o.y, o.z, 10, 'honk'); } }
  else if (Math.hypot(o.x - o.tx, o.z - o.tz) < .2) { o.wait -= dt; if (o.wait <= 0) { o.wait = 1 + rnd(g) * 3; o.tx = 10.6 + rnd(g) * 2.9; o.tz = 17.5 + rnd(g) * 2.3; } return; }
  const dx = clamp(o.tx, 10.4, 13.6) - o.x, dz = clamp(o.tz, 17.4, 19.9) - o.z, D = Math.hypot(dx, dz), v = o.honk > 0 || o.treat ? 2.2 : .7; if (D > .05) { o.a += angDiff(o.a, Math.atan2(dx, dz)) * Math.min(1, dt * 8); o.x += dx / D * Math.min(D, v * dt); o.z += dz / D * Math.min(D, v * dt); o.moving = v; o.phase += v * dt * 5; }
}

export function step(g, dt, I) {
  g.t += dt; if (g.over) return; g.clock += dt; const p = g.p;
  if (g.fade > 0) { const was = g.fade; g.fade = Math.max(0, g.fade - dt); if (was > .8 && g.fade <= .8) { Object.assign(p, { ...HOME, state: 'ground', speed: 0, wait: 0, pick: null, hide: null, creep: true, acorns: Math.max(3, p.acorns), safe: { x: HOME.x, y: HOME.y, z: HOME.z } }); for (const n of g.npcs) if (n.d.route) { n.state = 'patrol'; n.sus = 0; n.path = null; n.wait = 0; n.up = 0; n.upSaid = 0; n.pause = 0; } emit(g, 'home', { text: NAN.caught[(g.caught - 1) % NAN.caught.length] }); } prompt(g); return; }
  p.seen = 0; if (I.act) act(g); if (I.toss) toss(g, I.toss);
  movePlayer(g, dt, I); p.lit = p.state === 'hide' ? 0 : g.light.at(p.x, p.y + .7, p.z);
  for (const n of g.npcs) { person(g, n, dt); if (g.fade > 0) break; } goose(g, dt);
  for (const q of g.pigeons) { if (q.gone > 0) { q.gone -= dt; continue; } if (!p.creep && p.speed > 2 && Math.hypot(p.x - q.x, p.z - q.z) < 2 && Math.abs(p.y - q.y) < 1.5) { q.gone = 40; emit(g, 'flap', { x: q.x, y: q.y, z: q.z }); noise(g, q.x, q.y, q.z, 8, 'flap'); } }
  for (const t of g.throws) { t.t += dt / t.T; if (t.t < 1) continue; t.done = 1; if (t.lamp != null) { setLamp(g, g.w.lamps[t.lamp], false); noise(g, t.x, t.y - 1.5, t.z, 3, 'acorn'); } else { emit(g, 'plink', { x: t.x, y: t.y, z: t.z }); noise(g, t.x, t.y, t.z, 6.5, 'acorn'); if (t.x > 9.8 && t.x < 14.2 && t.z > 16.8 && t.z < 21.7) g.goose.treat = { x: clamp(t.x, 10.5, 13.5), z: clamp(t.z, 17.5, 19.8), t: 9 }; } } g.throws = g.throws.filter(t => !t.done);
  for (const d of g.w.doors) if (d.open && d.shut > 0) { d.shut -= dt; if (d.shut <= 0) { const s = d.solid, busy = [p, ...g.npcs].some(q => q.x > s.x0 - .4 && q.x < s.x1 + .4 && q.z > s.z0 - .4 && q.z < s.z1 + .4 && Math.abs(q.y - d.y) < 1.2); if (busy) d.shut = .5; else { d.open = false; emit(g, 'door', { x: d.x, z: d.z, y: d.y, open: false }); } } }
  prompt(g);
}
// Which building and storey a point is inside, for the cutaway view.
export function indoors(w, p) { for (const h of w.houses) if (h.floors.length + (h.id === 'hut') > 1 && p.x > h.x0 && p.x < h.x1 && p.z > h.z0 && p.z < h.z1 && p.y > h.floors[0] - .3 && p.y < h.roof - .5) { let f = h.floors[0]; for (const y of h.floors) if (p.y > y - .6) f = y; return { h, floor: f }; } return null; }
export { inSolid };
