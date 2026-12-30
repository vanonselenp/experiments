// Computer commander: tries every sensible action on a copy of the state with
// average dice, scores the result, and keeps the best.
import { FACTIONS, UNITS, CARDS, BASICS } from './data.mjs';
import * as S from './sim.mjs';
const { CELLS, NB, dist } = S;

/** Travel cost from every hex to the nearest prize for player p. Void costs more, so bridges score. */
function field(s, p) {
  const D = new Float32Array(CELLS.length).fill(99), B = Array.from({ length: 90 }, () => []);
  for (const c of s.cores) if (c.o !== p) { const v = c.i === S.at(0, 0) ? 0 : c.o < 0 ? 1 : 2; if (v < D[c.i]) { D[c.i] = v; B[v].push(c.i); } }
  for (let v = 0; v < 84; v++) for (const i of B[v]) { if (D[i] < v) continue;
    for (const j of NB[i]) { if (j < 0) continue; const n = v + (s.tiles[j] ? 2 : 5); if (n < D[j]) { D[j] = n; B[n].push(j); } } }
  return D;
}
function worth(u) { const d = UNITS[u.k]; return (d.cmd ? 2 : 0) + u.max * .9 + u.atk * 1.7 + (d.rng - 1) * .7 + d.mv * .3 + (d.fly ? 1.2 : 0) + d.def * 1.5; }

function side(s, p) {
  const P = s.players[p]; if (!P.alive) return -60;
  let v = 0; const D = field(s, p);
  let cores = 0;
  for (const c of s.cores) if (c.o === p) { const L = c.great ? 1.15 : 1; cores++; v += L * (6 + (c.great ? 5 : 0) + (s.claim === p ? 20 : 13) * c.hp / c.max); if (c.hp < 3) v -= 2 * L; v += L * 4.5 * ((c.lv || 1) - 1); }
  if (cores === 1) v -= 7; if (s.claim === p) v += 16; else v += 8 * Math.min(1, cores / S.claimNeed(s)) ** 3;
  for (const c of s.cores) if (c.o < 0) { let mine = false, theirs = false; for (const u of s.units) if (dist(u.i, c.i) === 1) u.p === p ? mine = true : theirs = true; if (mine) v += theirs ? 2 : c.great ? 13 : 9; }
  let atHeart = 0;
  for (const u of s.units) if (u.p === p) {
    const w = worth(u), d = CELLS[u.i].d; let x = w * (.4 + .6 * u.hp / u.max);
    if (u.shock) x -= 2.2; if (u.ready) x += .3;
    const go = UNITS[u.k].fly ? CELLS.reduce((m, c) => D[c.i] <= 2 ? Math.min(m, dist(c.i, u.i) * 2) : m, 40) : D[u.i];
    x += 4.5 * Math.pow(.88, go);
    if (d <= 2) atHeart++;
    const t = s.tiles[u.i]; if (t) { if (t.cov) x += .35; x += t.h * .2; if (t.br) x -= .5; }
    let near = 0; for (const o of s.units) if (o.p !== p) { const r = UNITS[o.k]; if (!o.shock && dist(o.i, u.i) <= r.rng + (o.ready ? r.mv * .7 : 0)) near += o.atk * .5; }
    x -= Math.min(w * .5, near * .32) * (UNITS[u.k].cmd ? 1.4 : 1) / Math.max(1, u.hp * .45);
    v += x;
  }
  v += Math.min(3, atHeart) * .5;
  let land = 0;
  for (const c of CELLS) { const t = s.tiles[c.i]; if (!t || t.o !== p) continue; land += t.br ? .05 : .16; if (t.b) v += (t.b.k === 'dynamo' ? 3.4 : t.b.k === 'spire' ? 6 : 2.6) * (.4 + .6 * t.b.hp / 3); }
  v += Math.min(4, land);
  const e = P.en, own = FACTIONS[P.f].en; for (const k in e) v += Math.min(4, e[k]) * (own.includes(k) ? .6 : .45);
  for (const c of P.hand) v += c.cmd ? 1.5 : .85;
  v += s.bag.filter(x => x === p).length * 1.9;
  for (const x of s.tox) if (x.p === p) { const o = s.units.find(u => u.i === x.i); if (o && o.p !== p) v += .8; }
  // A road to somewhere is worth having even with nobody on it yet.
  let best = 99; for (const c of s.cores) if (c.o === p) for (const j of NB[c.i]) if (j >= 0) best = Math.min(best, D[j]);
  return v + 5 * Math.pow(.93, best);
}
export function score(s, p) {
  if (s.win >= 0) return s.win === p ? 1000 : -1000;
  const foes = s.players.filter(q => q.id !== p && q.alive).map(q => side(s, q.id)).sort((a, b) => b - a);
  return side(s, p) * 1.08 - (foes.length ? foes.reduce((a, b) => a + b, 0) / foes.length * .5 + foes[0] * .5 : -60);
}

