// The rules of Kitbash. Runs without a browser. Call step(g, dt) and read g.ev.
import { makeWorld, addDynamic, ground, collide, ray, clear, nearest, findPath, straight, cell, openCell, dist, clamp, STEP, R } from './world.mjs';

export const GUNS = {
  popgun: { name: 'Pop gun', shot: 'cork', dmg: 36, cd: 1, spd: 46, mag: 12, spread: .012, supp: .45, keep: .6, note: 'One honest cork at a time. Most can be picked up again.' },
  pegrifle: { name: 'Clothes-peg rifle', shot: 'band', dmg: 24, cd: .5, spd: 58, mag: 18, spread: .008, supp: .3, keep: .3, cost: 35, note: 'Rubber bands over a ruler. Quick and very straight.' },
  straw: { name: 'Straw repeater', shot: 'pea', dmg: 9, cd: .12, spd: 40, mag: 48, spread: .045, supp: .16, keep: .15, auto: true, cost: 45, note: 'Dried peas by the breath. Keeps heads down.' },
  spring: { name: 'Biro-spring cannon', shot: 'thimble', dmg: 85, cd: 1.6, spd: 40, mag: 7, spread: .012, supp: .8, keep: .8, pierce: true, cost: 70, note: 'Fires a thimble. Shields do not help.' },
  sling: { name: 'Bean sling', shot: 'bean', dmg: 10, cd: .55, spd: 27, mag: 999, spread: .05, supp: .3, keep: 0 },
  bow: { name: 'Paperclip bow', shot: 'staple', dmg: 17, cd: 1.1, spd: 34, mag: 999, spread: .035, supp: .4, keep: 0 },
};
export const BLADES = {
  lolly: { name: 'Lolly club', dmg: 26, reach: 2, wind: .16, dur: .44, arc: .2, knock: 5, note: 'A lolly stick with opinions.' },
  sabre: { name: 'Cocktail sabre', dmg: 24, reach: 2.2, wind: .1, dur: .3, arc: .2, knock: 3, cost: 30, note: 'Plastic, pink and extremely fast.' },
  fork: { name: 'Fork trident', dmg: 38, reach: 2.9, wind: .2, dur: .52, arc: .6, knock: 7, cost: 40, note: 'Long reach in a narrow line.' },
  maul: { name: 'Key maul', dmg: 58, reach: 2.3, wind: .32, dur: .72, arc: -.2, knock: 11, heavy: true, cost: 60, note: 'A front-door key on a pencil. Slow. Flattens orcs.' },
  shiv: { name: 'Tack', dmg: 13, reach: 1.8, wind: .5, dur: .9, arc: .4, knock: 3 },
  axe: { name: 'Bottle-cap axe', dmg: 25, reach: 2.2, wind: .7, dur: 1.25, arc: .2, knock: 8, heavy: true },
  cleaver: { name: 'Tin-lid cleaver', dmg: 32, reach: 3.1, wind: .85, dur: 1.4, arc: -.1, knock: 14, heavy: true },
};
export const KIT = {
  plate: { name: 'Bottle-cap plate', cost: 40, note: 'Brick takes 40 more damage.' },
  bandolier: { name: 'Second bandolier', cost: 40, note: 'Everyone carries half as much ammunition again.' },
  fizz: { name: 'Fizz pouch', cost: 30, note: 'Two more fizz bombs.' },
  glue: { name: 'Glue belt', cost: 35, note: 'Rebuild squadmates twice as fast, with more health.' },
  caps: { name: 'Squad caps', cost: 45, note: 'Dial, Moss and Patch take 40 more damage.' },
};
export const TYPES = {
  brick: { name: 'Brick', side: 0, hp: 100, h: 1.8, spd: 6, gun: 'popgun', blade: 'lolly' },
  dial: { name: 'Dial', side: 0, hp: 90, h: 1.75, spd: 5.6, gun: 'straw', blade: 'lolly' },
  moss: { name: 'Moss', side: 0, hp: 80, h: 1.75, spd: 6.2, gun: 'pegrifle', blade: 'sabre' },
  patch: { name: 'Patch', side: 0, hp: 90, h: 1.75, spd: 5.8, gun: 'popgun', blade: 'lolly' },
  goblin: { name: 'Goblin snagger', side: 1, hp: 45, h: 1.35, spd: 5.2, blade: 'shiv', bits: 2 },
  slinger: { name: 'Goblin slinger', side: 1, hp: 38, h: 1.35, spd: 4.8, gun: 'sling', blade: 'shiv', bits: 2 },
  orc: { name: 'Orc chopper', side: 1, hp: 115, h: 2, spd: 4.1, blade: 'axe', tough: true, bits: 5 },
  bowman: { name: 'Orc clipbow', side: 1, hp: 75, h: 1.95, spd: 3.8, gun: 'bow', blade: 'axe', tough: true, bits: 4 },
  shield: { name: 'Orc lidbearer', side: 1, hp: 110, h: 2, spd: 3.4, blade: 'axe', tough: true, shield: true, bits: 6 },
  chief: { name: 'Big Chopper', side: 1, hp: 330, h: 2.5, spd: 4.2, blade: 'cleaver', tough: true, boss: true, bits: 20 },
  warlord: { name: 'Warlord Gutgrin', side: 1, hp: 620, h: 2.9, spd: 4.4, blade: 'cleaver', tough: true, boss: true, bits: 50 },
};
export const SQUAD = ['dial', 'moss', 'patch'];
export const noInput = () => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, sprint: false, aim: false, fire: false, swing: false, jump: false, roll: false, cover: false, block: false, bomb: false, use: false, aimPt: null });

const rnd = g => { g.seed = (g.seed * 1664525 + 1013904223) >>> 0; return g.seed / 4294967296; };
export const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const emit = (g, k, o = {}) => { g.ev.push({ k, ...o }); };
const say = (g, u, line, gap = 5) => { if ((g.said[u.type + line] ?? -99) > g.t - gap) return; g.said[u.type + line] = g.t; emit(g, 'say', { who: u.name, line }); };
export const up = u => u.state === 'up';
export const foes = (g, u) => g.units.filter(o => o.side !== u.side && up(o));
export const mates = g => g.units.filter(o => o.side === 0 && o !== g.player);
export const chest = u => u.y + bodyH(u) * .62;
const muzzleY = u => u.y + Math.max(.8 * u.h, u.cover?.low && u.aiming ? u.cover.top - u.y + .2 : 0);
export function bodyH(u) {
  if (u.state !== 'up') return .5;
  if (u.crouch) return u.h * .56;
  return u.cover?.low && u.aiming ? Math.max(u.h, u.cover.top - u.y + .55) : u.h;
}

