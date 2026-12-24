import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../docs/fen-and-furnace/sim.mjs';

const clash = (a, b, face = 0) => {
  const g = S.newGame({ seed: 5, map: 0 });
  g.terrain = []; g.regs = g.regs.filter(r => r.type === a && r.side === 0).slice(0, 1).concat(g.regs.filter(r => r.type === b && r.side === 1).slice(0, 1));
  Object.assign(g.regs[0], { x: 0, z: 10, a: Math.PI }); Object.assign(g.regs[1], { x: 0, z: 0, a: face });
  return g;
};
test('automatic battles finish on every map with legal positions', () => {
  const wins = { '-1': 0, 0: 0, 1: 0 }; let broken = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const g = S.newGame({ seed, map: seed % 3 });
    for (let i = 0; i < 16 && g.phase !== 'over'; i++) {
      S.autoTurn(g);
      const l = S.alive(g);
      l.forEach((r, k) => { assert.ok(Math.abs(r.x) <= S.W && Math.abs(r.z) <= S.H && r.hp <= S.maxHp(r));
        for (const o of l.slice(k + 1)) assert.ok(!S.overlap(r, S.halfW(r), o, S.halfW(o)), `overlap seed ${seed}`); });
    }
    assert.equal(g.phase, 'over'); wins[g.winner]++; broken += g.broken;
  }
  console.log({ wins, broken });
  assert.ok(wins[0] >= 15 && wins[1] >= 15, 'neither army dominates');
});
test('every pairing of armies finishes and lines are complete', () => {
  for (let a = 0; a < S.ARMIES.length; a++) for (let b = 0; b < S.ARMIES.length; b++) {
    const g = S.newGame({ seed: a * 7 + b, map: (a + b) % 3, armies: [a, b] });
    assert.equal(g.regs.length, 16); assert.ok(g.regs.every(r => S.typ(r) && r.hp > 0));
    for (let i = 0; i < 16 && g.phase !== 'over'; i++) S.autoTurn(g);
    assert.equal(g.phase, 'over');
  }
});
test('army traits change the rules they describe', () => {
  const g = S.newGame({ armies: [S.BELL, S.MOTH] }), far = { side: 0, x: 60, z: 32 }, r = g.regs[1];
  const bell = S.chance(g, far, r); r.army = S.FEN; assert.ok(bell > S.chance(g, far, r));
  const m = g.regs.find(k => k.type === 'moths'); g.regs = [m]; Object.assign(m, { x: 0, z: 0 }); g.terrain = [{ kind: 'copse', x: 0, z: 10, r: 6 }];
  assert.ok(S.fits(g, m, { x: 0, z: 10, a: 0 })); m.army = S.FEN; assert.equal(S.fits(g, m, { x: 0, z: 10, a: 0 }), false);
  const hits = army => { let n = 0; for (let s = 0; s < 200; s++) { const k = clash('fowlers', 'sherds'); k.regs[0].z = 20; k.regs[1].army = army; k.rng = s * 31; k.phase = 'volley'; n += S.shoot(k, ...k.regs).hits; } return n; };
  assert.ok(hits(S.HEDGE) < hits(S.KILN));
  const dealt = army => { let n = 0; for (let s = 0; s < 200; s++) { const k = clash('lancers', 'sherds'); k.regs[1].army = army; k.rng = s * 31; S.order(k, null, k.regs[0], { kind: 'charge', target: k.regs[1].id }); k.phase = 'melee'; n += S.bout(k, S.nextMelee(k)).wounds[0]; } return n; };
  assert.ok(dealt(S.SHELL) < dealt(S.KILN));
});
test('the same seed replays identically', () => {
  const run = () => { const g = S.newGame({ seed: 9, map: 1 }); while (g.phase !== 'over') S.autoTurn(g); return JSON.stringify(g); };
  assert.equal(run(), run());
});
test('repeated orders and distance lower the chance; failure silences', () => {
  const g = S.newGame({ seed: 3 }), r = g.regs[1], c = g.captains[0], first = S.chance(g, c, r);
  r.orders = 2; assert.equal(S.chance(g, c, r), first - 40);
  r.orders = 0; c.x = 55; assert.ok(S.chance(g, c, r) < first);
  for (let i = 0; i < 80 && !c.silent; i++) { r.orders = 3; r.z = 32; S.order(g, c, r, { kind: 'move', x: r.x, z: 27 }); }
  assert.ok(c.silent); assert.equal(S.order(g, c, r, { kind: 'move', x: r.x, z: 20 }).ok, false);
});
test('near charges are free and flanks are recognised', () => {
  const g = clash('lancers', 'sherds'); const [a, b] = g.regs;
  assert.equal(S.planCharge(g, a, b).face, 'front');
  b.a = Math.PI; assert.equal(S.planCharge(g, a, b).face, 'rear');
  b.a = Math.PI / 2; assert.equal(S.planCharge(g, a, b).face, 'flank');
  g.captains.forEach(c => c.silent = true);
  const e = S.order(g, null, a, { kind: 'charge', target: b.id }); assert.ok(e.free && e.success); assert.equal(a.target, b.id);
});
test('a flank charge beats a frontal one', () => {
  const rate = face => { let d = 0; for (let s = 0; s < 300; s++) { const g = clash('reedguard', 'glazed', face); g.rng = s * 77;
    S.order(g, null, g.regs[0], { kind: 'charge', target: g.regs[1].id }); g.phase = 'melee'; const e = S.bout(g, S.nextMelee(g)); d += e.wounds[0] - e.wounds[1]; } return d; };
  assert.ok(rate(Math.PI / 2) > rate(0) + 300);
});
test('copses block bows, not mortars; mire slows only the Kilnborn', () => {
  const g = clash('fowlers', 'sherds'); g.regs[0].z = 20; g.terrain = [{ kind: 'copse', x: 0, z: 10, r: 4 }];
  assert.equal(S.canShoot(g, g.regs[0], g.regs[1]), false); g.regs[0].type = 'mortar'; assert.ok(S.canShoot(g, g.regs[0], g.regs[1]));
  g.regs[0].x = 40; g.terrain = [{ kind: 'mire', x: 0, z: 8, r: 20 }];
  assert.ok(S.planMove(g, g.regs[1], 0, 30).len <= 7); g.regs[1].army = 0; assert.equal(S.planMove(g, g.regs[1], 0, 30).len, S.typ(g.regs[1]).move);
});
test('losing half an army ends the battle', () => {
  const g = S.newGame(); g.regs.filter(r => r.side === 1).slice(0, 4).forEach(r => r.hp = 0);
  assert.ok(S.checkEnd(g)); assert.equal(g.winner, 0); assert.ok(S.finalScore(g, 0) > S.points(g, 0));
});
