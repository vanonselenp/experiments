// The company between battles: contracts, story, hiring, experience.
import { TYPES, newBattle, addUnit, perksFor } from './sim.mjs';
const V = 'Captain Varr', P = 'Sergeant Pell', D = 'Doss, quartermaster', O = 'Margrave Osk';
const f = (type, x, z, lv = 1, ai = 'guard', o = {}) => ({ type, x, z, lv, ai, ...o });
export const MISSIONS = {
  ferry: { title: 'The Ferry at Harrow', foe: 'Hedge Parish raiders', pay: 130, cap: 3, light: 'dawn', goal: { k: 'rout' },
    terrain: [['copse', -26, 0, 8], ['hill', 20, -6, 9], ['mire', 42, 10, 8]],
    foes: [f('pitchers', -8, -14), f('pitchers', 14, -18), f('crowmen', 4, -27)],
    brief: [[D, 'We have nine horses, twenty spears and one candle. I counted the candle twice.'], [V, 'What does the ferryman want?'], [D, 'Scarecrows off his jetty. He pays for as long as the candle burns, so do it briskly.'], [P, 'Let my wickmen take the front, Captain. Bring the horses round the side.']],
    after: [[P, 'They were taking lamp oil. Nothing else. Left the silver where it lay.'], [V, 'Then they need better thieves. Pay the men.']], unlock: ['wickmen', 'archers', 'pitchers'] },
  granary: { title: 'A Roof Worth Keeping', foe: 'Moth Court night flyers', pay: 170, cap: 4, light: 'night', goal: { k: 'hold', x: 0, z: 10, r: 11, time: 150 },
    terrain: [['hill', 0, 10, 12], ['copse', -30, -4, 8], ['copse', 30, -2, 8]],
    foes: [f('silkpikes', 0, -24, 1, 'advance')], waves: [{ t: 40, text: 'More wings over the trees!', units: [f('moths', -40, -34, 1, 'advance'), f('lampers', 14, -34, 1, 'advance')] }, { t: 90, text: 'A second flight!', units: [f('silkpikes', 24, -34, 1, 'advance')] }],
    brief: [[D, 'The village of Ansel has one granary and one lamp above it. The Moth Court wants the lamp.'], [V, 'And the village wants us between them.'], [D, 'Until sunrise. Stay on the mound and let them come.'], [P, 'Moths do not like wind, I am told. Nor do I, since the beans.']],
    after: [[V, 'Who offers a moth lord good coin to steal a village lamp?'], [D, 'I asked. He said a buyer in the south. Same as the scarecrows.'], [P, 'There are mages looking for work on the south road. Real ones. Mostly.']], unlock: ['silkpikes', 'windmage', 'earthmage', 'watermage', 'firemage'] },
  clay: { title: 'The Clay Debt', foe: 'Kilnborn debtors', pay: 250, cap: 5, light: 'day', goal: { k: 'rout' },
    terrain: [['hill', -18, -10, 10], ['hill', 24, -14, 9], ['copse', 4, 8, 6], ['mire', -44, 10, 8]],
    foes: [f('sherds', -18, -10), f('sherds', 2, -16), f('glazed', 22, -16), f('hounds', -42, -18)],
    brief: [[O, 'The Kilnborn owe me a kiln. The fire in it, to be exact. My clerk has the paper.'], [V, 'You want us to collect a fire.'], [O, 'I collect all sorts of things, Captain. I pay in silver.'], [P, 'Hard as crockery, that lot. Water cracks them.']],
    after: [[D, 'The kiln is cold. Osk\'s men carried the fire off in an iron box.'], [P, 'The clay folk just sat down after. Would not look at us.']], unlock: ['sherds', 'hounds', 'anvils'] },
  salt: { title: 'The Salt Road', foe: 'Shellback ambushers', pay: 220, cap: 5, light: 'dusk', goal: { k: 'escort', x: 54, z: -4 },
    terrain: [['mire', 0, 16, 11], ['hill', 18, -20, 10], ['copse', -16, -16, 7], ['copse', 34, 12, 7]],
    foes: [f('shellbacks', 0, -20), f('skaters', 24, -26), f('shellbacks', 40, 16)], waves: [{ t: 35, text: 'Shells on the road behind!', units: [f('skaters', -20, -35, 1, 'advance')] }],
    brief: [[O, 'One wagon, one box, one road. Do not open the box.'], [P, 'It is warm, Captain. The box. The mule keeps leaning on it.'], [V, 'Keep the wagon moving. It stops if anything lays hold of it, so do not let them.']],
    after: [[D, 'That was their hearth in there. The Shellbacks\' own hearth. We just carried it off for him.'], [V, 'We were paid to carry a box.'], [D, 'Yes. I have it written down exactly that way.']], unlock: ['shellbacks', 'skaters', 'anvils'] },
  bells: { title: 'Quiet the Bells', foe: 'Bellwrights of Saint Odd', pay: 290, cap: 6, light: 'day', goal: { k: 'rout' },
    terrain: [['hill', 0, -14, 12], ['copse', -34, 2, 8], ['copse', 34, -4, 8], ['mire', 14, 14, 6]],
    foes: [f('ringers', -14, -14, 1), f('tollers', 2, -14, 1), f('ringers', 18, -14, 1), f('greatbell', 0, -27, 1, 'guard'), f('stags', -40, -22, 1)],
    brief: [[O, 'The foundry at Saint Odd has a flame that has not died in four hundred years. I would like it to.'], [P, 'Monks, Captain. With hammers, mind, but monks.'], [V, 'How many candles is he paying?'], [D, 'Enough that I asked him to repeat it.']],
    after: [[V, 'The old prior thanked me. He said at least it was us and not what comes after.'], [P, 'What comes after?'], [V, 'He had stopped talking by then.']], unlock: ['ringers', 'tollers', 'marrow'] },
  lamps: { title: 'Every Lamp in Ansel', foe: 'The Moth Court in force', pay: 330, cap: 7, light: 'night', goal: { k: 'rout' },
    terrain: [['copse', -12, -4, 8], ['copse', 16, 2, 8], ['hill', 38, -14, 9], ['hill', -38, -10, 9]],
    foes: [f('moths', -36, -20, 2), f('moths', 36, -20, 2), f('silkpikes', -12, -22, 2), f('silkpikes', 6, -22, 2), f('lampers', -3, -29, 2), f('lampers', 14, -29, 2), f('windmage', 0, -34, 2)],
    brief: [[D, 'The Moth Court is moving on Ansel with everything it has. The village sent us its savings. In a sock.'], [V, 'What does Osk say?'], [D, 'He says let it burn. Well. He says let it go dark.'], [V, 'Then this one is ours. Take the sock.']],
    after: [[P, 'Their queen says the lamps are what keep something asleep. She was not raiding. She was hiding them.'], [V, 'Everyone keeps telling me things after I have won.']], unlock: ['moths', 'lampers', 'hares'] },
  drowned: { title: 'The Drowned Toll', foe: 'Shellback clans', pay: 380, cap: 7, light: 'dusk', goal: { k: 'rout' },
    terrain: [['mire', -14, 0, 10], ['mire', 16, -4, 10], ['hill', 0, -20, 10], ['copse', -42, -14, 7]],
    foes: [f('shellbacks', -14, -20, 2), f('pincers', 2, -20, 1), f('shellbacks', 18, -20, 1), f('skaters', -38, -24, 1), f('greatbell', 0, -32, 1, 'guard', { name: 'Stolen Bell' }), f('watermage', 12, -32, 2)],
    brief: [[O, 'The clans have dug in across the causeway and lit beacons. Put them out.'], [P, 'They are only slow, Captain. Slow is not the same as safe, if you are in front of them.'], [V, 'Stay out of the mud and get behind the shells.']],
    after: [[D, 'I kept one of the beacons. Do not tell Osk.'], [V, 'I am the captain. You are meant not to tell me.']], unlock: ['pincers', 'skaters', 'hares'] },
  unpaid: { title: 'Payment in Full', foe: 'The Margrave\'s Saltmarch levy', pay: 420, cap: 7, light: 'dusk', goal: { k: 'rout' },
    terrain: [['hill', -24, 6, 9], ['hill', 26, -8, 9], ['copse', 0, -4, 7], ['mire', -46, -14, 8]],
    foes: [f('reedguard', -20, -20, 2, 'advance'), f('reedguard', -4, -22, 2, 'advance'), f('reedguard', 12, -20, 2, 'advance'), f('fowlers', -12, -30, 2, 'advance'), f('fowlers', 6, -31, 2, 'advance'), f('lancers', 38, -24, 2, 'advance')], waves: [{ t: 45, text: 'Herons on the left!', units: [f('lancers', -48, -30, 2, 'advance')] }],
    brief: [[O, 'You have been excellent value. I now have every old flame but one, and it seems to be on your mast.'], [V, 'It is a candle, my lord.'], [O, 'It was lit from something. They all were. Hand it over.'], [P, 'He has brought rather a lot of men to collect a candle.'], [V, 'Then he can pay for it the usual way.']],
    after: [[D, 'His clerk talked. There is a thing under the salt that goes about putting lights out. The old flames kept it down.'], [V, 'And we carried them to him, one by one.'], [P, 'We did get paid, Captain.'], [V, 'Yes. Write to everyone we have beaten.']], unlock: ['reedguard', 'fowlers', 'lancers', 'glazed', 'lobber'] },
  kilns: { title: 'The Last Warm Place', foe: 'The Hollow Guard', pay: 460, cap: 8, light: 'night', goal: { k: 'hold', x: 0, z: 12, r: 12, time: 190 },
    terrain: [['hill', 0, 12, 13], ['copse', -32, 0, 7], ['mire', 34, 0, 8]], guests: [f('glazed', -22, 14, 3, 'post'), f('tollers', 22, 14, 3, 'post')],
    foes: [f('hollow', -12, -24, 2, 'advance'), f('hollow', 8, -24, 2, 'advance'), f('reedguard', 26, -26, 2, 'advance')], waves: [{ t: 40, text: 'More of them. No torches.', units: [f('hollow', -34, -34, 2, 'advance'), f('reedguard', 26, -34, 2, 'advance'), f('fowlers', 4, -36, 2, 'advance')] }, { t: 90, text: 'Riders in the dark!', units: [f('lancers', 44, -30, 3, 'advance'), f('hollow', -6, -34, 3, 'advance')] }, { t: 135, text: 'They are still coming!', units: [f('hollow', 14, -34, 3, 'advance'), f('hollow', -20, -34, 3, 'advance')] }],
    brief: [[P, 'The clay folk came. And the monks. I did say sorry, about the kiln.'], [V, 'What did they say?'], [P, 'That it was the first time anyone had.'], [D, 'They can relight the old fires here from our candle, if nobody interrupts. Somebody is about to interrupt.']],
    after: [[D, 'Five fires lit. The sixth has to be put where the first was taken from.'], [V, 'Under the salt.'], [D, 'Under the salt. I am not charging for this one, Captain. I would not know what to write.']], unlock: ['stags', 'greatbell'] },
  snuff: { title: 'Under the Salt', foe: 'The Snuffer', pay: 0, cap: 8, light: 'deep', goal: { k: 'slay' },
    terrain: [['hill', -30, -8, 10], ['hill', 30, -8, 10], ['mire', 0, 2, 7], ['copse', -10, 18, 5]],
    foes: [f('snuffer', 0, -28, 1, 'guard'), f('hollow', -14, -20, 3), f('hollow', 14, -20, 3), f('hollow', -32, -20, 3), f('reedguard', 32, -20, 3), f('fowlers', 0, -36, 3), f('watermage', 12, -35, 3)], waves: [{ t: 70, text: 'The dark gives up two more.', units: [f('hollow', -44, -34, 3, 'advance'), f('hollow', 44, -34, 3, 'advance')] }],
    brief: [[O, 'Captain. It is so quiet down here. I thought I would be its keeper.'], [V, 'Where are your men, my lord?'], [O, 'Around you, I think. It is hard to tell them apart now.'], [P, 'It hates fire, that thing. I say we show it some.'], [V, 'One candle, burning. Company, to work.']],
    after: [[P, 'It is out. I mean the other thing is out. The candle is fine.'], [D, 'What do I put for payment?'], [V, 'Put that everyone went home with a light.']], unlock: [] },
};
export const STEPS = [['ferry'], ['granary'], ['clay', 'salt'], ['bells'], ['lamps', 'drowned'], ['unpaid'], ['kilns'], ['snuff']];
export const goalText = m => ({ rout: 'Drive every enemy from the field', hold: `Hold the marked ground for ${m.goal.time} seconds`, escort: 'Get the wagon to the marked exit', slay: 'Put out the Snuffer' })[m.goal.k];
const NAMES = ['Hanne Oxley', 'Tobbit Crane', 'Old Marl', 'Wen Sallow', 'Brask', 'Ottoline Fisk', 'Gant Nine-Toes', 'Merrit Dunn', 'Sister Agate', 'Joss Tallow', 'Pim the Elder', 'Runa Kettle', 'Corvin Ash', 'Little Hob', 'Esme Thorn', 'Ludd', 'Vesper Quill', 'Anselm Pike', 'Dorrit Vane', 'Kester Loam'];
const QUIRKS = ['Owes money in four towns.', 'Has never once been early.', 'Hums before a fight.', 'Keeps a hen.', 'Will not say where they served before.', 'Afraid of geese, nothing else.', 'Writes home to nobody.', 'Has died twice, by their own account.', 'Counts everything aloud.', 'Carries a door key. No door.', 'Laughs at the wrong times.', 'Sleeps standing.'];
export const XP = [0, 0, 100, 260, 480, 760], MAXLV = 5;
export const mageCap = c => c.step < 5 ? 1 : c.step < 6 ? 2 : 3, ROSTER = 10;