export function newMission(level, o = {}) {
  const from = o.from || 0, kit = o.kit || {}, w = makeWorld(level);
  const g = { level, w, t: 0, seed: (o.seed || 7) * 7919, units: [], shots: [], items: [], ev: [], said: {}, nid: 1, obj: from - 1, objT: 0, over: null, stats: { broken: 0, fired: 0, rebuilt: 0, bits: 0 }, kit, found: [], hazards: [], traps: (level.traps || []).map(t => ({ ...t, set: true })), pick: 'all', shake: 0 };
  const at = level.objectives[from].cp || level.start;
  const p = g.player = addUnit(g, 'brick', at.x, at.z, at.a || 0);
  p.gun = kit.gun || 'popgun'; p.blade = kit.blade || 'lolly';
  if (kit.plate) p.hp = p.maxHp = 140;
  p.bombs = 2 + (kit.fizz ? 2 : 0); p.ammo = p.maxAmmo = Math.round(GUNS[p.gun].mag * (kit.bandolier ? 1.5 : 1));
  SQUAD.forEach((type, i) => {
    const f = at.a || 0, [sx, sz] = [[-2.7, .6], [2.8, 1], [-4.6, -.6]][i], k = openCell(w, at.x + Math.sin(f) * sz - Math.cos(f) * sx, at.z + Math.cos(f) * sz + Math.sin(f) * sx), u = addUnit(g, type, w.x0 + k % w.nx + .5, w.z0 + Math.floor(k / w.nx) + .5, f);
    if (kit.caps) u.hp = u.maxHp += 40;
    u.ammo = u.maxAmmo = Math.round(GUNS[u.gun].mag * 1.6 * (kit.bandolier ? 1.5 : 1)); u.order = { k: 'follow' };
  });
  for (const it of level.items) if (!(it.k === 'gun' || it.k === 'blade') || !(o.owned || []).includes(it.id)) addItem(g, it.k, it.x, it.z, it);
  for (const h of level.hazards || []) {
    const z = { ...h, t: 0, i: 0 };
    if (h.k === 'vacuum') { z.s = addDynamic(w, { t: 'cyl', x: h.path[0][0], z: h.path[0][1], rad: 3, h: 1.3, y0: 0, r: 0, look: 'vacuum', nocover: true }); z.a = 0; z.vx = z.vz = 0; }
    g.hazards.push(z);
  }
  for (const gr of level.groups) if ((gr.at || 0) < 0 || gr.early) spawnGroup(g, gr);
  nextObjective(g); g.ev.length = 0; emit(g, 'objective');
  return g;
}
export function addUnit(g, type, x, z, a = 0) {
  const T = TYPES[type], y = ground(g.w, x, z, 5).y;
  const u = { id: g.nid++, type, name: T.name, side: T.side, h: T.h, spd: T.spd, hp: T.hp, maxHp: T.hp, gun: T.gun, blade: T.blade, tough: T.tough, shield: T.shield, boss: T.boss, x, y, z, vy: 0, kx: 0, kz: 0, a, pitch: 0, state: 'up', ammo: 999, maxAmmo: 999, cd: 0, supp: 0, stun: 0, act: null, combo: 0, comboT: 0, cover: null, crouch: false, aiming: false, block: 0, stam: 1, bombs: 0, hurtT: 99, mv: 0, grounded: true, alert: false, ai: { think: rnd(g) * .4, t: 0 } };
  g.units.push(u); return u;
}
export function addItem(g, k, x, z, o = {}) { const it = { ...o, uid: g.nid++, k, x, z, y: o.y ?? ground(g.w, x, z, o.high ?? 1).y, t: 0 }; g.items.push(it); return it; }
function spawnGroup(g, gr) {
  if (gr.done) return; g.spawned = g.spawned || new Set(); if (g.spawned.has(gr)) return; g.spawned.add(gr);
  for (const [type, x, z, a] of gr.units) { const u = addUnit(g, type, x, z, a ?? rnd(g) * 6.28); u.group = gr.id; u.home = { x, z }; if (gr.alert) rouse(g, u, true); }
}

// ---- Objectives ----
function nextObjective(g) {
  g.obj++; g.objT = 0; g.useT = 0; const o = g.level.objectives[g.obj];
  if (!o) { g.over = { win: true }; emit(g, 'win'); return; }
  g.points = (o.points || []).map(p => ({ ...p, done: false })); g.waves = (o.waves || []).map(w => ({ ...w, done: false }));
  for (const gr of g.level.groups) if (gr.at === g.obj) spawnGroup(g, gr);
  for (const m of mates(g)) if (m.state === 'down' && g.obj > 0) rebuild(g, m, .6);
  emit(g, 'objective');
  if (o.say) o.say.forEach(([who, line]) => emit(g, 'say', { who, line }));
}
function objectives(g, dt) {
  const o = g.level.objectives[g.obj], p = g.player; g.objT += dt; if (!o || !up(p)) return;
  if (o.k === 'clear') { if (!g.units.some(u => u.side === 1 && up(u) && o.groups.includes(u.group))) nextObjective(g); }
  else if (o.k === 'reach') { if (dist(p, o) < o.r) nextObjective(g); }
  else if (o.k === 'use') { if (g.points.every(q => q.done)) nextObjective(g); }
  else if (o.k === 'hold') {
    if (dist(p, o) < o.r || mates(g).some(m => up(m) && dist(m, o) < o.r)) g.useT += dt;
    for (const w of g.waves) if (!w.done && g.useT >= w.t) { w.done = true; spawnGroup(g, { ...w, id: 'wave', alert: true }); emit(g, 'wave'); }
    if (g.useT >= o.time && g.waves.every(w => w.done)) nextObjective(g);
  }
}
// Where the marker should point.
export function objectiveSpot(g) {
  const o = g.level.objectives[g.obj], p = g.player; if (!o) return null;
  if (o.k === 'use') return g.points.filter(q => !q.done).sort((a, b) => dist(a, p) - dist(b, p))[0] || null;
  if (o.k === 'clear') { const l = g.units.filter(u => u.side === 1 && up(u) && o.groups.includes(u.group)).sort((a, b) => dist(a, p) - dist(b, p)); return l[0] || null; }
  return o;
}

// ---- Damage ----
export function rouse(g, u, quiet) {
  if (u.side !== 1 || u.alert) return; u.alert = true; if (!quiet) emit(g, 'alert', { u });
  for (const o of g.units) if (o.side === 1 && !o.alert && up(o) && (o.group === u.group && u.group !== 'wave' || dist(o, u) < 7)) { o.alert = true; o.ai.think = .2 + rnd(g) * .5; }
}
export function hurt(g, u, dmg, src = {}) {
  if (!up(u) || g.over || u.act?.k === 'roll' && src.kind !== 'blast') return false;
  const d = src.x === undefined ? 0 : Math.hypot(u.x - src.x, u.z - src.z) || 1, front = d && Math.cos(angDiff(Math.atan2(src.x - u.x, src.z - u.z), u.a));
  const by = src.by;
  if (u.shield && u.stun <= 0 && front > .35 && !src.pierce && src.kind !== 'blast' && u.act?.k !== 'swing') { emit(g, 'clink', { x: u.x, y: chest(u), z: u.z }); if (src.heavy) { u.stun = .9; } rouse(g, u); return false; }
  if (u.block > 0 && front > .1 && src.kind === 'melee') {
    if (u.blockT < .24) { emit(g, 'parry', { x: u.x, y: chest(u), z: u.z }); if (by) { by.stun = by.boss ? 1 : 1.7; by.act = null; } return false; }
    dmg *= src.heavy ? .4 : .2; emit(g, 'clink', { x: u.x, y: chest(u), z: u.z });
  }
  let crit = false;
  if (src.kind === 'melee' && u.side === 1) {
    if (!u.alert) { dmg *= 3; crit = true; } else if (u.stun > 0) { dmg *= 1.7; crit = true; } else if (d && front < -.2) { dmg *= 2; crit = true; }
  }
  u.hp -= dmg; u.hurtT = 0; u.lastHurt = { x: src.x, z: src.z }; rouse(g, u);
  emit(g, 'hurt', { u, dmg, crit, kind: src.kind, sx: src.x, sz: src.z });
  if (d && src.knock) { const f = src.knock * (u.boss ? .15 : u.tough ? .55 : 1); u.kx += (u.x - src.x) / d * f; u.kz += (u.z - src.z) / d * f; }
  if (u.hp <= 0) { fall(g, u, src); return true; }
  if (src.kind !== 'shot' && (!u.tough || src.heavy || crit) && !(u.boss && u.stun <= 0 && !src.heavy)) { if (u !== g.player || src.heavy) { u.stun = Math.max(u.stun, u === g.player ? .35 : u.boss ? .3 : .45); if (u.act?.k === 'swing') u.act = null; } }
  if (src.kind === 'melee' && u.cover) leaveCover(u);
  return true;
}
function fall(g, u, src) {
  u.hp = 0; u.act = null; u.stun = 0; u.crouch = u.aiming = false; u.cover = null; u.block = 0;
  if (u.side === 1) {
    u.state = 'dead'; g.stats.broken++; const T = TYPES[u.type]; g.stats.bits += T.bits; if (u.type === 'warlord' || rnd(g) < .22) addItem(g, u.type === 'warlord' ? 'bits' : rnd(g) < .45 ? 'glue' : 'ammo', u.x, u.z, { y: ground(g.w, u.x, u.z, u.y).y, n: .4 });
    if (src.by === g.player) g.stats.mine = (g.stats.mine || 0) + 1;
  } else { u.state = 'down'; u.downT = 0; u.fix = 0; if (u !== g.player) say(g, u, 'I’m in pieces! Somebody!', 1); }
  emit(g, 'break', { u, sx: src.x, sz: src.z, kind: src.kind });
}
function rebuild(g, u, frac) { u.state = 'up'; u.hp = Math.max(1, u.maxHp * frac); u.stun = 0; u.fix = 0; u.vy = 0; g.stats.rebuilt++; emit(g, 'rebuild', { u }); }
function blast(g, x, y, z, rad, dmg, side) {
  emit(g, 'blast', { x, y, z }); g.shake = 1;
  for (const u of g.units) {
    const d = Math.hypot(u.x - x, chest(u) - y, u.z - z); if (!up(u) || d > rad || u.side === side && u !== g.player && d > 1.5 || !clear(g.w, { x, z }, y + .3, u, chest(u))) continue;
    hurt(g, u, dmg * (1 - d / rad * .7) * (u.side === side ? .4 : 1), { x, z, kind: 'blast', knock: 12, heavy: true }); if (up(u)) { u.stun = Math.max(u.stun, u.boss ? .6 : 1.2); u.supp = 1; }
  }
  for (const t of g.traps) if (t.set && Math.hypot(t.x - x, t.z - z) < rad) snap(g, t);
}

