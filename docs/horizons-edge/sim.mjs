// Rules for Horizon's Edge. No DOM, no rendering: state in, events out.
import { FACTIONS, UNITS, CARDS, BUILDINGS, DECK, BASICS, CORE_MAX } from './data.mjs';

// ---- hex grid -------------------------------------------------------------
export const R = 8;
export const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const CELLS = [];
const IDX = new Map();
const hexd = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (hexd(q, r) <= R) { IDX.set(q * 100 + r, CELLS.length); CELLS.push({ i: CELLS.length, q, r, d: hexd(q, r) }); }
export const at = (q, r) => { const i = hexd(q, r) <= R ? IDX.get(q * 100 + r) : undefined; return i === undefined ? -1 : i; };
export const NB = CELLS.map(c => DIRS.map(([q, r]) => at(c.q + q, c.r + r)));
const DM = CELLS.map(a => Uint8Array.from(CELLS, b => hexd(a.q - b.q, a.r - b.r)));
export const dist = (a, b) => DM[a][b];
const nbs = i => NB[i].filter(j => j >= 0);
const within = (i, n) => CELLS.filter(c => DM[i][c.i] <= n).map(c => c.i);

// ---- randomness -----------------------------------------------------------
// In s.avg mode (used by the computer players) dice return their average.
function rnd(s) {
  if (s.avg) return 0.5;
  s.seed = (s.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];
function shuffle(s, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

let ev = [];
const say = (t, o) => { ev.push({ t, ...o }); };

export function clone(s) {
  return { ...s, tiles: s.tiles.map(t => t && (t.b ? { ...t, b: { ...t.b } } : { ...t })), cores: s.cores.map(c => ({ ...c })), units: s.units.map(u => ({ ...u })),
    players: s.players.map(p => ({ ...p, en: { ...p.en }, hand: p.hand.slice(), deck: p.deck.slice(), disc: p.disc.slice() })), bag: s.bag.slice(), tox: s.tox.map(t => ({ ...t })), act: s.act && { ...s.act } };
}

// ---- queries --------------------------------------------------------------
export const unitAt = (s, i) => s.units.find(u => u.i === i);
export const unitById = (s, id) => s.units.find(u => u.id === id);
export const coreAt = (s, i) => s.cores.find(c => c.i === i);
export const def = u => UNITS[u.k];
export const coresOf = (s, p) => s.cores.filter(c => c.o === p);
const solid = (s, i) => (s.tiles[i] && s.tiles[i].b) || coreAt(s, i);
const freeLand = (s, i) => s.tiles[i] && !solid(s, i) && !unitAt(s, i);
/** Cores needed to claim the sky. */
export const claimNeed = s => s.players.length > 2 ? 6 : 7;
const SIEGE = 2; // extra dice units roll at a core
const holds = (s, p) => s.players[p].alive && coresOf(s, p).length >= claimNeed(s);

/** What stands on a hex: unit first, then building, then core. */
export function thing(s, i) {
  const u = unitAt(s, i); if (u) return { t: 'u', o: u.p, hp: u.hp, max: u.max, def: def(u).def, u, name: def(u).name };
  const t = s.tiles[i];
  if (t && t.b) return { t: 'b', o: t.o, hp: t.b.hp, max: BUILDINGS[t.b.k].hp, def: 0, name: BUILDINGS[t.b.k].name };
  const c = coreAt(s, i); if (c && c.o >= 0) return { t: 'c', o: c.o, hp: c.hp, max: c.max, def: 0, c, name: c.great ? 'Great core' : 'Core' };
  return null;
}
const foe = (s, p, i) => { const x = thing(s, i); return x && x.o !== p && x.o >= 0 ? x : null; };

/** Dice a unit rolls at a hex, including the Nezumi pack bonus. */
export function dicePool(s, u, to) {
  const n = u.atk + (thing(s, to)?.t === 'c' ? SIEGE : 0);
  if (s.players[u.p].f !== 'nez') return n;
  return n + Math.min(2, s.units.filter(o => o !== u && o.p === u.p && dist(o.i, to) === 1).length);
}

/** Number a die must reach to hit. */
export function need(s, from, to) {
  const x = thing(s, to); if (!x) return 4;
  const a = from >= 0 && s.tiles[from], b = s.tiles[to];
  let n = 4 + x.def;
  if (x.t === 'u' && b && b.cov && !def(x.u).fly) n++;
  if (a && b && a.h > b.h) n--;
  return Math.max(2, Math.min(6, n));
}

/** Hexes a unit can move to: Map(index -> {c: cost, prev}). */
export function reach(s, u) {
  const d = def(u), out = new Map([[u.i, { c: 0, prev: -1 }]]), open = [u.i];
  while (open.length) {
    let b = 0; for (let k = 1; k < open.length; k++) if (out.get(open[k]).c < out.get(open[b]).c) b = k;
    const i = open.splice(b, 1)[0], c = out.get(i).c;
    for (const j of nbs(i)) {
      const t = s.tiles[j];
      if (!d.fly) { if (!t || solid(s, j)) continue; const o = unitAt(s, j); if (o && o.p !== u.p) continue; }
      const n = c + (d.fly ? 1 : 1 + (s.tiles[i] && t.h > s.tiles[i].h ? 1 : 0));
      if (n > d.mv || (out.has(j) && out.get(j).c <= n)) continue;
      out.set(j, { c: n, prev: i }); open.push(j);
    }
  }
  for (const j of [...out.keys()]) if (j === u.i || unitAt(s, j) || solid(s, j)) out.get(j).no = true;
  return out;
}
export function pathTo(map, to) { const p = []; for (let i = to; i >= 0; i = map.get(i).prev) p.unshift(i); return p; }
export const canStand = (map, i) => map.has(i) && !map.get(i).no;

export function strikes(s, u, from = u.i) {
  const n = def(u).rng, out = [];
  for (const o of s.units) if (o.p !== u.p && dist(from, o.i) <= n) out.push(o.i);
  for (const c of s.cores) if (c.o >= 0 && c.o !== u.p && dist(from, c.i) <= n && !unitAt(s, c.i)) out.push(c.i);
  for (const c of CELLS) { const t = s.tiles[c.i]; if (t && t.b && t.o !== u.p && t.o >= 0 && dist(from, c.i) <= n && !out.includes(c.i)) out.push(c.i); }
  return out;
}

/** Legal targets of a unit's power, or [null] when it needs none. */
export function abilTargets(s, u) {
  const a = def(u).ab; if (!a) return [];
  const near = n => within(u.i, n).filter(i => i !== u.i);
  switch (a.tg) {
    case 'strike': return strikes(s, u);
    case 'range4': return near(4).filter(i => foe(s, u.p, i));
    case 'bridge': return near(1).filter(i => s.tiles[i] && s.tiles[i].br);
    case 'blink': return s.act && s.act.moved ? [] : near(4).filter(i => freeLand(s, i));
    case 'swap': return near(3).filter(i => unitAt(s, i));
    case 'heal': return within(u.i, 3).filter(i => { const o = unitAt(s, i); return o && o.p === u.p && (o.hp < o.max || o.shock); });
    case 'pull': return near(4).filter(i => { const o = unitAt(s, i); return o && o.p !== u.p; });
    case 'self':
      if (a.id === 'grow') return u.grown >= 3 ? [] : [null];
      if (a.id === 'litter') return nbs(u.i).some(i => freeLand(s, i)) && s.units.filter(o => o.p === u.p).length < 10 ? [null] : [];
      if (a.id === 'drum') return s.units.some(o => o.p === u.p && o !== u && dist(o.i, u.i) === 1 && (!o.ready || o.shock)) ? [null] : [];
      if (a.id === 'storm') return s.units.some(o => o !== u && dist(o.i, u.i) <= 2) ? [null] : [];
      return [null];
  }
  return [];
}

const touches = (s, p, i) => nbs(i).some(j => s.tiles[j] && s.tiles[j].o === p);
export function landCells(s, p, to, rot = 0, size = 4) {
  const c = CELLS[to], a = DIRS[rot % 6], b = DIRS[(rot + 1) % 6];
  return [to, at(c.q + a[0], c.r + a[1]), at(c.q + b[0], c.r + b[1]), at(c.q + a[0] + b[0], c.r + a[1] + b[1])].slice(0, size).filter(i => i >= 0 && !s.tiles[i]);
}
/** Void hexes a skyway to `to` would fill, or null. */
export function wayCells(s, p, to, size = 4) { const m = wayMap(s, p, size); return m.has(to) ? wayPath(m, to) : null; }
const wayPath = (m, to) => { const out = []; for (let i = to; i >= 0; i = m.get(i).prev) out.unshift(i); return out; };
function wayMap(s, p, size = 4) {
  const m = new Map(); let front = [];
  for (const c of CELLS) if (!s.tiles[c.i] && touches(s, p, c.i)) { m.set(c.i, { n: 1, prev: -1 }); front.push(c.i); }
  for (let n = 2; n <= size; n++) { const next = []; for (const i of front) for (const j of nbs(i)) if (!s.tiles[j] && !m.has(j)) { m.set(j, { n, prev: i }); next.push(j); } front = next; }
  return m;
}
export const anchorCells = (s, i) => [i, ...nbs(i)].filter(j => !s.tiles[j]);

/** Legal targets of a card, or [null] when it needs none. */
export function targets(s, p, key) {
  const c = CARDS[key], mine = s.units.filter(u => u.p === p), land = CELLS.filter(x => s.tiles[x.i]).map(x => x.i);
  const nearMine = (n, cores) => i => mine.some(u => dist(u.i, i) <= n) || (cores && s.cores.some(k => k.o === p && dist(k.i, i) <= n));
  switch (c.tg) {
    case null: return [null];
    case 'land': return CELLS.filter(x => !s.tiles[x.i] && touches(s, p, x.i)).map(x => x.i);
    case 'way': return [...wayMap(s, p).keys()];
    case 'anchor': return CELLS.filter(x => {
      const t = s.tiles[x.i]; if ((t && (t.o !== p || t.b)) || unitAt(s, x.i) || s.cores.some(k => dist(k.i, x.i) < 3)) return false;
      return [x.i, ...nbs(x.i)].some(j => (s.tiles[j] && s.tiles[j].o === p) || touches(s, p, j));
    }).map(x => x.i);
    case 'build': return land.filter(i => s.tiles[i].o === p && !s.tiles[i].br && freeLand(s, i));
    case 'summon': return mine.length >= 10 ? [] : land.filter(i => s.tiles[i].o === p && !s.tiles[i].br && freeLand(s, i) && s.cores.some(k => k.o === p && dist(k.i, i) <= deployRange(k)));
    case 'meteor': return land.filter(i => !coreAt(s, i)).filter(nearMine(5, true));
    case 'ray': return CELLS.map(x => x.i).filter(i => foe(s, p, i)).filter(nearMine(4));
    case 'own': return mine.filter(u => c === CARDS.dishonour ? true : nbs(u.i).some(j => { const o = unitAt(s, j); return o && o.p !== p; })).map(u => u.i);
    case 'shadow': return mine.length >= 10 ? [] : land.filter(i => freeLand(s, i) && nbs(i).some(j => foe(s, p, j)));
    case 'enemy': return s.units.filter(u => u.p !== p).map(u => u.i);
    case 'tangle': return land.filter(nearMine(4)).filter(i => [i, ...nbs(i)].some(j => { const o = unitAt(s, j); return o && o.p !== p; }));
  }
  return [];
}

/** Legal targets of an always-available build. */
export function basicTargets(s, p, b) {
  if (b === 'bridge') return [...wayMap(s, p, BASICS.bridge.max).keys()];
  if (b === 'land') return targets(s, p, 'landrise');
  return coresOf(s, p).filter(c => (c.lv || 1) < CORE_MAX).map(c => c.i);
}
/** The hexes a permanent card would fill, and what it costs. */
export const basicCells = (s, p, a) => a.b === 'bridge' ? wayCells(s, p, a.to, BASICS.bridge.max) || [] : a.b === 'land' ? landCells(s, p, a.to, a.rot || 0, a.size || 2) : [];
export const basicCost = (s, p, a) => a.b === 'up' ? BASICS.up.cost : a.to == null ? 1 : basicCells(s, p, a).length;
/** New ground matches the land it grows from. */
export function groundFor(s, p, to) { const j = nbs(to).find(j => s.tiles[j] && s.tiles[j].o === p && !s.tiles[j].br); return j === undefined ? FACTIONS[s.players[p].f].en[0] : s.tiles[j].t; }
export const deployRange = c => 1 + (c.lv || 1);

export const total = p => p.en.E + p.en.V + p.en.B + p.en.F;
export const burnValue = c => c.cmd ? 0 : CARDS[c.k].burn || 1;
export const surges = (p, key) => { const g = CARDS[key].surge; return !!g && p.en[g[0]] >= g[1]; };

// ---- changes --------------------------------------------------------------
function pay(p, cost, surge, own) {
  let hot = false;
  if (surge && p.en[surge[0]] >= surge[1]) { p.en[surge[0]] -= surge[1]; cost -= surge[1]; hot = true; }
  while (cost > 0) { // off-faction energy goes first, then whichever pool is deepest
    const k = Object.keys(p.en).filter(e => p.en[e] > 0).sort((a, b) => own.includes(a) - own.includes(b) || p.en[b] - p.en[a])[0];
    p.en[k]--; cost--;
  }
  return hot;
}
function draw(s, p, n) {
  while (n-- > 0) { if (!p.deck.length) { if (!p.disc.length) return; p.deck = shuffle(s, p.disc); p.disc = []; } p.hand.push(p.deck.pop()); }
}
function spawn(s, p, k, i, ready = false) {
  const d = UNITS[k], u = { id: s.nid++, k, p, i, hp: d.hp, max: d.hp, atk: d.atk, ready, shock: false, grown: 0 };
  if (s.cores.some(c => c.o === p && c.lv === CORE_MAX && dist(c.i, i) <= deployRange(c)) && k !== 'assassin') { u.rank = 1; u.atk++; u.max++; u.hp++; }
  s.units.push(u); say('summon', { u: { ...u } }); return u;
}
function kill(s, u, fall) {
  s.units = s.units.filter(o => o !== u);
  say('die', { id: u.id, i: u.i, fall: !!fall, k: u.k, p: u.p });
  const p = s.players[u.p]; if (s.cur !== u.p && s.cur >= 0 && s.players[s.cur]) s.players[s.cur].kills++;
  if (p.f === 'cho' && p.alive) p.en.F = Math.min(9, p.en.F + 1);
  if (def(u).cmd && p.alive) p.hand.push({ id: s.nid++, k: u.k, e: FACTIONS[p.f].en[0], cmd: 1 });
}
function shock(s, u, on = true) { if (u.shock !== on) { u.shock = on; say('shock', { id: u.id, on }); } }
function heal(s, u, n) { const h = Math.min(u.max, u.hp + n); if (h !== u.hp) { u.hp = h; say('heal', { id: u.id, hp: h }); } }
/** Unit over nothing and unable to fly: gone. */
function footing(s, u) { if (!s.tiles[u.i] && !def(u).fly && s.units.includes(u)) kill(s, u, true); }
function drop(s, cells) {
  cells = cells.filter(i => s.tiles[i]); if (!cells.length) return;
  for (const i of cells) s.tiles[i] = null;
  say('drop', { cells });
  for (const u of s.units.slice()) if (cells.includes(u.i)) footing(s, u);
}
/** Deal damage to whatever is on hex i. Returns true if it was destroyed. */
function hit(s, i, n, by) {
  const x = thing(s, i); if (!x || n <= 0) return false;
  const floor = s.avg ? 0.3 : 0;
  if (x.t === 'u') { x.u.hp -= n; say('hurt', { w: 'u', id: x.u.id, i, n, hp: Math.max(0, x.u.hp) }); if (x.u.hp <= floor) { kill(s, x.u); return true; } }
  if (x.t === 'b') { const b = s.tiles[i].b; b.hp -= n; say('hurt', { w: 'b', i, n, hp: Math.max(0, b.hp) }); if (b.hp <= floor) { s.tiles[i].b = null; say('raze', { i }); return true; } }
  if (x.t === 'c') {
    x.c.hp -= n; x.c.hit = s.round; say('hurt', { w: 'c', i, n, hp: Math.max(0, x.c.hp) });
    if (x.c.hp <= floor && by >= 0 && by !== x.c.o) { capture(s, x.c, by); return true; }
    if (x.c.hp <= 0) x.c.hp = 1;
  }
  return false;
}
function capture(s, c, p) {
  const from = c.o; c.o = p; if (c.lv > 1) { c.lv--; c.max -= 3; } c.hp = from < 0 ? c.max : Math.ceil(c.max / 2);
  const cells = []; for (const x of CELLS) { const t = s.tiles[x.i]; if (t && t.core === c.id) { t.o = p; cells.push(x.i); } }
  s.players[p].caps++;
  say('capture', { id: c.id, i: c.i, p, from, cells, hp: c.hp, c: { ...c } });
  if (from >= 0 && !coresOf(s, from).length) out(s, from);
  checkClaim(s);
}
function out(s, p) {
  const P = s.players[p]; if (!P.alive) return;
  P.alive = false; s.bag = s.bag.filter(x => x !== p);
  s.units = s.units.filter(u => u.p !== p);
  for (const t of s.tiles) if (t && t.o === p) t.o = -1;
  say('out', { p });
  const left = s.players.filter(x => x.alive);
  if (left.length === 1) win(s, left[0].id, 'cores');
}
function win(s, p, how) { if (s.win < 0) { s.win = p; s.how = how; say('win', { p, how }); } }
/** A claim breaks the moment its owner drops below the line. */
function checkClaim(s) { if (s.claim >= 0 && !holds(s, s.claim)) { const p = s.claim; s.claim = -1; say('claim', { p: -1, was: p }); } }
/** The only commander with units beside a grey core, or -1. That core wakes for them when the round ends. */
export function suitor(s, c) { let p = -1; for (const u of s.units) if (dist(u.i, c.i) === 1) { if (p >= 0 && p !== u.p) return -1; p = u.p; } return p; }

function roll(s, n, req) {
  if (s.avg) return { hits: n * (7 - req) / 6, dice: [] };
  const dice = Array.from({ length: n }, () => 1 + Math.floor(rnd(s) * 6));
  return { hits: dice.filter(d => d >= req).length, dice };
}
/** Roll n dice from hex `from` at hex `to`. */
function attack(s, by, from, to, n, kind = 'strike', o = {}) {
  const x = thing(s, to); if (!x) return false;
  const req = need(s, from, to), r = roll(s, n, req), dmg = r.hits * (o.mul ?? 1);
  say('strike', { from, to, need: req, dice: r.dice, hits: dmg, kind, id: o.id, mul: o.mul });
  const won = hit(s, to, dmg, by), u = o.id && unitById(s, o.id);
  // Finishing something off makes a veteran, up to twice.
  if (won && u && (u.rank || 0) < 2) { u.rank = (u.rank || 0) + 1; u.atk++; u.max++; u.hp = u.max; say('rank', { id: u.id, rank: u.rank, hp: u.hp, max: u.max }); }
  return won;
}
const nearestCore = (s, p, i) => coresOf(s, p).reduce((a, c) => !a || dist(c.i, i) < dist(a.i, i) ? c : a, null);
function raise(s, p, cells, e, o = {}) {
  const c = o.core ?? nearestCore(s, p, cells[0])?.id ?? -1;
  cells.forEach((i, k) => { s.tiles[i] = { t: e, h: o.br ? 0 : k === 0 && o.top ? 1 : rnd(s) < .3 ? 1 : 0, o: p, core: o.br ? -1 : c, br: !!o.br, cov: !o.br && rnd(s) < .25, b: null }; });
  say('rise', { cells: cells.map(i => ({ i, tile: { ...s.tiles[i] } })), p });
}
function shove(s, u, to, kind) { const from = u.i; u.i = to; say('shift', { id: u.id, from, to, kind }); footing(s, u); }
/** Where a pull towards `from` leaves the unit on `to`. */
export function pullEnd(s, from, to) {
  let i = to;
  for (let k = 0; k < 3 && dist(i, from) > 1; k++) { const n = nbs(i).filter(j => dist(j, from) < dist(i, from) && !unitAt(s, j) && !solid(s, j)); if (!n.length) break; i = n[0]; }
  return i;
}
/** Where a blast from `from` leaves the unit on `to`. */
export function pushEnd(s, from, to) {
  const d = NB[from].indexOf(to); let i = to;
  for (let k = 0; k < 2; k++) { const j = NB[i][d]; if (j < 0 || unitAt(s, j) || solid(s, j)) break; i = j; }
  return i;
}

// ---- cards and powers -----------------------------------------------------
function playCard(s, p, card, to, rot, hot) {
  const k = card.k, c = CARDS[k], P = s.players[p];
  say('play', { p, card: { ...card }, to, hot });
  if (c.tg === 'summon') {
    const u = spawn(s, p, c.unit, to);
    for (let n = (UNITS[c.unit].n || 1) - 1; n > 0; n--) { const j = nbs(to).find(j => freeLand(s, j)); if (j !== undefined) spawn(s, p, c.unit, j); }
    return;
  }
  if (c.tg === 'build') { const b = { k: c.b, hp: BUILDINGS[c.b].hp }; s.tiles[to].b = b; s.tiles[to].cov = false; say('build', { i: to, b: { ...b } }); return; }
  switch (k) {
    case 'landrise': raise(s, p, landCells(s, p, to, rot), card.e); break;
    case 'skyway': raise(s, p, wayCells(s, p, to), card.e, { br: true }); break;
    case 'anchor': {
      const id = s.nid++, cells = anchorCells(s, to);
      s.cores.push({ id, i: to, o: p, hp: 5, max: 5, great: false, t: card.e, hit: 0 });
      if (cells.length) raise(s, p, cells, card.e, { core: id, top: cells[0] === to });
      for (const j of [to, ...nbs(to)]) { const t = s.tiles[j]; if (t && t.o === p && !t.br) t.core = id; }
      if (s.tiles[to].br) Object.assign(s.tiles[to], { br: false, core: id }); s.tiles[to].cov = false;
      say('core', { c: { ...s.cores[s.cores.length - 1] } }); checkClaim(s); break;
    }
    case 'meteor': {
      say('fx', { kind: 'meteor', to });
      const land = (i, n) => { if (thing(s, i)) attack(s, p, -1, i, n, 'blast'); };
      land(to, 3);
      if (hot) for (const j of nbs(to)) if (thing(s, j) && thing(s, j).o !== p) land(j, 1);
      if (s.tiles[to] && (s.tiles[to].br || !thing(s, to))) drop(s, [to]);
      break;
    }
    case 'rally': s.bag.push(p, p); say('bag', { p, n: 2 }); break;
    case 'deathray': {
      const u = s.units.filter(u => u.p === p).sort((a, b) => dist(a.i, to) - dist(b.i, to))[0];
      attack(s, p, u.i, to, 5, 'ray');
      if (!hot && s.units.includes(u)) hit(s, u.i, 1, -1);
      break;
    }
    case 'pressure': {
      say('fx', { kind: 'ring', to });
      for (const j of nbs(to)) { const o = unitAt(s, j); if (o && o.p !== p) { const e = pushEnd(s, to, j); if (e !== j) shove(s, o, e, 'push'); if (hot && s.units.includes(o)) shock(s, o); } }
      break;
    }
    case 'shadow': { const u = spawn(s, p, 'assassin', to); break; }
    case 'dishonour': {
      const u = unitAt(s, to); say('fx', { kind: 'burst', to }); kill(s, u);
      for (const j of nbs(to)) if (foe(s, p, j)) attack(s, p, to, j, 3, 'blast');
      if (hot) for (const j of [to, ...nbs(to)].filter(j => freeLand(s, j)).slice(0, 2)) spawn(s, p, 'ratling', j);
      break;
    }
    case 'voidrift': {
      const u = unitAt(s, to); say('fx', { kind: 'rift', to });
      if (hot && hit(s, to, 2, p)) break;
      const spots = CELLS.filter(x => freeLand(s, x.i)).map(x => x.i); if (spots.length) shove(s, u, pick(s, spots), 'warp'); shock(s, u); break;
    }
    case 'drain': for (const q of s.players) if (q !== P && q.alive) for (let n = 0; n < 2; n++) { const e = Object.keys(q.en).filter(e => q.en[e] > 0); if (e.length) { const x = pick(s, e); q.en[x]--; P.en[x]++; } } draw(s, P, 1); say('fx', { kind: 'drain', p }); break;
    case 'lifesurge': for (const u of s.units) if (u.p === p) { heal(s, u, 2); shock(s, u, false); } if (hot) draw(s, P, 2); break;
    case 'tangle': {
      const cells = [to, ...nbs(to)]; say('fx', { kind: 'vines', to });
      for (const j of cells) { const t = s.tiles[j]; if (t && !t.br && !solid(s, j)) t.cov = true; const o = unitAt(s, j); if (o && o.p !== p) { shock(s, o); if (hot) attack(s, p, -1, j, 1, 'blast'); } }
      say('cover', { cells: cells.filter(j => s.tiles[j] && s.tiles[j].cov) }); break;
    }
  }
}

function usePower(s, u, to) {
  const a = def(u).ab, p = u.p;
  say('power', { id: u.id, i: u.i, to, ab: a.id, name: a.name });
  const pool = to === null ? 0 : dicePool(s, u, to);
  const go = (n, o) => attack(s, p, u.i, to, n, 'strike', { id: u.id, ...o });
  switch (a.id) {
    case 'baton': { const o = unitAt(s, to); go(pool); if (o && s.units.includes(o)) shock(s, o); break; }
    case 'over': go(pool + 2); hit(s, u.i, 1, -1); break;
    case 'lance': go(pool + Math.min(3, s.act.n)); break;
    case 'chain': {
      let i = to; const seen = new Set([u.i, to]); go(pool);
      for (let k = 0; k < 2; k++) { const j = within(i, 2).filter(j => !seen.has(j) && foe(s, p, j)).sort((a, b) => dist(a, i) - dist(b, i))[0]; if (j === undefined) break; seen.add(j); attack(s, p, i, j, 2, 'arc'); i = j; }
      break;
    }
    case 'lucky': go(pool, { mul: s.avg ? 4 / 3 : rnd(s) < 1 / 3 ? 0 : 2 }); break;
    case 'drum': for (const o of s.units) if (o.p === p && o !== u && dist(o.i, u.i) === 1) { o.ready = true; shock(s, o, false); say('ready', { id: o.id }); } break;
    case 'gnaw': drop(s, [to]); break;
    case 'litter': nbs(u.i).filter(j => freeLand(s, j)).slice(0, 2).forEach(j => spawn(s, p, 'ratling', j)); break;
    case 'bolt': {
      const n = s.avg ? 2.5 : 1 + Math.floor(rnd(s) * 4); say('strike', { from: u.i, to, need: 1, dice: s.avg ? [] : [n], hits: n, kind: 'bolt', id: u.id });
      const core = coreAt(s, to); if (hit(s, to, n, p) && !core) drop(s, [to]); break;
    }
    case 'blink': { const from = u.i; u.i = to; say('shift', { id: u.id, from, to, kind: 'warp' }); break; }
    case 'warp': { const o = unitAt(s, to), from = u.i; u.i = -1; o.i = from; u.i = to; say('shift', { id: u.id, from, to, kind: 'warp' }); say('shift', { id: o.id, from: to, to: from, kind: 'warp' }); footing(s, o); break; }
    case 'storm': say('fx', { kind: 'ring', to: u.i, big: true }); for (const o of s.units.slice()) if (o !== u && dist(o.i, u.i) <= 2 && s.units.includes(o)) attack(s, p, u.i, o.i, 2, 'arc'); break;
    case 'regen': { const o = unitAt(s, to); heal(s, o, 3); shock(s, o, false); break; }
    case 'toxic': for (const j of nbs(u.i)) { s.tox.push({ i: j, p, left: 2 }); const o = unitAt(s, j); if (o && o.p !== p) hit(s, j, 1, p); } say('tox', {}); break;
    case 'grow': u.grown++; u.atk++; u.max++; u.hp++; say('heal', { id: u.id, hp: u.hp, max: u.max, grown: u.grown }); break;
    case 'pull': { const o = unitAt(s, to), e = pullEnd(s, u.i, to); if (e !== to) shove(s, o, e, 'pull'); if (s.units.includes(o) && dist(o.i, u.i) === 1) attack(s, p, u.i, o.i, u.atk, 'strike', { id: u.id }); break; }
  }
}

// ---- turns ----------------------------------------------------------------
function endToken(s) { s.act = null; if (s.avg) { s.done = true; return; } nextToken(s); }
function nextToken(s) {
  while (s.win < 0) {
    if (!s.bag.length) { newRound(s); continue; }
    // Nobody is drawn more than twice in a row while another commander has tokens left.
    const ok = s.bag.map((_, n) => n).filter(n => s.run < 2 || s.bag[n] !== s.last), n = ok.length ? pick(s, ok) : Math.floor(rnd(s) * s.bag.length);
    const p = s.bag.splice(n, 1)[0]; if (!s.players[p].alive) continue;
    s.run = p === s.last ? s.run + 1 : 1; s.last = p;
    s.cur = p; s.tokens++; say('token', { p, bag: s.bag.slice() }); return;
  }
}
/** 4 tokens, 1 more for every 2 cores beyond the first, 1 per spire. */
export const tokensFor = (s, p) => Math.min(8, (s.players[p].f === 'nez' ? 5 : 4) + Math.floor(Math.max(0, coresOf(s, p).length - 1) / 2) + s.tiles.filter(t => t && t.o === p && t.b && t.b.k === 'spire').length);
export function income(s, p) {
  const e = { E: 0, V: 0, B: 0, F: 0 }, own = FACTIONS[s.players[p].f].en;
  for (const c of coresOf(s, p)) { if (c.great) { e[own[0]]++; e[own[1]]++; } else e[c.t]++; }
  for (const t of s.tiles) if (t && t.o === p && t.b && t.b.k === 'dynamo') e[t.t]++;
  return e;
}
function newRound(s) {
  s.cur = -1;
  if (s.round > 0) for (const c of CELLS) { // turrets fire as the round closes
    const t = s.tiles[c.i]; if (!t || !t.b || t.b.k !== 'turret' || t.o < 0) continue;
    const x = s.units.filter(u => u.p !== t.o && dist(u.i, c.i) <= 3).sort((a, b) => dist(a.i, c.i) - dist(b.i, c.i) || a.hp - b.hp)[0];
    if (x) attack(s, t.o, c.i, x.i, 2, 'arc');
  }
  if (s.round > 0) for (const c of s.cores) if (c.o < 0) { const p = suitor(s, c); if (p >= 0) capture(s, c, p); }
  s.round++; say('round', { n: s.round });
  if (s.claim >= 0 && holds(s, s.claim)) { win(s, s.claim, 'land'); return; }
  const c = s.claim >= 0 ? null : s.players.filter(p => holds(s, p.id)).sort((a, b) => coresOf(s, b.id).length - coresOf(s, a.id).length)[0]; if (c) { s.claim = c.id; say('claim', { p: c.id }); }
  for (const x of s.tox) { const u = unitAt(s, x.i); if (u && u.p !== x.p) hit(s, x.i, 1, x.p); x.left--; }
  s.tox = s.tox.filter(x => x.left > 0); say('tox', {});
  for (const c of s.cores) if (c.o >= 0 && c.hp < c.max && c.hit < s.round - 1) { c.hp++; say('mend', { i: c.i, hp: c.hp }); }
  for (const u of s.units) { u.ready = true; if (s.players[u.p].f === 'ver') heal(s, u, 1); }
  s.bag = [];
  for (const p of s.players) if (p.alive) {
    const e = income(s, p.id); for (const k in e) p.en[k] = Math.min(9, p.en[k] + e[k]);
    draw(s, p, 5 - p.hand.filter(c => !c.cmd).length);
    for (let n = tokensFor(s, p.id); n > 0; n--) s.bag.push(p.id);
    say('income', { p: p.id, e });
  }
}

/** Can the player pay for this after burning `burn` (card ids)? */
export function afford(p, a, s) {
  const en = { ...p.en }; for (const id of a.burn || []) { const c = p.hand.find(c => c.id === id); if (c) en[c.e] += burnValue(c); }
  if (a.k === 'play') { const c = p.hand.find(c => c.id === a.c); return !!c && en.E + en.V + en.B + en.F >= CARDS[c.k].cost; }
  if (a.k === 'basic') return en.E + en.V + en.B + en.F >= basicCost(s, p.id, a);
  if (a.k === 'power') { const ab = def(unitById(s, a.u)).ab; return en[ab.e] >= ab.c; }
  return true;
}

/** Apply one action for the current player. Returns the events it caused; throws if illegal. */
export function apply(s, a) {
  ev = []; const p = s.cur, P = s.players[p];
  const bad = m => { throw Error('Illegal: ' + m); };
  if (s.win >= 0) bad('the match is over');
  const free = () => { if (s.act) bad('a unit is mid-activation'); };
  const mine = () => { const u = unitById(s, a.u); if (!u || u.p !== p) bad('not your unit'); if (s.act ? s.act.u !== u.id : !u.ready) bad('unit is spent'); if (u.shock) bad('unit is shocked'); return u; };
  const begin = u => { if (!s.act) s.act = { u: u.id, moved: false, n: 0 }; };
  const finish = u => { u.ready = false; endToken(s); };
  for (const id of a.burn || []) {
    const n = P.hand.findIndex(c => c.id === id); if (n < 0 || P.hand[n].cmd) bad('cannot burn that');
    const c = P.hand.splice(n, 1)[0]; P.disc.push(c); P.en[c.e] = Math.min(9, P.en[c.e] + burnValue(c)); say('burn', { p, card: { ...c }, n: burnValue(c) });
  }
  switch (a.k) {
    case 'burn': break;
    case 'play': {
      free(); const n = P.hand.findIndex(c => c.id === a.c), card = P.hand[n]; if (!card) bad('no such card');
      const c = CARDS[card.k], to = a.to ?? null;
      if (total(P) < c.cost) bad('not enough energy');
      if (!targets(s, p, card.k).includes(to)) bad('target for ' + card.k);
      const hot = pay(P, c.cost, c.surge, FACTIONS[P.f].en);
      P.hand.splice(n, 1); if (!card.cmd) P.disc.push(card);
      playCard(s, p, card, to, a.rot || 0, hot); endToken(s); break;
    }
    case 'move': {
      const u = mine(); if (s.act && s.act.moved) bad('already moved');
      const m = reach(s, u); if (!canStand(m, a.to)) bad('cannot reach');
      begin(u); const path = pathTo(m, a.to); u.i = a.to; s.act.moved = true; s.act.n = path.length - 1;
      say('move', { id: u.id, path });
      break;
    }
    case 'strike': { const u = mine(); if (!strikes(s, u).includes(a.to)) bad('out of range'); begin(u); attack(s, p, u.i, a.to, dicePool(s, u, a.to), 'strike', { id: u.id }); finish(u); break; }
    case 'power': {
      const u = mine(), ab = def(u).ab, to = a.to ?? null; if (!ab || P.en[ab.e] < ab.c) bad('cannot pay for power');
      if (!abilTargets(s, u).includes(to)) bad('power target');
      begin(u); P.en[ab.e] -= ab.c; usePower(s, u, to);
      if (ab.step) { s.act.moved = true; } else finish(u);
      break;
    }
    case 'done': { if (!s.act) bad('nothing to end'); const u = unitById(s, s.act.u); if (u) u.ready = false; endToken(s); break; }
    case 'steady': { free(); const u = unitById(s, a.u); if (!u || u.p !== p || !u.shock) bad('not shocked'); shock(s, u, false); endToken(s); break; }
    case 'basic': {
      free(); if (!BASICS[a.b]) bad('no such build'); if (!basicTargets(s, p, a.b).includes(a.to)) bad('build target');
      const cells = basicCells(s, p, a), cost = basicCost(s, p, a); if (total(P) < cost) bad('not enough energy');
      pay(P, cost, null, FACTIONS[P.f].en); say('basic', { p, b: a.b, to: a.to });
      if (a.b === 'bridge') raise(s, p, cells, 'E', { br: true });
      if (a.b === 'land') raise(s, p, cells, groundFor(s, p, a.to));
      if (a.b === 'up') { const c = coreAt(s, a.to); c.lv = (c.lv || 1) + 1; c.max += 3; c.hp = c.max; say('level', { c: { ...c } }); }
      endToken(s); break;
    }
    case 'regroup': free(); draw(s, P, 1); if (P.f === 'imp') P.en.V = Math.min(9, P.en.V + 1); say('regroup', { p }); endToken(s); break;
    default: bad(a.k);
  }
  return ev;
}

// ---- setup ----------------------------------------------------------------
/** opts: {seed, factions: ['imp','nez'], level} — player 0 is the human. */
export function newGame({ seed = 1, factions, level = 1, human = true }) {
  ev = [];
  const n = factions.length, step = 6 / n;
  const s = { v: 2, seed: seed | 0, nid: 1, round: 0, tokens: 0, claim: -1, how: '', cur: -1, last: -1, run: 0, act: null, win: -1, level, avg: false, tiles: CELLS.map(() => null), cores: [], units: [], bag: [], tox: [],
    players: factions.map((f, id) => ({ id, f, alive: true, ai: !human || id > 0, en: { E: 0, V: 0, B: 0, F: 0 }, hand: [], deck: [], disc: [], kills: 0, caps: 0 })) };
  const turn = (i, k) => { let { q, r } = CELLS[i]; while (k-- > 0) [q, r] = [-r, q + r]; return at(q, r); };
  const T = ['E', 'V', 'B', 'F'];
  // One sector is drawn at random and rotated for each player, so starts are fair.
  const put = (i, t, h, cov, core, o) => { if (i >= 0 && !s.tiles[i]) s.tiles[i] = { t, h, o, core, br: false, cov, b: null }; };
  const island = (centre, extra, great, home) => {
    const cells = [centre, ...nbs(centre)], grow = shuffle(s, within(centre, 2).filter(i => dist(centre, i) === 2 && CELLS[i].d < R));
    if (home) grow.sort((a, b) => CELLS[a].d - CELLS[b].d);
    cells.push(...grow.slice(0, extra));
    const spec = cells.map((i, k) => ({ i, h: k === 0 ? 1 : rnd(s) < .28 ? 1 : 0, cov: k > 0 && rnd(s) < .25, tr: rnd(s) })), t = pick(s, T);
    for (let p = 0; p < n; p++) {
      if (great && !home && p > 0) break;
      const id = s.nid++, c = turn(centre, p * step), own = FACTIONS[factions[p]].en;
      s.cores.push({ id, i: c, o: home ? p : -1, hp: home ? 9 : 5, max: home ? 9 : great ? 8 : 5, great, t: home ? own[0] : t, hit: 0 });
      for (const x of spec) put(turn(x.i, p * step), home ? own[x.tr < .5 ? 0 : 1] : great ? T[Math.floor(x.tr * 4)] : t, x.h, x.cov, id, home ? p : -1);
    }
  };
  island(at(0, 0), 2, true, false);
  island(at(6, 0), 3, true, true);
  if (n === 2) { island(pick(s, [at(5, -5), at(5, -4), at(4, -5)]), 1, false, false); island(pick(s, [at(0, -5), at(1, -5), at(-1, -4)]), 1, false, false); }
  else island(pick(s, [at(4, -4), at(5, -5), at(4, -5), at(5, -4)]), 2, false, false);
  for (const P of s.players) {
    const F = FACTIONS[P.f], home = s.cores.find(c => c.o === P.id);
    P.deck = shuffle(s, DECK(P.f).map(k => ({ id: s.nid++, k, e: F.en[rnd(s) < .5 ? 0 : 1] })));
    const spots = nbs(home.i).filter(i => s.tiles[i]).sort((a, b) => CELLS[a].d - CELLS[b].d);
    spawn(s, P.id, F.cmd, spots[0], true); for (let k = 0; k < (UNITS[F.units[0]].n || 1); k++) spawn(s, P.id, F.units[0], spots[1 + k], true);
    P.en[F.en[0]] = 1; P.en[F.en[1]] = 1;
  }
  ev = []; nextToken(s);
  return s;
}
