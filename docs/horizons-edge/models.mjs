// Every model in the game, built from primitives into one vertex-coloured mesh each.
import * as T from './three-0.180.0/three.module.min.js';
import { FACTIONS, ENERGY } from './data.mjs';
const PI = Math.PI, cache = new Map();
const base = (k, f) => { if (!cache.has(k)) { const g = f(); cache.set(k, g.index ? g.toNonIndexed() : g); } return cache.get(k); };
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color(), _n = new T.Matrix3(), _v = new T.Vector3();

export const litMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .04, flatShading: true });
export const glowMat = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** Collects coloured primitives, then bakes them into at most two meshes. */
export class Kit {
  constructor(seed = 1) { this.lit = { p: [], n: [], c: [] }; this.shine = { p: [], n: [], c: [] }; this.g = false; this.seed = seed; this.jit = .05; }
  r() { this.seed = (this.seed * 16807 + 11) % 2147483647; return this.seed / 2147483647; }
  put(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const o = this.g ? this.shine : this.lit, P = g.attributes.position, N = g.attributes.normal; _c.set(c);
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); _n.getNormalMatrix(_m);
    for (let i = 0; i < P.count; i++) {
      if (i % 3 === 0) this.j = this.g ? 1 : 1 + (this.r() - .5) * 2 * this.jit;
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); o.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); o.n.push(_v.x, _v.y, _v.z);
      o.c.push(_c.r * this.j, _c.g * this.j, _c.b * this.j);
    }
    return this;
  }
  box(c, w, h, d, x, y, z, rx, ry, rz) { return this.put(base('box', () => new T.BoxGeometry(1, 1, 1)), c, x, y, z, rx, ry, rz, w, h, d); }
  cyl(c, a, b, h, x, y, z, rx, ry, rz, seg = 8) { return this.put(base(`c${(a / b).toFixed(3)}/${seg}`, () => new T.CylinderGeometry(a / b, 1, 1, seg)), c, x, y, z, rx, ry, rz, b, h, b); }
  cone(c, r, h, x, y, z, rx, ry, rz, seg = 6) { return this.cyl(c, 0, r, h, x, y, z, rx, ry, rz, seg); }
  ball(c, r, x, y, z, sx = 1, sy = 1, sz = 1, det = 1, rx = 0) { return this.put(base('b' + det, () => new T.IcosahedronGeometry(1, det)), c, x, y, z, rx, 0, 0, r * sx, r * sy, r * sz); }
  gem(c, r, h, x, y, z, rx, ry, rz) { return this.put(base('oct', () => new T.OctahedronGeometry(1, 0)), c, x, y, z, rx, ry, rz, r, h, r); }
  tor(c, R, r, x, y, z, rx, ry, rz, arc = PI * 2) { return this.put(base(`t${(r / R).toFixed(2)}/${arc.toFixed(2)}`, () => new T.TorusGeometry(1, r / R, 5, 16, arc)), c, x, y, z, rx, ry, rz, R, R, R); }
  dome(c, r, x, y, z, sy = 1) { return this.put(base('dome', () => new T.SphereGeometry(1, 10, 4, 0, PI * 2, 0, PI / 2)), c, x, y, z, 0, 0, 0, r, r * sy, r); }
  glow(f) { this.g = true; f(this); this.g = false; return this; }
  /** Run `f` for left and right. */
  pair(f) { f(-1); f(1); return this; }
  bake() {
    const G = new T.Group(), mk = (o, m) => { if (!o.p.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(o.c, 3)); const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = m === litMat; G.add(x); };
    mk(this.lit, litMat); mk(this.shine, glowMat); return G;
  }
}
export const free = g => g.traverse(o => o.geometry && o.geometry.dispose());

// ---- palette --------------------------------------------------------------
const BRASS = '#c9923a', STEEL = '#7f8794', IRON = '#3d4250', WOOD = '#7b5236', SKIN = '#d9a27c', BONE = '#eee3cb', FUR = '#8d7565', FUR2 = '#5f5049', CLOTH = '#e8ddc6';
export const LAND = {
  E: { top: '#aaa6dd', edge: '#7f78bd', deco: '#cfd0ff', rock: '#5b5380' },
  V: { top: '#d79a55', edge: '#a96c35', deco: '#e8c27d', rock: '#6f4b3c' },
  B: { top: '#83b65a', edge: '#5b8a43', deco: '#3f7f49', rock: '#6a5548' },
  F: { top: '#b4574f', edge: '#7e3540', deco: '#33242c', rock: '#4a2f3b' },
};

