// Factions, units and cards. Effects live in sim.mjs, keyed by the same names.
export const ENERGY = {
  E: { name: 'Essence', color: '#8f8bff', glyph: '◆' },
  V: { name: 'Voltage', color: '#ffc247', glyph: '⚡' },
  B: { name: 'Biomass', color: '#74cf6c', glyph: '❧' },
  F: { name: 'Flux', color: '#ff5f8a', glyph: '✹' },
};
export const TERRAIN = { E: 'Crystal', V: 'Copper', B: 'Grove', F: 'Ember' };

export const FACTIONS = {
  imp: { name: 'Brass Imperium', color: '#f0a92b', dark: '#7a4a10', en: ['V', 'E'], cmd: 'marshal', units: ['guard', 'dragoon', 'frigate'], sig: ['deathray', 'pressure'],
    line: 'Drilled automata, long guns and a warship. Shock locks enemies down.',
    trait: 'Drill: regrouping also gives 1 Voltage.' },
  nez: { name: 'Nezumi Clans', color: '#e2492f', dark: '#6d1a12', en: ['B', 'F'], cmd: 'daimyo', units: ['clanrat', 'samurai', 'brood'], sig: ['shadow', 'dishonour'],
    line: 'A cheap, fast swarm that gnaws through bridges and never fears a loss.',
    trait: 'Swarm: 1 more token every round. 1 extra die per other friend beside the target, up to 2.' },
  cho: { name: 'Choir of the Unmade', color: '#a45cf2', dark: '#3f1a73', en: ['F', 'E'], cmd: 'hierophant', units: ['acolyte', 'rift', 'idol'], sig: ['voidrift', 'drain'],
    line: 'Fragile cultists who swap places, open holes and let the void do the killing.',
    trait: 'Unmaking: gain 1 Flux whenever one of your units dies.' },
  ver: { name: 'Verdant Works', color: '#1fb59a', dark: '#0b4b46', en: ['B', 'V'], cmd: 'grafter', units: ['spore', 'thornback', 'golem'], sig: ['lifesurge', 'tangle'],
    line: 'Grafted machines that heal, grow and drag prey off the edge.',
    trait: 'Regrowth: every unit heals 1 at the start of each round.' },
};

