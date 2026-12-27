// Jointed action figures and household weapons, built from simple solids. One mesh per joint.
import * as T from './three-0.180.0/three.module.min.js';
const PI = Math.PI;
// Rounded box: three segments a side, with the inner lines pulled out to the corner radius.
export function rbox(w, h, d, r = .04) {
  r = Math.min(r, w / 2, h / 2, d / 2); const g = new T.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c, k) => Math.abs(c) > H[k] * .9 ? c : Math.sign(c) * (H[k] - r)), q = v.map((c, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, c))), e = v.map((c, k) => c - q[k]), m = Math.hypot(...e) || 1;
    p.setXYZ(i, ...q.map((c, k) => c + e[k] / m * r)); n.setXYZ(i, ...e.map(c => c / m));
  } return g;
}
export const ball = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b), rod = (r, h, r2 = r, n = 12) => new T.CylinderGeometry(r2, r, h, n), cap = (r, h) => new T.CapsuleGeometry(r, h, 4, 10), ring = (r, t, n = 18, arc = PI * 2) => new T.TorusGeometry(r, t, 6, n, arc), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), dome = (r, a = 14) => new T.SphereGeometry(r, a, 7, 0, PI * 2, 0, PI / 2);
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _c = new T.Color();
// parts: [geometry, colour, [x,y,z], [rx,ry,rz], [sx,sy,sz]]
export function merge(parts) {
  let n = 0; const l = parts.map(([g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]]) => { const k = g.index ? g.toNonIndexed() : g.clone(); if (typeof s === 'number') s = [s, s, s]; k.applyMatrix4(_m.compose(new T.Vector3(...p), _q.setFromEuler(_e.set(...r)), new T.Vector3(...s))); n += k.attributes.position.count; return [k, c]; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
  for (const [g, c] of l) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); _c.set(c); for (let i = 0; i < g.attributes.position.count; i++) { C[(o + i) * 3] = _c.r; C[(o + i) * 3 + 1] = _c.g; C[(o + i) * 3 + 2] = _c.b; } o += g.attributes.position.count; g.dispose(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); return g;
}
export const plastic = (o = {}) => new T.MeshStandardMaterial({ vertexColors: true, roughness: .4, envMapIntensity: .9, ...o });

