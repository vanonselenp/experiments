// Miniatures built from coloured primitives. Forward is +z.
import * as T from './three-0.180.0/three.module.min.js';
export const C = { reed: 0x2f8f8a, foam: 0xe6e2c4, skin: 0xd9a27c, wood: 0x6b4a35, iron: 0xaab6bd, clay: 0xc4623a, dark: 0x6e2f28, glaze: 0x3f5fc0, glow: 0xffc247, beak: 0xe8a13a, plume: 0x8fa9bd, coal: 0x3a2a30, dusk: 0x4b3b63, brass: 0xd9a441, plum: 0x7a3f78, night: 0x3b3354 };
export function build(parts) {
  const pos = [], nor = [], col = [], c = new T.Color(), m = new T.Matrix4(), e = new T.Euler();
  for (const [shape, size, at, color, rot = [0, 0, 0]] of parts) {
    let g = shape === 'box' ? new T.BoxGeometry(...size) : shape === 'cone' ? new T.ConeGeometry(size[0], size[1], size[2] || 6) : shape === 'cyl' ? new T.CylinderGeometry(size[0], size[1], size[2], size[3] || 6) : new T.IcosahedronGeometry(size[0], size[1] || 0);
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(m.makeRotationFromEuler(e.set(...rot)).setPosition(...at)); g.computeVertexNormals();
    c.set(color); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); col.push(c.r, c.g, c.b); }
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return out;
}
const lift = (parts, y, z = 0) => parts.map(([s, d, a, c, r]) => [s, d, [a[0], a[1] + y, a[2] + z], c, r]);
const marsh = coat => [['box', [.2, .55, .24], [-.15, .28, 0], C.wood], ['box', [.2, .55, .24], [.15, .28, 0], C.wood], ['cyl', [.26, .42, .8, 6], [0, .92, 0], coat], ['ico', [.24], [0, 1.5, 0], C.skin],
  ['cone', [.52, .34, 7], [0, 1.76, 0], C.foam]];
const golem = (c, s = 1) => [['box', [.26 * s, .5, .3 * s], [-.2 * s, .25, 0], C.dark], ['box', [.26 * s, .5, .3 * s], [.2 * s, .25, 0], C.dark], ['cyl', [.46 * s, .3 * s, .85, 7], [0, .9, 0], c], ['box', [.22 * s, .16, .06], [0, 1, .4 * s], C.glow],
  ['cyl', [.2 * s, .27 * s, .34, 6], [0, 1.48, 0], c], ['box', [.26 * s, .07, .06], [0, 1.5, .24 * s], C.glow], ['box', [.2, .7, .22], [-.52 * s, .9, .08], c, [-.3, 0, 0]], ['box', [.2, .7, .22], [.52 * s, .9, .08], c, [-.3, 0, 0]]];
const heron = [['cyl', [.05, .06, 1.1, 4], [-.2, .55, 0], C.beak], ['cyl', [.05, .06, 1.1, 4], [.2, .55, 0], C.beak], ['ico', [.55, 1], [0, 1.35, 0], C.plume], ['box', [.2, .5, 1.1], [-.48, 1.42, -.2], C.dusk, [.2, 0, .2]], ['box', [.2, .5, 1.1], [.48, 1.42, -.2], C.dusk, [.2, 0, -.2]],
  ['cyl', [.11, .17, 1.2, 5], [0, 2, .62], C.plume, [.35, 0, 0]], ['ico', [.2], [0, 2.6, .88], C.foam], ['cone', [.1, .85, 4], [0, 2.55, 1.4], C.beak, [Math.PI / 2, 0, 0]], ['box', [.06, .1, .6], [0, 2.75, .55], C.coal, [.3, 0, 0]]];