// rng 1 is melee. ab: e = energy type, c = cost, tg = target rule, step = used instead of moving, then may still strike.
export const UNITS = {
  marshal: { name: 'Marshal Cogsworth', cost: 4, hp: 6, atk: 3, rng: 1, mv: 3, def: 1, cmd: 1, ab: { id: 'baton', name: 'Shock Baton', e: 'V', c: 1, tg: 'strike', d: 'Strike. A survivor is shocked.' } },
  guard: { name: 'Brass Guardsman', cost: 2, hp: 3, atk: 2, rng: 3, mv: 2, def: 1, ab: { id: 'over', name: 'Overcharge', e: 'V', c: 1, tg: 'strike', d: 'Strike with 2 extra dice, then take 1 damage.' } },
  dragoon: { name: 'Clockwork Dragoon', cost: 3, hp: 4, atk: 3, rng: 1, mv: 4, def: 0, ab: { id: 'lance', name: 'Lance Charge', e: 'V', c: 1, tg: 'strike', d: 'Strike with 1 extra die per hex moved this turn, up to 3.' } },
  frigate: { name: 'Sky Frigate', cost: 5, hp: 5, atk: 3, rng: 3, mv: 3, def: 1, fly: 1, ab: { id: 'chain', name: 'Chain Lightning', e: 'V', c: 2, tg: 'strike', d: 'Strike, then arc to 2 more enemies, each within 2 hexes of the last.' } },

  daimyo: { name: 'Daimyo Blackfang', cost: 3, hp: 6, atk: 3, rng: 1, mv: 3, def: 1, cmd: 1, ab: { id: 'drum', name: 'War Drum', e: 'B', c: 1, tg: 'self', d: 'Adjacent friends are ready to act again and shake off shock.' } },
  clanrat: { name: 'Clanrats', cost: 2, hp: 3, atk: 2, rng: 1, mv: 3, def: 0, n: 2, ab: { id: 'gnaw', name: 'Gnaw Through', e: 'F', c: 1, tg: 'bridge', d: 'Drop an adjacent skyway hex and anyone standing on it.' } },
  samurai: { name: 'Blade-Tail Samurai', cost: 2, hp: 3, atk: 3, rng: 1, mv: 4, def: 0, ab: { id: 'lucky', name: 'Lucky Strike', e: 'F', c: 1, tg: 'strike', d: 'Two times in three the strike does double damage. Otherwise it misses.' } },
  brood: { name: 'Broodmother', cost: 3, hp: 6, atk: 2, rng: 1, mv: 2, def: 0, ab: { id: 'litter', name: 'Litter', e: 'B', c: 1, tg: 'self', d: 'Birth 2 ratlings beside her.' } },
  assassin: { name: 'Shadow Assassin', cost: 3, hp: 3, atk: 3, rng: 1, mv: 3, def: 0, ab: { id: 'lucky', name: 'Lucky Strike', e: 'F', c: 1, tg: 'strike', d: 'Two times in three the strike does double damage. Otherwise it misses.' } },
  ratling: { name: 'Ratling', cost: 1, hp: 1, atk: 1, rng: 1, mv: 3, def: 0 },

  hierophant: { name: 'The Hierophant', cost: 4, hp: 4, atk: 2, rng: 3, mv: 3, def: 0, cmd: 1, ab: { id: 'bolt', name: 'Chaos Bolt', e: 'F', c: 2, tg: 'range4', d: 'Deal 1 to 4 damage within 4 hexes. If it kills, the ground falls too.' } },
  acolyte: { name: 'Choir Acolyte', cost: 2, hp: 2, atk: 2, rng: 2, mv: 3, def: 0, ab: { id: 'blink', name: 'Blink', e: 'E', c: 1, tg: 'blink', step: 1, d: 'Instead of moving, teleport up to 4 hexes. May still strike.' } },
  rift: { name: 'Riftwalker', cost: 4, hp: 3, atk: 2, rng: 1, mv: 3, def: 0, fly: 1, ab: { id: 'warp', name: 'Reality Warp', e: 'F', c: 3, tg: 'swap', d: 'Swap places with any unit within 3 hexes, even over the void.' } },
  idol: { name: 'Storm Idol', cost: 4, hp: 5, atk: 3, rng: 3, mv: 1, def: 1, ab: { id: 'storm', name: 'Chaos Storm', e: 'F', c: 2, tg: 'self', d: 'Roll 2 dice at every other unit within 2 hexes, friend or foe.' } },

  grafter: { name: 'Chief Grafter', cost: 4, hp: 6, atk: 3, rng: 2, mv: 3, def: 1, cmd: 1, ab: { id: 'regen', name: 'Regenerate', e: 'B', c: 1, tg: 'heal', d: 'Heal a friend within 3 hexes by 3 and clear its shock.' } },
  spore: { name: 'Sporeling', cost: 2, hp: 4, atk: 3, rng: 1, mv: 4, def: 0, ab: { id: 'toxic', name: 'Toxic Cloud', e: 'B', c: 1, tg: 'self', d: 'Adjacent hexes turn toxic: 1 damage to enemies now and for 2 rounds.' } },
  thornback: { name: 'Thornback', cost: 2, hp: 6, atk: 3, rng: 1, mv: 3, def: 1, ab: { id: 'grow', name: 'Rapid Growth', e: 'B', c: 1, tg: 'self', d: 'Gain 1 die, 1 health and 1 maximum health for good, up to 3 times.' } },
  golem: { name: 'Magnet Golem', cost: 3, hp: 7, atk: 4, rng: 1, mv: 2, def: 0, ab: { id: 'pull', name: 'Magnetic Pull', e: 'V', c: 1, tg: 'pull', d: 'Drag an enemy within 4 hexes up to 3 closer. Over void, it falls. If it ends adjacent, strike it.' } },
};

// Permanent cards: always in reach, never used up. Each still costs the token.
// Bridges and land cost 1 energy a hex.
export const BASICS = {
  bridge: { name: 'Bridge', max: 5, d: 'Lay up to 5 hexes of skyway from your territory, for 1 energy each.' },
  land: { name: 'Raise land', max: 4, d: 'Raise up to 4 hexes beside your territory, of the same ground, for 1 energy each.' },
  up: { name: 'Upgrade core', cost: 5, d: 'Heals the core and gives 3 more health and 1 more hex of deploy range. At level 3, units deployed in its range arrive as veterans.' },
};
export const CORE_MAX = 3;