// ---- Shooting ----
export function shoot(g, u, tx, ty, tz, wide = 1) {
  const G = GUNS[u.gun]; if (!G || u.cd > 0 || u.act || u.stun > 0) return false;
  if (u.ammo <= 0) { if (u === g.player) emit(g, 'dry'); u.cd = .35; return false; }
  let oy = muzzleY(u), ox = u.x, oz = u.z; const f = Math.atan2(tx - ox, tz - oz), fx = Math.sin(f), fz = Math.cos(f);
  if (clear(g.w, { x: ox, z: oz }, oy, { x: ox + fx * .7, z: oz + fz * .7 }, oy)) { ox += fx * .7; oz += fz * .7; }
  let dx = tx - ox, dy = ty - oy, dz = tz - oz; const d = Math.hypot(dx, dy, dz) || 1, s = G.spread * wide;
  dx = dx / d + (rnd(g) - .5) * 2 * s; dy = dy / d + (rnd(g) - .5) * 1.4 * s; dz = dz / d + (rnd(g) - .5) * 2 * s; const m = Math.hypot(dx, dy, dz);
  g.shots.push({ id: g.nid++, kind: G.shot, x: ox, y: oy, z: oz, vx: dx / m * G.spd, vy: dy / m * G.spd, vz: dz / m * G.spd, side: u.side, by: u, dmg: G.dmg, pierce: G.pierce, supp: G.supp * (u.order?.k === 'fire' ? 1.7 : 1), keep: G.keep, life: 1.6, near: new Set(), gun: u.gun });
  u.a = f; u.ammo--; u.cd = G.cd * (u.side === 1 ? 1 : 1); if (u === g.player) g.stats.fired++;
  emit(g, 'shot', { u, gun: u.gun, x: ox, y: oy, z: oz }); if (u.side === 0) for (const e of foes(g, u)) if (!e.alert && dist(e, u) < 16) rouse(g, e); return true;
}
function shots(g, dt) {
  for (const p of g.shots) {
    p.life -= dt; if (p.kind === 'fizz') { bomb(g, p, dt); continue; }
    p.vy -= 3 * dt; const len = Math.hypot(p.vx, p.vy, p.vz) * dt, dx = p.vx * dt / len, dy = p.vy * dt / len, dz = p.vz * dt / len;
    const wall = ray(g.w, p.x, p.y, p.z, dx, dy, dz, len); let best = wall ? wall.t : len, hit = null;
    if (p.y + dy * best < 0) best = Math.max(0, p.y / -dy);
    for (const u of g.units) {
      if (!up(u) || u === p.by) continue; const rx = u.x - p.x, rz = u.z - p.z, h2 = dx * dx + dz * dz || 1e-9, t = clamp((rx * dx + rz * dz) / h2, 0, best), off = Math.hypot(rx - dx * t, rz - dz * t);
      if (u.side === p.side) continue;
      const y = p.y + dy * t - u.y, H = bodyH(u);
      if (off < R * (u.boss ? 1.4 : 1) + .06 && y > -.05 && y < H) { best = t; hit = u; }
      else if (off < 1.7 && y > -1 && y < u.h + 1 && !p.near.has(u.id)) { p.near.add(u.id); u.supp = Math.min(1.3, u.supp + p.supp * (u.boss ? .3 : 1)); if (u.side === 1) rouse(g, u); if (u === g.player) emit(g, 'whiz', { x: p.x, y: p.y, z: p.z }); }
    }
    p.x += dx * best; p.y += dy * best; p.z += dz * best;
    if (hit) {
      const head = p.y - hit.y > bodyH(hit) * .74; hit.supp = Math.min(1.3, hit.supp + p.supp * .5);
      hurt(g, hit, p.dmg * (head && p.side === 0 ? 1.6 : 1), { x: p.x - dx * 3, z: p.z - dz * 3, by: p.by, kind: 'shot', knock: 1.5 + p.dmg * .05, pierce: p.pierce }); emit(g, 'impact', { x: p.x, y: p.y, z: p.z, kind: p.kind, flesh: true }); p.life = 0; spent(g, p, dx, dz);
    } else if (best < len - 1e-6 || p.x < g.w.x0 || p.x > g.w.x1 || p.z < g.w.z0 || p.z > g.w.z1) {
      emit(g, 'impact', { x: p.x, y: p.y, z: p.z, kind: p.kind }); p.life = 0; const t = g.traps.find(t => t.set && Math.hypot(t.x - p.x, t.z - p.z) < 1.4 && p.y < 1); if (t) snap(g, t); spent(g, p, dx, dz);
    }
  }
  g.shots = g.shots.filter(p => p.life > 0);
}
function spent(g, p, dx, dz) {
  if (p.side || rnd(g) > p.keep) return; const x = clamp(p.x - dx * (.8 + rnd(g)), g.w.x0 + 1, g.w.x1 - 1), z = clamp(p.z - dz * (.8 + rnd(g)), g.w.z0 + 1, g.w.z1 - 1);
  addItem(g, 'spent', x, z, { gun: p.gun, shot: p.kind, y: ground(g.w, x, z, p.y).y });
}
function bomb(g, p, dt) {
  p.vy -= 20 * dt; const len = Math.hypot(p.vx, p.vy, p.vz) * dt || 1e-6, h = ray(g.w, p.x, p.y, p.z, p.vx * dt / len, p.vy * dt / len, p.vz * dt / len, len);
  if (h) { const n = nearest(h.s, p.x, p.z); if (n.d > 0) { const v = p.vx * n.nx + p.vz * n.nz; if (v < 0) { p.vx -= 1.5 * v * n.nx; p.vz -= 1.5 * v * n.nz; } } else { p.vy = Math.abs(p.vy) * .35; p.vx *= .6; p.vz *= .6; } }
  else { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
  if (p.y < .15) { p.y = .15; p.vy = Math.abs(p.vy) * .35; p.vx *= .6; p.vz *= .6; }
  p.x = clamp(p.x, g.w.x0 + .2, g.w.x1 - .2); p.z = clamp(p.z, g.w.z0 + .2, g.w.z1 - .2);
  if (p.life <= 0) blast(g, p.x, p.y, p.z, 5, 120, 0);
}

// ---- Close combat ----
export function swing(g, u, target) {
  if (u.act || u.stun > 0) return false; const B = BLADES[u.blade], third = u.side === 0 && u.combo === 2;
  if (target) u.a = Math.atan2(target.x - u.x, target.z - u.z);
  const quick = u.side === 0 ? 1 : u.boss && u.hp < u.maxHp / 2 ? .75 : 1;
  u.act = { k: 'swing', t: 0, wind: B.wind * quick * (third ? 1.25 : 1), dur: B.dur * quick * (third ? 1.3 : 1), n: u.combo, hit: false, third }; leaveCover(u); u.aiming = false;
  if (u.side === 0) { u.combo = (u.combo + 1) % 3; u.comboT = u.act.dur + .5; }
  emit(g, 'swing', { u }); return true;
}
function land(g, u) {
  const B = BLADES[u.blade], third = u.act.third; let n = 0;
  for (const o of g.units) {
    if (o.side === u.side || !up(o) || Math.abs(o.y - u.y) > 1.7) continue; const d = dist(u, o); if (d > B.reach + (o.boss ? .5 : .2)) continue;
    if (d > .8 && Math.cos(angDiff(Math.atan2(o.x - u.x, o.z - u.z), u.a)) < B.arc) continue;
    if (!clear(g.w, u, u.y + 1, o, o.y + .8)) continue;
    if (hurt(g, o, B.dmg * (third ? 1.5 : 1) * (u.side === 0 && u !== g.player ? .6 : 1), { x: u.x, z: u.z, by: u, kind: 'melee', knock: B.knock * (third ? 1.6 : 1), heavy: B.heavy || third })) n++;
  }
  if (n) { emit(g, 'smack', { u, heavy: B.heavy || third }); }
}

// ---- Movement ----
function leaveCover(u) { u.cover = null; u.crouch = false; u.home2 = null; }
function walk(g, u, dx, dz, spd, dt) {
  const m = Math.hypot(dx, dz); if (m > 1e-4) { const s = spd * dt / Math.max(1, m); u.x += dx * s; u.z += dz * s; u.mv = spd * Math.min(1, m); } else u.mv = 0;
}
function physics(g, u, dt) {
  const px = u.x, pz = u.z; u.x += u.kx * dt; u.z += u.kz * dt; const f = Math.exp(-7 * dt); u.kx *= f; u.kz *= f;
  const n = ground(g.w, u.x, u.z, u.y); // Ride whatever is underfoot.
  if (u.grounded && n.on?.dyn && u.y - n.y < .2) { const h = g.hazards.find(h => h.s === n.on); if (h) { u.x += h.vx * dt; u.z += h.vz * dt; } }
  const touch = collide(g.w, u, u.crouch ? 1 : u.h * .9); if (touch?.dyn) u.touch = touch;
  const gr = ground(g.w, u.x, u.z, u.y).y; u.vy -= 22 * dt; u.y += u.vy * dt;
  if (u.y <= gr || u.grounded && u.vy <= 0 && u.y - gr < STEP) { if (!u.grounded && u.vy < -7) emit(g, 'land', { u }); u.y = gr; u.vy = 0; u.grounded = true; } else u.grounded = false;
  u.dx = u.x - px; u.dz = u.z - pz;
}
function separate(g) {
  const l = g.units.filter(up);
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, m = .85 + (a.boss || b.boss ? .4 : 0); if (d > m || Math.abs(a.y - b.y) > 1.4) continue;
    const wa = a === g.player && b.side === 0 ? 0 : a.cover ? .2 : 1, wb = b === g.player && a.side === 0 ? 0 : b.cover ? .2 : 1, s = (m - d) / d / (wa + wb || 1) * .6;
    a.x -= dx * s * wa; a.z -= dz * s * wa; b.x += dx * s * wb; b.z += dz * s * wb;
  }
}
function goTo(g, u, x, z, spd, dt, careful) {
  const A = u.ai, d = Math.hypot(x - u.x, z - u.z); if (d < .3) { u.mv = 0; return true; }
  A.pt = (A.pt ?? 0) - dt;
  if (!A.path || A.pt <= 0 || Math.hypot(A.gx - x, A.gz - z) > 1.2) {
    A.gx = x; A.gz = z; A.pt = 1 + rnd(g) * .6;
    A.path = straight(g.w, u, { x, z }, careful) ? [{ x, z }] : findPath(g.w, u, { x, z }, careful); if (A.path.reached) A.path[A.path.length] = { x, z };
  }
  let n = A.path[0]; while (n && Math.hypot(n.x - u.x, n.z - u.z) < .45 && A.path.length > 1) { A.path.shift(); n = A.path[0]; }
  if (!n) { u.mv = 0; return true; }
  let dx = n.x - u.x, dz = n.z - u.z; const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m;
  if (m < .3 && A.path.length === 1) { u.mv = 0; return true; }
  // Slide round anything we keep bumping into.
  if (A.lx !== undefined && Math.hypot(u.x - A.lx, u.z - A.lz) < spd * dt * .25) A.stuck = (A.stuck || 0) + dt; else A.stuck = Math.max(0, (A.stuck || 0) - dt);
  A.lx = u.x; A.lz = u.z; if (A.stuck > .35) { const s = u.id % 2 ? 1 : -1; [dx, dz] = [dx * .3 + dz * s, dz * .3 - dx * s]; if (A.stuck > .9) { A.stuck = 0; A.pt = 0; } }
  const want = Math.atan2(dx, dz); u.a += clamp(angDiff(want, u.a), -10 * dt, 10 * dt); walk(g, u, dx, dz, spd, dt); return false;
}