// ---- units ----------------------------------------------------------------
const legs = (k, c, y = .22, gap = .1, r = .055, h = .3) => k.pair(s => { k.cyl(c, r, r * 1.1, h, s * gap, y - .06, 0); k.box(IRON, r * 2.1, .07, .19, s * gap, .04, .03); });
function rat(k, S, fur, coat) { // hunched, snout forward
  k.pair(s => { k.ball(fur, .13 * S, s * .13 * S, .14 * S, -.02, 1, 1.1, 1.2); k.box(fur, .09 * S, .05 * S, .2 * S, s * .14 * S, .025, .07 * S); });
  k.ball(coat, .22 * S, 0, .34 * S, -.02 * S, 1, 1.1, 1, 1); k.ball(fur, .14 * S, 0, .6 * S, .14 * S, 1, .95, 1.1);
  k.cone(fur, .09 * S, .24 * S, 0, .57 * S, .31 * S, PI / 2); k.ball('#e59a94', .03 * S, 0, .575 * S, .43 * S, 1, 1, 1, 0);
  k.pair(s => { k.cyl('#d58d86', .085 * S, .085 * S, .03 * S, s * .13 * S, .73 * S, .08 * S, PI / 2, 0, s * -.3); });
  k.glow(() => k.pair(s => k.ball('#ffe28a', .022 * S, s * .065 * S, .64 * S, .25 * S, 1, 1, 1, 0)));
  for (let i = 0; i < 6; i++) k.cyl('#c98c86', .022 * S * (1 - i * .12), .026 * S * (1 - i * .12), .13 * S, Math.sin(i * .7) * .05 * S, (.13 + i * i * .012) * S, (-.22 - i * .09) * S, PI / 2 - i * .16, 0, 0, 5);
}
const blade = (k, L, x, y, z, rx, rz, c = '#e9edf3') => { k.box(c, .035, L, .012, x, y, z, rx, 0, rz); };