/** Cheapest set of cards to burn so the player can pay, or null. Keeps `keep`. */
function fuel(P, cost, type, amount, keep) {
  const en = { ...P.en }, burn = [];
  const short = () => type ? en[type] < amount : S.total({ en }) < cost;
  const pool = P.hand.filter(c => c.id !== keep && !c.cmd && (!type || c.e === type)).sort((a, b) => keepValue(a) - keepValue(b));
  while (short()) { const c = pool.shift(); if (!c) return null; burn.push(c.id); en[c.e] += S.burnValue(c); }
  return burn;
}
const keepValue = c => ({ anchor: 3, spire: 2.4, skyway: 1.4, landrise: .5, rally: .8 })[c.k] ?? 1.2 + (CARDS[c.k].unit ? .5 : 0) - S.burnValue(c) * .6;

export function options(s) {
  const p = s.cur, P = s.players[p], out = [[{ k: 'regroup' }]];
  const mids = P.hand.filter((c, i, a) => a.findIndex(o => o.k === c.k && (o.e === c.e || c.k !== 'landrise')) === i);
  for (const c of mids) {
    const C = CARDS[c.k]; const plans = [fuel(P, C.cost, null, 0, c.id)];
    if (C.surge) { const b = fuel(P, C.cost, ...C.surge, c.id); if (b) { const en = { ...P.en }; for (const id of b) { const x = P.hand.find(x => x.id === id); en[x.e] += S.burnValue(x); } if (S.total({ en }) >= C.cost) plans.push(b); } }
    for (const burn of plans) if (burn) for (const to of S.targets(s, p, c.k)) {
      if (c.k === 'landrise') { for (const rot of [0, 2, 4]) out.push([{ k: 'play', c: c.id, to, rot, burn }]); } else out.push([{ k: 'play', c: c.id, to, burn }]);
    }
  }
  for (const b in BASICS) for (const to of S.basicTargets(s, p, b)) for (const size of b === 'land' ? [1, 2, 4] : [0]) for (const rot of b === 'land' ? [0, 2, 4] : [0]) { const a = { k: 'basic', b, to, rot, size }, burn = fuel(P, S.basicCost(s, p, a), null, 0, null); if (burn) out.push([{ ...a, burn }]); }
  for (const u of s.units) if (u.p === p) {
    if (u.shock) { out.push([{ k: 'steady', u: u.id }]); continue; }
    if (!u.ready) continue;
    const d = UNITS[u.k], ab = d.ab, burn = ab && fuel(P, 0, ab.e, ab.c), m = S.reach(s, u);
    const spots = [u.i, ...[...m.keys()].filter(i => S.canStand(m, i))];
    for (const i of spots) {
      const first = i === u.i ? [] : [{ k: 'move', u: u.id, to: i }];
      if (first.length) out.push([...first, { k: 'done' }]);
      for (const to of S.strikes(s, u, i)) out.push([...first, { k: 'strike', u: u.id, to }]);
      if (burn && !ab.step) {
        const at = u.i, act = s.act; u.i = i; s.act = { moved: !!first.length };
        const tg = S.abilTargets(s, u); u.i = at; s.act = act;
        for (const to of tg) if (to !== i || ab.tg === 'heal') out.push([...first, { k: 'power', u: u.id, to: to === at && ab.tg === 'heal' ? i : to, burn }]);
      }
    }
    if (burn && ab && ab.step) for (const i of S.abilTargets(s, u)) {
      const st = S.strikes(s, u, i); out.push([{ k: 'power', u: u.id, to: i, burn }, { k: 'done' }]);
      for (const to of st) out.push([{ k: 'power', u: u.id, to: i, burn }, { k: 'strike', u: u.id, to }]);
    }
  }
  return out;
}

/** Choose a list of actions for the current player. Lower levels misjudge more. */
export function think(s, level = s.level) {
  const p = s.cur, noise = [5, 1.2, 0][level] ?? 0; let best = null, bv = -Infinity;
  for (const plan of options(s)) {
    const c = S.clone(s); c.avg = true; c.done = false;
    try { for (const a of plan) if (!c.done && c.win < 0) S.apply(c, a); } catch { continue; }
    const v = score(c, p) + (Math.random() - .5) * noise;
    if (v > bv) { bv = v; best = plan; }
  }
  return best || [{ k: 'regroup' }];
}