// Weapons point along +z with +y up. The grip is at the origin.
const WOOD = 0xc99a5b, STEEL = 0xb9c0c4, DARK = 0x2c2f31;
const ALONG = [PI / 2, 0, 0];
export const WEAPONS = {
  popgun: () => [[rbox(.09, .16, .5, .03), 0x9a5a2c, [0, -.04, -.12], [.12, 0, 0]], [rod(.055, .62), 0xc6402e, [0, .04, .36], ALONG], [rod(.075, .08), 0xe8c14a, [0, .04, .64], ALONG], [rod(.05, .12, .04), 0xd8b48a, [0, .04, .72], ALONG], [rod(.025, .3), STEEL, [0, -.03, .3], ALONG], [ring(.05, .012), STEEL, [0, -.08, .04], [0, PI / 2, 0]]],
  pegrifle: () => [[rbox(.07, .05, 1.05, .01), 0xe6c65c, [0, .03, .22]], ...[0, 1, 2, 3, 4, 5].map(i => [rbox(.074, .012, .012, .002), DARK, [0, .05, -.1 + i * .14]]), [rbox(.1, .06, .34, .02), WOOD, [0, .09, -.12], [.13, 0, 0]], [rbox(.1, .06, .34, .02), WOOD, [0, .15, -.12], [-.13, 0, 0]], [ring(.05, .014), STEEL, [0, .12, -.06], [0, PI / 2, 0]], [ring(.36, .012, 20), 0xd0503c, [0, .1, .36], [PI / 2, 0, 0], [.14, 1, 1]], [rbox(.08, .2, .1, .02), WOOD, [0, -.1, -.1], [.3, 0, 0]]],
  straw: () => [...[0, 1, 2, 3, 4, 5, 6].map(i => [rod(.05, .13), i % 2 ? 0xf4f1e8 : 0xe0453a, [0, .04, -.02 + i * .13], ALONG]), [cone(.17, .22, 14), 0x4d9ad6, [0, .2, .06], [PI, 0, 0]], [rbox(.09, .2, .1, .02), DARK, [0, -.1, -.02], [.3, 0, 0]], [rbox(.08, .09, .3, .02), DARK, [0, .02, -.2]]],
  spring: () => [[rod(.11, .5), 0x2f6fb0, [0, .02, -.12], ALONG], ...[0, 1, 2, 3, 4, 5, 6].map(i => [ring(.085, .016, 12), STEEL, [0, .02, .18 + i * .065]]), [rod(.06, .5), 0xdfe5e8, [0, .02, .36], ALONG], [rod(.13, .2, .1), STEEL, [0, .02, .7], ALONG], [rbox(.09, .22, .11, .03), DARK, [0, -.15, -.12], [.3, 0, 0]], [rbox(.05, .14, .22, .02), 0xe8c14a, [0, .16, -.2]]],
  sling: () => [[rod(.035, .4), 0x7c5a36, [0, -.05, .1], [.3, 0, 0]], [rod(.03, .26), 0x7c5a36, [.08, .2, .16], [.2, 0, -.6]], [rod(.03, .26), 0x7c5a36, [-.08, .2, .16], [.2, 0, .6]], [rod(.012, .34), 0xc9452f, [0, .28, .17], [0, 0, PI / 2]]],
  bow: () => [[rbox(.08, .09, .7, .02), 0x6b4a2c, [0, 0, .12]], [ring(.36, .022, 14, PI), STEEL, [0, .04, .3], [PI / 2, 0, 0]], [ring(.27, .02, 14, PI), STEEL, [0, .04, .24], [PI / 2, 0, 0]], [rod(.01, .72), 0xe9e2cf, [0, .04, .28], [0, 0, PI / 2]], [rod(.018, .4), STEEL, [0, .07, .36], ALONG]],
  lolly: () => [[rod(.032, .95), 0xf0e4c8, [0, 0, .3], ALONG], [rod(.25, .1, .25, 20), 0xe0453a, [0, 0, .92], [0, 0, PI / 2]], ...[.19, .12, .05].map((r, i) => [ring(r, .026, 18), i % 2 ? 0xe0453a : 0xfaf3e6, [.055, 0, .92], [0, PI / 2, 0]]), ...[.19, .12, .05].map((r, i) => [ring(r, .026, 18), i % 2 ? 0xe0453a : 0xfaf3e6, [-.055, 0, .92], [0, PI / 2, 0]])],
  sabre: () => [[rbox(.03, .1, 1.05, .012), 0xf2559a, [0, .02, .62]], [cone(.05, .16, 4), 0xf2559a, [0, .02, 1.2], [PI / 2, 0, 0], [.4, 1, 1]], [ring(.12, .025, 14, PI), 0xf2559a, [0, -.02, .02], [0, PI / 2, 0]], [rod(.03, .24), 0xff86ba, [0, 0, 0], ALONG], [rbox(.06, .26, .04, .01), 0xff86ba, [0, 0, .12]]],
  fork: () => [[rbox(.07, .035, 1.2, .015), 0xf4f4ee, [0, 0, .3]], [rbox(.3, .035, .22, .015), 0xf4f4ee, [0, 0, .96]], ...[-.125, -.042, .042, .125].map(x => [rbox(.045, .035, .42, .014), 0xf4f4ee, [x, .01, 1.24], [-.06, 0, 0]])],
  maul: () => [[rod(.045, 1.05, .045, 6), 0xe9b52f, [0, 0, .28], ALONG], [rod(.047, .1, .047, 6), 0xd98a93, [0, 0, -.28], ALONG], [ring(.17, .05, 16), 0xc9a24a, [0, .34, .84], [0, PI / 2, 0]], [rbox(.07, .62, .11, .02), 0xc9a24a, [0, -.1, .84]], [rbox(.07, .09, .12, .01), 0xc9a24a, [0, -.36, .94]], [rbox(.07, .07, .09, .01), 0xc9a24a, [0, -.22, .92]], ...[0, 1].map(i => [ring(.07, .022, 10), 0xc0492f, [0, 0, .78 + i * .12]])],
  shiv: () => [[rod(.02, .6, .008, 6), STEEL, [0, 0, .34], ALONG], [rod(.13, .05, .1, 14), 0xd23f34, [0, 0, .04], ALONG], [rod(.03, .2), 0x6b4a2c, [0, 0, -.06], ALONG]],
  axe: () => [[rod(.045, 1.1, .035, 7), 0x7c5a36, [0, 0, .3], ALONG], [rod(.27, .06, .24, 21), 0xc23b2e, [0, .16, .78], [0, 0, PI / 2]], ...[...Array(12)].map((_, i) => [rbox(.08, .05, .05, .01), STEEL, [0, .16 + Math.sin(i / 12 * PI * 2) * .27, .78 + Math.cos(i / 12 * PI * 2) * .27]]), [rod(.07, .16), 0xd9c9a0, [0, 0, .74], ALONG]],
  cleaver: () => [[rod(.05, 1.2, .04, 7), 0x5b3d26, [0, 0, .3], ALONG], [rod(.46, .03, .46, 22), STEEL, [0, .22, 1], [0, 0, PI / 2]], ...[.36, .24].map(r => [ring(r, .02, 22), 0x8d979c, [0, .22, 1], [0, PI / 2, 0]]), [cone(.09, .3, 5), 0xd9d2bc, [0, -.2, .98], [PI, 0, 0]], [ring(.09, .03, 10), 0xb0402c, [0, 0, .62]]],
};
const wcache = {}, wmat = plastic({ roughness: .35 });
export function weapon(id) { wcache[id] ??= merge(WEAPONS[id]()); const m = new T.Mesh(wcache[id], wmat); m.castShadow = true; return m; }