// ---- Player ----
export function coverAt(g, u, reach = 1.5) {
  let best = null, bd = reach;
  for (const s of g.w.solids) {
    if (s.h2 !== undefined || s.y0 > u.y + .6 || s.h - u.y < 1 || Math.hypot(s.x - u.x, s.z - u.z) > s.br + reach) continue;
    const n = nearest(s, u.x, u.z); if (n.d > 0 && n.d < bd) { bd = n.d; best = { s, nx: n.nx, nz: n.nz, x: n.x, z: n.z, top: s.h, low: s.h - u.y < 1.55 }; }
  }
  return best;
}
function player(g, u, I, dt) {
  const m = Math.hypot(I.mx, I.mz), mx = m > 1 ? I.mx / m : I.mx, mz = m > 1 ? I.mz / m : I.mz;
  u.pitch = I.pitch; if (I.block && !u.act && u.stun <= 0) { u.blockT = u.block ? u.blockT + dt : 0; u.block = 1; } else u.block = 0;
  if (I.cover) { if (u.cover) leaveCover(u); else { const c = coverAt(g, u, 2); if (c) { u.cover = c; emit(g, 'cover', { u }); } } }
  if (I.roll && !u.act && u.stam > .35 && u.grounded) { const a = m > .1 ? Math.atan2(mx, mz) : I.yaw + Math.PI; u.act = { k: 'roll', t: 0, dur: .46, dx: Math.sin(a), dz: Math.cos(a) }; u.a = a; u.stam -= .35; leaveCover(u); emit(g, 'roll', { u }); return; }
  if (I.swing && !I.aim) {
    let t = null, bs = 1e9; const B = BLADES[u.blade];
    for (const o of foes(g, u)) { const d = dist(u, o); if (d > B.reach + 2.2 || Math.abs(o.y - u.y) > 1.7) continue; const off = Math.abs(angDiff(Math.atan2(o.x - u.x, o.z - u.z), I.yaw)); if (off > 1.5 && d > 1.6) continue; const s = d + off * 1.6; if (s < bs) { bs = s; t = o; } }
    if (!t) u.a = I.yaw; if (swing(g, u, t)) { const d = t ? dist(u, t) : 0; if (d > 1.3) { const f = Math.min(d - 1.1, 2.4) * 7; u.kx += Math.sin(u.a) * f; u.kz += Math.cos(u.a) * f; } } return;
  }
  if (I.bomb && u.bombs > 0 && !u.act) {
    u.bombs--; const c = Math.cos(I.pitch + .3), v = 15; g.shots.push({ id: g.nid++, kind: 'fizz', x: u.x + Math.sin(I.yaw) * .5, y: u.y + 1.7, z: u.z + Math.cos(I.yaw) * .5, vx: Math.sin(I.yaw) * c * v, vy: Math.sin(I.pitch + .3) * v + 2, vz: Math.cos(I.yaw) * c * v, side: 0, by: u, life: 1.5 }); u.a = I.yaw; emit(g, 'throw', { u });
  }
  if (u.cover) {
    const c = u.cover, n = nearest(c.s, u.x, u.z); c.nx = n.nx; c.nz = n.nz; const tx = -n.nz, tz = n.nx, slide = mx * tx + mz * tz, away = mx * n.nx + mz * n.nz;
    u.awayT = away > .75 ? (u.awayT || 0) + dt : 0; if (u.awayT > .18 || c.s.dyn && n.d > 2 || n.d > 2.4 || I.jump) { leaveCover(u); if (!I.jump) return; }
    else {
      u.aiming = I.aim;
      if (I.aim) {
        // Tall cover: step out past the edge to see, and come back afterwards.
        if (!c.low) {
          if (!u.home2) { u.home2 = { x: u.x, z: u.z }; u.peek = I.aimPt && peek(g, u, u, { x: I.aimPt.x, z: I.aimPt.z, y: I.aimPt.y }, 1.9) || null; }
          if (u.peek) { const dx = u.peek.x - u.x, dz = u.peek.z - u.z; if (Math.hypot(dx, dz) > .08) walk(g, u, dx * 8, dz * 8, 5, dt); else u.mv = 0; }
        } else walk(g, u, tx * slide, tz * slide, 1.8, dt);
        u.crouch = false; u.a = I.yaw; if (I.fire && I.aimPt) shoot(g, u, I.aimPt.x, I.aimPt.y, I.aimPt.z, .7); return;
      }
      if (u.home2) { const dx = u.home2.x - u.x, dz = u.home2.z - u.z; if (Math.hypot(dx, dz) > .12 && !m) { walk(g, u, dx * 8, dz * 8, 5, dt); u.crouch = c.low; return; } u.home2 = null; }
      u.crouch = c.low; const pull = n.d - R - .05; walk(g, u, tx * slide - n.nx * clamp(pull * 4, -1, 1), tz * slide - n.nz * clamp(pull * 4, -1, 1), c.low ? 3.2 : 3.8, dt); if (!m) u.mv = 0; else u.mv *= Math.abs(slide);
      u.a += clamp(angDiff(Math.atan2(n.nx, n.nz), u.a), -12 * dt, 12 * dt); return;
    }
  }
  u.crouch = false; u.aiming = I.aim;
  const run = I.sprint && !I.aim && m > .3 && !I.block, spd = u.spd * (I.aim ? .45 : I.block ? .5 : run ? 1.45 : 1);
  walk(g, u, mx, mz, spd, dt);
  if (I.aim || I.block) u.a += clamp(angDiff(I.yaw, u.a), -16 * dt, 16 * dt); else if (m > .1) u.a += clamp(angDiff(Math.atan2(mx, mz), u.a), -12 * dt, 12 * dt);
  if (I.jump && u.grounded) { u.vy = 8.4; u.grounded = false; emit(g, 'jump', { u }); }
  if (I.aim && I.fire && I.aimPt) shoot(g, u, I.aimPt.x, I.aimPt.y, I.aimPt.z, u.mv > 1 ? 2.2 : 1);
}
// What E would do right now.
export function useTarget(g) {
  const p = g.player, o = g.level.objectives[g.obj]; if (!up(p)) return null;
  const m = mates(g).filter(m => m.state === 'down' && dist(m, p) < 2.2).sort((a, b) => dist(a, p) - dist(b, p))[0]; if (m) return { k: 'fix', m, text: `Rebuild ${m.name}`, f: m.fix };
  const i = g.items.find(i => (i.k === 'gun' || i.k === 'blade') && Math.hypot(i.x - p.x, i.z - p.z) < 2 && Math.abs(i.y - p.y) < 1.5); if (i) return { k: 'take', i, text: `Take ${(i.k === 'gun' ? GUNS : BLADES)[i.id].name}`, f: 0 };
  if (o?.k === 'use') { const q = g.points.find(q => !q.done && Math.hypot(q.x - p.x, q.z - p.z) < 2.4); if (q) return { k: 'point', q, text: q.label, f: (q.f || 0) / o.time }; }
  return null;
}
function use(g, I, dt) {
  const t = useTarget(g), p = g.player; if (!t || !I.use) { for (const m of mates(g)) if (!m.fixer) m.fix = Math.max(0, (m.fix || 0) - dt); return; }
  if (t.k === 'fix') { t.m.fix += dt / (g.kit.glue ? .8 : 1.6); if (t.m.fix >= 1) { rebuild(g, t.m, g.kit.glue ? .8 : .5); say(g, t.m, 'Good as new. Mostly.'); } }
  else if (t.k === 'point') { t.q.f = (t.q.f || 0) + dt; if (t.q.f >= g.level.objectives[g.obj].time) { t.q.done = true; emit(g, 'point', { q: t.q }); if (t.q.stops) g.hazards = g.hazards.filter(h => h.k !== t.q.stops); } }
  else if (t.k === 'take' && !g.took) {
    g.took = true; const old = t.i.k === 'gun' ? p.gun : p.blade; if (!g.found.includes(t.i.id)) g.found.push(t.i.id);
    if (t.i.k === 'gun') { const f = p.ammo / p.maxAmmo; p.gun = t.i.id; p.maxAmmo = Math.round(GUNS[p.gun].mag * (g.kit.bandolier ? 1.5 : 1)); p.ammo = t.i.used === undefined ? p.maxAmmo : Math.min(p.maxAmmo, t.i.used); addItem(g, 'gun', t.i.x, t.i.z, { id: old, y: t.i.y, used: Math.round(f * GUNS[old].mag) }); }
    else { p.blade = t.i.id; addItem(g, 'blade', t.i.x, t.i.z, { id: old, y: t.i.y }); }
    g.items.splice(g.items.indexOf(t.i), 1); emit(g, 'take', { id: t.i.id, kind: t.i.k });
  }
}

