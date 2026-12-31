// Chunky little people, a goose, cats and pigeons, built from boxes with painted vertices.
import * as T from './three-0.180.0/three.module.min.js';

// Collects boxes, wedges and blobs into one geometry with colour and pattern attributes.
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.col = new T.Color(); }
  tri(a, b, c, n, mat) { const { r, g, b: bl } = this.col; for (const v of [a, b, c]) { this.p.push(...v); this.n.push(...n); this.c.push(r, g, bl); this.m.push(mat); } }
  quad(a, b, c, d, mat) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (let i = 0; i < 3; i++) n[i] /= l; this.tri(a, b, c, n, mat); this.tri(a, c, d, n, mat); }
  // tops: heights at (x0,z0), (x1,z0), (x1,z1), (x0,z1)
  hexa(x0, z0, x1, z1, y0, t, mat, col) {
    this.col.set(col); const A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1], a = [x0, t[0], z0], b = [x1, t[1], z0], c = [x1, t[2], z1], d = [x0, t[3], z1];
    this.quad(a, d, c, b, mat); this.quad(A, a, b, B, mat); this.quad(B, b, c, C, mat); this.quad(C, c, d, D, mat); this.quad(D, d, a, A, mat); this.quad(A, B, C, D, mat); return this;
  }
  box(x0, z0, x1, z1, y0, y1, mat, col) { return this.hexa(x0, z0, x1, z1, y0, [y1, y1, y1, y1], mat, col); }
  // centre-based box, handy for figures
  b(x, y, z, w, h, d, col, mat = 0) { return this.box(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y - h / 2, y + h / 2, mat, col); }
  add(geo, x, y, z, sx, sy, sz, col, mat = 0) { this.col.set(col); const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.scale(sx, sy, sz); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, { r, g: gg, b } = this.col; for (let i = 0; i < p.count; i++) { this.p.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(r, gg, b); this.m.push(mat); } return this; }
  ball(x, y, z, r, col, sy = 1, mat = 0) { return this.add(BALL, x, y, z, r, r * sy, r, col, mat); }
  cone(x, y, z, r, h, col, mat = 0) { return this.add(CONE, x, y, z, r, h, r, col, mat); }
  tub(x, y, z, r, h, col, mat = 0) { return this.add(TUB, x, y, z, r, h, r, col, mat); }
  build() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new T.Float32BufferAttribute(this.m, 1)); return g; }
}
const BALL = new T.IcosahedronGeometry(1, 1), CONE = new T.ConeGeometry(1, 1, 8), TUB = new T.CylinderGeometry(.82, 1, 1, 8);
const SKIN = [0xf0c49a, 0xc98d62, 0x8f5d3f, 0xe6b088];
const LOOKS = {
  pip: { skin: SKIN[1], body: 0x6c4a8a, trim: 0xf2c14b, leg: 0x3a3550, hair: 0x3a2a2a, hat: 'hood', scarf: 1, bag: 1, s: 1 },
  watch: { skin: SKIN[0], body: 0x3a6ea5, trim: 0xf0d27a, leg: 0x27384f, hair: 0x7a4a2a, hat: 'helmet', lamp: 1, s: 1.1 },
  sergeant: { skin: SKIN[2], body: 0x2f5688, trim: 0xe2574c, leg: 0x27384f, hair: 0xd8d2c8, hat: 'helmet', lamp: 1, tache: 0xd8d2c8, keys: 1, wide: 1.2, s: 1.18 },
  footman: { skin: SKIN[3], body: 0xa84a55, trim: 0xf0e2c0, leg: 0xe8dcc0, hair: 0xefe9dc, hat: 'wig', lamp: 1, s: 1.12 },
  mayor: { skin: SKIN[0], body: 0xe8e0cf, trim: 0xe7b04b, leg: 0xe8e0cf, hair: 0xb8b2a8, hat: 'nightcap', gown: 1, tache: 0xb8b2a8, wide: 1.15, s: 1.1 },
  ida: { skin: SKIN[1], body: 0x7f5fae, trim: 0xe9e1cf, leg: 0x4a3a6a, hair: 0x5a3b30, hat: 'bun', gown: 1, s: 1.06 },
  oswin: { skin: SKIN[1], body: 0xe9e1cf, trim: 0x6f9fc0, leg: 0x6f9fc0, hair: 0x5a3b30, hat: 'nightcap', s: 1.06 },
  bram: { skin: SKIN[3], body: 0x3f6f73, trim: 0xe7b04b, leg: 0x5a4a3a, hair: 0xd8d2c8, hat: 'cap', tache: 0xd8d2c8, s: 1.06 },
  fisher: { skin: SKIN[2], body: 0xe7b04b, trim: 0x8a5a2a, leg: 0x5a4a3a, hair: 0x2c2222, hat: 'sou', s: 1.05 },
  fisher2: { skin: SKIN[0], body: 0x5a9a86, trim: 0x2f5a50, leg: 0x5a4a3a, hair: 0xc87a3a, hat: 'cap', s: 1.05 },
  nan: { skin: SKIN[1], body: 0xc4573f, trim: 0xf0e2c0, leg: 0x6a4a5a, hair: 0xe6e2da, hat: 'bun', gown: 1, s: 1 },
};
export function person(look, mat) {
  const L = LOOKS[look], root = new T.Group(), rig = new T.Group(), J = {}; root.add(rig); rig.scale.setScalar(L.s); const w = L.wide || 1;
  const part = (name, x, y, z, f, parent = rig) => { const b = new Builder(); f(b); const m = new T.Mesh(b.build(), mat); m.castShadow = true; m.position.set(x, y, z); parent.add(m); J[name] = m; return m; };
  for (const [n, x] of [['l1', -.1], ['l2', .1]]) part(n, x * w, .3, 0, b => { b.b(0, -.13, 0, .14, .28, .15, L.leg); b.b(0, -.25, .03, .15, .1, .22, 0x4a3328); });
  part('torso', 0, .3, 0, b => { b.tub(0, .2, 0, .23 * w, .42, L.body); if (L.gown) b.tub(0, -.05, 0, .25 * w, .26, L.body); b.b(0, .05, 0, .42 * w, .06, .4 * w, L.trim); b.b(0, .24, .18 * w, .05, .22, .06, L.trim); if (L.scarf) { b.tub(0, .42, 0, .22, .11, L.trim); b.b(.1, .3, -.22, .1, .26, .05, L.trim); } if (L.bag) { b.b(-.24, .06, -.03, .12, .2, .24, 0x9a6a3c); b.b(-.27, .12, -.03, .1, .06, .25, 0x7a4f2a); } if (L.keys) b.b(.1, .02, -.27, .12, .14, .05, 0xffd766); });
  for (const [n, x] of [['a1', -.25], ['a2', .25]]) part(n, x * w, .63, 0, b => { b.b(0, -.12, 0, .11, .28, .13, L.body); b.b(0, -.28, .01, .1, .09, .11, L.skin); if (L.lamp && x > 0) { b.b(0, -.36, .06, .02, .1, .02, 0x3b4a52); b.b(0, -.48, .06, .14, .16, .14, 0xffd88a, 7); b.b(0, -.39, .06, .16, .04, .16, 0x3b4a52); } });
  part('head', 0, .74, 0, b => {
    b.b(0, .2, 0, .42, .38, .38, L.skin); b.b(-.1, .2, .195, .06, .09, .02, 0x2a2030); b.b(.1, .2, .195, .06, .09, .02, 0x2a2030); b.b(0, .13, .2, .06, .06, .05, L.skin); if (L.tache) b.b(0, .08, .21, .26, .07, .06, L.tache);
    const H = L.hair, k = L.hat; b.b(0, .3, -.17, .44, .3, .1, H);
    if (k === 'hood') { b.b(0, .4, -.03, .48, .12, .42, L.body); b.b(0, .2, -.2, .48, .42, .1, L.body); b.b(-.22, .2, -.04, .06, .4, .3, L.body); b.b(.22, .2, -.04, .06, .4, .3, L.body); b.cone(0, .5, -.12, .17, .2, L.body); b.b(0, .33, .17, .36, .08, .05, H); }
    if (k === 'helmet') { b.tub(0, .42, 0, .3, .08, 0x27384f); b.tub(0, .54, 0, .23, .24, 0x34567f); b.b(0, .53, .2, .1, .12, .05, L.trim); b.b(0, .69, 0, .07, .07, .07, L.trim); }
    if (k === 'wig') { b.b(0, .42, -.02, .46, .13, .42, H); for (const s of [-1, 1]) { b.b(s * .24, .24, -.04, .08, .16, .22, H); b.b(s * .24, .1, -.04, .09, .1, .2, H); } b.b(0, .08, -.24, .1, .2, .08, 0x2c2a3a); }
    if (k === 'nightcap') { b.tub(0, .43, 0, .24, .12, L.trim); b.cone(.02, .56, -.04, .2, .24, 0xe9e1cf); b.b(.2, .5, -.12, .1, .1, .1, L.trim); }
    if (k === 'bun') { b.b(0, .4, -.02, .46, .12, .42, H); b.ball(0, .52, -.12, .13, H); b.b(-.22, .26, -.03, .06, .2, .3, H); b.b(.22, .26, -.03, .06, .2, .3, H); }
    if (k === 'cap') { b.tub(0, .43, 0, .25, .12, L.trim); b.b(0, .39, .2, .3, .04, .16, L.trim); }
    if (k === 'sou') { b.tub(0, .4, -.03, .34, .05, L.trim); b.tub(0, .48, 0, .23, .14, L.body); }
  });
  return { root, rig, J, look: L, squash: 0 };
}
export function poseWalk(f, o, t, dt) { // o: {moving 0..1, phase, crouch, climb, sit, air}
  const J = f.J, s = Math.sin(o.phase || 0), k = Math.min(1, o.moving || 0), c = o.crouch || 0; f.squash += ((o.squash || 0) - f.squash) * Math.min(1, dt * 14);
  J.l1.rotation.x = s * .8 * k; J.l2.rotation.x = -s * .8 * k; J.a1.rotation.x = -s * .7 * k; J.a2.rotation.x = f.look.lamp ? -.55 + s * .1 * k : s * .7 * k; J.a1.rotation.z = -.12; J.a2.rotation.z = .12;
  f.rig.position.y = Math.abs(Math.cos(o.phase || 0)) * .06 * k - c * .1; J.torso.rotation.x = c * .35 + (k > .8 ? .15 : 0); J.head.position.y = .74 - c * .05 + Math.sin(t * 2.2) * .008; J.head.position.z = c * .13; J.head.rotation.y = o.look || 0; J.head.rotation.x = o.nod || 0;
  if (o.climb) { J.a1.rotation.x = -2.5 + s * .5; J.a2.rotation.x = -2.5 - s * .5; J.l1.rotation.x = -.5 - s * .4; J.l2.rotation.x = -.5 + s * .4; } if (o.air) { J.a1.rotation.x = J.a2.rotation.x = -2.2; J.l1.rotation.x = .7; J.l2.rotation.x = -.6; }
  if (o.sit) { J.l1.rotation.x = J.l2.rotation.x = -1.45; f.rig.position.y = -.12; J.a1.rotation.x = J.a2.rotation.x = -.7; }
  f.rig.scale.set(f.look.s * (1 + f.squash * .15), f.look.s * (1 - f.squash * .2), f.look.s * (1 + f.squash * .15));
}
const one = (f, mat) => { const b = new Builder(); f(b); const m = new T.Mesh(b.build(), mat); m.castShadow = true; return m; };
export function gooseFig(mat) {
  const root = new T.Group(), body = one(b => { b.ball(0, .36, 0, .25, 0xf6f1e4, .85); b.b(0, .42, -.25, .16, .1, .2, 0xf6f1e4); b.b(-.2, .38, -.02, .06, .18, .32, 0xded8c8); b.b(.2, .38, -.02, .06, .18, .32, 0xded8c8); b.b(-.08, .08, .02, .07, .16, .1, 0xe88b3a); b.b(.08, .08, .02, .07, .16, .1, 0xe88b3a); }, mat), neck = one(b => { b.b(0, .17, 0, .11, .4, .11, 0xf6f1e4); b.b(0, .4, .03, .16, .15, .2, 0xf6f1e4); b.b(0, .38, .18, .1, .07, .14, 0xe88b3a); b.b(-.085, .43, .06, .02, .04, .04, 0x222222); b.b(.085, .43, .06, .02, .04, .04, 0x222222); }, mat); neck.position.set(0, .45, .17); root.add(body, neck); return { root, body, neck };
}
export const catFig = (col, mat) => { const root = new T.Group(), body = one(b => { b.b(0, .15, -.04, .24, .26, .32, col); b.b(0, .34, .12, .25, .21, .2, col); b.b(-.08, .48, .12, .07, .09, .06, col); b.b(.08, .48, .12, .07, .09, .06, col); b.b(-.06, .35, .225, .04, .05, .01, 0xd9f08a, 7); b.b(.06, .35, .225, .04, .05, .01, 0xd9f08a, 7); }, mat), tail = one(b => b.b(0, .16, 0, .07, .34, .07, col), mat); tail.position.set(0, .04, -.2); root.add(body, tail); return { root, body, tail }; };
export const pigeonFig = mat => one(b => { b.b(0, .12, 0, .14, .14, .24, 0x8f97a8); b.b(0, .23, .1, .1, .1, .1, 0x5f7f86); b.b(0, .22, .17, .04, .03, .05, 0xe7b04b); b.b(0, .14, -.16, .1, .05, .12, 0x6b7284); }, mat);
export const hideFig = (kind, mat) => one(b => {
  if (kind === 'hay') { b.b(0, .32, 0, 1.3, .14, .9, 0x8b5d3c, 2); b.ball(0, .55, 0, .58, 0xdcb552, .75, 9); b.b(-.62, .24, .42, .1, .48, .1, 0x5a3f2c); b.b(.62, .24, .42, .1, .48, .1, 0x5a3f2c); b.b(-.62, .24, -.42, .1, .48, .1, 0x5a3f2c); b.b(.62, .24, -.42, .1, .48, .1, 0x5a3f2c); }
  else if (kind === 'barrel') { b.tub(0, .42, 0, .36, .84, 0x9a6a3c, 2); b.tub(0, .22, 0, .39, .07, 0x4a565c); b.tub(0, .66, 0, .36, .07, 0x4a565c); }
  else if (kind === 'hamper') { b.b(0, .36, 0, .8, .7, .62, 0xc9a56a, 3); b.b(0, .76, 0, .7, .14, .5, 0xe9e1cf); }
  else { b.b(0, .85, 0, .75, 1.7, .6, 0x6d3f33, 2); b.b(0, .85, .31, .03, 1.5, .02, 0x3a2420); b.b(.07, .85, .33, .05, .08, .04, 0xe7b04b); }
}, mat);
export const chair = mat => one(b => { b.b(0, .28, 0, .56, .08, .5, 0x8b5d3c); b.b(0, .6, -.24, .56, .65, .07, 0x8b5d3c); for (const x of [-.23, .23]) for (const z of [-.2, .2]) b.b(x, .13, z, .07, .26, .07, 0x6b4a34); }, mat);
