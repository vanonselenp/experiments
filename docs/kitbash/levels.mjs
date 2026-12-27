// The three missions. Positions are in toy units: x east, z south. See world.mjs for solids.
import { box, cyl, ramp } from './world.mjs';
const legs = (x, z, w, d, h, r, look, o = {}) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => { const c = Math.cos(o.r || 0), s = Math.sin(o.r || 0), a = i * w / 2, b = j * d / 2; return box(x + a * c + b * s, z - a * s + b * c, r, r, h, look, o); });
const chair = (x, z, r = 0) => [...legs(x, z, 6, 6, 9, .9, 'leg', { r }), box(x, z, 7.4, 7.4, 9.8, 'seat', { y0: 9, r }), box(x + Math.sin(r) * 3.3, z + Math.cos(r) * 3.3, 7.2, .7, 19, 'chairback', { y0: 12, r })];

const kitchen = {
  id: 'kitchen', name: 'Crumbs on the Floor', place: 'The kitchen, 23:40', theme: 'kitchen',
  brief: ['The Mudtusk Horde came in through the cat flap and pitched camp in the spilled cereal.', 'Cross the kitchen, fetch the fizz crate from behind the fridge and open the way to the garage.'],
  after: 'The cat flap swings shut behind you. The garage smells of oil and goblin.',
  bounds: { x0: -46, x1: 46, z0: -30, z1: 30 }, start: { x: -38, z: 25, a: 2.4 },
  solids: [
    box(-36, -24, 11, 12, 34, 'fridge'), box(-8, -25, 45, 10, 17, 'cabinet'), box(20.5, -25, 12, 10, 17, 'oven'), box(36.5, -25, 20, 10, 17, 'cabinet'),
    ...legs(12, 3, 19, 12, 15, 1.7, 'leg'), box(12, 3, 24, 17, 16.2, 'tabletop', { y0: 15 }),
    ...chair(9, 15.5), ...chair(28, 4, Math.PI / 2), ...chair(-5, 3, -Math.PI / 2 + .3),
    // Western floor: the spill
    box(-28, 16, 7.5, 2.2, 1.25, 'cereal', { r: .25 }), box(-19, 24.5, 2.4, 7, 9.5, 'cerealbox', { r: .2 }), cyl(-33, 9, 1.9, 1.25, 'tuna'), cyl(-22, 6, 1.7, 3.6, 'can', { c: 0xb8402c }),
    box(-14, 13, 8.5, 1.5, 1.3, 'rollingpin', { r: -.35 }), cyl(-40, 14, 1.5, 3.2, 'can', { c: 0x3a7c86 }), box(-20, -3, 3.4, 2.3, 1.2, 'sponge', { r: .4 }), box(-38, -1, 7, 5, 1.2, 'book', { c: 0x8a3340, r: .15 }),
    box(-16, -8.5, 5.2, 3.2, 3.8, 'toaster', { r: .3 }), cyl(-34, -9, 1.9, 1.25, 'tuna'), box(-6, -9, 8, 2.6, 1.25, 'eggs', { r: .1 }), cyl(-41, -11, 1.3, 2.8, 'can', { c: 0x7a9a3c }),
    // Under the table
    box(12, 1, 6, 2, 1.3, 'matchbox', { r: .2 }), cyl(6, 7.5, 1.8, 2.4, 'mug', { c: 0xd9a441 }), box(17.5, -5.5, 5, 2, 1.25, 'butter', { r: -.3 }), cyl(17.5, 7, 1.7, 1.25, 'tuna'), box(4, -8.5, 6.5, 1.6, 1.3, 'rollingpin', { r: .5 }),
    // Cookbook tower by the oven, with a ruler for a ramp
    box(31, -14.5, 8, 7, 1.5, 'book', { c: 0x2f5d73, nocover: true }), box(31, -14.5, 7.6, 6.6, 3, 'book', { y0: 1.5, c: 0xc0872b }), ramp(22.6, -14.5, 9, 2.8, .02, 3, 'ruler'), cyl(32.5, -13, 1, 4.6, 'salt', { y0: 3 }),
    // Eastern door and the dog's dinner
    cyl(39, 10, 2.8, 1.3, 'dogbowl', { c: 0xc4452e }), cyl(33, 17, 2.8, 1.3, 'dogbowl', { c: 0x35688f }), box(21, 22, 7.5, 2.2, 1.25, 'cereal', { r: -.5, c: 0x3b7f5c }), box(41, 22.5, 3, 6, 8, 'milk'), cyl(24, 14.5, 1.6, 3.4, 'can', { c: 0xc99a2e }), box(37, -6, 4.4, 2, 1.25, 'butter', { r: .8 }), box(3, 24, 6, 3, 1.3, 'sponge', { r: -.1, c: 0x8dbb5b }), cyl(43, -3, 1.2, 3, 'can', { c: 0x7b5aa6 }),
  ],
  items: [
    { k: 'ammo', x: -30, z: 24 }, { k: 'glue', x: -43, z: 17 }, { k: 'bits', x: -16.5, z: 26 }, { k: 'ammo', x: -36, z: 3.5 }, { k: 'bits', x: -43.7, z: -27.5, b: 20 }, { k: 'ammo', x: -10, z: -11.5 }, { k: 'glue', x: 1, z: -11 }, { k: 'ammo', x: 12, z: 8 },
    { k: 'gun', id: 'pegrifle', x: 33.5, z: -16, high: 4 }, { k: 'bits', x: 29, z: -16.5, high: 4 }, { k: 'ammo', x: 35, z: 1 }, { k: 'glue', x: 43.5, z: 6 }, { k: 'bomb', x: 26, z: 25 }, { k: 'blade', id: 'sabre', x: -26, z: 8.5 }, { k: 'bits', x: 44, z: 27 }, { k: 'ammo', x: 41, z: 13.5 },
  ],
  hazards: [{ k: 'vacuum', path: [[6, -15], [-26, -15], [-27.5, 6], [-26, -15]] }],
  groups: [
    { id: 'spill', at: 0, units: [['goblin', -16, 17, 1], ['goblin', -13, 18, 4], ['slinger', -20, 3, -.6], ['slinger', -13, 11, 0]] },
    { id: 'spill2', at: 0, units: [['orc', -21.5, .5, .3], ['goblin', -31, 0, .4], ['slinger', -34, -4, .2], ['goblin', -18, 1.5, .2]] },
    { id: 'fridge', at: 1, units: [['slinger', -13, -11, -1], ['slinger', -33, -11.5, 0], ['orc', -40, -15, .2], ['goblin', -33, -14, .6], ['orc', -22, -13, -.8], ['goblin', -24, -12, -.8]] },
    { id: 'table', at: 2, units: [['bowman', 12, -1, -1.4], ['slinger', 4, -10, -1.4], ['goblin', 8, 4, -1.4], ['goblin', 13, 6, 0], ['orc', 16, 2, -1.6], ['orc', 9.5, -2, -1.4], ['goblin', 7, 1, -1.4], ['bowman', 20, 6, -1.4], ['slinger', 29, -14, -1.4]] },
  ],
  objectives: [
    { k: 'clear', groups: ['spill', 'spill2'], text: 'Clear the cereal spill', say: [['Dial', 'Goblins in the cornflakes, Sarge. They haven’t seen us.'], ['Moss', 'Send us to cover with 1. We’ll pin them, you go round the side.']] },
    { k: 'use', time: 2.5, points: [{ x: -43.6, z: -24, label: 'Grab the fizz crate', look: 'crate' }], text: 'Fetch the fizz crate from behind the fridge', cp: { x: -24, z: 12, a: 3.4 }, say: [['Patch', 'Fizz crate’s behind the fridge. Mind the vacuum, it doesn’t mind you.']] },
    { k: 'clear', groups: ['table'], text: 'Break the camp under the table', cp: { x: -26, z: -13, a: 1.5 }, say: [['Dial', 'Main camp’s under the table. There’s one up on the cookbooks, too.']] },
    { k: 'hold', x: 41, z: 2, r: 9, time: 48, text: 'Hold the cat flap while Dial picks the latch', cp: { x: 30, z: 9, a: 1.6 }, say: [['Dial', 'Latch is stiff. Keep them off the cat flap!']],
      waves: [{ t: 2, units: [['goblin', 23, 27], ['goblin', 26, 28], ['slinger', 20, 26]] }, { t: 18, units: [['orc', 25, -10], ['goblin', 23, -12], ['slinger', 20, -11]] }, { t: 33, units: [['bowman', 21, 27], ['goblin', 24, 27], ['orc', 27, 27]] }] },
  ],
};