export const UNIT_MODEL = {
  guard(k, t, d) {
    legs(k, IRON); k.cyl(BRASS, .2, .23, .36, 0, .45, 0); k.tor(d, .215, .02, 0, .36, 0, PI / 2); k.tor(d, .205, .02, 0, .56, 0, PI / 2);
    k.dome(BRASS, .16, 0, .64, 0, 1.1); k.box(t, .05, .16, .34, 0, .82, -.01); k.glow(() => k.box('#ffe9a0', .2, .035, .04, 0, .7, .14));
    k.cyl(IRON, .05, .05, .34, -.1, .66, -.2); k.pair(s => { k.ball(t, .09, s * .25, .57, 0); k.cyl(IRON, .04, .05, .26, s * .27, .44, .08, -.6); });
    k.cyl(WOOD, .035, .045, .34, .16, .4, .12, PI / 2, 0, 0); k.cyl(STEEL, .025, .025, .5, .16, .42, .5, PI / 2); k.glow(() => k.tor('#ffd257', .045, .012, .16, .42, .6));
  },
  marshal(k, t, d) {
    legs(k, '#2f2a35'); k.cyl(t, .2, .3, .46, 0, .46, 0, 0, 0, 0, 10); k.box(CLOTH, .13, .36, .06, 0, .5, .21, -.18); k.ball(t, .21, 0, .6, 0, 1, .8, .95);
    k.ball(SKIN, .145, 0, .86, .01); k.pair(s => k.cone('#f5f0e6', .05, .17, s * .08, .81, .13, 0, 0, s * 1.9)); k.cyl(d, .13, .14, .24, 0, 1.08, 0, 0, 0, 0, 12); k.cyl(d, .23, .23, .025, 0, .96, 0, 0, 0, 0, 12); k.cyl(BRASS, .143, .143, .045, 0, 1, 0, 0, 0, 0, 12);
    k.glow(() => { k.tor('#ffe28a', .04, .01, .06, .88, .14); k.ball('#9fe8ff', .055, .38, .86, .2); }); k.pair(s => { k.ball(BRASS, .085, s * .24, .68, 0); k.cyl(t, .05, .06, .28, s * .3, .56, .1, -.7, 0, s * .2); });
    k.cyl(IRON, .02, .025, .8, .38, .46, .2); k.tor(BRASS, .06, .014, .38, .76, .2, PI / 2); k.cyl(BRASS, .15, .15, .08, 0, .58, -.25, PI / 2, 0, 0, 10); for (let i = 0; i < 8; i++) k.box(BRASS, .05, .05, .06, Math.cos(i * PI / 4) * .17, .58 + Math.sin(i * PI / 4) * .17, -.25, 0, 0, i * PI / 4);
  },
  dragoon(k, t, d) {
    k.pair(s => { k.cyl(IRON, .035, .03, .34, s * .12, .17, .22, .25); k.cyl(IRON, .035, .03, .34, s * .12, .17, -.24, -.25); k.ball(BRASS, .08, s * .12, .34, .2); k.ball(BRASS, .095, s * .12, .35, -.22); });
    k.cyl(BRASS, .15, .17, .56, 0, .42, 0, PI / 2); k.box(t, .32, .05, .3, 0, .56, -.02); k.cyl(BRASS, .07, .1, .32, 0, .62, .32, .55); k.box(BRASS, .12, .13, .28, 0, .77, .47, .35); k.pair(s => k.cone(IRON, .025, .09, s * .04, .88, .38)); k.glow(() => k.pair(s => k.ball('#ffd257', .02, s * .062, .8, .47, 1, 1, 1, 0)));
    for (let i = 0; i < 4; i++) k.box(t, .03, .1, .07, 0, .82 - i * .08, .32 - i * .06, .6); k.cyl(IRON, .045, .045, .2, 0, .58, -.27); k.cone(t, .06, .3, 0, .4, -.42, -2.5);
    k.cyl(d, .11, .13, .26, 0, .72, -.06); k.dome(BRASS, .1, 0, .87, -.06, 1.2); k.box(t, .03, .13, .2, 0, 1, -.08); k.glow(() => k.box('#ffe9a0', .12, .025, .03, 0, .9, .035));
    k.cyl(CLOTH, .02, .03, 1.05, .2, .7, .32, PI / 2 - .12); k.cone(STEEL, .045, .2, .2, .775, .92, PI / 2 - .12); k.box(t, .012, .12, .2, .2, .68, .62);
  },
  frigate(k, t, d) {
    const y = .95; k.ball(t, .3, 0, y, 0, 1, .95, 2.3, 2); for (const z of [-.42, -.14, .14, .42]) k.tor(BRASS, .305 * Math.sqrt(1 - (z / .72) ** 2), .014, 0, y, z);
    k.box(d, .02, .32, .24, 0, y + .16, -.62, -.3); k.box(d, .5, .02, .22, 0, y, -.6); k.cone(BRASS, .08, .16, 0, y, .74, PI / 2);
    k.box(WOOD, .2, .13, .62, 0, y - .42, 0); k.cone(WOOD, .11, .24, 0, y - .42, .42, PI / 2, PI / 4, 0, 4); k.box('#a97a4e', .24, .03, .66, 0, y - .34, 0); k.pair(s => { for (const z of [-.24, 0, .24]) k.cyl(IRON, .008, .008, .16, s * .1, y - .28, z); k.cyl(IRON, .03, .035, .2, s * .15, y - .4, .1, 0, 0, PI / 2); k.cyl(STEEL, .05, .05, .1, s * .2, y - .3, -.3, PI / 2); k.box(CLOTH, .3, .04, .01, s * .2, y - .3, -.36, 0, 0, .7); });
    k.glow(() => { k.pair(s => { k.ball('#ffd257', .035, s * .25, y - .4, .1); k.box('#ffe9a0', .012, .05, .07, s * .105, y - .42, -.12); }); });
  },
  clanrat(k, t) { rat(k, .92, FUR, '#a08a63'); k.cone(t, .17, .26, 0, .68, .04, -.35); k.cyl(WOOD, .018, .02, .95, .22, .5, .14, .25); k.cone(STEEL, .05, .2, .22, 1.02, .275, .25, 0, 0, 4); k.cyl(WOOD, .16, .16, .04, -.22, .4, .14, PI / 2, .5, 0, 8); k.ball(t, .05, -.23, .4, .17); },
  samurai(k, t, d) {
    rat(k, 1.05, FUR2, d); for (let i = 0; i < 3; i++) k.cyl(i % 2 ? d : t, .2 + i * .035, .23 + i * .035, .1, 0, .5 - i * .1, -.01); k.pair(s => { k.box(t, .16, .05, .2, s * .25, .54, 0, 0, 0, s * -.5); k.box(d, .15, .05, .2, s * .29, .47, 0, 0, 0, s * -.7); });
    k.dome(d, .17, 0, .7, .12, .8); k.cyl(d, .18, .23, .07, 0, .7, .1); k.pair(s => k.cone(BRASS, .03, .26, s * .1, .9, .2, .1, 0, s * -.55)); blade(k, .72, .3, .72, .24, .5, -.25); k.box(BRASS, .1, .02, .05, .22, .4, .07, .5); blade(k, .34, 0, .5, -.78, -.9, 0);
  },
  daimyo(k, t, d) {
    rat(k, 1.22, FUR2, d); for (let i = 0; i < 3; i++) k.cyl(i % 2 ? BRASS : t, .24 + i * .045, .27 + i * .045, .11, 0, .6 - i * .12, -.01); k.pair(s => { k.box(t, .2, .06, .26, s * .3, .66, 0, 0, 0, s * -.5); k.cone(BRASS, .04, .4, s * .17, 1.12, .2, .2, 0, s * -.7); blade(k, .7, s * .4, .74, .26, .7, s * -.5); });
    k.dome(t, .2, 0, .83, .14, .85); k.cyl(BRASS, .21, .26, .06, 0, .82, .12); k.gem(BRASS, .06, .1, 0, .97, .33); k.cyl(WOOD, .015, .018, 1.1, 0, .95, -.24); k.box(t, .3, .48, .02, .16, 1.22, -.24); k.box(CLOTH, .18, .18, .025, .16, 1.24, -.24, 0, 0, PI / 4);
  },
  brood(k, t) {
    k.ball(FUR, .36, 0, .36, -.1, 1.05, .95, 1.15, 2); k.ball('#d9a398', .28, 0, .3, .1, 1, .85, .9, 2); k.pair(s => { k.ball(FUR, .13, s * .3, .13, .12, 1, .9, 1.4); k.ball('#d9a398', .06, s * .11, .28, .35); k.cyl(FUR, .05, .06, .3, s * .33, .5, .16, -.9); });
    k.ball(FUR, .18, 0, .78, .1); k.cone(FUR, .11, .26, 0, .74, .32, PI / 2); k.ball('#e59a94', .035, 0, .75, .45, 1, 1, 1, 0); k.pair(s => k.cyl('#d58d86', .11, .11, .03, s * .17, .95, .04, PI / 2, 0, s * -.3)); k.glow(() => k.pair(s => k.ball('#ffe28a', .025, s * .08, .83, .25, 1, 1, 1, 0)));
    k.cone(t, .2, .2, 0, .98, 0, -.15, 0, 0, 7); k.tor(BRASS, .16, .03, 0, .62, .08, PI / 2 + .3); for (const [x, z] of [[-.42, .3], [.44, .22], [.1, .56]]) { k.ball('#c79a8e', .07, x, .07, z, 1, .9, 1.3); k.ball('#c79a8e', .045, x, .1, z + .09); }
    for (let i = 0; i < 7; i++) k.cyl('#c98c86', .035 - i * .004, .04 - i * .004, .13, Math.sin(i * .6) * .1, .09, -.46 - i * .08, PI / 2, 0, 0, 5);
  },
  assassin(k, t) { rat(k, 1, '#3a3238', '#2a2630'); k.ball('#2a2630', .165, 0, .65, .09, 1.05, 1, 1.05); k.box(t, .3, .06, .24, 0, .49, .06); for (let i = 0; i < 4; i++) k.box(t, .1, .02, .14, .06 + i * .02, .48 + i * .04, -.16 - i * .12, .4); k.pair(s => blade(k, .34, s * .28, .42, .28, 1.2, s * .3)); k.glow(() => k.pair(s => k.ball('#ff5f8a', .03, s * .065, .66, .25, 1, 1, 1, 0))); },
  ratling(k, t) { rat(k, .62, FUR, t); },
  hierophant(k, t, d) {
    k.cyl(d, .13, .32, .62, 0, .46, 0, 0, 0, 0, 7); k.cyl(t, .16, .24, .36, 0, .66, 0, 0, .3, 0, 7); k.cone(t, .19, .42, 0, 1.06, -.04, -.12, 0, 0, 7); k.ball('#141019', .11, 0, .96, .07); k.pair(s => { k.cone(t, .1, .42, s * .27, .66, .1, -.5, 0, s * .8, 6); k.ball(BONE, .04, s * .38, .52, .22); k.cone(d, .07, .34, s * .24, .8, -.2, .3, 0, s * -.8); });
    k.glow(() => { k.pair(s => k.ball('#ff8fb0', .022, s * .045, .97, .165, 1, 1, 1, 0)); k.tor('#ff5f8a', .32, .018, 0, 1.08, -.16); for (let i = 0; i < 5; i++) k.gem('#ffb3c8', .025, .07, Math.sin(i * 1.256) * .32, 1.08 + Math.cos(i * 1.256) * .32, -.16); k.gem('#ff5f8a', .07, .12, .42, 1.12, .24); });
    k.cyl(IRON, .018, .022, 1, .42, .52, .24); k.tor(BRASS, .11, .015, .42, 1.12, .24, 0, 0, -.8, PI * 1.5);
  },
  acolyte(k, t, d) {
    k.cyl(t, .12, .26, .56, 0, .3, 0, 0, 0, 0, 7); k.cone(t, .15, .32, 0, .74, -.03, -.15, 0, 0, 7); k.ball('#141019', .09, 0, .67, .06); k.cyl(BONE, .13, .15, .05, 0, .5, 0, 0, 0, 0, 7); k.pair(s => k.cone(d, .075, .32, s * .18, .46, .13, -1, 0, s * .5));
    k.glow(() => { k.pair(s => k.ball('#c9c6ff', .018, s * .035, .68, .14, 1, 1, 1, 0)); k.ball('#8f8bff', .075, 0, .46, .32); k.tor('#c9c6ff', .13, .01, 0, .46, .32, 1.1, .4); });
  },
  rift(k, t, d) {
    const y = .35; for (let i = 0; i < 5; i++) k.cone(i % 2 ? d : t, .09, .5, Math.sin(i * 1.256) * .1, y + .12, Math.cos(i * 1.256) * .1 - .05, PI + Math.cos(i) * .2, 0, Math.sin(i * 2) * .25); k.cyl(d, .19, .1, .3, 0, y + .42, 0); k.ball('#1a1322', .12, 0, y + .7, .05); k.cone(t, .15, .4, 0, y + .8, -.1, -.7, 0, 0, 5);
    k.pair(s => { k.ball(t, .08, s * .22, y + .54, 0); k.cyl(d, .03, .04, .3, s * .32, y + .44, .1, -.6, 0, s * .7); k.tor('#dcd3ea', .24, .025, s * .4, y + .4, .28, PI / 2, 0, s > 0 ? -.9 : 2.2, 2); });
    k.glow(() => { k.ball('#ff5f8a', .03, 0, y + .72, .16); k.tor('#ff5f8a', .24, .012, 0, y + .36, 0, 1.3, .3); k.gem('#ffb3c8', .05, .09, 0, y + .4, .17); });
  },
  idol(k, t, d) {
    const st = '#83799b'; k.cyl('#5d5474', .3, .36, .16, 0, .08, 0, 0, 0, 0, 6); k.box(st, .46, .34, .36, 0, .5, 0); k.box(st, .52, .1, .42, 0, .7, .01); k.box(st, .4, .22, .34, 0, .88, 0); k.box(t, .12, .3, .08, 0, .86, .18); k.pair(s => { k.box(st, .1, .3, .14, s * .36, .5, .05, 0, 0, s * .1); k.cone(d, .06, .24, s * .17, 1.1, 0, 0, 0, s * -.3, 4); k.box('#5d5474', .13, .05, .06, s * .12, .8, .18, 0, 0, s * .25); });
    k.box('#2a2233', .24, .08, .03, 0, .5, .185); k.glow(() => { k.pair(s => k.box('#ff5f8a', .09, .045, .03, s * .12, .755, .18)); k.box('#ff5f8a', .18, .025, .03, 0, .5, .195); k.ball('#ff8fb0', .1, 0, .25, 0); k.tor('#ffb3c8', .44, .012, 0, .28, 0, PI / 2 + .15); }); for (let i = 0; i < 4; i++) k.box(st, .07, .07, .07, Math.sin(i * 1.57 + .5) * .46, .95 + (i % 2) * .16, Math.cos(i * 1.57 + .5) * .4, i, i, 0);
  },
  grafter(k, t, d) {
    legs(k, '#46342b'); k.cyl(CLOTH, .19, .25, .4, 0, .46, 0, 0, 0, 0, 9); k.box(d, .26, .42, .04, 0, .42, .22, -.06); k.ball(CLOTH, .2, 0, .64, 0, 1, .7, .9); k.ball(SKIN, .14, 0, .84, .02); k.ball('#4d7d3b', .16, 0, .92, -.03, 1, .8, 1); k.cone('#74b353', .05, .22, .05, 1.08, 0, .2, 0, -.4); k.cone('#74b353', .05, .2, -.05, 1.07, 0, 0, 0, .5);
    k.glow(() => { k.pair(s => k.cyl('#8dffd0', .042, .042, .03, s * .055, .86, .145, PI / 2)); k.cyl('#7dffb0', .06, .06, .26, -.11, .62, -.24); k.cyl('#ffd257', .06, .06, .26, .11, .62, -.24); }); k.pair(s => { k.cyl(STEEL, .07, .07, .04, s * .11, .77, -.24); k.cyl(STEEL, .07, .07, .04, s * .11, .47, -.24); });
    k.cyl(CLOTH, .045, .05, .3, .27, .52, .12, -.9); k.cyl(STEEL, .035, .035, .22, .29, .46, .34, PI / 2); k.cone(STEEL, .015, .16, .29, .46, .52, PI / 2); for (let i = 0; i < 5; i++) k.ball(i % 2 ? '#4d7d3b' : '#6ba148', .075 - i * .004, -.25 - i * .03, .6 - i * .07, .02 + i * .08); k.pair(s => k.cone('#e2506d', .06, .18, -.4 + s * .05, .3, .42, 1.3, 0, s * .5));
  },
  spore(k, t, d) {
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.cyl(BONE, .03, .045, .28, Math.sin(a) * .2, .13, Math.cos(a) * .2, Math.cos(a) * .5, 0, -Math.sin(a) * .5); } k.cyl(BONE, .13, .18, .32, 0, .36, 0); k.dome(t, .36, 0, .48, 0, .8); k.cyl('#d9c4a3', .36, .2, .06, 0, .465, 0, 0, 0, 0, 10);
    for (const [a, r, s] of [[.3, .2, .07], [1.7, .25, .06], [2.9, .18, .08], [4.1, .26, .055], [5.2, .22, .07], [0, 0, .08]]) k.ball(CLOTH, s, Math.sin(a) * r, .48 + .29 * Math.sqrt(1 - (r / .37) ** 2), Math.cos(a) * r, 1, .5, 1);
    k.glow(() => { k.pair(s => k.ball('#d6ff7a', .035, s * .07, .4, .15)); for (let i = 0; i < 5; i++) k.ball('#d6ff7a', .018, Math.sin(i * 2.4) * .34, .85 + i * .05, Math.cos(i * 2.4) * .3, 1, 1, 1, 0); }); k.cone(d, .05, .1, 0, .3, .18, PI / 2);
  },
  thornback(k, t, d) {
    k.pair(s => { for (const z of [-.2, .2]) { k.cyl('#5d7a4a', .07, .08, .22, s * .22, .12, z); k.tor(STEEL, .08, .02, s * .22, .14, z, PI / 2); } }); k.ball('#8aa35e', .27, 0, .26, 0, 1.1, .6, 1.4); k.dome(d, .36, 0, .27, -.03, 1); k.tor(BRASS, .355, .03, 0, .27, -.03, PI / 2);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) { const a = j * 1.256 + i * .6, e = .35 + i * .42, x = Math.cos(e) * Math.sin(a), y = Math.sin(e), z = Math.cos(e) * Math.cos(a); const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, y, z)), u = new T.Euler().setFromQuaternion(q); k.cone(i % 2 ? t : BONE, .055, .22, x * .42, .27 + y * .42, -.03 + z * .42, u.x, u.y, u.z, 5); }
    k.ball('#8aa35e', .15, 0, .3, .44, 1, .85, 1.15); k.cone(BONE, .04, .15, 0, .42, .55, .7); k.pair(s => k.cone(BONE, .025, .1, s * .08, .25, .57, 2)); k.glow(() => k.pair(s => k.ball('#ffd257', .025, s * .085, .35, .55, 1, 1, 1, 0))); k.cone('#8aa35e', .08, .3, 0, .22, -.5, -PI / 2);
  },
  golem(k, t, d) {
    k.pair(s => { k.cyl('#6f7f6a', .09, .12, .28, s * .15, .15, 0); k.box(IRON, .2, .08, .28, s * .15, .04, .03); }); k.box('#8b9a7c', .5, .4, .36, 0, .52, 0); k.box(BRASS, .54, .07, .4, 0, .4, 0); k.box('#6f7f6a', .4, .1, .3, 0, .74, 0); k.box(BRASS, .22, .17, .2, 0, .86, .04);
    k.glow(() => { k.box('#ffd257', .14, .045, .03, 0, .87, .145); k.cyl('#8dffd0', .08, .08, .03, 0, .55, .185, PI / 2); }); k.tor(IRON, .09, .02, 0, .55, .19); k.pair(s => { k.ball(BRASS, .12, s * .33, .66, 0); k.cyl(IRON, .05, .05, .24, s * .4, .5, .08, -.5); k.tor(t, .13, .05, s * .42, .42, .3, PI / 2, 0, PI, PI); k.cyl(BONE, .055, .055, .09, s * .42 - .13, .42, .34, PI / 2); k.cyl(BONE, .055, .055, .09, s * .42 + .13, .42, .34, PI / 2); });
    for (let i = 0; i < 6; i++) k.ball(i % 2 ? '#4d7d3b' : '#6ba148', .075, Math.sin(i * 1.9) * .25, .78 + (i % 3) * .05, -.1 - (i % 2) * .08); k.cone('#74b353', .06, .22, -.16, .98, -.08, 0, 0, .4); for (let i = 0; i < 4; i++) k.box('#4d7d3b', .05, .14, .02, -.15 + i * .1, .62 - (i % 2) * .08, .185, 0, 0, .3);
  },
};
export function unitMesh(key, f) { const k = new Kit(7), F = FACTIONS[f]; UNIT_MODEL[key](k, F.color, F.dark); return k.bake(); }