// ---- Orders ----
export const chosen = g => mates(g).filter(m => up(m) && (g.pick === 'all' || g.pick === m.type));
export function planMove(g, x, z, y = 0) {
  const l = chosen(g), p = g.player, near = g.units.filter(e => e.side === 1 && up(e) && Math.hypot(e.x - x, e.z - z) < 34).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  const threat = near || { x: x + (x - p.x) * 3 + .01, z: z + (z - p.z) * 3 }, spots = [], taken = mates(g).filter(m => !l.includes(m) && m.order.spot).map(m => m.order.spot);
  const c = g.w.cover.map(c => { const d = Math.hypot(c.x - x, c.z - z), t = Math.atan2(threat.x - c.x, threat.z - c.z), f = c.nx * Math.sin(t) + c.nz * Math.cos(t); return { c, s: d + f * 2, d, f }; }).filter(o => o.d < 5 && o.f < -.3 && Math.abs(o.c.y - y) < 2).sort((a, b) => a.s - b.s);
  for (const m of l) {
    let s = c.find(o => ![...spots, ...taken].some(q => dist(q, o.c) < 1.15))?.c;
    if (!s) { const i = spots.length, k = openCell(g.w, x + [0, 1.6, -1.6][i], z + [0, .8, .8][i], y); s = { x: g.w.x0 + k % g.w.nx + .5, z: g.w.z0 + Math.floor(k / g.w.nx) + .5, open: true }; }
    spots.push(s);
  }
  return l.map((m, i) => ({ m, spot: spots[i] }));
}
export function order(g, k, o = {}) {
  const l = chosen(g); if (!l.length) return false; const target = o.target && up(o.target) ? o.target : null;
  if ((k === 'fire' || k === 'charge') && !target) return false;
  if (k === 'move') for (const { m, spot } of planMove(g, o.x, o.z, o.y)) m.order = { k, spot, x: spot.x, z: spot.z };
  else for (const m of l) m.order = { k, target };
  for (const m of l) { m.ai.spot = null; m.ai.phase = null; m.ai.path = null; m.ai.think = 0; leaveCover(m); }
  if (target) rouse(g, target); emit(g, 'order', { o: k, n: l.length, x: target ? target.x : o.x, z: target ? target.z : o.z });
  const lines = { move: ['Moving!', 'On it, Sarge!', 'Going!'], fire: ['Pouring it on!', 'Keeping their heads down!', 'Suppressing!'], charge: ['Get in there!', 'Up and at ’em!', 'Bonk time!'], follow: ['Right behind you.', 'Falling in.', 'With you, Sarge.'] }[k];
  say(g, l[Math.floor(rnd(g) * l.length)], lines[Math.floor(rnd(g) * 3)], 1); return true;
}

