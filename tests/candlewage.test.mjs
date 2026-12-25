import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../docs/candlewage/sim.mjs';
import * as C from '../docs/candlewage/campaign.mjs';
const duel = (a, b, o = {}) => { const g = S.newBattle({ seed: o.seed || 3 }); return [g, S.addUnit(g, { type: a, side: 0, x: 0, z: 14, ...o.a }), S.addUnit(g, { type: b, side: 1, x: 0, z: -4, ...o.b })]; };
const run = (g, s) => { for (let i = 0; i < s * 20 && !g.over; i++) S.step(g); };
test('orders move a regiment and shooters open fire', () => {
  const [g, u, e] = duel('wickmen', 'glazed', { b: { z: -38, ai: 'post' } }); S.order(g, u, { k: 'move', x: 20, z: 10 }); run(g, 8); assert.ok(S.dist(u, { x: 20, z: 10 }) < 2);
  const [h, , v] = duel('archers', 'glazed'); S.order(h, v, { k: 'hold' }); run(h, 8); assert.ok(v.hp < v.maxHp); assert.ok(e.hp === e.maxHp);
});
test('flank attacks hurt more; braced spears blunt riders', () => {
  const hit = (type, a) => { const [g, u, e] = duel('knights', type, { b: { a } }); S.order(g, e, { k: 'hold' }); S.order(g, u, { k: 'attack', id: e.id }); let seen; for (let i = 0; i < 100 && !seen; i++) { S.step(g); seen = g.events.find(k => k.k === 'charge'); } return [e.maxHp - e.hp, u.maxHp - u.hp, seen]; };
  const front = hit('wickmen', 0), rear = hit('wickmen', Math.PI); assert.ok(front[2].braced && !rear[2].braced); assert.ok(rear[0] > front[0] * 2); assert.ok(front[1] > rear[1]);
});
test('regiments rout and can rally', () => {
  const [g, u] = duel('pitchers', 'pincers', { b: { z: -38, ai: 'post' } }); u.morale = -1; S.step(g); assert.equal(u.state, 'rout'); u.z = 0; run(g, 9); assert.ok(g.events.some(e => e.k === 'rally')); assert.equal(u.state, 'ready');
});
test('every spell does its job and costs power', () => {
  for (const [type, t] of Object.entries(S.TYPES).filter(([, t]) => t.spells)) {
    const g = S.newBattle(), m = S.addUnit(g, { type, side: 0, x: 0, z: 20 }), a = S.addUnit(g, { type: 'wickmen', side: 0, x: 0, z: 10, hp: .5 }), e = S.addUnit(g, { type: 'sherds', side: 1, x: 0, z: -5 }); m.mana = 100;
    const z = e.z, hp = a.hp; assert.equal(S.cast(g, m, t.spells[0], 0, 10), true); assert.ok(a.buff[t.spells[0]] > 0); assert.equal(S.cast(g, m, t.spells[1], 0, -5), true); assert.ok(e.hp < e.maxHp); assert.ok(m.mana < 40);
    if (type === 'windmage') assert.ok(e.z < z - 5); if (type === 'watermage') { S.step(g); assert.ok(a.hp > hp); assert.equal(g.zones.length, 1); }
    m.mana = 0; assert.equal(typeof S.cast(g, m, t.spells[1], 0, -5), 'string');
  }
});
test('campaign data is sound', () => {
  assert.deepEqual(new Set(C.STEPS.flat()), new Set(Object.keys(C.MISSIONS)));
  for (const m of Object.values(C.MISSIONS)) { for (const u of [...m.foes, ...(m.waves || []).flatMap(w => w.units)]) assert.ok(S.TYPES[u.type]); m.unlock.forEach(t => assert.ok(S.TYPES[t].cost)); assert.ok(m.brief.length && m.after.length); }
});
test('hiring, gear, perks and permanent losses', () => {
  const c = C.newCampaign(4); assert.equal(C.hire(c, 'archers'), 'Not available'); c.unlocked = ['archers', 'firemage', 'windmage']; c.gold = 1000;
  assert.equal(C.hire(c, 'archers'), true); assert.equal(C.hire(c, 'firemage'), true); assert.equal(C.hire(c, 'windmage'), 'One mage for now');
  const u = c.roster[2]; assert.ok(C.gear(c, u, 'arm')); u.lv = 2; const p = C.perkOffer(u); assert.ok(C.takePerk(u, p[0])); assert.equal(C.takePerk(u, p[1]), false);
  const b = C.startBattle(c, 'ferry', c.roster.map(r => r.uid)); b.units.find(k => k.uid === u.uid).state = 'dead'; b.over = { win: true }; C.settle(c, 'ferry', b); assert.ok(!c.roster.includes(u)); assert.equal(c.step, 1); assert.equal(JSON.parse(JSON.stringify(c)).step, 1);
});
test('an automatic player can finish the campaign', () => {
  let done = 0; for (let seed = 1; seed <= 6; seed++) { const c = C.newCampaign(seed * 37); let tries = 0;
    while (!c.finished && tries++ < 60) { C.autoCamp(c); const id = C.STEPS[c.step][c.tries % C.STEPS[c.step].length], b = C.startBattle(c, id, c.roster.map(u => u.uid), true); run(b, 901); assert.ok(b.over); C.settle(c, id, b); } done += c.finished; }
  assert.ok(done >= 4, `${done} of 6 finished`);
});