// ---- buildings and cores --------------------------------------------------
const BUILD_MODEL = {
  dynamo(k, t, e) { k.cyl(IRON, .4, .46, .12, 0, .06, 0, 0, 0, 0, 6); k.cyl(BRASS, .2, .28, .5, 0, .36, 0, 0, 0, 0, 8); for (let i = 0; i < 4; i++) k.tor('#b4623a', .25 - i * .02, .035, 0, .2 + i * .12, 0, PI / 2); k.pair(s => { k.cyl(STEEL, .025, .035, .7, s * .34, .46, 0); k.tor(STEEL, .1, .02, s * .26, .83, 0, 0, 0, s > 0 ? 0 : PI / 2, PI / 2); }); k.box(t, .14, .2, .03, 0, .32, .27); k.glow(() => { k.ball(e, .15, 0, .84, 0); k.tor(e, .24, .012, 0, .84, 0, 1.2, .4); }); },
  turret(k, t) { k.cyl('#8d8696', .36, .44, .26, 0, .13, 0, 0, 0, 0, 6); for (let i = 0; i < 6; i++) k.box('#a8a0b2', .13, .12, .1, Math.sin(i * PI / 3 + .52) * .33, .31, Math.cos(i * PI / 3 + .52) * .33, 0, i * PI / 3 + .52); k.cyl(IRON, .1, .13, .2, 0, .38, 0); k.dome(BRASS, .2, 0, .46, 0, 1.1); k.cyl(STEEL, .06, .07, .5, 0, .56, .3, PI / 2 - .12); for (let i = 0; i < 3; i++) k.tor('#b4623a', .085, .02, 0, .56 + i * .014, .2 + i * .1); k.box(t, .05, .14, .2, 0, .72, -.05); k.glow(() => k.ball('#9fe8ff', .07, 0, .59, .56)); },
  spire(k, t) { k.cyl(IRON, .36, .44, .12, 0, .06, 0, 0, 0, 0, 6); for (let i = 0; i < 3; i++) { const a = i * 2.094; k.cyl(BRASS, .025, .035, 1.1, Math.sin(a) * .17, .62, Math.cos(a) * .17, -Math.cos(a) * .14, 0, Math.sin(a) * .14); } for (let i = 0; i < 3; i++) k.tor(STEEL, .22 - i * .04, .016, 0, .3 + i * .3, 0, PI / 2); k.cyl('#a8a0b2', .13, .1, .2, 0, 1.2, 0, 0, 0, 0, 8); k.cone(t, .19, .24, 0, 1.42, 0, 0, 0, 0, 8); k.box(t, .3, .2, .015, .19, .82, .16); k.glow(() => { k.cyl('#ffe9a0', .134, .12, .06, 0, 1.21, 0, 0, 0, 0, 8); k.ball('#ffffff', .035, 0, 1.58, 0); }); },
};
export function buildMesh(kind, color, terrain) { const k = new Kit(3); BUILD_MODEL[kind](k, color, ENERGY[terrain]?.color || '#fff'); return k.bake(); }
export function coreBase(color, great) {
  const k = new Kit(5), s = great ? 1.25 : 1; k.cyl('#9b93a8', .5 * s, .6 * s, .12, 0, .06, 0, 0, 0, 0, 6); k.cyl('#c4bccd', .38 * s, .44 * s, .12, 0, .18, 0, 0, 0, 0, 6);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3; k.box('#9b93a8', .1, .34 * s, .1, Math.sin(a) * .46 * s, .24, Math.cos(a) * .46 * s, Math.cos(a) * -.12, a, 0); k.glow(() => k.box(color, .05, .05, .05, Math.sin(a) * .44 * s, .28 + .17 * s, Math.cos(a) * .44 * s)); } k.glow(() => k.tor(color, .3 * s, .02, 0, .26, 0, PI / 2)); return k.bake();
}
export function coreGem(color, great, lv = 1) {
  const k = new Kit(9), s = great ? 1.35 : 1, c = new T.Color(color); k.jit = .16; k.gem(c, .24 * s, .52 * s, 0, 0, 0); k.glow(() => { k.gem(c.clone().lerp(new T.Color('#fff'), .55), .1 * s, .62 * s, 0, 0, 0); if (great) { k.tor(c, .46, .016, 0, 0, 0, 1.2, 0); k.tor(c, .54, .012, 0, 0, 0, 1.9, .5); } for (let j = 1; j < lv; j++) for (let i = 0; i < 6; i++) { const a = i * PI / 3 + j * .5, q = .34 * s + j * .1; k.gem('#fff3c4', .05, .13, Math.sin(a) * q, j === 1 ? -.16 : .2, Math.cos(a) * q); } }); for (let j = 1; j < lv; j++) k.gem(c, .13 * s, .3 * s, 0, .42 * s + j * .2, 0); return k.bake();
}