// ---- Soldier brains, shared by both sides ----
function sees(g, u, t) { return clear(g.w, u, u.y + u.h * .85, t, t.y + t.h * .85); }
export function peek(g, u, spot, t, far = 1.6) {
  const sy = spot.y ?? u.y, eye = sy + u.h * .8, ty = t.y + (t.h ? t.h * .6 : 0), c = spot.nx === undefined ? u.cover : spot;
  if (!c || c.low) { const y = c?.low ? Math.max(eye, c.top + .2) : eye; return clear(g.w, spot, y, t, ty) || t.h && clear(g.w, spot, y, t, t.y + t.h * .9) ? spot : null; }
  for (const k of [.5, 1, 1.5, far]) for (const s of [1, -1]) {
    const q = { x: spot.x - c.nz * k * s, z: spot.z + c.nx * k * s }; if (!g.w.ok[cell(g.w, q.x, q.z)] && k > .6) continue;
    if (clear(g.w, q, eye, t, ty)) return q;
  }
  return null;
}
function findCover(g, u, t, at, rad, want) {
  const used = g.units.filter(o => o !== u && o.side === u.side && up(o) && o.ai.spot).map(o => o.ai.spot), l = [];
  for (const c of g.w.cover) {
    const da = Math.hypot(c.x - at.x, c.z - at.z); if (da > rad || Math.abs(c.y - u.y) > 3.5) continue;
    const dx = t.x - c.x, dz = t.z - c.z, dt = Math.hypot(dx, dz); if (dt < 3.5 || (c.nx * dx + c.nz * dz) / dt > -.35) continue;
    if (used.some(s => dist(s, c) < 1.3)) continue;
    l.push({ c, s: dist(u, c) * .6 + Math.abs(dt - want) * .7 + da * .15 + (c.low ? 0 : 2) + rnd(g) * 2 });
  }
  l.sort((a, b) => a.s - b.s);
  for (const o of l.slice(0, 6)) if (peek(g, u, o.c, t)) return o.c;
  return null;
}
const melees = (g, t, u) => g.units.filter(o => o !== u && o.side !== t.side && up(o) && o.ai.on === t && o.ai.tok).length;
function brawl(g, u, t, dt, spd) {
  const B = BLADES[u.blade], d = dist(u, t), A = u.ai; A.on = t; u.crouch = false; u.aiming = false; u.cover = null; A.cdm = (A.cdm || 0) - dt;
  const free = u.boss || u.side === 0 || melees(g, t, u) < (t === g.player ? 2 : 3); A.tok = free && d < 6;
  if (!free && d < 4.5) { // Wait your turn, circling.
    const a = Math.atan2(u.x - t.x, u.z - t.z) + (u.id % 2 ? .5 : -.5); u.a = Math.atan2(t.x - u.x, t.z - u.z); walk(g, u, t.x + Math.sin(a) * 4 - u.x, t.z + Math.cos(a) * 4 - u.z, spd * .5, dt); return;
  }
  if (d > B.reach * .82 || Math.abs(t.y - u.y) > 1.6) { goTo(g, u, t.x, t.z, spd, dt, false); return; }
  u.mv = 0; u.a += clamp(angDiff(Math.atan2(t.x - u.x, t.z - u.z), u.a), -9 * dt, 9 * dt);
  if (A.cdm <= 0) { swing(g, u, t); A.cdm = BLADES[u.blade].dur + (u.side ? u.boss ? .5 : .5 + rnd(g) * .9 : .15 + rnd(g) * .3); }
}
function gunner(g, u, t, dt, at, rad, o = {}) {
  const A = u.ai, d = dist(u, t), G = GUNS[u.gun], sup = u.supp > .6; A.tok = false; A.t -= dt;
  if (A.spot && !A.fixed) { const a = Math.atan2(t.x - A.spot.x, t.z - A.spot.z); if (!A.spot.open && A.spot.nx * Math.sin(a) + A.spot.nz * Math.cos(a) > .05) { A.spot = null; A.phase = null; if (u.side) say(g, u, 'flank', 3); } }
  if (!A.spot) { if ((A.look = (A.look || 0) - dt) <= 0) { A.look = .7; A.spot = findCover(g, u, t, at, rad, o.want || 14); A.phase = 'go'; A.miss = 0; } }
  if (!A.spot) { // Nothing to hide behind: shoot standing, shuffle between shots.
    u.cover = null; u.crouch = false; const ok = d < 34 && sees(g, u, t); if (dist(u, at) > rad || !ok) { u.aiming = false; goTo(g, u, ok ? at.x : t.x, ok ? at.z : t.z, u.spd, dt, true); return; }
    u.mv = 0; u.aiming = true; u.a = Math.atan2(t.x - u.x, t.z - u.z); if (A.t <= 0) { if (u.cd <= 0 && shoot(g, u, t.x, t.y + t.h * .6, t.z, 1.3)) A.t = o.calm || G.cd + .8 + rnd(g); } return;
  }
  const S = A.spot;
  if (A.phase === 'go' || !A.phase) {
    u.crouch = false; u.aiming = false; u.cover = null; A.went = (A.went || 0) + dt;
    if (goTo(g, u, S.x, S.z, u.spd * 1.1, dt, true) || Math.hypot(S.x - u.x, S.z - u.z) < .4) { A.phase = 'hide'; A.t = .2 + rnd(g) * .5; A.went = 0; }
    else if (A.went > 7 && !A.fixed) { A.spot = null; A.went = 0; } return;
  }
  u.cover = S.open ? null : S;
  if (A.phase === 'hide') {
    u.aiming = false; u.crouch = !!S.low; const back = Math.hypot(S.x - u.x, S.z - u.z); if (back > .12) walk(g, u, (S.x - u.x) * 6, (S.z - u.z) * 6, 4.5, dt); else u.mv = 0;
    if (back > 2.5) { A.phase = 'go'; return; }
    u.a += clamp(angDiff(S.open ? Math.atan2(t.x - u.x, t.z - u.z) : Math.atan2(S.nx, S.nz), u.a), -9 * dt, 9 * dt); if (sup) A.t += dt * .85;
    if (A.t <= 0) {
      if (u.ammo <= 0) { say(g, u, 'I’m dry! Got any shots?', 12); A.t = 1; return; }
      const q = d < 38 && peek(g, u, S, t); if (q) { A.phase = 'pop'; A.peek = q; A.t = u.side ? .5 + rnd(g) * .4 : .25; A.n = o.burst || Math.max(1, Math.round((G.auto ? 7 : u.gun === 'sling' ? 2 : 1.6) * (.7 + rnd(g) * .6))); A.miss = 0; }
      else { A.t = .5 + rnd(g) * .5; if (++A.miss > 3 && !A.fixed) { A.spot = null; } }
    } return;
  }
  // Popped out.
  u.crouch = false; u.aiming = true; const dx = A.peek.x - u.x, dz = A.peek.z - u.z; if (Math.hypot(dx, dz) > .1) walk(g, u, dx * 6, dz * 6, 4.5, dt); else u.mv = 0;
  u.a += clamp(angDiff(Math.atan2(t.x - u.x, t.z - u.z), u.a), -14 * dt, 14 * dt);
  if (sup && u.side) { A.phase = 'hide'; A.t = .6 + rnd(g); return; }
  if (A.t <= 0 && u.cd <= 0) { if (A.n-- > 0 && shoot(g, u, t.x + (t.dx || 0) * 8, t.y + t.h * (.55 + rnd(g) * .25), t.z + (t.dz || 0) * 8, 1)) return; A.phase = 'hide'; A.t = o.calm ?? (u.side ? .9 + rnd(g) * 1.6 : .5 + rnd(g)); }
}
function pickFoe(g, u, range = 40) {
  let best = null, bs = 1e9;
  for (const o of foes(g, u)) { if (u.side === 0 && !o.alert) continue; const d = dist(u, o); if (d > range) continue; const s = d + (sees(g, u, o) ? 0 : 9) + (o === g.player ? -3 : 0) + Math.abs(o.y - u.y); if (s < bs) { bs = s; best = o; } }
  return best;
}
function enemy(g, u, dt) {
  const A = u.ai; A.think -= dt;
  if (!u.alert) {
    u.mv = 0; if (A.think <= 0) { A.think = .25; for (const o of foes(g, u)) { const d = dist(u, o), f = Math.cos(angDiff(Math.atan2(o.x - u.x, o.z - u.z), u.a)); if (d < (o.crouch ? 3 : o === g.player && o.mv < 7 ? 5 : 7) && f > -.3 || d < (o.crouch ? 9 : 19) && f > .2 && clear(g.w, u, u.y + u.h * .9, o, o.y + bodyH(o) * .9)) { rouse(g, u); break; } } }
    return;
  }
  if (A.think <= 0 || !A.tgt || !up(A.tgt)) { A.think = .5 + rnd(g) * .4; A.tgt = pickFoe(g, u, 200); }
  const t = A.tgt; if (!t) { u.mv = 0; u.aiming = false; return; }
  if (u.gun) { if (dist(u, t) < 2.6 && t.y - u.y < 1.6) { A.spot = null; brawl(g, u, t, dt, u.spd); } else { const h = u.home && dist(u.home, t) < 26 ? u.home : t; gunner(g, u, t, dt, h, 22, { want: u.type === 'bowman' ? 17 : 12 }); } return; }
  if (u.boss) {
    A.leap = (A.leap ?? 5) - dt; const d = dist(u, t);
    if (A.leap <= 0 && d > 4 && d < 13 && u.grounded) { A.leap = 6 + rnd(g) * 3; u.vy = 8; u.grounded = false; u.act = { k: 'leap', t: 0, dur: 1.6, dx: (t.x - u.x) / .75, dz: (t.z - u.z) / .75 }; emit(g, 'roar', { u }); return; }
    if (u.type === 'warlord' && !A.called && u.hp < u.maxHp * .55) { A.called = true; emit(g, 'roar', { u }); emit(g, 'say', { who: u.name, line: 'GET UP, YOU SOFT-MOULDED LOT!' }); for (const [ty, x, z] of g.level.calls || []) rouse(g, addUnit(g, ty, x, z), true); }
  }
  const slow = u.shield ? 1 : u.supp > .9 && !u.tough ? .55 : 1; brawl(g, u, t, dt, u.spd * slow * (dist(u, t) > 9 ? 1.15 : 1));
}
function mate(g, u, dt) {
  const A = u.ai, p = g.player, O = u.order; A.think -= dt; if (O.target && !up(O.target)) { u.order = O.k === 'charge' || !O.spot ? { k: 'follow' } : O; A.spot = null; A.phase = null; return; }
  // Rebuild the sergeant, or a neighbour when it is Patch and things are quiet.
  const close = foes(g, u).filter(e => e.alert && Math.abs(e.y - u.y) < 1.7).sort((a, b) => dist(a, u) - dist(b, u))[0], cd = close ? dist(close, u) : 99;
  let fix = p.state === 'down' ? p : null; if (fix && mates(g).filter(up).sort((a, b) => dist(a, p) - dist(b, p))[0] !== u) fix = null;
  if (!fix && u.type === 'patch' && O.k === 'follow') fix = mates(g).find(m => m.state === 'down' && dist(m, u) < 14 && cd > 6) || null;
  if (cd < 2.6 && (!fix || cd < 1.8)) { A.spot = O.k === 'move' ? A.spot : null; A.phase = null; if (close.act?.k === 'swing' && !u.act && u.block === 0 && rnd(g) < dt * 5) { u.block = 1; u.blockT = .3; A.blk = .6; } if (u.block) { u.a = Math.atan2(close.x - u.x, close.z - u.z); u.mv = 0; if ((A.blk -= dt) <= 0) u.block = 0; return; } brawl(g, u, close, dt, u.spd); return; }
  u.block = 0;
  if (fix) { u.cover = null; u.crouch = false; u.aiming = false; A.spot = null; if (dist(u, fix) > 1.5) goTo(g, u, fix.x, fix.z, u.spd * 1.3, dt, true); else { u.mv = 0; u.crouch = true; fix.fix = (fix.fix || 0) + dt / (u.type === 'patch' ? 1.4 : 2.2); fix.fixer = u; if (fix.fix >= 1) { rebuild(g, fix, .5); say(g, u, fix === p ? 'Click! Up you get, Sarge.' : 'Arms go in the arm holes. Done.'); } } return; }
  if (O.k === 'charge') { brawl(g, u, O.target, dt, u.spd * 1.35); return; }
  if (A.think <= 0 || !A.tgt || !up(A.tgt)) { A.think = .6; A.tgt = pickFoe(g, u, 34); }
  const t = O.k === 'fire' ? O.target : A.tgt;
  if (O.k === 'move') {
    A.fixed = true; if (!A.spot) { A.spot = O.spot; A.phase = 'go'; }
    if (!t) { if (goTo(g, u, O.spot.x, O.spot.z, u.spd * 1.25, dt, true)) { u.cover = O.spot.open ? null : O.spot; u.crouch = !!O.spot.low; } else { u.cover = null; u.crouch = false; } u.aiming = false; return; }
    gunner(g, u, t, dt, O.spot, 4, { calm: u.ammo < u.maxAmmo * .3 && dist(u, t) > 13 ? 3 : undefined }); return;
  }
  A.fixed = false;
  if (O.k === 'fire') { if (u.ammo <= 0) { say(g, u, 'I’m dry! Got any shots?', 12); u.order = { k: 'follow' }; return; } gunner(g, u, t, dt, u, 16, { calm: .25, burst: GUNS[u.gun].auto ? 9 : 2 }); return; }
  if (t && u.ammo > 0 && dist(p, t) < 26 && dist(u, p) < 13) { if (A.spot && dist(A.spot, p) > 11) { A.spot = null; } gunner(g, u, t, dt, p, 9, { calm: u.ammo < u.maxAmmo * .3 && dist(u, t) > 12 ? 3.5 : 1.4 }); return; }
  if (t && dist(p, t) < 9 && dist(u, p) < 13) { brawl(g, u, t, dt, u.spd); return; }
  u.cover = null; u.aiming = false; A.spot = null; A.phase = null; const [sx, sz] = [[-2.7, .6], [2.8, 1], [-4.6, -.6]][SQUAD.indexOf(u.type)], f = g.face ?? p.a, tx = p.x + Math.sin(f) * sz - Math.cos(f) * sx, tz = p.z + Math.cos(f) * sz + Math.sin(f) * sx, d = dist(u, p);
  const off = Math.hypot(tx - u.x, tz - u.z); A.moving = d > 6.5 || off > 3.2 || A.moving && off > .8; u.crouch = p.crouch && !A.moving; if (A.moving) goTo(g, u, tx, tz, u.spd * (d > 7 ? 1.55 : 1.1), dt, true); else { u.mv = 0; }
}