// surge = [type, amount]: bonus when that much of the cost is paid in that type.
export const CARDS = {
  landrise: { name: 'Landrise', cost: 1, tg: 'land', d: 'Raise 4 hexes of land touching your territory.' },
  skyway: { name: 'Skyway', cost: 1, tg: 'way', d: 'Bridge up to 4 hexes of void from your territory. Anyone can cross. A meteor always drops it.' },
  anchor: { name: 'Horizon Anchor', cost: 3, burn: 2, tg: 'anchor', d: 'Found a new core and its island, touching your territory and 3 or more hexes from any core.' },
  dynamo: { name: 'Dynamo', cost: 2, tg: 'build', b: 'dynamo', d: 'Makes 1 energy each round, of the type its ground holds.' },
  turret: { name: 'Coil Turret', cost: 2, tg: 'build', b: 'turret', d: 'Rolls 2 dice at the nearest enemy within 3 hexes at the end of each round.' },
  spire: { name: 'Command Spire', cost: 3, burn: 2, tg: 'build', b: 'spire', d: 'Adds 1 of your tokens to the bag every round.' },
  meteor: { name: 'Meteor', cost: 3, burn: 2, tg: 'meteor', surge: ['F', 2], d: '3 dice at a hex within 5 of your units or cores. If nothing is left standing the hex falls.', s: 'Also 1 die at each neighbour.' },
  rally: { name: 'Rally', cost: 1, tg: null, d: 'Drop 2 extra tokens of yours into the bag this round.' },

  deathray: { name: 'Death Ray', cost: 3, burn: 2, tg: 'ray', surge: ['V', 2], d: '5 dice at an enemy within 4 hexes of your units. Your nearest unit takes 1 damage.', s: 'No backfire.' },
  pressure: { name: 'Pressure Release', cost: 2, tg: 'own', surge: ['E', 1], d: 'Blast every enemy beside one of your units 2 hexes away. Over void, they fall.', s: 'Survivors are shocked.' },
  shadow: { name: 'Shadow Step', cost: 3, burn: 2, tg: 'shadow', unit: 'assassin', d: 'Deploy an assassin on any free land beside an enemy.' },
  dishonour: { name: 'Death Before Dishonour', cost: 1, tg: 'own', surge: ['B', 1], d: 'One of your units dies. Each enemy unit, building and core beside it faces 3 dice.', s: 'Two ratlings crawl out.' },
  voidrift: { name: 'Void Rift', cost: 3, burn: 2, tg: 'enemy', surge: ['F', 2], d: 'Hurl any enemy unit to a random patch of land and shock it.', s: 'It takes 2 damage first.' },
  drain: { name: 'Mana Drain', cost: 1, tg: null, d: 'Steal 2 energy from each rival and draw a card.' },
  lifesurge: { name: 'Lifesurge', cost: 2, tg: null, surge: ['B', 2], d: 'All your units heal 2 and shake off shock.', s: 'Draw 2 cards.' },
  tangle: { name: 'Tangle', cost: 2, tg: 'tangle', surge: ['B', 1], d: 'Vines burst from a hex and its neighbours within 4 of your units. Enemies there are shocked and the land gains cover.', s: 'Each enemy also faces 1 die.' },
};
for (const [k, u] of Object.entries(UNITS)) if (!CARDS[k]) CARDS[k] = { name: u.name, cost: u.cost, burn: u.cost > 3 ? 2 : 1, tg: 'summon', unit: k };

export const DECK = f => {
  const F = FACTIONS[f], out = [];
  const add = (k, n) => { while (n--) out.push(k); };
  add(F.units[0], 3); add(F.units[1], 3); add(F.units[2], 2); add(F.sig[0], 2); add(F.sig[1], 2);
  add('landrise', 1); add('skyway', 2); add('anchor', 1); add('dynamo', 2); add('turret', 2); add('spire', 1); add('meteor', 2); add('rally', 2);
  return out;
};
export const BUILDINGS = { dynamo: { name: 'Dynamo', hp: 2 }, turret: { name: 'Coil Turret', hp: 3 }, spire: { name: 'Command Spire', hp: 3 } };