// ---- land -----------------------------------------------------------------
export const LV = .42;
export const topY = t => t ? (t.br ? -.12 : t.h * LV) : -.12;
const DECO = {
  B(k, r) { const n = 3 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const a = i * 6.28 / n + r(), q = .46 + r() * .16, x = Math.sin(a) * q, z = Math.cos(a) * q, s = .75 + r() * .5; k.cyl('#6b4a35', .03, .05, .2 * s, x, .1 * s, z); if (r() < .6) for (let j = 0; j < 3; j++) k.cone(j % 2 ? '#3f7f49' : '#4b9152', (.2 - j * .045) * s, .24 * s, x, (.26 + j * .14) * s, z, 0, r() * 3, 0, 7); else { k.ball('#6aa446', .17 * s, x, .33 * s, z, 1, .9, 1); k.ball('#7fb850', .11 * s, x + .08, .43 * s, z); } } },
  E(k, r) { for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), q = .44 + r() * .18, x = Math.sin(a) * q, z = Math.cos(a) * q, s = .7 + r() * .7; k.gem('#cfd0ff', .1 * s, .36 * s, x, .2 * s, z, (r() - .5) * .5, r() * 3, (r() - .5) * .5); k.gem('#9d97ee', .07 * s, .22 * s, x + .11, .1 * s, z + .05, .3, 0, -.4); if (i % 2) k.glow(() => k.gem('#e6e4ff', .035 * s, .28 * s, x - .1, .13, z, 0, 0, .3)); } },
  V(k, r) { for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(), x = Math.sin(a) * .5, z = Math.cos(a) * .5, h = .3 + r() * .45; k.cyl('#a4673a', .1, .13, h, x, h / 2, z, 0, r(), (r() - .5) * .2, 6); k.tor('#e8b45f', .12, .025, x, h * .75, z, PI / 2); if (i === 0) { k.tor('#d08a42', .2, .05, x * .5 - .2, .14, z * .4 - .32, .3, r() * 3, 0); } else k.cyl('#55b09a', .1, .1, .03, x, h, z, 0, 0, 0, 6); } },
  F(k, r) { for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(), q = .45 + r() * .15, x = Math.sin(a) * q, z = Math.cos(a) * q, h = .35 + r() * .45; k.cone('#33242c', .12, h, x, h / 2, z, (r() - .5) * .5, 0, (r() - .5) * .5, 5); if (i % 2) k.glow(() => k.ball('#ff7a4d', .05, x * .75, .03, z * .75, 1.4, .5, 1.4)); } },
};
export function tileMesh(t, i, color) {
  const k = new Kit(i * 7919 + 13), r = () => k.r();
  if (t.br) { // skyway: lashed planks on two girders, held up by glowing floats
    for (let j = 0; j < 7; j++) { const z = -.75 + j * .25, w = 2 * (Math.abs(z) < .5 ? .84 : .84 * (1 - (Math.abs(z) - .5) / .55)); k.box(j % 2 ? '#a37a52' : '#8f6845', w, .07, .22, (r() - .5) * .03, -.035, z, 0, (r() - .5) * .05, 0); }
    k.pair(s => { k.box('#5b4130', .08, .1, 1.3, s * .42, -.12, 0); k.cyl(color, .1, .06, .1, s * .42, -.22, 0, 0, 0, 0, 8); k.glow(() => k.cyl('#bfeaff', .07, .03, .08, s * .42, -.3, 0, 0, 0, 0, 8)); for (const z of [-.45, .45]) { k.cyl('#5b4130', .028, .034, .26, s * .72, .1, z); k.ball(color, .045, s * .72, .25, z); } });
    return k.bake();
  }
  const L = LAND[t.t], d = t.h * LV + .5; k.jit = .035;
  k.cyl(L.top, .93, .985, .07, 0, -.035, 0, 0, 0, 0, 6); k.cyl(L.edge, .985, .96, .16, 0, -.15, 0, 0, 0, 0, 6); k.jit = .1; k.cyl(L.rock, .96, .9, d - .2, 0, -.23 - (d - .2) / 2, 0, 0, 0, 0, 6);
  const deep = .5 + r() * 1.3; k.cyl(L.rock, .9, .52 + r() * .2, deep * .55, 0, -d - deep * .27, 0, 0, 0, 0, 6); k.cyl(L.rock, .5, .06, deep, (r() - .5) * .2, -d - deep * .55 - deep / 2, (r() - .5) * .2, 0, r(), 0, 5);
  if (t.cov) DECO[t.t](k, r); else { const n = 2 + Math.floor(r() * 4); for (let j = 0; j < n; j++) { const a = r() * 6.28, q = .55 + r() * .25, x = Math.sin(a) * q, z = Math.cos(a) * q; if (t.t === 'B') k.cone('#a3cf6e', .035, .12, x, .05, z, 0, 0, (r() - .5) * .5, 4); else k.ball(t.t === 'E' ? '#c9c6f2' : t.t === 'V' ? '#b97b42' : '#4a2f3b', .04 + r() * .03, x, .02, z, 1.2, .7, 1, 0); } }
  return k.bake();
}