// ---- Hazards ----
function snap(g, t) { t.set = false; t.at = g.t; emit(g, 'trap', { x: t.x, z: t.z }); for (const u of g.units) if (up(u) && Math.hypot(u.x - t.x, u.z - t.z) < 1.7 && u.y < 1) hurt(g, u, u === g.player ? 55 : 95, { x: t.x - .1, z: t.z, kind: 'trap', knock: 10, heavy: true }); }
function hazards(g, dt) {
  for (const t of g.traps) if (t.set && g.units.some(u => up(u) && u.act?.k !== 'roll' && u.y < .6 && Math.hypot(u.x - t.x, u.z - t.z) < .95)) snap(g, t);
  for (const h of g.hazards) {
    h.t += dt;
    if (h.k === 'vacuum') {
      const s = h.s, [x, z] = h.path[h.i], d = Math.hypot(x - s.x, z - s.z), want = Math.atan2(x - s.x, z - s.z), off = angDiff(want, h.a);
      if (d < .6) { h.i = (h.i + 1) % h.path.length; } h.a += clamp(off, -1.1 * dt, 1.1 * dt); const v = Math.abs(off) > .3 ? 0 : 3.6; h.vx = Math.sin(h.a) * v; h.vz = Math.cos(h.a) * v; s.x += h.vx * dt; s.z += h.vz * dt;
      for (const u of g.units) { if (!up(u)) continue; u.bump = Math.max(0, (u.bump || 0) - dt); const n = nearest(s, u.x, u.z); if (n.d < R + .15 && u.y < 1 && v && n.nx * h.vx + n.nz * h.vz > 1 && !u.bump) { u.bump = 1.6; leaveCover(u); if (u.ai) u.ai.spot = null; hurt(g, u, u.side ? 40 : 18, { x: s.x, z: s.z, kind: 'bump', knock: 15, heavy: true }); emit(g, 'bump', { x: u.x, z: u.z }); } }
    } else if (h.k === 'sprinkler') {
      h.a = h.t * .75; for (const u of g.units) {
        if (!up(u)) continue; u.wet = Math.max(0, (u.wet || 0) - dt); const dx = u.x - h.x, dz = u.z - h.z, d = Math.hypot(dx, dz); if (u.wet || d > h.r || d < 1.5) continue;
        if ([0, Math.PI].some(k => Math.abs(angDiff(Math.atan2(dx, dz), h.a + k)) < 1 / d + .03) && clear(g.w, h, 1.2, u, u.y + bodyH(u) * .7)) { u.wet = 2.2; hurt(g, u, u.side ? 12 : 9, { x: h.x, z: h.z, kind: 'water', knock: 13, heavy: true }); emit(g, 'splash', { x: u.x, y: u.y + 1, z: u.z }); }
      }
    }
  }
}
function items(g) {
  const p = g.player, kit = g.kit;
  g.items = g.items.filter(i => {
    if (i.k === 'gun' || i.k === 'blade') return true;
    if (i.k === 'spent') { const u = g.units.find(u => u.side === 0 && up(u) && u.gun === i.gun && u.ammo < u.maxAmmo && Math.hypot(u.x - i.x, u.z - i.z) < 1.3 && Math.abs(u.y - i.y) < 1.4); if (u) { u.ammo++; if (u === p) emit(g, 'pick', { i, u }); return false; } return true; }
    if (!up(p) || Math.hypot(p.x - i.x, p.z - i.z) > 1.4 || Math.abs(p.y - i.y) > 1.5) return true;
    if (i.k === 'ammo') { if (g.units.every(u => u.side || u.ammo >= u.maxAmmo)) return true; for (const u of g.units) if (!u.side) u.ammo = Math.min(u.maxAmmo, u.ammo + Math.ceil(u.maxAmmo * (i.n || .6))); }
    else if (i.k === 'glue') { if (p.hp >= p.maxHp) return true; p.hp = Math.min(p.maxHp, p.hp + 45); }
    else if (i.k === 'bomb') { if (p.bombs >= 4 + (kit.fizz ? 2 : 0)) return true; p.bombs += 1; }
    else if (i.k === 'bits') g.stats.bits += i.b || 15;
    emit(g, 'pick', { i, u: p }); return false;
  });
}

