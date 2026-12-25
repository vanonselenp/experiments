// Real-time battle rules. No DOM. Facing a => (sin a, cos a). Side 0 is the company.
export const W = 60, H = 40, STEP = 1 / 20;
// att: damage/s. arm: share of damage stopped. vol: damage per volley.
const T = (name, kind, race, hp, att, arm, speed, charge, morale, cost, note, x = {}) => ({ name, kind, race, hp, att, arm, speed, charge, morale, cost, note, figs: { foot: 20, ride: 9, engine: 2, mage: 5, wagon: 1, boss: 1 }[kind], ...x });
export const TYPES = {
  knights: T('Toll Knights', 'ride', 'candle', 230, 13, .35, 9, 42, 100, 220, 'Candle-lances and old debts'),
  wickmen: T('Wickmen', 'foot', 'candle', 220, 10, .25, 5, 8, 80, 90, 'Burning spears that stop a charge', { brace: true }),
  archers: T('Glass Archers', 'foot', 'candle', 150, 5, .05, 5.2, 4, 65, 110, 'Arrows that shatter inside armour', { range: 31, vol: 17, reload: 3.4 }),
  anvils: T('Anvil Sisters', 'foot', 'candle', 230, 15, .4, 4.2, 16, 95, 170, 'Smiths who never put the hammer down'),
  pitchers: T('Pitchfork Men', 'foot', 'straw', 190, 9, .08, 5.2, 12, 60, 60, 'Straw, twine and spite', { brace: true }),
  crowmen: T('Crow Callers', 'foot', 'straw', 140, 5, 0, 5.2, 4, 55, 90, 'Send flocks to peck', { range: 30, vol: 14, reload: 3.2 }),
  hares: T('Hare Riders', 'ride', 'straw', 165, 10, .1, 11, 34, 65, 140, 'Bound in, kick hard'),
  marrow: T('Marrow Throwers', 'engine', 'straw', 110, 3, 0, 3, 0, 60, 150, 'Prize vegetables, at speed', { range: 50, vol: 44, reload: 7, lob: true }),
  silkpikes: T('Silk Pikes', 'foot', 'moth', 190, 10, .12, 5.6, 6, 70, 85, 'Light, orderly, hard to charge', { brace: true }),
  lampers: T('Lampers', 'foot', 'moth', 145, 5, 0, 5.4, 4, 60, 115, 'Slings that throw fire', { range: 28, vol: 18, reload: 3.6 }),
  moths: T('Moth Riders', 'ride', 'moth', 180, 11, .1, 12, 32, 75, 180, 'Fly over wood and mire', { flies: true }),
  sherds: T('Sherd Host', 'foot', 'clay', 210, 11, .15, 5, 14, 85, 80, 'Rough clay, eager to charge'),
  glazed: T('Glazed Wardens', 'foot', 'clay', 250, 13, .5, 3.8, 8, 100, 190, 'Slow and very hard'),
  hounds: T('Cinder Hounds', 'ride', 'clay', 150, 12, 0, 12, 26, 65, 120, 'Fast and brittle'),
  lobber: T('Slag Lobbers', 'engine', 'clay', 120, 3, .1, 3, 0, 70, 180, 'Hurl molten slag', { range: 46, vol: 50, reload: 7.5, lob: true }),
  shellbacks: T('Shellbacks', 'foot', 'shell', 240, 9, .35, 4.2, 6, 90, 110, 'A wall of borrowed shells', { brace: true }),
  pincers: T('Great Pincers', 'foot', 'shell', 250, 15, .45, 3.8, 12, 90, 200, 'Slow, armoured, crushing'),
  skaters: T('Sand Skaters', 'ride', 'shell', 180, 11, .2, 10, 26, 75, 150, 'Long-legged outriders'),
  ringers: T('Handbell Ringers', 'foot', 'bell', 215, 10, .25, 5, 8, 100, 100, 'Drilled to the beat'),
  tollers: T('Tollers', 'foot', 'bell', 225, 16, .28, 4.5, 22, 95, 170, 'Two-handed bell hammers'),
  stags: T('Carillon Stags', 'ride', 'bell', 205, 12, .25, 9.5, 38, 90, 200, 'Antlers hung with chimes'),
  greatbell: T('Great Bell', 'engine', 'bell', 130, 3, .1, 3, 0, 90, 190, 'Its note cracks bone', { range: 44, vol: 44, reload: 7, lob: true }),
  reedguard: T('Reedguard', 'foot', 'marsh', 225, 11, .3, 5, 8, 85, 110, 'The Margrave\'s spears', { brace: true }),
  fowlers: T('Fowlers', 'foot', 'marsh', 155, 5, .05, 5.2, 4, 65, 120, 'Bird-hunters with long bows', { range: 34, vol: 18, reload: 3.4 }),
  lancers: T('Heron Lancers', 'ride', 'marsh', 200, 13, .25, 10, 44, 85, 210, 'Devastating on the charge'),
  hollow: T('Hollow Guard', 'foot', 'snuffed', 230, 13, .3, 4.6, 12, 130, 0, 'Men with the light put out of them'),
  snuffer: T('The Snuffer', 'boss', 'snuffed', 900, 34, .35, 4.4, 40, 400, 0, 'It eats flame'),
  wagon: T('Pay Wagon', 'wagon', 'candle', 320, 0, .2, 3.4, 0, 400, 0, 'Do not lose it'),
  windmage: T('Gale Reader', 'mage', 'candle', 90, 4, .05, 6, 0, 75, 200, 'Wind: speed a friend, scatter a foe', { el: 'wind', range: 27, vol: 11, reload: 2.8, spells: ['tailwind', 'gust'] }),
  earthmage: T('Stone Speaker', 'mage', 'candle', 110, 5, .2, 5, 0, 85, 200, 'Earth: harden a friend, break the ground', { el: 'earth', range: 25, vol: 11, reload: 2.8, spells: ['stoneskin', 'upheaval'] }),
  watermage: T('Tide Nurse', 'mage', 'candle', 95, 4, .05, 5.4, 0, 80, 200, 'Water: mend a friend, drown a road', { el: 'water', range: 25, vol: 11, reload: 2.8, spells: ['mend', 'flood'] }),
  firemage: T('Kindler', 'mage', 'candle', 85, 4, .05, 5.4, 0, 70, 200, 'Fire: light a friend\'s blades, burn a crowd', { el: 'fire', range: 27, vol: 13, reload: 2.8, spells: ['kindle', 'fireball'] }),
};
export const SPELLS = {
  tailwind: { name: 'Tailwind', el: 'wind', on: 'ally', cost: 30, dur: 12, text: 'A friend moves half again as fast and charges harder.' },
  gust: { name: 'Gust', el: 'wind', on: 'area', cost: 40, r: 9, dmg: 22, scare: 16, text: 'Throws enemies back and shakes them.' },
  stoneskin: { name: 'Stoneskin', el: 'earth', on: 'ally', cost: 30, dur: 14, text: 'A friend shrugs off much of the damage.' },
  upheaval: { name: 'Upheaval', el: 'earth', on: 'area', cost: 45, r: 8, dmg: 44, scare: 8, text: 'Hurts and slows enemies.' },
  mend: { name: 'Mend', el: 'water', on: 'ally', cost: 40, dur: 10, text: 'A friend recovers a quarter of its strength and its nerve.' },
  flood: { name: 'Flood', el: 'water', on: 'area', cost: 40, r: 10, dmg: 14, scare: 4, dur: 14, text: 'Turns ground to deep mud for a while.' },
  kindle: { name: 'Kindle', el: 'fire', on: 'ally', cost: 35, dur: 12, text: 'A friend hits half again as hard.' },
  fireball: { name: 'Fireball', el: 'fire', on: 'area', cost: 50, r: 7, dmg: 60, scare: 14, text: 'Burns a crowd.' },
};
export const WEAK = { straw: 'fire', moth: 'wind', clay: 'water', shell: 'earth', bell: 'earth', marsh: 'wind', snuffed: 'fire' };
export const PERKS = {
  shield: { name: 'Locked shields', for: ['foot'], text: 'A quarter less damage from the front.' },
  stride: { name: 'Long stride', for: ['foot', 'engine', 'mage'], text: 'Moves a quarter faster.' },
  grim: { name: 'Seen worse', for: ['foot', 'ride', 'engine', 'mage'], text: 'Nerve raised by 30.' },
  knives: { name: 'Dirty work', for: ['foot', 'ride'], text: 'Flank and rear attacks hit much harder.' },
  couch: { name: 'Couched lances', for: ['ride'], text: 'Charges strike half again as hard.' },
  thick: { name: 'Barding', for: ['ride'], text: 'Heavier armour.' },
  quick: { name: 'Quick hands', for: ['shoot', 'engine'], text: 'Reloads a quarter faster.' },
  eye: { name: 'Long eye', for: ['shoot', 'engine'], text: 'Shoots a fifth further.' },
  deep: { name: 'Deep wick', for: ['mage'], text: 'Spell power returns half again as fast.' },
  loud: { name: 'Loud voice', for: ['mage'], text: 'Spells are a third stronger.' },
};
export const perksFor = type => Object.keys(PERKS).filter(p => PERKS[p].for.includes(TYPES[type].kind) || (TYPES[type].kind === 'foot' && TYPES[type].range && PERKS[p].for.includes('shoot')));
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const dist = (a, b) => hyp(a.x - b.x, a.z - b.z);
export function rand(b) { b.rng = (b.rng + 0x6D2B79F5) | 0; let t = Math.imul(b.rng ^ (b.rng >>> 15), 1 | b.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

// spec: {type, x, z, side, lv, arm, wep, perks, hp (0..1), ai, name, lead, uid}
export function addUnit(b, s) {
  const t = TYPES[s.type], lv = s.lv || 1, p = s.perks || [], has = k => p.includes(k), k = 1 + (lv - 1) * .07;
  const u = { id: b.next++, side: s.side || 0, type: s.type, kind: t.kind, name: s.name || t.name, uid: s.uid, lead: !!s.lead, ai: s.ai || null, lv, perks: p,
    x: s.x, z: s.z, a: s.a ?? (s.side ? 0 : Math.PI), w: { foot: 6, ride: 6, engine: 4, mage: 2.6, wagon: 2.4, boss: 2.6 }[t.kind], d: t.kind === 'boss' ? 2.6 : 2,
    maxHp: t.hp * k, att: t.att * k * (1 + .12 * (s.wep || 0)), arm: t.arm + .07 * (s.arm || 0) + (has('thick') ? .12 : 0), speed: t.speed * .85 * (has('stride') ? 1.25 : 1),
    charge: t.charge * k * (has('couch') ? 1.5 : 1), maxMorale: t.morale + (lv - 1) * 6 + (has('grim') ? 30 : 0), range: (t.range || 0) * (has('eye') ? 1.2 : 1), vol: (t.vol || 0) * k * (1 + .12 * (s.wep || 0)),
    reload: (t.reload || 0) * (has('quick') ? .75 : 1), cd: 1 + rand(b) * 2, state: 'ready', order: null, hold: false, foe: null, contacts: [], run: 0, buff: {}, slow: 0, mana: t.spells ? 60 : 0, calm: 0, dealt: 0, think: rand(b), shaken: 0 };
  u.hp = u.maxHp * (s.hp ?? 1); u.morale = u.maxMorale; b.units.push(u); return u;
}
export function newBattle({ terrain = [], goal = { k: 'rout' }, waves = [], seed = 1 } = {}) {
  return { t: 0, rng: seed | 0, next: 1, terrain: terrain.map(([kind, x, z, r]) => ({ kind, x, z, r })), goal: { ...goal, held: 0 }, waves: waves.map(w => ({ ...w })), units: [], shots: [], zones: [], events: [], over: null };
}
export const active = (b, side) => b.units.filter(u => (u.state === 'ready' || u.state === 'rout') && (side === undefined || u.side === side));
export const ready = (b, side) => b.units.filter(u => u.state === 'ready' && (side === undefined || u.side === side));
export const byId = (b, id) => b.units.find(u => u.id === id);
export const inKind = (b, u, kind) => b.terrain.some(t => t.kind === kind && hyp(u.x - t.x, u.z - t.z) < t.r);
const extent = (u, dx, dz) => { const s = Math.sin(u.a), c = Math.cos(u.a); return hyp((dx * c - dz * s) * u.w, (dx * s + dz * c) * u.d); };
export function gap(u, v) { const d = dist(u, v) || .01, x = (v.x - u.x) / d, z = (v.z - u.z) / d; return d - extent(u, x, z) - extent(v, x, z); }
const bearing = (u, v) => Math.atan2(v.x - u.x, v.z - u.z);
// Where v stands relative to u's facing.
export const sideOf = (u, v) => { const d = Math.abs(angDiff(bearing(u, v), u.a)); return d < 1.05 ? 'front' : d > 2.3 ? 'rear' : 'flank'; };
const has = (u, p) => u.perks.includes(p), on = (b, u, k) => (u.buff[k] || 0) > b.t;

export function order(b, u, o) {
  if (u.state !== 'ready' || u.kind === 'wagon' || b.over) return false;
  if (o.k === 'move') { u.order = { k: 'move', x: clamp(o.x, 3 - W, W - 3), z: clamp(o.z, 3 - H, H - 3) }; u.hold = false; }
  if (o.k === 'attack') { u.order = { k: 'attack', id: o.id }; u.hold = false; }
  if (o.k === 'hold') { u.order = null; u.hold = true; }
  u.run = 0; return true;
}
export function hurt(b, u, amount, from, { pierce = 0, scare = 1 } = {}) {
  if (u.state === 'dead' || u.state === 'gone') return 0;
  const arm = clamp(u.arm + (on(b, u, 'stoneskin') ? .3 : 0), 0, .8) * (1 - pierce), n = Math.min(u.hp, amount * (1 - arm));
  u.hp -= n; u.calm = 0; u.morale -= n / u.maxHp * 95 * scare; if (from) from.dealt += n;
  if (u.hp <= .5) { u.hp = 0; u.state = 'dead'; b.events.push({ k: 'dead', id: u.id }); spread(b, u, 10); if (from) from.morale = Math.min(from.maxMorale, from.morale + 15); }
  return n;
}
function spread(b, u, n) { for (const o of ready(b, u.side)) if (dist(o, u) < 18) o.morale -= u.lead ? n * 2 : n; }
export const powerOf = u => (1 + (u.lv - 1) * .1) * (has(u, 'loud') ? 1.33 : 1);
export const CAST = 42;
export function cast(b, u, id, x, z) {
  const s = SPELLS[id];
  if (!s || u.state !== 'ready' || b.over || !TYPES[u.type].spells?.includes(id)) return 'Cannot cast';
  if (u.mana < s.cost) return 'Not enough power yet';
  if (hyp(x - u.x, z - u.z) > CAST) return 'Too far from the mage';
  const p = powerOf(u);
  if (s.on === 'ally') {
    const t = ready(b, u.side).filter(o => hyp(o.x - x, o.z - z) < 7).sort((m, n) => hyp(m.x - x, m.z - z) - hyp(n.x - x, n.z - z))[0]; if (!t) return 'Aim at a friend';
    t.buff[id] = b.t + s.dur * (id === 'mend' ? 1 : p); if (id === 'mend') { t.mendRate = t.maxHp * .025 * p; t.morale = Math.min(t.maxMorale, t.morale + 25); }
    x = t.x; z = t.z; u.dealt += 18;
  } else {
    for (const o of active(b, 1 - u.side)) if (hyp(o.x - x, o.z - z) < s.r + 2) {
      const weak = WEAK[TYPES[o.type].race] === s.el ? 1.6 : 1; hurt(b, o, s.dmg * p * weak, u, { pierce: .4 }); o.morale -= s.scare * weak;
      if (id === 'gust' && o.kind !== 'boss') { const d = dist(o, u) || 1; o.x += (o.x - u.x) / d * 9; o.z += (o.z - u.z) / d * 9; o.run = 0; }
      if (id === 'upheaval') o.slow = Math.max(o.slow, b.t + 6);
    }
    if (id === 'flood') b.zones.push({ x, z, r: s.r, side: u.side, until: b.t + s.dur * p });
  }
  u.mana -= s.cost; b.events.push({ k: 'spell', id, x, z, from: u.id }); return true;
}
function moveTo(b, u, x, z, dt, near = .4) {
  const d = hyp(x - u.x, z - u.z); if (d < near) return true;
  const dir = Math.atan2(x - u.x, z - u.z), off = angDiff(dir, u.a), rate = (u.kind === 'ride' ? 2.6 : 2.2) * dt; u.a += clamp(off, -rate, rate);
  let v = u.speed * (on(b, u, 'tailwind') ? 1.5 : 1) * (u.slow > b.t || b.zones.some(k => k.side !== u.side && hyp(u.x - k.x, u.z - k.z) < k.r + 1) ? .42 : 1);
  if (!TYPES[u.type].flies) { if (inKind(b, u, 'copse')) v *= u.kind === 'foot' || u.kind === 'mage' ? .75 : .5; if (inKind(b, u, 'mire') && TYPES[u.type].race !== 'marsh') v *= .5; }
  if (u.contacts.length) v *= .6; v *= Math.max(.15, Math.cos(off)); const s = Math.min(d, v * dt);
  u.x += Math.sin(dir) * s; u.z += Math.cos(dir) * s; u.run += s; u.moved = true; return d - s < near;
}
const face = (u, v, dt) => { const o = angDiff(bearing(u, v), u.a); u.a += clamp(o, -2 * dt, 2 * dt); return Math.abs(o) < .5; };
function strike(b, u, v, dt) {
  const from = sideOf(v, u), hill = inKind(b, u, 'hill') && !inKind(b, v, 'hill') ? 1.15 : 1, dirty = has(u, 'knives') && from !== 'front' ? 1.4 : 1;
  const m = { front: 1, flank: 1.35, rear: 1.7 }[from] * hill * dirty * (on(b, u, 'kindle') ? 1.5 : 1) * (v.state === 'rout' ? 1.6 : 1) * (from === 'front' && has(v, 'shield') ? .75 : 1);
  hurt(b, v, u.att * (.35 + .65 * u.hp / u.maxHp) * m * .5 * (.8 + rand(b) * .4) * dt, u); if (from !== 'front') v.morale -= (from === 'rear' ? 4.5 : 2.5) * dt;
}
function crash(b, u, v) {
  const t = TYPES[v.type], front = sideOf(v, u) === 'front', braced = t.brace && front && u.kind === 'ride' && !v.moved;
  const n = u.charge * (.4 + .6 * u.hp / u.maxHp) * Math.min(1, u.run / 14) * (on(b, u, 'tailwind') ? 1.4 : 1) * (front ? 1 : 1.5);
  hurt(b, v, n * (braced ? .3 : 1), u, { pierce: .3 }); v.morale -= braced ? 2 : 6 + n * .15; if (braced) hurt(b, u, n * .6, v);
  b.events.push({ k: 'charge', from: u.id, to: v.id, braced });
}
function shoot(b, u, v) {
  const d = dist(u, v), t = TYPES[u.type]; u.cd = u.reload * (.9 + rand(b) * .2);
  b.shots.push({ at: b.t + d / (t.lob ? 24 : 38), from: u.id, to: v.id, x: v.x, z: v.z, lob: !!t.lob, dmg: u.vol * .75 * (.35 + .65 * u.hp / u.maxHp) });
  b.events.push({ k: 'volley', from: u.id, to: v.id, x: v.x, z: v.z, lob: !!t.lob, time: d / (t.lob ? 24 : 38) });
}
const inMelee = u => u.contacts.length > 0;
const nearest = (list, u) => { let best = null, d = 1e9; for (const o of list) { const k = dist(o, u); if (k < d) { d = k; best = o; } } return best; };

function think(b, u) {
  const foes = active(b, 1 - u.side).filter(f => f.state === 'ready'), t = TYPES[u.type]; if (!foes.length) return;
  const near = nearest(foes, u), gapTo = dist(near, u);
  if (u.ai === 'guard') { if (gapTo < 27 || u.hp < u.maxHp * .98) { u.ai = 'advance'; for (const o of ready(b, u.side)) if (o.ai === 'guard' && dist(o, u) < 24) o.ai = 'advance'; } else return; }
  if (t.spells) {
    const [help, harm] = t.spells, crowd = foes.filter(f => dist(f, u) < 36).map(f => [foes.filter(o => dist(o, f) < SPELLS[harm].r + 1).length + (WEAK[TYPES[f.type].race] === t.el ? .7 : 0), f]).sort((p, q) => q[0] - p[0])[0];
    const pal = ready(b, u.side).filter(o => inMelee(o) && o.kind !== 'mage' && dist(o, u) < 38 && !on(b, o, help) && (help !== 'mend' || o.hp < o.maxHp * .75)).sort((p, q) => q.att - p.att)[0];
    if (crowd && u.mana >= SPELLS[harm].cost && (crowd[0] >= 1.7 || u.mana > 85)) cast(b, u, harm, crowd[1].x, crowd[1].z); else if (pal && u.mana >= SPELLS[help].cost + 5) cast(b, u, help, pal.x, pal.z);
  }
  if (inMelee(u) && !u.range) { if (u.order?.k !== 'attack' || !u.contacts.includes(u.order.id)) u.order = { k: 'attack', id: u.contacts[0] }; return; }
  if (u.range) { if (gapTo < 11 && u.kind === 'mage') { u.order = { k: 'move', x: clamp(u.x * 2 - near.x, 3 - W, W - 3), z: clamp(u.z + (u.side ? -9 : 9), 3 - H, H - 3) }; return; } if (u.ai !== 'post') u.order = { k: 'attack', id: near.id }; return; }
  // March on the ground being defended if nothing is closer.
  if (b.goal.k === 'hold' && u.side === 1 && gapTo > 20) { u.order = { k: 'move', x: b.goal.x + (u.id % 3 - 1) * 8, z: b.goal.z }; return; }
  const score = f => dist(f, u) - (u.kind === 'ride' ? (f.range && !inMelee(f) ? 18 : 0) + (inMelee(f) ? 6 : 0) - (TYPES[f.type].brace && sideOf(f, u) === 'front' ? 12 : 0) : 0) + ready(b, u.side).filter(o => o !== u && o.order?.id === f.id).length * 5 - (f.kind === 'wagon' ? 8 : 0);
  const pick = foes.map(f => [score(f), f]).sort((p, q) => p[0] - q[0])[0][1]; if (u.order?.id !== pick.id) { u.order = { k: 'attack', id: pick.id }; u.run = 0; }
}

export function step(b, dt = STEP) {
  if (b.over) return; b.t += dt;
  for (const w of b.waves) if (!w.done && b.t >= w.t) { w.done = true; for (const s of w.units) addUnit(b, { side: 1, ai: 'advance', ...s }); b.events.push({ k: 'wave', text: w.text }); }
  b.zones = b.zones.filter(z => z.until > b.t);
  b.shots = b.shots.filter(s => {
    if (s.at > b.t) return true; const from = byId(b, s.from), v = byId(b, s.to);
    if (s.lob) { let hit = 0; for (const o of active(b, 1 - from.side)) if (hyp(o.x - s.x, o.z - s.z) < 5.5) { hurt(b, o, s.dmg, from, { pierce: .3, scare: 1.5 }); hit++; } b.events.push({ k: 'burst', x: s.x, z: s.z, hit }); }
    else if (v && (v.state === 'ready' || v.state === 'rout')) hurt(b, v, s.dmg * (inKind(b, v, 'copse') ? .6 : 1) * (TYPES[v.type].race === 'straw' ? .8 : 1), from, { pierce: TYPES[from.type].race === 'candle' ? .35 : 0 });
    return false;
  });
  const all = active(b);
  for (const u of all) {
    const old = u.contacts; u.contacts = all.filter(v => v.side !== u.side && v.state !== 'gone' && gap(u, v) < 1).map(v => v.id); u.was = old;
  }
  for (const u of all) {
    if (u.state === 'dead') continue; const was = u.was; u.moved = false; u.calm += dt; u.cd -= dt;
    if (u.mana !== undefined && TYPES[u.type].spells) u.mana = Math.min(100, u.mana + 2.6 * (has(u, 'deep') ? 1.5 : 1) * dt);
    if (on(b, u, 'mend')) u.hp = Math.min(u.maxHp, u.hp + u.mendRate * dt);
    if (u.state === 'rout') {
      const foe = nearest(ready(b, 1 - u.side), u), scare = foe && dist(foe, u) < 13; u.contacts = []; const out = u.side ? -1 : 1;
      moveTo(b, u, u.x + (foe ? Math.sign(u.x - foe.x) * 4 : 0), u.z + out * 20, dt * 1.2);
      if (!scare) u.morale += 6 * dt;
      if (Math.abs(u.x) > W + 1 || Math.abs(u.z) > H + 1) { u.state = 'gone'; b.events.push({ k: 'gone', id: u.id }); }
      else if (u.morale > 40 && u.hp > u.maxHp * .22) { u.state = 'ready'; u.order = null; u.hold = false; b.events.push({ k: 'rally', id: u.id }); }
      continue;
    }
    if (u.calm > 3 && !inMelee(u)) u.morale = Math.min(u.maxMorale, u.morale + 5 * dt);
    if (inMelee(u) && ready(b, u.side).some(o => o.lead && o !== u && dist(o, u) < 18)) u.morale = Math.min(u.maxMorale, u.morale + 1.5 * dt);
    if (u.ai === 'wagon') { const g = b.goal; if (!inMelee(u)) moveTo(b, u, g.x, g.z, dt); if (u.morale < 50) u.morale = 50; continue; }
    if (u.ai && (u.think -= dt) <= 0) { u.think = .7 + rand(b) * .5; think(b, u); }
    if (u.state !== 'ready') continue;
    for (const id of u.contacts) if (!was.includes(id) && u.run > 6 && u.order?.k === 'attack' && u.charge) { crash(b, u, byId(b, id)); u.run = 0; break; }
    if (u.state !== 'ready') continue;
    const o = u.order, tgt = o?.k === 'attack' ? byId(b, o.id) : null;
    if (o?.k === 'attack' && (!tgt || tgt.state === 'dead' || tgt.state === 'gone' || (tgt.state === 'rout' && u.side === 0 && dist(tgt, u) > 16))) { u.order = null; u.run = 0; }
    const foe = tgt && u.contacts.includes(tgt.id) ? tgt : u.contacts.map(id => byId(b, id)).sort((p, q) => Math.abs(angDiff(bearing(u, p), u.a)) - Math.abs(angDiff(bearing(u, q), u.a)))[0];
    if (u.order?.k === 'move') { if (moveTo(b, u, o.x, o.z, dt)) { u.order = null; u.run = 0; const f = nearest(ready(b, 1 - u.side), u); if (f) u.turn = bearing(u, f); } }
    else if (foe && (foe === tgt || !tgt || u.contacts.length)) { u.run = 0; if (face(u, foe, dt) || Math.abs(angDiff(bearing(u, foe), u.a)) < 1.1) strike(b, u, foe, dt); }
    else if (tgt && u.order) {
      if (u.range && dist(u, tgt) <= u.range && tgt.state === 'ready') { if (face(u, tgt, dt) && u.cd <= 0 && (u.kind !== 'engine' || dist(u, tgt) > 10)) shoot(b, u, tgt); }
      else moveTo(b, u, tgt.x, tgt.z, dt, 1);
    } else {
      const f = nearest(ready(b, 1 - u.side), u);
      if (f && u.range && dist(f, u) <= u.range) { if (face(u, f, dt) && u.cd <= 0) shoot(b, u, f); }
      else if (f && !u.range && !u.hold && u.kind !== 'mage' && gap(u, f) < 7) u.order = { k: 'attack', id: f.id };
      else if (f && dist(f, u) < 30) face(u, f, dt * .5);
    }
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const u = all[i], v = all[j]; if (u.state !== 'ready' || v.state !== 'ready') continue;
    const g = gap(u, v), lim = u.side === v.side ? 0 : -.2; if (g >= lim) continue;
    const d = dist(u, v) || .1, x = (v.x - u.x) / d || .1, z = (v.z - u.z) / d, push = Math.min(lim - g, 4 * dt), hv = k => k.kind === 'boss' || k.kind === 'wagon' ? .1 : k.moved ? 1 : .5, s = hv(u) + hv(v);
    u.x -= x * push * hv(u) / s; u.z -= z * push * hv(u) / s; v.x += x * push * hv(v) / s; v.z += z * push * hv(v) / s;
  }
  for (const u of all) {
    if (u.state === 'ready') { u.x = clamp(u.x, -W + 2, W - 2); u.z = clamp(u.z, -H + 2, H - 2); }
    if (u.state === 'ready' && u.morale <= 0 && u.kind !== 'wagon' && u.kind !== 'boss') { u.state = 'rout'; u.order = null; u.morale = 0; u.contacts = []; b.events.push({ k: 'rout', id: u.id }); spread(b, u, 7); }
  }
  judge(b, dt);
}
function judge(b, dt) {
  const g = b.goal, mine = active(b, 0).filter(u => u.kind !== 'wagon' && !u.guest), foes = active(b, 1), lead = b.units.find(u => u.lead && u.side === 0), end = (win, why) => { b.over = { win, why }; };
  if (lead && lead.state === 'dead') return end(false, 'The captain has fallen.');
  if (!mine.length) return end(false, 'The company has fled the field.');
  if (g.k === 'escort') { const w = b.units.find(u => u.kind === 'wagon'); if (w.hp <= 0) return end(false, 'The wagon is lost.'); if (hyp(w.x - g.x, w.z - g.z) < 3) return end(true, 'The wagon is through.'); }
  if (g.k === 'slay' && b.units.some(u => u.side === 1 && u.kind === 'boss' && u.state === 'dead')) return end(true, 'It is out.');
  if (g.k === 'hold') {
    const on = l => l.some(u => u.state === 'ready' && hyp(u.x - g.x, u.z - g.z) < g.r);
    g.held = on(foes) && !on(active(b, 0)) ? g.held + dt : Math.max(0, g.held - dt); if (g.held > 15) return end(false, 'The ground was taken.');
    if (b.t >= g.time) return end(true, 'You held.');
  }
  if (g.k !== 'slay' && !foes.length && b.waves.every(w => w.done)) end(true, 'The field is yours.');
  if (b.t > 900) end(false, 'The candle burned out.');
}