export function recruit(c, type, name) {
  const i = c.uid++, u = { uid: i, type, name: name || NAMES[(i * 7 + c.seed) % NAMES.length], quirk: QUIRKS[(i * 5 + c.seed) % QUIRKS.length], lv: 1, xp: 0, arm: 0, wep: 0, perks: [], hp: 1, wins: 0 };
  for (let k = 1; c.roster.some(o => o.name === u.name) && k < NAMES.length; k++) u.name = NAMES[(i * 7 + c.seed + k) % NAMES.length];
  c.roster.push(u); return u;
}
export function newCampaign(seed = 1) {
  const c = { v: 1, seed: seed % 1000, uid: 1, step: 0, gold: 60, roster: [], unlocked: [], tries: 0, done: [], fallen: [], finished: false };
  Object.assign(recruit(c, 'knights', 'Ysolde Varr'), { lead: true, quirk: 'Lost a bridge once. Will not discuss it.' }); Object.assign(recruit(c, 'wickmen', 'Pell'), { quirk: 'Sergeant. Knows a man everywhere.' }); return c;
}
export const isMage = type => TYPES[type].kind === 'mage';
export function canHire(c, type) {
  if (!c.unlocked.includes(type)) return 'Not available'; if (c.gold < TYPES[type].cost) return 'Too dear'; if (c.roster.length >= ROSTER) return 'Company full';
  if (isMage(type) && c.roster.filter(u => isMage(u.type)).length >= mageCap(c)) return mageCap(c) === 1 ? 'One mage for now' : 'Enough mages'; return true;
}
export function hire(c, type) { const ok = canHire(c, type); if (ok !== true) return ok; c.gold -= TYPES[type].cost; recruit(c, type); return true; }
export const mendCost = u => Math.ceil((1 - u.hp) * TYPES[u.type].cost * .45);
export function mend(c, u) { const n = mendCost(u); if (!n || c.gold < n) return false; c.gold -= n; u.hp = 1; return true; }
export const gearCost = (u, k) => 50 + 45 * u[k];
export function gear(c, u, k) { const n = gearCost(u, k); if (u[k] >= 3 || c.gold < n) return false; c.gold -= n; u[k]++; return true; }
export const owed = u => Math.max(0, u.lv - 1 - u.perks.length);
export function perkOffer(u) { const l = perksFor(u.type).filter(p => !u.perks.includes(p)); return l.length < 3 ? l : [l[(u.uid + u.perks.length) % l.length], l[(u.uid + u.perks.length + 1) % l.length]]; }
export function takePerk(u, p) { if (!owed(u) || !perkOffer(u).includes(p)) return false; u.perks.push(p); return true; }
export function startBattle(c, id, uids, auto = false) {
  const m = MISSIONS[id], b = newBattle({ terrain: m.terrain, goal: m.goal, waves: m.waves, seed: c.seed * 131 + c.step * 17 + c.tries * 7 + 5 });
  const list = uids.map(i => c.roster.find(u => u.uid === i)).filter(Boolean).slice(0, m.cap), fore = list.filter(u => !TYPES[u.type].range), back = list.filter(u => TYPES[u.type].range);
  const row = (l, z) => l.forEach((u, i) => { const x = (i - (l.length - 1) / 2) * 14; addUnit(b, { ...u, side: 0, x, z, ai: auto ? 'advance' : null }); });
  // Riders stand on the wings.
  const foot = fore.filter(u => TYPES[u.type].kind !== 'ride'), ride = fore.filter(u => TYPES[u.type].kind === 'ride'), cut = Math.floor(ride.length / 2);
  row([...ride.slice(0, cut), ...foot, ...ride.slice(cut)], m.goal.k === 'hold' ? 8 : 22); row(back, m.goal.k === 'hold' ? 16 : 30);
  for (const s of m.foes) addUnit(b, { side: 1, ...s });
  for (const s of m.guests || []) addUnit(b, { side: 0, ...s }).guest = true;
  if (m.goal.k === 'escort') addUnit(b, { type: 'wagon', side: 0, x: -52, z: 24, a: 1.7, ai: 'wagon' });
  return b;
}
export function settle(c, id, b) {
  const m = MISSIONS[id], out = { win: b.over.win, why: b.over.why, pay: 0, loot: 0, units: [], lost: [], unlock: [] };
  if (!b.over.win) { c.tries++; out.pay = 45; c.gold += 45; return out; } // odd jobs, so a broke company can recover
  out.pay = m.pay; out.loot = Math.round(b.units.filter(u => u.side === 1 && u.state === 'dead').reduce((n, u) => n + 12 + u.lv * 4, 0)); c.gold += out.pay + out.loot;
  for (const s of b.units.filter(u => u.uid)) {
    const u = c.roster.find(r => r.uid === s.uid);
    if (s.state === 'dead') { c.roster = c.roster.filter(r => r !== u); c.fallen.push({ name: u.name, type: u.type, at: m.title }); out.lost.push(u); continue; }
    const before = u.lv, share = s.hp / s.maxHp; u.xp += Math.round(35 + s.dealt * .28); while (u.lv < MAXLV && u.xp >= XP[u.lv + 1]) u.lv++;
    u.hp = Math.min(1, share + (1 - share) * .5); u.wins++; out.units.push({ uid: u.uid, name: u.name, type: u.type, up: u.lv > before, lv: u.lv, left: share });
  }
  for (const u of c.roster) if (!b.units.some(s => s.uid === u.uid)) u.hp = Math.min(1, u.hp + .5);
  out.unlock = m.unlock.filter(t => !c.unlocked.includes(t)); c.unlocked.push(...out.unlock); c.done.push(id); c.step++; c.tries = 0; if (c.step >= STEPS.length) c.finished = true; return out;
}
// A plain automatic manager, for testing the campaign's difficulty.
export function autoCamp(c) {
  for (const u of c.roster) while (owed(u)) takePerk(u, perkOffer(u)[0]);
  for (const u of c.roster) if (u.hp < .9) mend(c, u);
  const cap = MISSIONS[STEPS[c.step][0]].cap, like = ['firemage', 'watermage', 'lancers', 'glazed', 'tollers', 'pincers', 'anvils', 'fowlers', 'archers', 'shellbacks', 'sherds', 'wickmen', 'pitchers'];
  for (let i = 0; i < 8 && c.roster.length < cap; i++) { const shots = c.roster.filter(u => TYPES[u.type].range).length, t = like.filter(k => canHire(c, k) === true && (!TYPES[k].range || isMage(k) || shots < c.roster.length * .35))[0]; if (!t) break; hire(c, t); }
  if (c.roster.length >= cap) for (let i = 0; i < 20; i++) { const u = [...c.roster].sort((a, b) => a.arm + a.wep - b.arm - b.wep)[0]; if (!gear(c, u, u.arm <= u.wep ? 'arm' : 'wep')) break; }
}