export function step(g, dt, I = noInput()) {
  if (g.over) { g.t += dt; for (const u of g.units) if (up(u)) { u.mv = 0; physics(g, u, dt); } return; }
  g.t += dt; g.face = I.yaw; g.shake = Math.max(0, g.shake - dt * 2); if (!I.use) g.took = false; for (const m of g.units) m.fixer = null;
  for (const u of g.units) {
    if (u.state === 'dead') continue; u.supp = Math.max(0, u.supp - dt * .33); u.cd -= dt; u.hurtT += dt; u.stam = Math.min(1, u.stam + dt * .45); if ((u.comboT -= dt) <= 0) u.combo = 0;
    if (u.state === 'down') { u.downT += dt; physics(g, u, dt); if (u === g.player && (u.downT > 25 || !mates(g).some(up))) { g.over = { win: false }; emit(g, 'lose'); } continue; }
    if (u.side === 0 && u.hurtT > 6 && u.hp < u.maxHp * .5) u.hp = Math.min(u.maxHp * .5, u.hp + dt * 7);
    if (u.stun > 0) { u.stun -= dt; u.mv = 0; u.block = 0; physics(g, u, dt); continue; }
    if (u.act) {
      const A = u.act; A.t += dt;
      if (A.k === 'roll') { walk(g, u, A.dx, A.dz, 10.5, dt); }
      else if (A.k === 'leap') { if (!u.grounded) { u.x += A.dx * dt; u.z += A.dz * dt; } else { emit(g, 'slam', { x: u.x, z: u.z }); g.shake = 1; for (const o of foes(g, u)) if (dist(o, u) < 3.6 && o.y - u.y < 1) hurt(g, o, 28, { x: u.x, z: u.z, kind: 'blast', knock: 12, heavy: true }); u.act = null; u.ai.cdm = .9; } }
      else if (A.k === 'swing') { u.mv = 0; if (u.side && A.t < A.wind * .6 && u.ai.tgt) u.a += clamp(angDiff(Math.atan2(u.ai.tgt.x - u.x, u.ai.tgt.z - u.z), u.a), -4 * dt, 4 * dt); if (!A.hit && A.t >= A.wind) { A.hit = true; land(g, u); } if (u === g.player && I.swing && A.hit) A.next = true; }
      if (u.act && u.act.t >= u.act.dur) { const n = u.act.next; u.act = null; if (n) player(g, u, { ...I, swing: true, aim: false }, dt); }
      physics(g, u, dt); continue;
    }
    if (u === g.player) player(g, u, I, dt); else if (u.side === 0) mate(g, u, dt); else enemy(g, u, dt);
    physics(g, u, dt);
  }
  use(g, I, dt); separate(g); shots(g, dt); hazards(g, dt); items(g); g.units = g.units.filter(u => u.state !== 'dead'); objectives(g, dt);
}