const tyre = (x, z, r) => box(x, z, 3.2, 9.5, 9.5, 'tyre', { r });
const garage = {
  id: 'garage', name: 'Spare Parts', place: 'The garage, 01:15', theme: 'garage',
  brief: ['The Horde is building mousetrap catapults under the car. Three of them, all pointing at the toy shelf.', 'Cut the springs, then deal with their foreman. He is called Big Chopper. He earned it.'],
  after: 'Big Chopper is now several small choppers. Cold air comes in under the garage door.',
  bounds: { x0: -45, x1: 45, z0: -32, z1: 32 }, start: { x: -40, z: 26, a: 2 },
  solids: [
    // The car, parked nose west
    tyre(-12, -15.2, Math.PI / 2), tyre(-12, 5.2, Math.PI / 2), tyre(27, -15.2, Math.PI / 2), tyre(27, 5.2, Math.PI / 2), box(8, -5, 62, 24, 17, 'car', { y0: 5.2 }),
    // Workbench on the north wall
    ...legs(-26, -26.5, 24, 8, 26, 1.8, 'leg'), box(-26, -26.5, 28, 11, 27.5, 'benchtop', { y0: 26 }), box(33, 22, 1.4, 18, 24, 'shelf'),
    // West: paint, boxes and a skateboard
    cyl(-33, 18, 2.8, 5.4, 'paint', { c: 0x3b7a9c }), cyl(-27.5, 21, 2.8, 5.4, 'paint', { c: 0xc2492f }), box(-22, 13, 9, 2.4, 1.3, 'plank', { r: .3 }), cyl(-38, 9, 2.1, 1.3, 'tape'), box(-31, 2, 6.5, 4.6, 5, 'carton', { r: -.25 }), box(-40, -5, 5, 5, 3.6, 'carton', { r: .1 }), cyl(-24, -4, 2.1, 1.25, 'tape'),
    box(-35, -15, 6, 2.2, 1.25, 'brickred', { r: .4 }), cyl(-22, -17, 1.7, 3.4, 'jar'), box(-28, -21, 5.4, 2.2, 1.25, 'brickred', { r: -.2 }),
    // Toolbox platform with a plank up
    box(-7, 22, 11, 5.5, 3.4, 'toolbox'), ramp(-18, 22, 11, 2.6, .02, 3.4, 'plankramp'), cyl(-5.5, 21, .9, 4.7, 'salt', { y0: 3.4 }),
    // Under the car
    box(-1, -4, 6, 2.2, 1.25, 'brickred', { r: 1.4 }), box(7, 1, 5, 2.4, 1.3, 'sponge', { r: .2, c: 0xd6b64c }), cyl(14, -8, 2.1, 1.25, 'tape'), cyl(20, 0, 1.6, 3.2, 'can', { c: 0x777f86 }), box(5, -11, 6, 2.2, 1.25, 'brickred', { r: -.5 }),
    // East and south
    box(12, 14, 7, 2.2, 1.25, 'brickred', { r: .1 }), cyl(21, 19, 2.8, 5.4, 'paint', { c: 0xd8b13c }), box(5, 27, 6, 5, 4.4, 'carton', { r: .2 }), cyl(17, 27, 2.1, 1.3, 'tape'), box(39, 5, 5.5, 4, 4.4, 'carton', { r: .3 }), box(37, -14, 6, 2.2, 1.25, 'brickred', { r: 1 }), cyl(41, -22, 2.8, 5.4, 'paint', { c: 0x6a8d4a }), box(18, -24, 7, 2.4, 1.3, 'plank', { r: -.2 }), box(4, -25, 6, 4.6, 5, 'carton', { r: .3 }), cyl(28, -26, 1.7, 3.4, 'jar'), box(-10, -24, 6, 2.2, 1.25, 'brickred', { r: .2 }),
  ],
  traps: [{ x: -28, z: 8, r: .5 }, { x: -17, z: 1, r: 1.2 }, { x: 1, z: 15, r: 0 }, { x: 13, z: -2, r: 2 }, { x: 33, z: -8, r: .8 }, { x: 10, z: -20, r: .2 }, { x: -31, z: -9, r: 1.1 }],
  items: [
    { k: 'ammo', x: -36, z: 13 }, { k: 'glue', x: -43, z: 3 }, { k: 'bits', x: -42.5, z: -28 }, { k: 'gun', id: 'straw', x: -7, z: 23.4, high: 5 }, { k: 'ammo', x: -10, z: 21, high: 5 }, { k: 'blade', id: 'fork', x: -38, z: -24 }, { k: 'ammo', x: -19, z: -11 }, { k: 'glue', x: 1, z: -8 }, { k: 'ammo', x: 17, z: -4 }, { k: 'bomb', x: 9, z: 24 }, { k: 'bits', x: 1, z: 29.5 }, { k: 'bomb', x: -40, z: -9.5 },
    { k: 'ammo', x: 40, z: 9 }, { k: 'glue', x: 43, z: -4 }, { k: 'bits', x: 42.5, z: -28.5, b: 20 }, { k: 'ammo', x: 23, z: -28 }, { k: 'glue', x: 8, z: -28.5 },
  ],
  groups: [
    { id: 'gate', at: 0, units: [['goblin', -26, 10, -.6], ['goblin', -20, 9, -.4], ['slinger', -30, -2, 0], ['shield', -24, 6, -.5], ['slinger', -9, 22, -1.5], ['goblin', -34, 5, -.2], ['orc', -27, 5.5, -.5]] },
    { id: 'under', at: 1, units: [['bowman', -21, -14, -.4], ['orc', -27, -17, 0], ['goblin', -24, -20, .4], ['slinger', 6, -1, -1.5], ['goblin', 3, -5, -1.5], ['shield', 9, -5, -1.5], ['bowman', 15, -10, -1.5], ['slinger', 13, 16, -1.5], ['goblin', 8, 17, -1.5], ['orc', 11, 19, -1.4], ['goblin', 15, 18, -1.4], ['goblin', 11, -7, -1.4]] },
    { id: 'chief', at: 2, units: [['chief', 34, -20, -1], ['goblin', 30, -18, -1], ['goblin', 36, -17, -1], ['slinger', 19, -26, -1], ['bowman', 38, -12, -1.3]] },
  ],
  objectives: [
    { k: 'clear', groups: ['gate'], text: 'Clear the paint tins', say: [['Moss', 'Mousetraps, all over. Lead a goblin across one if you like a laugh.'], ['Patch', 'That one with the lid shrugs off corks. Get behind him.']] },
    { k: 'use', time: 2.2, points: [{ x: -27, z: -14.5, label: 'Cut the spring', look: 'catapult' }, { x: 9, z: -4.5, label: 'Cut the spring', look: 'catapult' }, { x: 12, z: 21, label: 'Cut the spring', look: 'catapult' }], text: 'Cut the springs on three catapults', cp: { x: -31, z: 9, a: 2.6 }, say: [['Dial', 'Three catapults. One by the bench, one under the car, one past the bricks.']] },
    { k: 'clear', groups: ['chief'], text: 'Break Big Chopper', cp: { x: 22, z: 12, a: 2.6 }, say: [['Big Chopper', 'WHO CUT MY SPRINGS?'], ['Moss', 'He winds up slow, Sarge. Block just as it lands.']] },
  ],
};

