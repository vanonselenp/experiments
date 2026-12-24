// Presentation: terrain, code-built miniatures, camera and effects.
import * as T from './three-0.180.0/three.module.min.js';
import { W, H, TYPES, typ, halfW, maxHp, angDiff } from './sim.mjs';

const C = { reed: 0x2f8f8a, foam: 0xe6e2c4, skin: 0xd9a27c, wood: 0x6b4a35, iron: 0xaab6bd, clay: 0xc4623a, dark: 0x6e2f28, glaze: 0x3f5fc0, glow: 0xffc247, beak: 0xe8a13a, plume: 0x8fa9bd, coal: 0x3a2a30, dusk: 0x4b3b63, brass: 0xd9a441, plum: 0x7a3f78, night: 0x3b3354 };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };

// --- models: lists of coloured primitives merged into one geometry. Forward is +z.
function build(parts) {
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
const MODELS = {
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
// One leader and one banner per army.
const LEADERS = [
  () => [...heron, ...lift(marsh(0xc9a13b).slice(2), .95, -.15), ['cyl', [.05, .05, 3, 5], [.45, 2.7, 0], C.wood], ['ico', [.32], [.45, 4.2, 0], C.glow]],
  () => [...golem(0xe0b04a, 1.5), ['cone', [.5, .9, 7], [0, 2.1, 0], C.glow], ['cyl', [.06, .06, 3.2, 5], [.9, 1.6, .3], C.coal], ['ico', [.35], [.9, 3.3, .3], C.glow]],
  () => [...monk(C.brass), ['cyl', [.05, .05, 3.4, 5], [.6, 1.7, 0], C.wood], ['box', [1, .1, .1], [.6, 3.4, 0], C.wood], ...bell(.2, 3, 0, .6), ...bell(1, 3, 0, .6)],
  () => [...silk(C.glow), ...[-1, 1].map(s => ['box', [1.1, 1.5, .08], [s * .65, 1.4, -.3], 0xe9ddc0, [0, s * .4, s * .3]]), ['ico', [.3], [.6, 2.6, .3], C.glow]],
  () => [...straw(0xb5542f), ['cyl', [.05, .05, 3, 5], [.7, 1.5, 0], C.wood], ['ico', [.5, 1], [.7, 3.2, 0], 0xe07b28]],
  () => [...crab(0xe0b04a, 0xf0ead0, 1.4), ['cyl', [.05, .05, 3, 5], [.95, 1.7, 0], C.wood], ['cone', [.35, .9, 6], [.95, 3.4, 0], 0x9fe3e0]],
];
const FLAGS = [['#1f7672', '#f0ead0'], ['#a83a24', '#ffc247'], ['#54305e', '#e0b04a'], ['#d9cbe4', '#4b3b63'], ['#66772f', '#f0d27a'], ['#2f5a78', '#f2b8a0']];
const HURT = [0xe9dfc0, 0xd9703f, 0xe0b04a, 0xd7c6e8, 0xe3c55e, 0xe8a890];

export function createView(canvas, labels) {
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(); scene.background = new T.Color(0xd9a184); scene.fog = new T.Fog(0xd9a184, 110, 230);
  const cam = new T.PerspectiveCamera(38, 1, 1, 400);
  scene.add(new T.HemisphereLight(0xffe2c4, 0x40506a, 1.5));
  const sun = new T.DirectionalLight(0xffd19a, 2.6); sun.position.set(-55, 60, 25); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 60, bottom: -60, near: 1, far: 190 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = .15; scene.add(sun);
  const paint = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), geos = {};
  const O = new T.Object3D(), tmp = new T.Vector3(), ray = new T.Raycaster();
  let world = null, terrain = [], units = [], caps = [], ground, shots = [], time = 0, shake = 0;
  const eye = { x: 0, z: 0, yaw: 0, d: 88, tx: 0, tz: 0, tyaw: 0, td: 88 };

  const height = (x, z) => {
    let h = (smooth(x * .09 + 9, z * .09) - .5) * 1.1;
    for (const t of terrain) { const q = Math.hypot(x - t.x, z - t.z) / t.r; if (t.kind === 'hill' && q < 1.25) { const k = 1 - q / 1.25; h += t.r * .42 * k * k * (3 - 2 * k); } if (t.kind === 'mire' && q < 1.15) h -= (1.15 - q) * .9; }
    const out = Math.max(Math.abs(x) - W - 5, Math.abs(z) - H - 5, 0); return h + Math.min(12, out * out * .012) * smooth(x * .05, z * .05);
  };
  function makeGround() {
    const g = new T.PlaneGeometry(300, 260, 150, 130).toNonIndexed(); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = [], c = new T.Color(), d = new T.Color();
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, n = smooth(x * .16, z * .16);
      c.set(0x7d8a4c).lerp(d.set(0xb98b4e), n * .8);
      for (const t of terrain) { const q = Math.hypot(x - t.x, z - t.z) / t.r; if (q < 1.05) c.lerp(d.set(t.kind === 'hill' ? 0xc9b06a : t.kind === 'mire' ? 0x3c5a5c : 0x4d5a3c), t.kind === 'hill' ? .55 * (1.05 - q) + .15 : .75); }
      const edge = Math.max(Math.abs(x) - W, Math.abs(z) - H) + (smooth(x * .2, z * .2) - .5) * 5; if (edge > 0) c.lerp(d.set(0x57496a), Math.min(.5, edge * .06));
      c.multiplyScalar(.9 + hash(x, z) * .2);
      for (let k = 0; k < 3; k++) { p.setY(i + k, height(p.getX(i + k), p.getZ(i + k))); col.push(c.r, c.g, c.b); }
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, paint); m.receiveShadow = true; return m;
  }
  function scatter(geo, spots, shadow = true) {
    const m = new T.InstancedMesh(geo, paint, spots.length);
    spots.forEach(([x, z, s, y = 0], i) => { O.position.set(x, height(x, z) + y, z); O.rotation.set(0, hash(x, z) * 6.3, 0); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); });
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; world.add(m);
  }
  function banner(army) {
    const c = document.createElement('canvas'); c.width = 32; c.height = 40; const x = c.getContext('2d');
    const [cloth, ink] = FLAGS[army]; x.fillStyle = cloth; x.fillRect(0, 0, 32, 40); x.fillStyle = ink; const disc = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
    if (army === 2) { disc(16, 16, 8); x.fillRect(8, 16, 16, 9); x.fillRect(5, 25, 22, 4); disc(16, 32, 3); }
    else if (army === 3) { disc(9, 15, 7); disc(23, 15, 7); disc(11, 26, 5); disc(21, 26, 5); x.fillStyle = cloth; disc(9, 15, 2); disc(23, 15, 2); }
    else if (army === 4) { x.fillRect(14, 6, 4, 28); for (const y of [9, 17, 25]) { x.fillRect(7, y, 6, 4); x.fillRect(19, y, 6, 4); } }
    else if (army === 5) { for (let r = 13; r > 1; r -= 3) { x.fillStyle = (13 - r) % 2 ? cloth : ink; disc(16 + (13 - r) / 3, 20, r); } }
    else if (army === 1) { x.beginPath(); x.moveTo(16, 5); x.lineTo(26, 24); x.lineTo(21, 33); x.lineTo(11, 33); x.lineTo(6, 24); x.fill(); x.fillStyle = '#a83a24'; x.fillRect(13, 22, 6, 11); }
    else for (const y of [10, 19, 28]) for (let i = 0; i < 32; i++) x.fillRect(i, y + Math.round(Math.sin(i / 3) * 2.4), 1, 3);
    const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace;
    return new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, emissive: 0x332a22 });
  }
  const flags = FLAGS.map((_, i) => banner(i)), poleGeo = new T.CylinderGeometry(.07, .07, 5, 5).translate(0, 2.5, 0), poleMat = new T.MeshLambertMaterial({ color: C.wood });
  const bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), 260); bits.frustumCulled = false; bits.renderOrder = 2; scene.add(bits);
  const grains = Array.from({ length: 260 }, () => ({ life: 0 })); let gi = 0; const tint = new T.Color();
  for (let i = 0; i < 260; i++) bits.setColorAt(i, tint.set(0xffffff));
  function puff(x, y, z, color, n = 8, v = 5, size = .35) {
    for (let i = 0; i < n; i++) { const k = gi++ % 260; grains[k] = { x, y, z, vx: (Math.random() - .5) * v, vy: Math.random() * v, vz: (Math.random() - .5) * v, life: .5 + Math.random() * .5, s: size * (.6 + Math.random()) }; bits.setColorAt(k, tint.set(color)); }
    bits.instanceColor.needsUpdate = true;
  }
  // Ground outlines, drawn as line segments hugging the terrain.
  const marks = {};
  function mark(name, points, color) {
    let m = marks[name];
    if (!m) { m = marks[name] = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ depthTest: false, transparent: true, fog: false })); m.renderOrder = 5; m.frustumCulled = false; scene.add(m); }
    m.visible = !!points; if (!points) return;
    m.material.color.set(color); m.geometry.dispose(); m.geometry = new T.BufferGeometry().setFromPoints(points.map(([x, z]) => new T.Vector3(x, height(x, z) + .3, z)));
  }
  const local = (p, x, z) => [p.x + x * Math.cos(p.a) + z * Math.sin(p.a), p.z - x * Math.sin(p.a) + z * Math.cos(p.a)];
  const box = (p, w, d = 2) => { const o = [], q = [[-w, -d], [w, -d], [w, d], [0, d + 1.3], [-w, d], [-w, -d]]; for (let i = 0; i < 5; i++) for (let k = 0; k <= 6; k++) o.push(local(p, q[i][0] + (q[i + 1][0] - q[i][0]) * k / 6, q[i][1] + (q[i + 1][1] - q[i][1]) * k / 6)); return o; };
  const ring = (x, z, r) => Array.from({ length: 65 }, (_, i) => [x + Math.cos(i * Math.PI / 32) * r, z + Math.sin(i * Math.PI / 32) * r]);
  const arc = (p, r) => [[p.x, p.z], ...Array.from({ length: 21 }, (_, i) => local(p, Math.sin((i / 10 - 1) * .87) * r, Math.cos((i / 10 - 1) * .87) * r)), [p.x, p.z]];

  function load(g, side) {
    if (world) { scene.remove(world); world.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o === ground) o.geometry.dispose(); }); }
    world = new T.Group(); scene.add(world); terrain = g.terrain; labels.innerHTML = ''; shots.forEach(s => scene.remove(s.m)); shots = [];
    world.add(ground = makeGround());
    const trees = [], reeds = [], stones = [], pools = [];
    for (const t of terrain) {
      if (t.kind === 'copse') for (let i = 0; i < t.r * 3.2; i++) { const a = i * 2.4, r = Math.sqrt((i + .5) / (t.r * 3.2)) * t.r * .95; trees.push([t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, .75 + hash(i, t.x) * .5]); }
      if (t.kind === 'mire') { for (let i = 0; i < t.r * 7; i++) { const a = i * 2.4, r = t.r * (.35 + .65 * hash(i, t.z + 3)); reeds.push([t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, .7 + hash(i, 4) * .7]); } pools.push(t); }
      if (t.kind === 'hill') for (let i = 0; i < 5; i++) stones.push([t.x + Math.cos(i * 1.26) * 1.7, t.z + Math.sin(i * 1.26) * 1.7, .8 + hash(i, t.x) * .5]);
    }
    for (let i = 0; i < 90; i++) { const a = i * 2.4, r = 78 + hash(i, 1) * 50; trees.push([Math.cos(a) * r, Math.sin(a) * r * .85, 1 + hash(i, 2)]); }
    for (let i = 0; i < 160; i++) reeds.push([(hash(i, 5) - .5) * W * 2, (hash(i, 6) - .5) * H * 2, .3 + hash(i, 7) * .2]);
    scatter(build([['cyl', [.22, .4, 2.2, 5], [0, 1.1, 0], 0x4f3a3c], ['ico', [1.5, 0], [0, 3, 0], 0xb5542f], ['ico', [1.1, 0], [.6, 4, .3], 0xd9893a], ['ico', [.9, 0], [-.8, 3.7, -.4], 0x8c3f38]]), trees);
    scatter(build([-1, 0, 1].flatMap(i => [['cone', [.09, 2 + i * .3, 4], [i * .28, 1, i * .12], 0x9aa05a, [0, 0, -i * .15]], ['cyl', [.1, .1, .4, 5], [i * .4, 1.9 + i * .2, i * .12], 0x5c3b2a]])), reeds, false);
    if (stones.length) scatter(build([['box', [.7, 2.6, .5], [0, 1.2, 0], 0x8d8791, [.06, 0, .08]]]), stones);
    const water = new T.MeshLambertMaterial({ color: 0x5fa3a6, transparent: true, opacity: .75, emissive: 0x183840 });
    for (const t of pools) { const m = new T.Mesh(new T.CircleGeometry(t.r * .9, 24), water); m.rotation.x = -Math.PI / 2; m.position.set(t.x, -.45, t.z); world.add(m); }
    units = g.regs.map(r => {
      const T0 = TYPES[r.type], M = MODELS[r.type], n = T0.stands * M.n, geo = geos[r.type] ||= M.geo();
      const mesh = new T.InstancedMesh(geo, paint, n); mesh.castShadow = true; mesh.frustumCulled = false; world.add(mesh);
      const spots = []; for (let s = 0; s < T0.stands; s++) { const cx = (s - (T0.stands - 1) / 2) * 4, rows = M.n > 4 ? 2 : 1, per = M.n / rows; for (let i = 0; i < M.n; i++) spots.push([cx + ((i % per) - (per - 1) / 2) * 3.8 / per + (hash(i, s + r.id) - .5) * .15, rows === 2 ? (i < per ? .95 : -.8) : 0]); }
      const pole = new T.Mesh(poleGeo, poleMat), flag = new T.Mesh(new T.PlaneGeometry(1.7, 2.1, 3, 1).translate(.9, 0, 0), flags[r.army]); flag.position.y = 3.9; pole.add(flag); pole.castShadow = true; world.add(pole);
      const el = document.createElement('div'); el.className = 'tag s' + r.side; el.innerHTML = `<i>${'<b></b>'.repeat(T0.stands)}</i>`; labels.append(el);
      return { r, mesh, spots, pole, flag, el, bars: [...el.querySelectorAll('b')], x: r.x, z: r.z, a: r.a, hp: r.hp, dead: Array(n).fill(0), hit: 0, moving: 0, routed: 0 };
    });
    caps = g.captains.map(c => {
      const m = new T.Mesh(geos['cap' + c.army] ||= build(LEADERS[c.army]()), paint);
      m.castShadow = true; m.scale.setScalar(1.3); world.add(m); return { c, m, x: c.x, z: c.z, a: c.side ? 0 : Math.PI };
    });
    const tall = innerWidth < innerHeight, back = (tall ? 14 : 10) * (side ? -1 : 1);
    Object.assign(eye, { x: 0, z: back, tx: 0, tz: back, yaw: side ? Math.PI : 0, tyaw: side ? Math.PI : 0 });
    eye.d = eye.td = tall ? 112 : 106; Object.keys(marks).forEach(k => mark(k));
    mark('field', box({ x: 0, z: 0, a: 0 }, W, H).filter((_, i) => i < 14 || i > 27).concat([[-W, -H]]), 0x8a7488);
  }
  const unit = id => units.find(u => u.r.id === id);
  function volley(from, to, hits, arc) {
    const a = unit(from), b = unit(to), n = arc ? 3 : 14;
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(arc ? new T.IcosahedronGeometry(.6) : new T.BoxGeometry(.09, .09, 1.5), new T.MeshBasicMaterial({ color: arc ? HURT[a.r.army] : 0xf4ecd0 })); scene.add(m);
      const p = local(a, (Math.random() - .5) * halfW(a.r) * 1.8, 0), q = local(b, (Math.random() - .5) * halfW(b.r) * 1.8, (Math.random() - .5) * 3); m.visible = false;
      shots.push({ m, p, q, t: -i * (arc ? .18 : .03), top: arc ? 20 : 7, end: () => puff(q[0], height(...q) + 1, q[1], i < hits ? 0xffd27a : 0x9b8059, arc ? 14 : 3, arc ? 9 : 4) });
    }
    if (arc) puff(a.x, height(a.x, a.z) + 2, a.z, 0xe9dcc8, 16, 6, .6);
  }
  function resize() { gl.setPixelRatio(Math.min(devicePixelRatio, Math.max(.5, 560 / innerHeight))); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  function frame(dt, selected) {
    time += dt; const k = 1 - Math.exp(-dt * 9);
    eye.x += (eye.tx - eye.x) * k; eye.z += (eye.tz - eye.z) * k; eye.d += (eye.td - eye.d) * k; eye.yaw += (eye.tyaw - eye.yaw) * k; shake = Math.max(0, shake - dt * 2);
    const j = shake * .5; cam.position.set(eye.x + Math.sin(eye.yaw) * eye.d * .66 + (Math.random() - .5) * j, eye.d * .75 + (Math.random() - .5) * j, eye.z + Math.cos(eye.yaw) * eye.d * .66); cam.lookAt(eye.x, 0, eye.z); cam.updateMatrixWorld();
    for (const u of units) {
      const r = u.r, dx = r.x - u.x, dz = r.z - u.z, d = Math.hypot(dx, dz), v = Math.max(typ(r).move * 1.3, 14) * dt, turn = angDiff(r.a, u.a);
      if (d > v) { u.x += dx / d * v; u.z += dz / d * v; } else { u.x = r.x; u.z = r.z; }
      u.a += Math.abs(turn) > dt * 4 ? Math.sign(turn) * dt * 4 : turn; u.moving = d > .05 || Math.abs(turn) > .05 ? 1 : Math.max(0, u.moving - dt * 5);
      if (u.moving === 1 && Math.random() < dt * 9) { const p = local(u, (Math.random() - .5) * halfW(r) * 2, -2); puff(p[0], height(...p) + .2, p[1], 0xc7a578, 1, 2, .5); }
      u.hit = Math.max(0, u.hit - dt); const n = u.spots.length, up = Math.ceil(u.hp / maxHp(r) * n), rush = u.hit > 0 ? Math.sin(time * 26) * .25 : 0;
      u.spots.forEach(([sx, sz], i) => {
        // Losses are taken from the outside in, matching the stands left.
        const gone = i >= up; if (gone) u.dead[i] += dt; const fall = Math.min(1, u.dead[i] * 2.5), p = local(u, sx, sz + (gone ? 0 : rush * (i % 2 ? 1 : -1)));
        O.position.set(p[0], height(...p) + Math.abs(Math.sin(time * 10 + i * 1.7)) * .28 * u.moving - Math.max(0, u.dead[i] - 1.2) * .8, p[1]); O.rotation.set(-fall * 1.45, u.a + (hash(i, r.id) - .5) * .25, 0, 'YXZ'); O.scale.setScalar(u.dead[i] > 3 ? 0 : 1.12); O.updateMatrix(); u.mesh.setMatrixAt(i, O.matrix);
      });
      u.mesh.instanceMatrix.needsUpdate = true; u.pole.visible = u.hp > 0;
      const b = local(u, -halfW(r) + 2, 1.7); u.pole.position.set(b[0], height(...b), b[1]); u.flag.rotation.y = eye.yaw + Math.sin(time * 2.4 + r.id) * .35;
      tmp.set(u.x, height(u.x, u.z) + 6.3, u.z).project(cam); const show = u.hp > 0 && tmp.z < 1; u.el.hidden = !show;
      if (show) { u.el.style.transform = `translate(${((tmp.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - tmp.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%)`; u.bars.forEach((e, i) => e.style.setProperty('--f', Math.max(0, Math.min(1, u.hp / 4 - i)))); }
    }
    for (const c of caps) { const dx = c.c.x - c.x, dz = c.c.z - c.z, d = Math.hypot(dx, dz), v = 34 * dt; if (d > .05) c.a = Math.atan2(dx, dz); else c.a = c.c.side ? 0 : Math.PI; if (d > v) { c.x += dx / d * v; c.z += dz / d * v; } else { c.x = c.c.x; c.z = c.c.z; } c.m.position.set(c.x, height(c.x, c.z) + (d > .05 ? Math.abs(Math.sin(time * 9)) * .4 : 0), c.z); c.m.rotation.y = c.a; }
    shots = shots.filter(s => {
      s.t += dt * 1.5; if (s.t < 0) return true; if (s.t >= 1) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); s.end(); return false; }
      const at = t => tmp.set(s.p[0] + (s.q[0] - s.p[0]) * t, height(...s.p) * (1 - t) + height(...s.q) * t + 1.5 + Math.sin(t * Math.PI) * s.top, s.p[1] + (s.q[1] - s.p[1]) * t); s.m.visible = true; const e = at(Math.min(1, s.t + .02)).clone(); s.m.position.copy(at(s.t)); s.m.lookAt(e); return true;
    });
    grains.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= dt * 7; O.position.set(p.x, p.y, p.z); O.rotation.set(p.life * 5, i, 0); O.scale.setScalar(Math.max(0, p.life) * p.s * 1.6); } else O.scale.setScalar(0); O.updateMatrix(); bits.setMatrixAt(i, O.matrix); }); bits.instanceMatrix.needsUpdate = true;
    const s = selected && unit(selected.id); mark('sel', s && s.hp > 0 ? box(s, halfW(s.r) + .4, 2.4) : null, 0xfff3c4);
    gl.render(scene, cam);
  }
  return {
    load, frame, mark, box, ring, arc, puff, volley, unit, eye,
    settled: () => !shots.length && units.every(u => u.hp <= 0 || (Math.hypot(u.r.x - u.x, u.r.z - u.z) < .05 && Math.abs(angDiff(u.r.a, u.a)) < .02)) && caps.every(c => Math.hypot(c.c.x - c.x, c.c.z - c.z) < .05),
    sync() { for (const u of units) if (u.hp !== u.r.hp) { if (u.r.hp < u.hp) puff(u.x, height(u.x, u.z) + 1.5, u.z, HURT[u.r.army], 10, 6, .3); u.hp = u.r.hp; } },
    clash(ids) { ids.forEach(id => { const u = unit(id); u.hit = .9; }); shake = .7; },
    look(x, z) { eye.tx = x; eye.tz = z; },
    tag(id, cls, on) { unit(id).el.classList.toggle(cls, on); },
    screen(x, z) { tmp.set(x, height(x, z), z).project(cam); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; },
    pick(px, py) { ray.setFromCamera({ x: px / innerWidth * 2 - 1, y: 1 - py / innerHeight * 2 }, cam); const h = ray.intersectObject(ground)[0]; return h ? { x: h.point.x, z: h.point.z } : null; },
  };
}