const crew = coat => lift(marsh(coat), 0, -1.7).map(([s, d, a, c, r]) => [s, d, [a[0] + 1.3, a[1], a[2]], c, r]);
const wheels = [-.95, .95].map(x => ['cyl', [.65, .65, .2, 9], [x, .65, 0], C.wood, [0, 0, Math.PI / 2]]);
const shift = (parts, x, z) => parts.map(([s, d, a, c, r]) => [s, d, [a[0] + x, a[1], a[2] + z], c, r]);
const bell = (x, y, z, s) => [['cyl', [.16 * s, .42 * s, .6 * s, 8], [x, y, z], C.brass], ['cyl', [.46 * s, .46 * s, .1 * s, 8], [x, y - .32 * s, z], C.brass]];
const monk = robe => [['cyl', [.24, .5, 1.25, 7], [0, .63, 0], robe], ['ico', [.24], [0, 1.45, .04], C.skin], ['cone', [.34, .6, 6], [0, 1.68, -.06], robe]];
const silk = c => [['cone', [.42, 1.5, 6], [0, .75, 0], c], ['ico', [.22], [0, 1.55, 0], 0xcfc4d6], ['box', [.04, .5, .04], [-.12, 1.95, .1], C.night, [.4, 0, .4]], ['box', [.04, .5, .04], [.12, 1.95, .1], C.night, [.4, 0, -.4]]];
const straw = c => [['box', [.14, .6, .14], [-.14, .3, 0], C.wood], ['box', [.14, .6, .14], [.14, .3, 0], C.wood], ['box', [.55, .8, .35], [0, .95, 0], c], ['box', [1.4, .16, .16], [0, 1.25, 0], 0xe3c55e], ['ico', [.28], [0, 1.6, 0], 0xe8d9a8], ['cyl', [.42, .42, .06, 7], [0, 1.82, 0], C.wood], ['cyl', [.2, .24, .3, 7], [0, 1.98, 0], C.wood]];
const beast = (c, s) => [['box', [.6 * s, .65 * s, 1.5 * s], [0, 1.25 * s, 0], c], ['box', [.3 * s, .8 * s, .35 * s], [0, 1.75 * s, .75 * s], c, [.4, 0, 0]], ['box', [.32 * s, .34 * s, .6 * s], [0, 2.05 * s, 1.1 * s], c], ...[[-.2, .55], [.2, .55], [-.2, -.55], [.2, -.55]].map(([x, z]) => ['box', [.14 * s, 1 * s, .16 * s], [x * s, .5 * s, z * s], c])];
const crab = (c, shell, s) => [['box', [.7 * s, .45 * s, .5 * s], [0, .6 * s, .1 * s], c], ...[-1, 1].flatMap(k => [['box', [.12 * s, .5 * s, .14 * s], [k * .3 * s, .25 * s, .2 * s], c], ['box', [.12 * s, .5 * s, .14 * s], [k * .3 * s, .25 * s, -.2 * s], c], ['box', [.06 * s, .4 * s, .06 * s], [k * .16 * s, 1 * s, .35 * s], c], ['ico', [.09 * s], [k * .16 * s, 1.22 * s, .35 * s], C.coal]]), ['ico', [.55 * s, 1], [0, 1.05 * s, -.25 * s], shell], ['cone', [.35 * s, .8 * s, 7], [0, 1.6 * s, -.45 * s], shell, [-.5, 0, 0]]];
export const MODELS = {
  reedguard: { n: 8, geo: () => build([...marsh(C.reed), ['cyl', [.035, .035, 2.8, 4], [.38, 1.5, .25], C.wood, [.22, 0, 0]], ['cone', [.09, .4, 4], [.38, 2.98, .58], C.iron, [.22, 0, 0]], ['cyl', [.4, .4, .1, 8], [-.38, .95, .24], C.foam, [Math.PI / 2, 0, 0]], ['ico', [.13], [-.38, .95, .3], C.reed]]) },
  fowlers: { n: 6, geo: () => build([...marsh(C.dusk), ['cyl', [.04, .04, .95, 4], [-.42, 1.4, .3], C.beak, [.45, 0, 0]], ['cyl', [.04, .04, .95, 4], [-.42, .62, .3], C.beak, [-.45, 0, 0]], ['box', [.2, .65, .18], [.15, 1.1, -.34], C.wood, [0, 0, -.3]], ['cone', [.06, .4, 4], [.25, 1.95, -.1], C.reed, [-.4, 0, 0]]]) },
  lancers: { n: 3, geo: () => build([...heron, ...lift(marsh(C.reed).slice(2), .95, -.15), ['cyl', [.05, .05, 3.6, 5], [.45, 2, .9], C.foam, [1.25, 0, 0]], ['cone', [.12, .5, 4], [.45, 2.62, 2.8], C.iron, [1.25, 0, 0]]]) },
  mortar: { n: 1, geo: () => build([...wheels, ['box', [1.4, .3, 2], [0, .6, -.1], C.wood], ['cyl', [.52, .44, 1.5, 9], [0, 1.35, .3], C.iron, [.6, 0, 0]], ['cyl', [.6, .6, .2, 9], [0, 1.9, .68], C.reed, [.6, 0, 0]], ...crew(C.reed)]) },
  sherds: { n: 8, geo: () => build([...golem(C.clay, .9), ['box', [.1, 1.1, .3], [.5, 1.35, .5], C.foam, [.8, 0, 0]]]) },
  glazed: { n: 6, geo: () => build([...golem(C.glaze, 1.2), ['box', [.85, 1.15, .14], [-.35, .95, .56], C.foam], ['box', [.45, .65, .16], [-.35, .95, .58], C.glaze], ['cyl', [.05, .05, 1.8, 4], [.68, 1.3, .3], C.coal], ['box', [.4, .45, .45], [.68, 2.2, .3], C.iron]]) },
  hounds: { n: 4, geo: () => build([['box', [.65, .6, 1.5], [0, .95, 0], C.coal], ['box', [.5, .08, 1.3], [0, 1.28, 0], C.glow], ['box', [.45, .45, .6], [0, 1.3, .95], C.dark], ['box', [.34, .16, .4], [0, 1.18, 1.35], C.clay], ['box', [.36, .08, .05], [0, 1.42, 1.26], C.glow], ...[[-.24, .5], [.24, .5], [-.24, -.55], [.24, -.55]].map(([x, z]) => ['box', [.16, .75, .18], [x, .37, z], C.clay]), ['cone', [.13, .8, 4], [0, 1.35, -1], C.glow, [-1, 0, 0]]]) },
  lobber: { n: 1, geo: () => build([...wheels, ['box', [1.4, .35, 2.2], [0, .65, 0], C.dark], ['cyl', [.62, .42, 1, 8], [0, 1.3, -.45], C.clay], ['cyl', [.5, .5, .1, 8], [0, 1.82, -.45], C.glow], ['box', [.16, .16, 2.5], [0, 1.95, .5], C.wood, [-.35, 0, 0]], ...lift(golem(C.clay, .9), 0, -1.6).map(([s, d, a, c, r]) => [s, d, [a[0] - 1.3, a[1], a[2]], c, r])]) },
  ringers: { n: 8, geo: () => build([...monk(C.plum), ...bell(.4, 1.05, .42, .5), ['box', [.4, .65, .1], [-.38, .9, .3], C.brass]]) },
  tollers: { n: 6, geo: () => build([...monk(C.night), ['box', [.7, .3, .5], [0, 1.25, 0], C.brass], ['cyl', [.05, .05, 2, 4], [.45, 1.5, .2], C.wood], ...bell(.45, 2.35, .2, .9)]) },
  stags: { n: 3, geo: () => build([...beast(0x8a5a3c, 1.1), ...[-1, 1].flatMap(s => [['box', [.07, .9, .07], [s * .35, 2.45, 1], C.foam, [0, 0, -s * .6]], ['box', [.06, .5, .06], [s * .7, 2.7, 1], C.foam], ...bell(s * .7, 2.25, 1, .4)]), ...lift(monk(C.plum).slice(0, 3), 1.05, -.2)]) },
  greatbell: { n: 1, geo: () => build([...wheels, ['box', [1.6, .25, 2], [0, .6, 0], C.wood], ['box', [.18, 2.8, .18], [-.9, 2, 0], C.wood], ['box', [.18, 2.8, .18], [.9, 2, 0], C.wood], ['box', [2.1, .2, .25], [0, 3.4, 0], C.wood], ...bell(0, 2.4, 0, 2.2), ...shift(monk(C.plum), 1.4, -1.6)]) },
  silkpikes: { n: 8, geo: () => build([...silk(0xd7c6e8), ['cyl', [.03, .03, 3.4, 4], [.36, 1.8, .2], C.night, [.15, 0, 0]], ['cone', [.09, .5, 4], [.36, 3.6, .47], C.foam, [.15, 0, 0]]]) },
  lampers: { n: 6, geo: () => build([...silk(0x7f6aa8), ['cyl', [.03, .03, 1.6, 4], [.4, 1.7, .2], C.night, [.5, 0, 0]], ['ico', [.24], [.4, 2.3, .6], C.glow]]) },
  moths: { n: 3, geo: () => build([['ico', [.45, 1], [0, 1.7, .5], C.foam], ['cone', [.45, 1.8, 7], [0, 1.6, -.6], 0xb79fc9, [-Math.PI / 2, 0, 0]], ...[-1, 1].flatMap(s => [['box', [1.5, .08, 1.2], [s * 1, 2.05, .2], 0xe9ddc0, [0, s * .3, s * .35]], ['box', [.45, .1, .45], [s * 1.1, 2.12, .2], C.plum, [0, s * .3, s * .35]], ['box', [.9, .08, .8], [s * .75, 1.8, -.7], 0xb79fc9, [0, -s * .3, s * .2]], ['box', [.05, .7, .05], [s * .2, 2.2, .9], C.night, [.6, 0, -s * .4]]]), ...lift(silk(0x7f6aa8), 1.35)]) },
  cocoon: { n: 1, geo: () => build([...wheels, ['box', [1.3, .3, 2], [0, .6, 0], C.night], ['box', [.14, 2.6, .14], [-.6, 1.8, .3], C.wood, [0, 0, -.2]], ['box', [.14, 2.6, .14], [.6, 1.8, .3], C.wood, [0, 0, .2]], ['ico', [.6, 1], [0, 1.6, -.6], C.foam], ...shift(silk(0xd7c6e8), 1.4, -1.6)]) },
  pitchers: { n: 8, geo: () => build([...straw(0x7a8f3e), ['cyl', [.035, .035, 2.4, 4], [.5, 1.5, .3], C.wood, [.2, 0, 0]], ...[-.14, 0, .14].map(x => ['box', [.04, .5, .04], [.5 + x, 2.85, .56], C.iron, [.2, 0, 0]])]) },
  crowmen: { n: 6, geo: () => build([...straw(0x5a4a6e), ['ico', [.2], [.62, 1.55, 0], C.coal], ['cone', [.07, .25, 4], [.62, 1.55, .25], C.beak, [Math.PI / 2, 0, 0]], ['ico', [.18], [-.6, 1.52, 0], C.coal]]) },
  hares: { n: 3, geo: () => build([...beast(0xb9a184, 1), ['box', [.16, 1.1, .1], [-.15, 2.6, .8], 0xb9a184, [-.3, 0, .1]], ['box', [.16, 1.1, .1], [.15, 2.6, .8], 0xb9a184, [-.3, 0, -.1]], ['ico', [.25], [0, 1.4, -.95], C.foam], ...lift(straw(0x7a8f3e).slice(2), .75, -.2)]) },
  marrow: { n: 1, geo: () => build([...wheels, ['box', [1.3, .3, 2.2], [0, .6, 0], C.wood], ['box', [.16, .16, 2.6], [0, 1.7, -.1], C.wood, [.5, 0, 0]], ['cyl', [.35, .35, 1, 7], [0, 2.4, -1.1], 0x5e8f35, [0, 0, Math.PI / 2]], ...shift(straw(0x7a8f3e), 1.4, -1.6)]) },
  shellbacks: { n: 8, geo: () => build([...crab(0xd98b7a, 0xe8d8b8, .85), ['cyl', [.035, .035, 2, 4], [.5, 1.4, .3], C.foam, [.25, 0, 0]]]) },
  pincers: { n: 6, geo: () => build([...crab(0xb6484a, 0x5d7f95, 1.15), ...[-1, 1].flatMap(s => [['box', [.42, .32, .8], [s * .65, .9, .75], 0xb6484a, [0, -s * .3, 0]], ['cone', [.16, .5, 4], [s * .5, .95, 1.35], C.foam, [Math.PI / 2, 0, 0]]])]) },
  skaters: { n: 3, geo: () => build([['ico', [.6, 1], [0, 1.5, 0], 0xd98b7a], ...[-1, 1].flatMap(s => [-.5, 0, .5].flatMap(z => [['box', [.9, .09, .09], [s * .8, 1.75, z], 0xb6484a, [0, 0, s * .5]], ['box', [.08, 1.7, .08], [s * 1.2, .95, z], 0xb6484a, [0, 0, s * .15]]])), ...lift(crab(0xe0a58a, 0xe8d8b8, .7), 1.5)]) },
  geyser: { n: 1, geo: () => build([...wheels, ['cone', [.95, 2.6, 8], [0, 1.6, .2], 0xe8d8b8, [.7, 0, 0]], ['cyl', [.35, .5, .5, 8], [0, 1.95, .75], 0x5d7f95, [.7, 0, 0]], ['ico', [.3], [0, 2.3, 1], 0x9fe3e0], ...shift(crab(0xd98b7a, 0xe8d8b8, .85), 1.6, -1.5)]) },
};