const yard = {
  id: 'yard', name: 'The Sandpit', place: 'The back yard, 05:30', theme: 'yard',
  brief: ['Warlord Gutgrin has a castle in the sandpit and every goblin the Horde has left.', 'Cross the patio, shut off the sprinkler, break the gate. Be back in the box before breakfast.'],
  after: 'The sun is up. Somebody small is coming down the stairs. Eleven, ten, nine: back in the box, everyone, and hold your poses.',
  bounds: { x0: -48, x1: 48, z0: -36, z1: 36 }, start: { x: -42, z: 30, a: 2.3 },
  solids: [
    // Patio
    cyl(-32, 23, 3.4, 6, 'pot'), cyl(-22, 29, 2.6, 4.6, 'pot'), box(-26, 15, 8, 2.4, 1.3, 'plank', { r: .4 }), cyl(-38, 13, 2.2, 1.3, 'tape', { c: 0x4f8a4a }), box(-14, 22, 6, 2.4, 1.25, 'brickred', { r: 1.2 }), box(-34, 3, 7, 2.6, 1.3, 'brickred', { r: -.2 }),
    ...chair(-16, 9, .6), cyl(-8, 30, 3, 6, 'ball'), box(-43, -6, 4, 6, 3.8, 'crate2', { r: .1 }),
    // Lawn
    box(-22, -4, 9, 1.8, 1.3, 'log', { r: .5 }), cyl(-10, -3, 2.4, 1.3, 'frisbee'), cyl(-30, -16, 2.6, 10, 'gnome'), box(-18, -20, 7, 2, 1.3, 'log', { r: -.4 }), box(-5, 13, 10, 4.4, 4.2, 'truck', { r: .25 }), cyl(3, 1, 1.8, 1.25, 'stone'), box(-6, -15, 5, 2.6, 1.3, 'stone2', { r: .3 }), cyl(-38, -26, 3, 5.4, 'pot'), box(2, -27, 8, 2, 1.3, 'log', { r: .2 }), cyl(6, 24, 2.2, 1.3, 'stone'), box(-12, -31, 4, 3, 3.6, 'crate2'),
    // Sandpit wall with two gaps
    box(14, 22, 1.8, 20, 2.6, 'sleeper'), box(14, -.5, 1.8, 13, 2.6, 'sleeper'), box(14, -23.5, 1.8, 21, 2.6, 'sleeper'),
    // Castle
    cyl(34, -20, 5, 8, 'tower'), cyl(34, 14, 5, 8, 'tower'), box(34, -11.5, 3, 9, 4.2, 'sandwall'), box(34, 5.5, 3, 9, 4.2, 'sandwall'), box(22, -11, 5, 2.2, 1.3, 'sandbag', { r: 1.5 }), box(21, 6, 5, 2.2, 1.3, 'sandbag', { r: 1.5 }), box(27, -3, 4.6, 2.2, 1.3, 'sandbag', { r: 1.55 }), cyl(23, 18, 2.4, 4, 'bucket'), box(25, 26, 7, 2.2, 1.3, 'spade', { r: .3 }), cyl(19.5, -25, 2.4, 4, 'bucket', { c: 0x3f78b5 }), box(20, -31, 5, 2.2, 1.3, 'sandbag', { r: .1 }),
    cyl(43, -12, 1.8, 1.3, 'stone'), cyl(43, 8, 1.8, 1.3, 'stone'), box(41.5, -28, 4, 2, 1.3, 'sandbag', { r: .8 }), box(41, 24, 5, 2.2, 1.3, 'sandbag', { r: -.6 }),
    // Watch post reached by a lolly-stick ramp
    box(24, -16.5, 6, 4.6, 2.7, 'crate2', { nocover: true }), ramp(24, -22.4, 7.4, 2.6, .02, 2.7, 'plankramp', { r: -Math.PI / 2 }),
  ],
  items: [
    { k: 'ammo', x: -36, z: 27 }, { k: 'glue', x: -45, z: 18 }, { k: 'bits', x: -19, z: 33 }, { k: 'ammo', x: -29, z: 8 }, { k: 'blade', id: 'maul', x: -31, z: -20 }, { k: 'bits', x: -44, z: -32, b: 20 }, { k: 'ammo', x: -14, z: 5 }, { k: 'glue', x: -5, z: 17.5 }, { k: 'gun', id: 'spring', x: -12, z: -27.5 }, { k: 'ammo', x: 2, z: -11 }, { k: 'bomb', x: -2, z: 8 }, { k: 'bomb', x: 8, z: 32 }, { k: 'ammo', x: 8, z: 15 }, { k: 'glue', x: 6, z: -30 },
    { k: 'ammo', x: 22, z: 29 }, { k: 'glue', x: 27, z: -29 }, { k: 'ammo', x: 25, z: -17, high: 4 }, { k: 'bits', x: 44, z: 32, b: 20 }, { k: 'ammo', x: 41, z: 13 }, { k: 'glue', x: 44, z: -20 }, { k: 'ammo', x: 41, z: -24 },
  ],
  hazards: [{ k: 'sprinkler', x: -4, z: -7, r: 19 }],
  groups: [
    { id: 'patio', at: 0, units: [['goblin', -26, 19, -.8], ['goblin', -22, 18, -.8], ['slinger', -14, 26, -1.2], ['shield', -23, 11, -.6], ['slinger', -31, 1, -.3], ['bowman', -36, 0, 0]] },
    { id: 'lawn', at: 1, units: [['orc', -20, -7, -.4], ['bowman', -15, -23, -.4], ['slinger', 4, -2, -1.4], ['goblin', 0, 4, -1], ['goblin', -2, -18, -1], ['orc', 4, -14, -1.4]] },
    { id: 'gate', at: 2, units: [['bowman', 24, -11, -1.5], ['bowman', 23, 6, -1.5], ['shield', 18, 9, -1.5], ['shield', 18, -9, -1.5], ['slinger', 25, -16, -1.5], ['goblin', 28, 0, -1.5], ['goblin', 28, -6, -1.5], ['orc', 25, 21, -1.5]] },
    { id: 'warlord', at: 3, units: [['warlord', 42, -2, -1.57], ['goblin', 40, 4, -1.5], ['goblin', 40, -8, -1.5], ['bowman', 42, 10, -1.5]] },
  ],
  calls: [['goblin', 45, -30], ['goblin', 45, 30], ['orc', 44, -31], ['slinger', 44, 31]],
  objectives: [
    { k: 'clear', groups: ['patio'], text: 'Clear the patio', say: [['Patch', 'Grass as tall as a helmet. I hate outdoors.'], ['Dial', 'Clipbow by the bricks. Pin him with 2 and go round.']] },
    { k: 'use', time: 3, points: [{ x: -4, z: -5.6, label: 'Turn off the sprinkler', look: 'none', stops: 'sprinkler' }], text: 'Reach the sprinkler and turn it off', cp: { x: -30, z: 8, a: 2.6 }, say: [['Moss', 'Sprinkler goes round. Hide behind something when it comes past.']] },
    { k: 'clear', groups: ['gate'], text: 'Break into the sandpit', cp: { x: -2, z: 5, a: 1.6 }, say: [['Dial', 'Two gaps in the sleepers. North and south of the middle one.']] },
    { k: 'clear', groups: ['warlord'], text: 'Break Warlord Gutgrin', cp: { x: 25, z: 1, a: 1.6 }, say: [['Warlord Gutgrin', 'I WAS THE BIRTHDAY PRESENT. ME!'], ['Patch', 'Everybody stay glued together.']] },
  ],
};
export const LEVELS = [kitchen, garage, yard];