// ---- props for card art and effects ----------------------------------------
export function meteorMesh() { const k = new Kit(4); k.jit = .15; k.ball('#4a2f3b', .32, 0, 0, 0, 1, 1, 1, 1); k.glow(() => { k.ball('#ff8a4d', .2, .16, .14, .1, 1, 1, 1, 1); k.ball('#ffd08a', .12, -.18, .16, .16); for (let i = 0; i < 6; i++) k.cone(i % 2 ? '#ff8a4d' : '#ff5f8a', .12, .8, Math.sin(i) * .16, .55, Math.cos(i) * .16); }); return k.bake(); }
export function sigil(kind, color) {
  const k = new Kit(6), g = f => k.glow(f);
  ({
    rally() { for (let i = 0; i < 3; i++) { k.cyl(i === 1 ? color : BRASS, .3, .3, .08, -.4 + i * .4, .5 + (i === 1 ? .32 : 0), 0, PI / 2 - .25, 0, .1, 12); g(() => k.gem('#fff3c4', .09, .15, -.4 + i * .4, .5 + (i === 1 ? .32 : 0), .08)); } },
    deathray() { k.cyl(IRON, .3, .38, .16, 0, .08, 0); k.cyl(BRASS, .12, .2, .7, -.1, .45, 0, 0, 0, -.6); for (let i = 0; i < 4; i++) k.tor('#b4623a', .19 - i * .01, .03, -.02 + i * .07, .38 + i * .1, 0, PI / 2, 0, 0); g(() => { k.ball('#9fe8ff', .15, .2, .82, 0); k.box('#dff8ff', .06, 1.1, .06, .58, 1.35, 0, 0, 0, -.6); }); },
    pressure() { k.cyl(BRASS, .26, .26, .5, 0, .4, 0, 0, 0, 0, 12); k.dome(BRASS, .26, 0, .65, 0); k.tor(color, .27, .03, 0, .4, 0, PI / 2); for (let i = 0; i < 9; i++) k.ball('#f4f1fa', .1 + (i % 3) * .05, Math.sin(i * 2.4) * (.4 + i * .03), .3 + (i % 4) * .22, Math.cos(i * 2.4) * .4); },
    dishonour() { k.cyl(CLOTH, .5, .55, .1, 0, .05, 0, 0, 0, 0, 10); blade(k, 1.1, 0, .72, 0, 0, .2); k.box(BRASS, .24, .04, .1, .1, .26, 0, 0, 0, .2); k.cyl(color, .035, .035, .26, .13, .13, 0, 0, 0, .2); g(() => { for (let i = 0; i < 7; i++) k.cone('#ff8a4d', .08, .35 + (i % 3) * .15, Math.sin(i * .9) * .38, .28, Math.cos(i * .9) * .38); }); },
    voidrift() { g(() => { k.tor('#ff5f8a', .52, .05, 0, .7, 0, .2, .5); k.tor('#ffb3c8', .4, .02, 0, .7, 0, .5, .2); k.tor(color, .28, .03, 0, .7, 0, -.3, .4); }); k.ball('#140d1c', .36, 0, .7, -.05, 1, 1, .3, 2); for (let i = 0; i < 7; i++) k.box('#5b5380', .09, .09, .09, Math.sin(i * .9) * .72, .7 + Math.cos(i * .9) * .6, .1, i, i * 2, 0); },
    drain() { ['E', 'V', 'B', 'F'].forEach((e, i) => g(() => { const a = i * 1.57; k.ball(ENERGY[e].color, .13, Math.sin(a) * .5, .6 + Math.cos(a) * .4, 0); for (let j = 1; j < 5; j++) k.ball(ENERGY[e].color, .07 - j * .01, Math.sin(a + j * .22) * (.5 - j * .09), .6 + Math.cos(a + j * .22) * (.4 - j * .07), 0); })); k.gem(color, .16, .26, 0, .6, 0); },
    lifesurge() { g(() => { k.pair(s => k.ball('#8dffb0', .24, s * .17, .8, 0)); k.cone('#8dffb0', .38, .55, 0, .48, 0, PI, .4, 0, 8); }); for (let i = 0; i < 8; i++) k.cone(i % 2 ? '#4d7d3b' : '#74b353', .09, .4, Math.sin(i * .785) * .52, .22, Math.cos(i * .785) * .4, Math.cos(i * .785) * .5, 0, -Math.sin(i * .785) * .5); },
    tangle() { for (let i = 0; i < 7; i++) { k.tor(i % 2 ? '#4d7d3b' : '#5f9144', .3 + (i % 3) * .1, .045, -.4 + i * .13, .1, (i % 3 - 1) * .25, 0, i * .8, 0, PI); k.cone('#e2506d', .06, .16, -.4 + i * .13, .42 + (i % 3) * .1, (i % 3 - 1) * .25); } },
  })[kind]();
  return k.bake();
}