const flame = (x, y, z, s = 1) => [['ico', [.17 * s], [x, y, z], C.glow], ['cone', [.13 * s, .42 * s, 5], [x, y + .22 * s, z], 0xff8a3a]];
const legs = c => [['box', [.2, .55, .24], [-.15, .28, 0], c], ['box', [.2, .55, .24], [.15, .28, 0], c]];
const folk = (coat, hat) => [...legs(C.wood), ['cyl', [.27, .4, .8, 6], [0, .92, 0], coat], ['ico', [.23], [0, 1.48, 0], C.skin], ['cyl', [.2, .27, .24, 7], [0, 1.66, 0], hat]];
const plate = (c, plume) => [['cyl', [.36, .26, .8, 7], [0, .95, 0], c], ['cyl', [.2, .23, .42, 6], [0, 1.52, 0], c], ['box', [.26, .06, .06], [0, 1.54, .2], C.coal], ['box', [.08, .3, .5], [0, 1.86, -.06], plume]];
const robed = (c, trim) => [['cyl', [.26, .62, 1.5, 7], [0, .75, 0], c], ['cyl', [.6, .66, .12, 7], [0, .1, 0], trim], ['ico', [.25], [0, 1.68, .04], C.skin], ['cone', [.4, .8, 6], [0, 2.02, -.08], c], ['cyl', [.045, .045, 2.7, 4], [.62, 1.35, .15], C.wood]];
const own = {
  knights: () => [...beast(0x4a3f52, 1.08), ['box', [.74, .5, 1.3], [0, 1.18, -.05], 0xe9dfc4], ['box', [.76, .12, 1.32], [0, .96, -.05], 0xb8372f], ...lift(plate(C.iron, 0xb8372f), .95, -.15), ['cyl', [.05, .05, 3.6, 5], [.5, 2.2, .9], 0xe9dfc4, [1.2, 0, 0]], ...flame(.5, 2.95, 2.6, 1.3)],
  wickmen: () => [...folk(0xb8372f, C.iron), ['cyl', [.035, .035, 2.8, 4], [.38, 1.5, .25], C.wood, [.22, 0, 0]], ...flame(.38, 2.95, .58), ['box', [.62, .8, .1], [-.3, .95, .3], 0xe9dfc4], ['box', [.16, .4, .12], [-.3, .95, .32], 0xb8372f]],
  archers: () => [...folk(0x6b5a86, 0xb8372f), ['cyl', [.04, .04, .95, 4], [-.42, 1.4, .3], C.wood, [.45, 0, 0]], ['cyl', [.04, .04, .95, 4], [-.42, .62, .3], C.wood, [-.45, 0, 0]], ['box', [.2, .5, .2], [.1, 1.15, -.34], 0x9fe3e0]],
  anvils: () => [...legs(C.coal), ['cyl', [.34, .5, .95, 7], [0, .9, 0], 0x5a5f70], ['box', [.5, .8, .1], [0, .82, .4], C.wood], ['ico', [.25], [0, 1.55, 0], C.skin], ['box', [.5, .16, .5], [0, 1.72, -.05], 0xb8372f], ['cyl', [.05, .05, 1.5, 4], [.55, 1.4, .2], C.wood], ['box', [.7, .4, .4], [.55, 2.2, .2], C.iron], ['box', [.72, .1, .42], [.55, 2.2, .2], 0xff8a3a]],
  hollow: () => [['cyl', [.28, .5, 1.15, 6], [0, .6, 0], 0x3c4152], ['ico', [.24], [0, 1.4, 0], 0xa9b2c4], ['cone', [.36, .75, 6], [0, 1.75, 0], 0x23232f], ['box', [.08, .08, .05], [-.09, 1.42, .22], 0x7fd0ff], ['box', [.08, .08, .05], [.09, 1.42, .22], 0x7fd0ff], ['box', [.1, 1.5, .14], [.48, 1.3, .3], 0x6d7690, [.3, 0, 0]]],
  snuffer: () => [['cone', [2.5, 5.2, 9], [0, 2.6, 0], 0x262433], ['cyl', [2.7, 2.9, .4, 9], [0, .3, 0], 0x4a4d63], ['ico', [1], [0, 5.1, .2], 0x3c4152], ['cone', [1.35, 2.6, 8], [0, 6.5, 0], 0x5b5f78], ['cyl', [1.4, 1.4, .25, 8], [0, 5.25, 0], 0x8c91aa], ['box', [.28, .22, .1], [-.38, 5, 1.1], 0x7fd0ff], ['box', [.28, .22, .1], [.38, 5, 1.1], 0x7fd0ff], ...[-1, 1].flatMap(s => [['box', [.5, 3.4, .5], [s * 2.3, 2.9, .9], 0x33314a, [-.5, 0, s * .35]], ['cone', [.7, 1.4, 7], [s * 2.8, 1.2, 1.8], 0x8c91aa]])],
  wagon: () => [...[-1.1, 1.1].map(z => ['cyl', [.6, .6, 2.5, 9], [0, .6, z], C.wood, [0, 0, Math.PI / 2]]), ['box', [2, .3, 3.6], [0, 1, 0], 0x8a5a3c], ['cyl', [1.05, 1.05, 3.2, 9], [0, 1.8, -.2], 0xe9dfc4, [Math.PI / 2, 0, 0]], ['box', [.8, .6, .3], [0, 1.6, 1.6], C.iron], ...flame(0, 2.1, 1.7), ...shift(beast(0x8a7a6a, 1), 0, 3)],
  windmage: () => [...robed(0xcfe0e6, 0x6fa7bd), ...[0, 2.1, 4.2].map(a => ['box', [.5, .08, .2], [.62 + Math.cos(a) * .35, 2.8 + a * .06, .15 + Math.sin(a) * .35], 0xf4ffff, [0, -a, .3]])],
  earthmage: () => [...robed(0x7d6540, 0x4f5a35), ['ico', [.36], [.62, 2.8, .15], 0x8d8791], ['box', [.8, .3, .5], [0, 1.4, -.1], 0x8d8791]],
  watermage: () => [...robed(0x2f6d9a, 0x9fe3e0), ['ico', [.32, 1], [.62, 2.8, .15], 0x7fd9ec], ['cone', [.2, .5, 6], [.62, 3.1, .15], 0x7fd9ec]],
  firemage: () => [...robed(0xb5402a, C.glow), ...flame(.62, 2.75, .15, 2)],
};
for (const [k, parts] of Object.entries(own)) MODELS[k] = { geo: () => build(parts()) };
MODELS.acolyte = { geo: () => build([...folk(0xe9dfc4, 0x6b5a86), ...flame(.35, 1.5, .3)]) };
