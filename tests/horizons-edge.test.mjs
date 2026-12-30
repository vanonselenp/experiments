import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../docs/horizons-edge/sim.mjs';
import { think } from '../docs/horizons-edge/ai.mjs';
import { FACTIONS, CARDS, UNITS, DECK } from '../docs/horizons-edge/data.mjs';

const game = (factions = ['imp', 'nez'], seed = 3) => { const s = S.newGame({ seed, factions, human: false }); s.cur = 0; s.act = null; return s; };
const give = (s, k, e = 'E') => { const c = { id: 9999 + s.nid++, k, e }; s.players[0].hand.push(c); s.players[0].en = { E: 9, V: 9, B: 9, F: 9 }; return c.id; };
const land = (s, i) => { s.tiles[i] = { t: 'E', h: 0, o: -1, core: -1, br: false, cov: false, b: null }; };

test('decks hold 25 known cards and starts are symmetric', () => {
  for (const f in FACTIONS) { assert.equal(DECK(f).length, 25); for (const k of DECK(f)) assert.ok(CARDS[k]); }
  const s = game(), count = p => s.tiles.filter(t => t && t.o === p).length; assert.equal(count(0), count(1));
});

test('skyways fill void, reach 4 hexes and belong to the builder', () => {
  const s = game(), c = give(s, 'skyway'), to = S.targets(s, 0, 'skyway').find(i => S.wayCells(s, 0, i).length === 4);
  S.apply(s, { k: 'play', c, to }); assert.ok(s.tiles[to].br); assert.equal(s.tiles[to].o, 0);
});

test('a unit whose bridge is gnawed away falls, and a commander returns to hand', () => {
  const s = game(['nez', 'imp']), rat = s.units.find(u => u.k === 'clanrat'), foe = s.units.find(u => u.p === 1 && UNITS[u.k].cmd);
  const j = S.NB[rat.i].find(i => i >= 0 && !s.tiles[i]); land(s, j); s.tiles[j].br = true; foe.i = j; s.players[0].en.F = 1; rat.ready = true;
  S.apply(s, { k: 'power', u: rat.id, to: j }); assert.ok(!s.units.includes(foe)); assert.ok(s.players[1].hand.some(c => c.cmd && c.k === 'marshal'));
});

test('breaking a core hands over its island and ends a commander with none left', () => {
  const s = game(), core = S.coresOf(s, 1)[0], u = s.units.find(u => u.p === 0); core.hp = 1; s.seed = 5; u.atk = 60;
  u.i = S.NB[core.i].find(i => s.tiles[i] && !S.unitAt(s, i)); S.apply(s, { k: 'strike', u: u.id, to: core.i });
  assert.equal(core.o, 0); assert.equal(s.win, 0); assert.ok(s.tiles.filter(t => t && t.core === core.id).every(t => t.o === 0));
});

test('surges need the right energy, and illegal actions throw', () => {
  const p = { en: { E: 3, V: 1, B: 0, F: 0 } }; assert.equal(S.surges(p, 'deathray'), false); p.en.V = 2; assert.equal(S.surges(p, 'deathray'), true);
  const s = game(), u = s.units.find(u => u.p === 0); assert.throws(() => S.apply(s, { k: 'move', u: u.id, to: 0 })); u.shock = true; assert.throws(() => S.apply(s, { k: 'strike', u: u.id, to: u.i }));
});

test('nobody is drawn more than twice running while others wait', () => {
  const s = game(); let run = 0, last = -1;
  for (let n = 0; n < 80 && s.win < 0; n++) { const p = s.cur; run = p === last ? run + 1 : 1; last = p; if (run > 2) assert.ok(!s.bag.some(x => x !== p) || s.seenEmpty, 'streak'); const others = s.bag.some(x => x !== p); S.apply(s, { k: 'regroup' }); if (!others) { run = 0; last = -1; } }
});

test('computer players finish matches legally with 2 and 3 commanders', () => {
  for (const [fs, seed] of [[['imp', 'nez'], 1], [['cho', 'ver'], 2], [['ver', 'imp', 'cho'], 3]]) {
    let s = game(fs, seed), n = 0;
    while (s.win < 0 && n++ < 500) {
      const who = s.cur, tk = s.tokens; for (const a of think(s, 1)) { if (s.win >= 0 || s.tokens !== tk || s.cur !== who) break; S.apply(s, a); }
      if (s.tokens === tk && s.win < 0) S.apply(s, { k: 'done' });
      s = JSON.parse(JSON.stringify(s)); assert.equal(new Set(s.units.map(u => u.i)).size, s.units.length);
    }
    assert.ok(s.win >= 0); assert.ok(s.round <= 16);
  }
});