// ---- Bodies. Every joint's parts are listed around its own pivot, for a figure 1.8 high. ----
const eyes = (x, y, z, r, c = 0x1b1713, white = 0xfaf4e4) => [-1, 1].flatMap(s => [[ball(r, 8, 6), white, [x * s, y, z]], [ball(r * .55, 6, 5), c, [x * s, y, z + r * .62]]]);
function trooper(o) {
  const G = o.g ?? 0x5f7339, D = o.d ?? 0x41502a, P = 0xb79b5e, S = o.skin, B = 0x33291f, W = 0xf1ead6;
  const leg = s => [[cap(.125, .24), G, [0, -.19, 0]], [ball(.13), D, [0, 0, 0]], [rbox(.07, .19, .16, .03), P, [s * .13, -.2, 0]]];
  const shin = () => [[cap(.1, .2), G, [0, -.16, 0]], [rbox(.19, .15, .1, .04), D, [0, 0, .08]], [rbox(.21, .18, .24, .05), B, [0, -.33, 0]], [rbox(.21, .13, .4, .05), B, [0, -.385, .07]], [rbox(.23, .04, .43, .02), 0x1d1814, [0, -.44, .07]]];
  const arm = s => [[ball(.145), D, [0, 0, 0]], [cap(.095, .18), G, [0, -.17, 0]], ...(o.arm?.(s) || [])];
  const fore = () => [[cap(.082, .14), G, [0, -.11, 0]], [rod(.095, .06), D, [0, -.2, 0]], [rbox(.13, .15, .15, .05), S, [0, -.29, .01]], [rbox(.05, .1, .06, .02), S, [.06, -.26, .07]]];
  return {
    hips: [[rbox(.44, .24, .28, .08), G, [0, 0, 0]], [rbox(.48, .09, .32, .03), B, [0, .1, 0]], [rbox(.12, .1, .05, .015), 0xcfa93c, [0, .1, .165]], [rbox(.12, .14, .1, .03), P, [.2, .07, .16]], [rbox(.12, .14, .1, .03), P, [-.2, .07, .16]], [rbox(.16, .16, .1, .03), P, [0, .06, -.18]]],
    torso: [[rbox(.46, .32, .28, .09), G, [0, .18, 0]], [rbox(.6, .36, .34, .1), G, [0, .4, 0]], [rbox(.52, .36, .38, .06), D, [0, .36, .01]], ...[-.16, 0, .16].map(x => [rbox(.13, .15, .07, .02), P, [x, .25, .21]]), [rbox(.07, .4, .4, .02), P, [.17, .42, 0]], [rbox(.07, .4, .4, .02), P, [-.17, .42, 0]], [rod(.08, .12), S, [0, .62, 0]], [rod(.05, .02, .05, 6), STEEL, [0, .3, -.2], ALONG], ...(o.back || [])],
    head: [[rbox(.29, .3, .29, .1), S, [0, .17, 0]], [rbox(.22, .1, .2, .04), S, [0, .06, .055]], [rbox(.06, .08, .07, .025), S, [0, .15, .16]], ...eyes(.07, .2, .13, .032), [rbox(.09, .022, .03, .008), o.hair ?? 0x3a2719, [.07, .25, .15], [0, 0, -.15]], [rbox(.09, .022, .03, .008), o.hair ?? 0x3a2719, [-.07, .25, .15], [0, 0, .15]], [rbox(.1, .018, .02, .006), 0x7b3b2d, [0, .075, .153]], ...(o.head || [])],
    armL: arm(1), armR: arm(-1), foreL: fore(), foreR: fore(), legL: leg(1), legR: leg(-1), shinL: shin(), shinR: shin(), W,
  };
}
const helmet = (c, d) => [[dome(.235), c, [0, .23, -.01], [0, 0, 0], [1, 1.02, 1.12]], [rod(.245, .045, .235, 16), d, [0, .23, -.005], [0, 0, 0], [1, 1, 1.12]], [rbox(.02, .2, .03, .008), d, [.15, .11, .03]], [rbox(.02, .2, .03, .008), d, [-.15, .11, .03]]];
const BODY = {
  brick: () => trooper({ skin: 0xd9a27a, hair: 0x6b4226, head: [...helmet(0x5a6c35, 0x3c4a27), [rod(.248, .05, .248, 16), 0xc4392b, [0, .28, -.005], [0, 0, 0], [1, 1, 1.12]], [rod(.01, .2, .006, 5), 0xecd9ab, [.06, .06, .24], [PI / 2 - .2, .3, 0]], [rbox(.24, .1, .06, .03), 0xb98058, [0, .035, .11]]], arm: s => [0, 1, 2].map(i => [rbox(.02, .025, .13, .006), 0xe8c14a, [s * .1, -.1 - i * .045, 0]]), back: [[rbox(.34, .34, .14, .05), 0xb79b5e, [0, .38, -.25]], [rod(.07, .44), 0x7b8a4b, [0, .6, -.26], [0, 0, PI / 2]]] }),
  dial: () => trooper({ skin: 0x7d4f35, hair: 0x15100d, g: 0x66794a, head: [...helmet(0x66794a, 0x45532f), [ring(.2, .02, 14, PI), DARK, [0, .22, 0]], [rod(.06, .05), DARK, [.19, .17, 0], [0, 0, PI / 2]], [rod(.012, .16), DARK, [.13, .08, .12], [PI / 2, .5, 0]]], back: [[rbox(.38, .46, .2, .04), 0x3f4a35, [0, .4, -.28]], [rod(.012, .8, .006, 5), DARK, [.14, 1, -.3]], [ball(.03), 0xe0453a, [.14, 1.4, -.3]], [rod(.05, .04), 0xe8c14a, [-.08, .5, -.39], ALONG], [rod(.03, .04), 0xe0453a, [.06, .5, -.39], ALONG]] }),
  moss: () => trooper({ skin: 0xe8b993, hair: 0xb5642c, g: 0x4e6b46, d: 0x37492f, head: [[rod(.2, .16, .18, 14), 0x4e6b46, [0, .36, 0]], [rod(.34, .03, .3, 18), 0x4e6b46, [0, .28, 0]], [rod(.205, .04, .2, 14), 0x37492f, [0, .31, 0]], [rbox(.3, .08, .06, .03), DARK, [0, .35, .19]], [rbox(.1, .055, .03, .015), 0x7fd0e8, [.07, .35, .215]], [rbox(.1, .055, .03, .015), 0x7fd0e8, [-.07, .35, .215]], ...[-.12, -.04, .05, .13].map((x, i) => [cone(.03, .18, 4), 0x7f9a44, [x, .4, -.12], [-.4, i, x * 2]])], back: [[rbox(.3, .26, .12, .05), 0x8a7a4b, [0, .32, -.24]]] }),
  patch: () => trooper({ skin: 0xb07850, hair: 0x2a1b12, g: 0x6d7f45, head: [...helmet(0x6d7f45, 0x47552e), [rbox(.16, .05, .02, .008), 0xf3e2c4, [0, .33, .235], [-.4, 0, .75]], [rbox(.16, .05, .02, .008), 0xf3e2c4, [0, .33, .235], [-.4, 0, -.75]], [rbox(.17, .07, .04, .02), 0x2a1b12, [0, .095, .15]]], arm: () => [[rod(.108, .08), 0xf3ead8, [0, -.17, 0]], [rbox(.22, .04, .04, .01), 0x3c8a55, [0, -.17, 0]]], back: [[rbox(.42, .38, .18, .05), 0xf0e6cf, [0, .38, -.27]], [rbox(.24, .07, .02, .008), 0x3c8a55, [0, .4, -.365], [0, 0, .78]], [rbox(.24, .07, .02, .008), 0x3c8a55, [0, .4, -.365], [0, 0, -.78]]] }),
};
function gobbo(o) {
  const S = o.s, R = o.r, L = 0x5d4028, K = 0xe9dfc2;
  const leg = () => [[cap(.095, .2), o.trou ?? 0x6b4a36, [0, -.17, 0]], [ball(.1), S, [0, 0, 0]]], shin = () => [[cap(.07, .2), S, [0, -.15, 0]], [ring(.075, .02, 10), L, [0, -.2, 0], ALONG], [rbox(.2, .1, .42, .045), S, [0, -.4, .1]], ...[-.06, 0, .06].map(x => [cone(.025, .08, 5), K, [x, -.41, .33], [PI / 2, 0, 0]])];
  const arm = s => [[ball(.11), R, [0, 0, 0]], [cap(.065, .2), S, [0, -.17, 0]], ...(s < 0 ? [[rod(.17, .05, .15, 16), R, [-.03, .07, 0], [0, 0, .4]]] : [])], fore = () => [[cap(.06, .16), S, [0, -.11, 0]], [rod(.08, .08), L, [0, -.17, 0]], [rbox(.13, .15, .13, .05), S, [0, -.29, 0]]];
  return {
    hips: [[rbox(.36, .2, .26, .08), o.trou ?? 0x6b4a36, [0, 0, 0]], [rod(.2, .05, .2), L, [0, .08, 0]], [rbox(.16, .24, .03, .01), R, [0, -.08, .15]]],
    torso: [[rbox(.38, .36, .28, .12), S, [0, .18, 0]], [rbox(.46, .24, .32, .1), L, [0, .32, 0], [.1, 0, 0]], [rbox(.08, .5, .36, .02), R, [0, .26, 0], [0, 0, .6]], [rod(.07, .1), S, [0, .47, .04]], ...(o.back || [])],
    head: [[rbox(.42, .34, .38, .15), S, [0, .16, .04]], [cone(.07, .3, 7), o.nose ?? S, [0, .14, .32], [PI / 2 + .35, 0, 0]], ...[-1, 1].flatMap(s => [[cone(.12, .5, 5), S, [s * .4, .24, -.02], [0, 0, -s * 1.25], [1, 1, .35]], [cone(.07, .36, 5), 0xc98a6a, [s * .38, .24, .015], [0, 0, -s * 1.25], [1, 1, .3]]]), ...eyes(.1, .21, .2, .06, 0x1b1713, 0xffe14a), [rbox(.26, .035, .06, .015), 0x3a1f18, [0, .03, .21]], ...[-.09, -.03, .05, .1].map(x => [cone(.018, .06, 4), K, [x, .045, .245], [x > 0 ? PI : 0, 0, 0]]), ...(o.head || [])],
    armL: arm(1), armR: arm(-1), foreL: fore(), foreR: fore(), legL: leg(), legR: leg(), shinL: shin(), shinR: shin(),
  };
}
function orc(o) {
  const S = o.s, R = o.r, L = 0x4a3324, K = 0xe9dfc2, M = o.m ?? 0x8b8f8c;
  const leg = () => [[cap(.15, .2), o.trou ?? 0x5a4636, [0, -.18, 0]], [ball(.15), L, [0, 0, 0]]], shin = () => [[cap(.12, .16), S, [0, -.14, 0]], [rbox(.24, .24, .26, .07), L, [0, -.28, 0]], [rbox(.26, .15, .44, .06), L, [0, -.385, .08]], [rbox(.2, .08, .1, .02), M, [0, -.38, .28]]];
  const arm = s => [[ball(.18), S, [0, 0, 0]], [cap(.125, .18), S, [0, -.19, 0]], [rod(.27, .09, .23, 18), s > 0 ? M : R, [s * .06, .1, 0], [0, 0, -s * .5]], ...(s > 0 || o.big ? [-.12, .02, .14].map(z => [cone(.045, .2, 5), K, [s * .14, .22, z], [0, 0, -s * .5]]) : [])], fore = () => [[cap(.115, .14), S, [0, -.11, 0]], [rod(.14, .15, .13), L, [0, -.15, 0]], ...[0, 1, 2].map(i => [cone(.025, .08, 4), M, [Math.sin(i * 2) * .14, -.15, Math.cos(i * 2) * .14], [PI / 2, 0, -i * 2]]), [rbox(.2, .19, .2, .07), S, [0, -.31, 0]]];
  return {
    hips: [[rbox(.5, .26, .36, .1), o.trou ?? 0x5a4636, [0, 0, 0]], [rbox(.54, .1, .4, .03), L, [0, .11, 0]], [rod(.11, .05, .11, 14), M, [0, .1, .2], ALONG], [rbox(.24, .3, .04, .015), R, [0, -.1, .2]], [rbox(.24, .3, .04, .015), R, [0, -.1, -.2]]],
    torso: [[rbox(.56, .34, .42, .14), S, [0, .16, .02]], [rbox(.8, .42, .5, .18), S, [0, .42, .02], [.18, 0, 0]], [rbox(.1, .72, .54, .03), L, [0, .32, .02], [0, 0, .75]], [rod(.13, .05, .11, 14), R, [.05, .4, .28], [PI / 2 + .1, 0, 0]], ...(o.back || [])],
    head: [[rbox(.34, .3, .34, .12), S, [0, .12, .12]], [rbox(.4, .17, .3, .07), S, [0, .01, .18]], [rbox(.34, .07, .12, .03), S, [0, .2, .27]], ...eyes(.085, .155, .275, .036, 0x1b1713, 0xff7a2a), [rbox(.08, .07, .08, .03), S, [0, .11, .3]], ...[-1, 1].flatMap(s => [[cone(.042, .2, 6), K, [s * .13, .1, .33], [-.12, 0, -s * .15]], [cone(.08, .24, 5), S, [s * .25, .17, .08], [0, 0, -s * 1.1], [1, 1, .4]]]), [rbox(.26, .02, .03, .006), 0x2c1712, [0, .035, .33]], ...(o.head || [])],
    armL: arm(1), armR: arm(-1), foreL: fore(), foreR: fore(), legL: leg(), legR: leg(), shinL: shin(), shinR: shin(),
  };
}
const pot = (c, d) => [[dome(.23), c, [0, .2, .08]], [rod(.25, .04, .25, 16), d, [0, .2, .08]]];
Object.assign(BODY, {
  goblin: () => gobbo({ s: 0x86b53c, r: 0xb5402f, head: [[rbox(.44, .07, .4, .03), 0xb5402f, [0, .29, .04]], [cone(.05, .2, 4), 0xb5402f, [-.2, .24, -.2], [2.4, 0, .4]]] }),
  slinger: () => gobbo({ s: 0xa8bf4a, r: 0x7a4a94, trou: 0x4b4460, head: [[dome(.24), 0x7a4a94, [0, .22, 0], [-.15, 0, 0], [1, 1.1, 1]], [cone(.1, .34, 7), 0x7a4a94, [0, .46, -.14], [-.9, 0, 0]]], back: [[rbox(.26, .26, .16, .06), 0xa98352, [0, .2, -.22]], ...[0, 1, 2].map(i => [ball(.055, 7, 5), 0xd9c08a, [-.07 + i * .07, .35, -.22]])] }),
  orc: () => orc({ s: 0x4f8a3e, r: 0xb5402f, head: [[rbox(.07, .2, .4, .03), 0x231a16, [0, .31, .06]]] }),
  bowman: () => orc({ s: 0x7d9a45, r: 0x7a4a94, trou: 0x4b4460, head: pot(0x7d6a4a, 0x4a3324), back: [[rod(.1, .5), 0x7c5a36, [.12, .5, -.3], [.2, 0, .4]], ...[0, 1, 2].map(i => [rod(.012, .3), STEEL, [.0 + i * .05, .84, -.36], [.2, 0, .4]])] }),
  shield: () => orc({ s: 0x4b7f55, r: 0x33658f, trou: 0x3d4a52, head: pot(0x9aa2a4, 0x5e6668) }),
  chief: () => orc({ s: 0x3f7a4a, r: 0xd98a22, m: 0xc99a2e, big: true, head: [...pot(0xd98a22, 0x8a5514), [cone(.05, .34, 6), 0xe9dfc2, [.24, .34, .06], [0, 0, -.7]], [cone(.05, .34, 6), 0xe9dfc2, [-.24, .34, .06], [0, 0, .7]]], back: [[ring(.16, .05, 12), DARK, [0, .5, -.3]], [rbox(.5, .5, .06, .03), 0xd98a22, [0, .3, -.27]]] }),
  warlord: () => orc({ s: 0x5a6f3a, r: 0x8c2430, m: 0xd0a93c, big: true, trou: 0x3a2a30, head: [[rod(.2, .1, .24, 16), 0xd0a93c, [0, .29, .1]], ...[...Array(7)].map((_, i) => [cone(.045, .18, 4), 0xd0a93c, [Math.sin(i / 7 * PI * 2) * .22, .42, .1 + Math.cos(i / 7 * PI * 2) * .22]]), [ball(.045), 0xe0453a, [0, .3, .33]]], back: [[rbox(.86, 1.15, .05, .02), 0x8c2430, [0, -.02, -.34], [.12, 0, 0]], [rbox(.9, .14, .3, .06), 0xe9dfc2, [0, .6, -.16]]] }),
});
const FORM = { t: { hip: .88, sx: .37, sy: .5, lx: .13, hy: .66, up: .33, th: .4 }, g: { hip: .8, sx: .28, sy: .36, lx: .11, hy: .46, up: .34, th: .36 }, o: { hip: .84, sx: .5, sy: .5, lx: .17, hy: .62, up: .38, th: .38 } };
const cache = {};
export function figure(type, h) {
  const b = cache[type] ??= Object.fromEntries(Object.entries(BODY[type]()).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, merge(v)]));
  const F = FORM[/^(goblin|slinger)$/.test(type) ? 'g' : /^(orc|bowman|shield|chief|warlord)$/.test(type) ? 'o' : 't'], mat = plastic(), J = {}, root = new T.Group(), body = new T.Group(); root.add(body);
  const add = (k, par, x, y, z = 0) => { const j = J[k] = new T.Group(), m = j.mesh = new T.Mesh(b[k], mat); m.castShadow = m.receiveShadow = true; j.add(m); j.position.set(x, y, z); par.add(j); return j; };
  const hips = add('hips', body, 0, F.hip), torso = add('torso', hips, 0, .1), head = add('head', torso, 0, F.hy);
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) { add('fore' + k, add('arm' + k, torso, s * F.sx, F.sy), 0, -F.up); add('shin' + k, add('leg' + k, hips, s * F.lx, -.04), 0, -F.th); }
  const f = { type, root, body, J, F, mat, k: (h / 1.8) / (F === FORM.g ? .95 : F === FORM.o ? 1 : 1), t: Math.random() * 9, hand: new T.Group(), back: new T.Group(), off: new T.Group() };
  f.hand.position.set(0, -.29, .02); J.foreR.add(f.hand); f.off.position.set(0, -.2, .05); J.foreL.add(f.off); f.back.position.set(.05, .38, F === FORM.o ? -.34 : -.36); f.back.rotation.set(-1.2, 0, .5, 'ZXY'); torso.add(f.back);
  body.scale.setScalar(f.k); if (type === 'shield') { const s = new T.Mesh(lid(), wmat); s.castShadow = true; s.rotation.x = -PI / 2; f.off.add(s); s.position.set(.1, -.05, .2); s.rotation.set(-PI / 2, 0, 0); f.lid = s; }
  return f;
}
let lidG; const lid = () => lidG ??= merge([[rod(.58, .06, .54, 26), 0x33658f, [0, 0, 0], ALONG], [ring(.56, .045, 26), 0xc9ced0, [0, 0, .01]], [ring(.34, .02, 22), 0xf1ead6, [0, 0, .035]], [rbox(.34, .1, .03, .01), 0xf1ead6, [0, 0, .035], [0, 0, .78]], [rbox(.34, .1, .03, .01), 0xf1ead6, [0, 0, .035], [0, 0, -.78]]]);
export function arm(f, gun, blade) {
  if (f.gun === gun && f.blade === blade) return; f.gun = gun; f.blade = blade; f.gm?.removeFromParent(); f.bm?.removeFromParent(); f.gm = gun && weapon(gun); f.bm = blade && weapon(blade); f.held = null;
}
const damp = (o, k, v, a) => { o[k] += (v - o[k]) * a; };
// Drive the joints from what the unit is doing.
export function pose(f, u, dt) {
  const J = f.J, a = 1 - Math.exp(-(u.act ? 26 : 15) * dt), H = f.F.hip; f.t += dt * (u.mv > .3 ? 2.1 + u.mv * 1.15 : 2) / Math.sqrt(f.k); const run = Math.min(1, u.mv / 5), s = Math.sin(f.t), c = Math.cos(f.t), swinging = u.act?.k === 'swing';
  const gunUp = f.gm && (u.aiming || u.cd > 0 && u.gun && !swinging && u.side === 1) && !swinging, held = gunUp ? 'g' : 'b';
  if (f.held !== held) { f.held = held; if (f.gm) { (gunUp ? f.hand : f.back).add(f.gm); f.gm.position.set(0, 0, 0); f.gm.rotation.set(gunUp ? PI / 2 : 0, 0, 0); } if (f.bm) { (gunUp ? f.back : f.hand).add(f.bm); f.bm.position.set(0, 0, gunUp ? -.3 : 0); f.bm.rotation.set(gunUp ? 0 : .35, 0, 0); } }
  const P = { hy: H, bx: 0, by: 0, bz: 0, tx: .04, ty: 0, tz: 0, hx: 0, hr: 0, alx: 0, aly: 0, alz: .16, arx: 0, ary: 0, arz: -.16, flx: -.35, frx: -.35, llx: 0, lrx: 0, slx: 0, srx: 0, ll: .05 };
  const orcish = f.F === FORM.o, gob = f.F === FORM.g; if (orcish) { P.tx = .18; P.hx = -.14; } if (gob) { P.tx = .3; P.hx = -.22; }
  if (u.mv > .3) { const k = .35 + run * .55; P.llx = -s * k; P.lrx = s * k; P.slx = Math.max(0, c) * k * 1.5 + .1; P.srx = Math.max(0, -c) * k * 1.5 + .1; P.alx = s * k * .9; P.arx = -s * k * .9; P.flx = P.frx = -.5 - run * .6; P.hy -= Math.abs(c) * .05 * run; P.tx += .12 * run; P.ty = s * .12 * run; P.bz = s * .04; }
  else { const b = Math.sin(f.t); P.tx += b * .015; P.alx = b * .03; P.arx = -.25 + b * .03; P.frx = -.7; P.llx = -.05; P.lrx = .08; P.srx = .05; }
  if (u.crouch) { P.hy = H * .55; P.llx = -1.75; P.slx = 2.05; P.lrx = -.75; P.srx = 2.05; P.tx += .35; P.hx = -.3; if (u.mv > .3) { P.llx += s * .4; P.lrx -= s * .4; } }
  if (u.side === 0 && u.cover && !u.aiming && !u.crouch) { P.tx = -.08; P.arx = -.6; P.frx = -1.5; P.hr = Math.sin(f.t * .3) * .5; }
  if (gunUp) { const p = -(u.pitch || 0); P.ty = -.35; P.arx = -1.35 + p; P.frx = -.2; P.arz = 0; P.ary = .35; P.alx = -1.25 + p; P.aly = -.65; P.alz = -.1; P.flx = -.55; P.hr = .32; P.tx = .08; P.hx = p * .5; const k = u.side === 0 ? Math.max(0, (u.cd || 0) - .25) * .3 : 0; P.arx -= k * .3; P.tx -= k * .15; }
  if (u.block) { P.arx = -1.7; P.ary = .9; P.frx = -1.1; P.alx = -1.4; P.aly = -.5; P.flx = -1; P.llx = -.35; P.lrx = .35; P.hy *= .95; P.tx = .15; }
  if (u.shield && !swinging) { P.alx = -1.25; P.aly = -.25; P.flx = -.35; P.alz = -.2; }
  if (swinging) {
    const A = u.act, w = Math.min(1, A.t / A.wind), q = Math.max(0, Math.min(1, (A.t - A.wind) / (A.dur - A.wind))), hit = A.t >= A.wind, slam = A.third || u.side === 1 && u.boss, side = u.side === 0 && A.n === 1; P.llx = -.45; P.slx = .3; P.lrx = .4; P.hy *= .96;
    if (slam) { P.arx = P.alx = hit ? -.5 : -3 * w; P.frx = P.flx = hit ? -.1 : -.9; P.aly = -.3; P.ary = .3; P.tx = hit ? .65 : -.3 * w; }
    else { P.arx = hit ? (side ? -1.3 : -.75) : (side ? -1.4 : -2.5) * Math.max(.4, w); P.ary = hit ? (side ? -1 : 1) : side ? 1.1 : -.7; P.arz = 0; P.frx = hit ? -.1 : -1; P.ty = (hit ? 1 : -1) * (side ? -.7 : .7) * (hit ? 1 - q * .6 : w); P.tx = hit ? .3 : 0; P.alx = .3; }
  }
  if (u.act?.k === 'leap') { P.arx = P.alx = -2.9; P.llx = -.9; P.slx = 1.3; P.tx = -.1; } else if (!u.grounded && u.act?.k !== 'roll') { P.llx = -.9; P.slx = 1.2; P.lrx = .2; P.srx = .6; P.alx = -1; P.alz = .6; }
  if (u.stun > 0) { P.tx = -.25; P.hx = .3; P.hr = Math.sin(f.t * 9) * .3; P.alz = .7; P.arz = -.7; P.bz = Math.sin(f.t * 7) * .08; }
  if (f.cheer) { P.arx = -2.9; P.frx = -.1; P.alx = -.2; }
  damp(J.hips.position, 'y', P.hy, a); damp(J.hips.rotation, 'z', P.bz, a);
  damp(J.torso.rotation, 'x', P.tx, a); damp(J.torso.rotation, 'y', P.ty, a); damp(J.head.rotation, 'x', P.hx, a); damp(J.head.rotation, 'y', P.hr, a);
  for (const [k, l] of [['L', 'l'], ['R', 'r']]) { damp(J['arm' + k].rotation, 'x', P['a' + l + 'x'], a); damp(J['arm' + k].rotation, 'y', P['a' + l + 'y'], a); damp(J['arm' + k].rotation, 'z', P['a' + l + 'z'], a); damp(J['fore' + k].rotation, 'x', P['f' + l + 'x'], a); damp(J['leg' + k].rotation, 'x', P['l' + l + 'x'], a); damp(J['shin' + k].rotation, 'x', P['s' + l + 'x'], a); J['leg' + k].rotation.z = (k === 'L' ? 1 : -1) * (orcish ? .12 : .06); }
  if (u.act?.k === 'roll') { f.body.rotation.x = u.act.t / u.act.dur * PI * 2; f.body.position.y = .55 * Math.sin(u.act.t / u.act.dur * PI); f.body.scale.y = f.k * .8; } else { f.body.rotation.x = 0; f.body.position.y = 0; f.body.scale.y = f.k; }
}
