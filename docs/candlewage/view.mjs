// Terrain, miniatures, camera and effects for the battlefield.
import * as T from './three-0.180.0/three.module.min.js';
import { MODELS, build, C } from './models.mjs';
import { W, H, TYPES, angDiff } from './sim.mjs';
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
// sky, ground low, ground high, sun colour, sun strength, sky light, ambient, leaves
const LIGHT = {
  dawn: [0xe6b7a0, 0x6d8f5f, 0xa8a266, 0xffc79a, 2.6, 0xffe6d6, 1.5, [0x5f8a4a, 0x86a552]],
  day: [0xb9d2d6, 0x78964d, 0xb7a65c, 0xfff0d2, 2.8, 0xe4f2ff, 1.7, [0x4f7f45, 0x7da04c]],
  dusk: [0xc98379, 0x7a7350, 0xa9794f, 0xff9f6b, 2.6, 0xe7c3e0, 1.5, [0x8a5a35, 0xb8743a]],
  night: [0x2b3352, 0x3f5c5a, 0x5c6b5c, 0xa9c4ff, 1.9, 0x9fb0ec, 1.7, [0x2f5250, 0x3f6a5c]],
  deep: [0x1d1b2e, 0x8d8fa6, 0xc3c0cd, 0xc4c9ff, 1.7, 0xa7a0dc, 1.6, [0x6f7096, 0x9a99b8]],
};
const RACE = { candle: 0xffd27a, straw: 0xe3c55e, moth: 0xd7c6e8, clay: 0xd9703f, shell: 0xe8a890, bell: 0xe0b04a, marsh: 0xe9dfc0, snuffed: 0x7fd0ff };
const GLOW = { tailwind: 0xe6fbff, stoneskin: 0xb79a6a, mend: 0x7fd9ec, kindle: 0xff8a3a };

export function createView(canvas, labels) {
  const gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 1, 420); scene.background = new T.Color(); scene.fog = new T.Fog(0, 110, 240);
  const sky = new T.HemisphereLight(0xffffff, 0x4a4460, 1.5), sun = new T.DirectionalLight(0xffffff, 2.5); sun.position.set(-50, 62, 30); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 62, bottom: -62, near: 1, far: 200 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = .15; scene.add(sky, sun);
  const candle = new T.PointLight(0xffa24d, 0, 34, 1.4); scene.add(candle);
  const paint = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }), geos = {}, geo = k => geos[k] ||= MODELS[k].geo();
  const O = new T.Object3D(), tmp = new T.Vector3(), ray = new T.Raycaster(), tint = new T.Color();
  let world = null, terrain = [], units = new Map(), shots = [], ground, time = 0, shake = 0, zones = [];
  const eye = { x: 0, z: 10, yaw: 0, d: 90, tx: 0, tz: 10, tyaw: 0, td: 90 };
  const height = (x, z) => {
    let h = (smooth(x * .09 + 4, z * .09 + 7) - .5) * 1.1;
    for (const t of terrain) { const q = Math.hypot(x - t.x, z - t.z) / t.r; if (t.kind === 'hill' && q < 1.25) { const k = 1 - q / 1.25; h += t.r * .4 * k * k * (3 - 2 * k); } if (t.kind === 'mire' && q < 1.15) h -= (1.15 - q) * .9; }
    const o = Math.max(Math.abs(x) - W - 5, Math.abs(z) - H - 5, 0); return h + Math.min(12, o * o * .012) * smooth(x * .05, z * .05);
  };
  function makeGround(L) {
    const g = new T.PlaneGeometry(300, 260, 150, 130).toNonIndexed(); g.rotateX(-Math.PI / 2); const p = g.attributes.position, col = [], c = new T.Color(), d = new T.Color();
    for (let i = 0; i < p.count; i += 3) {
      const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; c.set(L[1]).lerp(d.set(L[2]), smooth(x * .16, z * .16) * .9);
      for (const t of terrain) { const q = Math.hypot(x - t.x, z - t.z) / t.r; if (q < 1.05) c.lerp(d.set(t.kind === 'hill' ? 0xd8c88a : t.kind === 'mire' ? 0x34525a : 0x3f4f38), t.kind === 'hill' ? .5 * (1.05 - q) + .1 : .7); }
      const edge = Math.max(Math.abs(x) - W, Math.abs(z) - H) + (smooth(x * .2, z * .2) - .5) * 5; if (edge > 0) c.lerp(d.set(L[0]), Math.min(.45, edge * .05)); c.multiplyScalar(.92 + hash(x, z) * .16);
      for (let k = 0; k < 3; k++) { p.setY(i + k, height(p.getX(i + k), p.getZ(i + k))); col.push(c.r, c.g, c.b); }
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, paint); m.receiveShadow = true; return m;
  }
  function scatter(g, spots, shadow = true) { if (!spots.length) return; const m = new T.InstancedMesh(g, paint, spots.length); spots.forEach(([x, z, s], i) => { O.position.set(x, height(x, z), z); O.rotation.set(0, hash(x, z) * 6.3, 0); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; world.add(m); }
  const poleGeo = new T.CylinderGeometry(.07, .07, 5, 5).translate(0, 2.5, 0), poleMat = new T.MeshLambertMaterial({ color: C.wood }), flags = {};
  function flag(race) {
    return flags[race] ||= (() => {
      const c = document.createElement('canvas'); c.width = 32; c.height = 40; const x = c.getContext('2d'), [cloth, ink] = { candle: ['#b8372f', '#f4e8c8'], straw: ['#66772f', '#f0d27a'], moth: ['#d9cbe4', '#4b3b63'], clay: ['#8a4a2a', '#ffc247'], shell: ['#2f5a78', '#f2b8a0'], bell: ['#54305e', '#e0b04a'], marsh: ['#1f7672', '#f0ead0'], snuffed: ['#23232f', '#7fd0ff'] }[race];
      x.fillStyle = cloth; x.fillRect(0, 0, 32, 40); x.fillStyle = ink; const disc = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
      ({ candle() { x.fillRect(12, 18, 8, 16); x.fillRect(8, 33, 16, 3); x.fillStyle = '#ffc247'; disc(16, 12, 4); x.fillRect(15, 4, 2, 8); }, straw() { x.fillRect(14, 6, 4, 28); for (const y of [9, 17, 25]) { x.fillRect(7, y, 6, 4); x.fillRect(19, y, 6, 4); } }, moth() { disc(9, 15, 7); disc(23, 15, 7); disc(11, 26, 5); disc(21, 26, 5); }, clay() { x.beginPath(); x.moveTo(16, 6); x.lineTo(26, 32); x.lineTo(6, 32); x.fill(); }, shell() { disc(16, 20, 12); x.fillStyle = cloth; disc(18, 20, 8); x.fillStyle = ink; disc(19, 20, 4); }, bell() { disc(16, 16, 8); x.fillRect(8, 16, 16, 9); x.fillRect(5, 25, 22, 4); }, marsh() { for (const y of [10, 19, 28]) x.fillRect(4, y, 24, 4); }, snuffed() { x.fillRect(6, 28, 20, 3); x.beginPath(); x.moveTo(16, 6); x.lineTo(24, 26); x.lineTo(8, 26); x.fill(); } })[race]();
      const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.colorSpace = T.SRGBColorSpace; return new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, emissive: 0x332a22 });
    })();
  }
  const N = 420, bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), N), grains = Array.from({ length: N }, () => ({ life: 0 })); let gi = 0; bits.frustumCulled = false; scene.add(bits); for (let i = 0; i < N; i++) bits.setColorAt(i, tint.set(0xffffff));
  function puff(x, z, color, n = 8, v = 5, size = .35, up = 1, wide = 0) { const y = height(x, z) + up; for (let i = 0; i < n; i++) { const k = gi++ % N, a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * wide; grains[k] = { x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, vx: (Math.random() - .5) * v, vy: Math.random() * v, vz: (Math.random() - .5) * v, life: .5 + Math.random() * .6, s: size * (.6 + Math.random()) }; bits.setColorAt(k, tint.set(color)); } bits.instanceColor.needsUpdate = true; }
  const marks = {};
  function mark(name, pts, color, alpha = 1) {
    let m = marks[name]; if (!pts) { if (m) m.visible = false; return; }
    if (!m) { m = marks[name] = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ depthTest: false, transparent: true, fog: false })); m.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(70 * 3), 3)); m.renderOrder = 5; m.frustumCulled = false; scene.add(m); }
    m.visible = true; m.material.color.set(color); m.material.opacity = alpha; const a = m.geometry.attributes.position; pts.forEach(([x, z], i) => a.setXYZ(i, x, height(x, z) + .3, z)); a.needsUpdate = true; m.geometry.setDrawRange(0, pts.length);
  }
  const local = (p, x, z) => [p.x + x * Math.cos(p.a) + z * Math.sin(p.a), p.z - x * Math.sin(p.a) + z * Math.cos(p.a)];
  const box = (p, w, d) => { const o = [], q = [[-w, -d], [w, -d], [w, d], [0, d + 1.2], [-w, d], [-w, -d]]; for (let i = 0; i < 5; i++) for (let k = 0; k <= 4; k++) o.push(local(p, q[i][0] + (q[i + 1][0] - q[i][0]) * k / 4, q[i][1] + (q[i + 1][1] - q[i][1]) * k / 4)); return o; };
  const ring = (x, z, r) => Array.from({ length: 49 }, (_, i) => [x + Math.cos(i * Math.PI / 24) * r, z + Math.sin(i * Math.PI / 24) * r]);

  function spots(u) {
    const n = TYPES[u.type].figs, per = { foot: 10, ride: 5, engine: 2, mage: 4, wagon: 1, boss: 1 }[u.kind], o = [];
    if (u.kind === 'mage') return [[0, .8], [-1.7, -.5], [-.6, -1.1], [.6, -1.1], [1.7, -.5]];
    for (let i = 0; i < n; i++) { const row = Math.floor(i / per), cnt = Math.min(per, n - row * per), rows = Math.ceil(n / per); o.push([(i % per - (cnt - 1) / 2) * (u.w * 2 / per), ((rows - 1) / 2 - row) * (u.kind === 'ride' ? 2.6 : 1.7) + (hash(i, u.id) - .5) * .2]); } return o;
  }
  function add(u) {
    const S = spots(u), mage = u.kind === 'mage', mesh = new T.InstancedMesh(geo(mage ? 'acolyte' : u.type), paint, S.length); mesh.castShadow = true; mesh.frustumCulled = false; world.add(mesh);
    let head = null; if (mage) { head = new T.Mesh(geo(u.type), paint); head.scale.setScalar(1.35); head.castShadow = true; world.add(head); }
    let pole = null; if (!mage && u.kind !== 'wagon' && u.kind !== 'boss') { pole = new T.Mesh(poleGeo, poleMat); const f = new T.Mesh(new T.PlaneGeometry(1.7, 2.1), flag(u.side === 0 && !u.guest ? 'candle' : TYPES[u.type].race)); f.geometry.translate(.9, 0, 0); f.position.y = 3.9; pole.add(f); world.add(pole); }
    const el = document.createElement('div'); el.className = 'tag s' + u.side; el.innerHTML = '<i class="h"></i><i class="m"></i>'; labels.append(el);
    // Losses come off the wings first, so ranks stay closed up.
    const orderOut = S.map((s, i) => i).sort((a, b) => Math.abs(S[a][0]) + (S[a][1] < 0 ? .1 : 0) - Math.abs(S[b][0]) - (S[b][1] < 0 ? .1 : 0)), rank = []; orderOut.forEach((k, i) => rank[k] = i);
    units.set(u.id, { u, mesh, head, pole, el, S, rank, x: u.x, z: u.z, a: u.a, dead: S.map(() => 0), hit: 0, walk: 0, gone: 0, hp: u.hp });
  }
  function load(b, light) {
    if (world) { scene.remove(world); world.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); ground.geometry.dispose(); } for (const s of shots) scene.remove(s.m); shots = []; zones = []; units.clear(); labels.innerHTML = ''; Object.keys(marks).forEach(k => mark(k));
    const L = LIGHT[light]; world = new T.Group(); scene.add(world); terrain = b.terrain; scene.background.set(L[0]); scene.fog.color.set(L[0]); sun.color.set(L[3]); sun.intensity = L[4]; sky.color.set(L[5]); sky.intensity = L[6]; candle.intensity = light === 'night' || light === 'deep' ? 260 : 0;
    world.add(ground = makeGround(L)); const trees = [], reeds = [], stones = [];
    for (const t of terrain) {
      if (t.kind === 'copse') for (let i = 0; i < t.r * 2.6; i++) { const a = i * 2.4, r = Math.sqrt((i + .5) / (t.r * 2.6)) * t.r * .95; trees.push([t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, .7 + hash(i, t.x) * .5]); }
      if (t.kind === 'mire') { for (let i = 0; i < t.r * 6; i++) { const a = i * 2.4, r = t.r * (.35 + .65 * hash(i, t.z + 3)); reeds.push([t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, .7 + hash(i, 4) * .6]); } const m = new T.Mesh(new T.CircleGeometry(t.r * .9, 24), new T.MeshLambertMaterial({ color: 0x5f97a6, transparent: true, opacity: .75, emissive: 0x183040 })); m.rotation.x = -Math.PI / 2; m.position.set(t.x, -.45, t.z); world.add(m); }
      if (t.kind === 'hill') for (let i = 0; i < 4; i++) stones.push([t.x + Math.cos(i * 1.7) * t.r * .5, t.z + Math.sin(i * 1.7) * t.r * .5, .5 + hash(i, t.x) * .6]);
    }
    for (let i = 0; i < 80; i++) { const a = i * 2.4, r = 80 + hash(i, 1) * 50; trees.push([Math.cos(a) * r, Math.sin(a) * r * .85, 1 + hash(i, 2)]); }
    const [la, lb] = L[7]; scatter(build(light === 'deep' ? [['cone', [1, 4.5, 5], [0, 2, 0], la, [.1, 0, .1]], ['cone', [.6, 2.6, 5], [.9, 1.2, .4], lb, [0, 0, -.3]]] : [['cyl', [.2, .36, 2, 5], [0, 1, 0], 0x4f3a3c], ['cone', [1.6, 2.6, 6], [0, 2.8, 0], la], ['cone', [1.2, 2.2, 6], [0, 4.2, 0], lb]]), trees);
    scatter(build([-1, 0, 1].map(i => ['cone', [.09, 2 + i * .3, 4], [i * .28, 1, i * .12], lb, [0, 0, -i * .15]])), reeds, false); scatter(build([['ico', [1.2], [0, .3, 0], 0x8d8791], ['ico', [.7], [1.1, .1, .4], 0xa39ca4]]), stones);
    if (b.goal.x !== undefined) { const f = new T.Mesh(geos.beacon ||= build([['cyl', [.5, .7, 1, 7], [0, .5, 0], 0xe9dfc4], ['cyl', [.35, .35, 2.4, 7], [0, 2, 0], 0xf4e8c8], ['ico', [.45], [0, 3.6, 0], C.glow], ['cone', [.32, 1.1, 6], [0, 4.2, 0], 0xff8a3a]]), paint); f.position.set(b.goal.x, height(b.goal.x, b.goal.z), b.goal.z); f.castShadow = true; world.add(f); }
    b.units.forEach(add); const tall = innerWidth < innerHeight; const tz = tall ? 11 : 9; Object.assign(eye, { x: 0, z: tz, tx: 0, tz, yaw: 0, tyaw: 0 }); eye.d = eye.td = tall ? 122 : 92;
  }
  function event(b, e) {
    const at = id => units.get(id);
    if (e.k === 'volley') { const a = at(e.from), n = e.lob ? 2 : a.u.kind === 'mage' ? 1 : 10; if (!a) return; for (let i = 0; i < n; i++) { const big = e.lob || n === 1, m = new T.Mesh(big ? new T.IcosahedronGeometry(e.lob ? .6 : .35) : new T.BoxGeometry(.09, .09, 1.4), new T.MeshBasicMaterial({ color: a.u.kind === 'mage' ? { wind: 0xf4ffff, earth: 0xb79a6a, water: 0x7fd9ec, fire: 0xff8a3a }[TYPES[a.u.type].el] : RACE[TYPES[a.u.type].race] })); m.visible = false; scene.add(m); const p = local(a, (Math.random() - .5) * a.u.w * 1.7, .5); shots.push({ m, p, q: [e.x + (Math.random() - .5) * (big ? 2 : 9), e.z + (Math.random() - .5) * 3], t: -i * .02, dur: e.time, top: e.lob ? 17 : 6 }); } }
    if (e.k === 'burst') { puff(e.x, e.z, 0xffb35a, 22, 10, .55); puff(e.x, e.z, 0x6a5a50, 14, 6, .7); shake = Math.max(shake, .5); }
    if (e.k === 'charge') { const v = at(e.to); if (v) { puff(v.x, v.z, e.braced ? 0xffc247 : 0xf4e8c8, 26, 9, .4, 1, 4); shake = Math.max(shake, .8); } }
    if (e.k === 'dead' || e.k === 'rout') { const v = at(e.id); if (v) puff(v.x, v.z, RACE[TYPES[v.u.type].race], 20, 7, .35, 1, 4); }
    if (e.k === 'spell') {
      const [c, c2] = { tailwind: [0xf4ffff, 0x9fd0e0], gust: [0xf4ffff, 0x9fd0e0], stoneskin: [0xb79a6a, 0x7d6540], upheaval: [0x9a7a4a, 0x5a4632], mend: [0x7fd9ec, 0xe6fbff], flood: [0x3f8fb8, 0x7fd9ec], kindle: [0xff8a3a, 0xffd27a], fireball: [0xff6a2a, 0xffd27a] }[e.id], big = ['gust', 'upheaval', 'flood', 'fireball'].includes(e.id);
      puff(e.x, e.z, c, big ? 60 : 24, big ? 13 : 6, big ? .6 : .35, .6, big ? 7 : 4); puff(e.x, e.z, c2, big ? 40 : 16, big ? 9 : 5, .4, .6, big ? 7 : 4); zones.push({ x: e.x, z: e.z, r: big ? 9 : 5, t: 0, c }); if (big) shake = Math.max(shake, .8); const m = at(e.from); if (m) puff(m.x, m.z, c, 12, 5, .3, 3);
    }
  }
  function resize() { gl.setPixelRatio(Math.min(devicePixelRatio, Math.max(.5, 560 / innerHeight))); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

  // dt is wall time for the camera; live is battle time for everything else.
  function frame(b, dt, live, selected, ghost) {
    time += live; const k = 1 - Math.exp(-dt * 9), q = 1 - Math.exp(-live * 14);
    for (const n of ['x', 'z', 'd', 'yaw']) eye[n] += (eye['t' + n] - eye[n]) * k; shake = Math.max(0, shake - dt * 2.4); const j = shake * .5;
    cam.position.set(eye.x + Math.sin(eye.yaw) * eye.d * .66 + (Math.random() - .5) * j, eye.d * .75 + (Math.random() - .5) * j, eye.z + Math.cos(eye.yaw) * eye.d * .66); cam.lookAt(eye.x, 0, eye.z); cam.updateMatrixWorld();
    for (const u of b.units) if (!units.has(u.id)) add(u);
    for (const v of units.values()) {
      const u = v.u, far = Math.hypot(u.x - v.x, u.z - v.z), out = u.state === 'dead' || u.state === 'gone'; if (out) v.gone += live;
      v.x += (u.x - v.x) * q; v.z += (u.z - v.z) * q; v.a += angDiff(u.a, v.a) * q; v.walk += ((far > .12 ? 1 : 0) - v.walk) * Math.min(1, live * 8); const fight = u.contacts.length && u.state === 'ready';
      if (v.walk > .6 && Math.random() < live * 5) { const p = local(v, (Math.random() - .5) * u.w * 2, -2); puff(...p, 0xcdb48a, 1, 2, .45, .2); }
      const alive = u.state === 'dead' ? 0 : Math.ceil(u.hp / u.maxHp * v.S.length), rout = u.state === 'rout', big = u.kind === 'boss' ? 1.5 : 1.1;
      v.S.forEach(([sx, sz], i) => {
        const gone = v.rank[i] >= alive; v.dead[i] = gone ? v.dead[i] + live : 0; const fall = Math.min(1, v.dead[i] * 2.5), lunge = fight && !gone ? Math.sin(time * 9 + i * 2.1) * .35 : 0, mess = rout ? 1.5 : 1, p = local(v, sx * mess + (rout ? Math.sin(i * 7) : 0), sz * mess + (rout ? Math.cos(i * 5) * 1.2 : 0) + lunge);
        O.position.set(p[0], height(...p) + Math.abs(Math.sin(time * 9 + i * 1.7)) * .3 * v.walk - Math.max(0, v.dead[i] - 2) * .8 + (TYPES[u.type].flies && !gone ? 1.2 + Math.sin(time * 5 + i) * .35 : 0), p[1]); O.rotation.set(-fall * 1.45 + (lunge > 0 ? lunge * .3 : 0), v.a + (hash(i, u.id) - .5) * .25, 0, 'YXZ'); O.scale.setScalar(v.dead[i] > 4 || u.state === 'gone' ? 0 : big); O.updateMatrix(); v.mesh.setMatrixAt(i, O.matrix);
      }); v.mesh.instanceMatrix.needsUpdate = true;
      if (v.head) { v.head.visible = !out; const p = local(v, 0, 2); v.head.position.set(p[0], height(...p), p[1]); v.head.rotation.y = v.a; }
      if (v.pole) { v.pole.visible = !out && !rout; const p = local(v, 1.2, 0); v.pole.position.set(p[0], height(...p), p[1]); v.pole.children[0].rotation.y = eye.yaw + Math.sin(time * 2.4 + u.id) * .35; }
      tmp.set(v.x, height(v.x, v.z) + (u.kind === 'boss' ? 14 : 6.4), v.z).project(cam); v.el.hidden = out || tmp.z > 1;
      if (!v.el.hidden) { v.el.style.transform = `translate(${((tmp.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - tmp.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-50%)`; v.el.style.setProperty('--h', u.hp / u.maxHp); v.el.style.setProperty('--m', Math.max(0, u.morale / u.maxMorale)); v.el.classList.toggle('rout', rout); }
      const on = Object.keys(GLOW).find(s => (u.buff[s] || 0) > b.t), sel = selected.has(u.id) && !out, p = { x: v.x, z: v.z, a: v.a };
      mark('b' + u.id, on && !out ? box(p, u.w + 1, u.d + 1) : null, on ? GLOW[on] : 0, .5 + Math.sin(time * 8) * .4); mark('s' + u.id, sel ? box(p, u.w + .4, u.d + .4) : null, 0xfff3c4);
      const t = sel && u.order && (u.order.k === 'attack' ? b.units.find(o => o.id === u.order.id) : u.order); mark('o' + u.id, t ? [[v.x, v.z], [v.x + (t.x - v.x) * .33, v.z + (t.z - v.z) * .33], [v.x + (t.x - v.x) * .66, v.z + (t.z - v.z) * .66], [t.x, t.z]] : null, u.order?.k === 'attack' ? 0xff7a4d : 0xffd27a, .8); mark('r' + u.id, sel && u.range ? ring(v.x, v.z, u.range) : null, 0xd8b8ff, .45);
    }
    shots = shots.filter(s => { s.t += live; if (s.t < 0) return true; const f = s.t / s.dur; if (f >= 1) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); if (Math.random() < .5) puff(...s.q, 0xcdb48a, 2, 3, .25, .5); return false; } const at = f => tmp.set(s.p[0] + (s.q[0] - s.p[0]) * f, height(...s.p) * (1 - f) + height(...s.q) * f + 1.5 + Math.sin(f * Math.PI) * s.top, s.p[1] + (s.q[1] - s.p[1]) * f); s.m.visible = true; const e = at(Math.min(1, f + .02)).clone(); s.m.position.copy(at(f)); s.m.lookAt(e); return true; });
    grains.forEach((p, i) => { if (p.life > 0) { p.life -= live; p.x += p.vx * live; p.y += p.vy * live; p.z += p.vz * live; p.vy -= live * 7; O.position.set(p.x, p.y, p.z); O.rotation.set(p.life * 5, i, 0); O.scale.setScalar(Math.max(0, p.life) * p.s * 1.6); } else O.scale.setScalar(0); O.updateMatrix(); bits.setMatrixAt(i, O.matrix); }); bits.instanceMatrix.needsUpdate = true;
    zones = zones.filter(z => (z.t += live) < .7); for (let i = 0; i < 4; i++) { const z = zones[i]; mark('w' + i, z ? ring(z.x, z.z, z.r * (.3 + z.t)) : null, z?.c || 0, z ? 1 - z.t : 0); const f = b.zones[i]; mark('f' + i, f ? ring(f.x, f.z, f.r) : null, 0x7fd9ec); mark('f2' + i, f ? ring(f.x, f.z, f.r * (.6 + Math.sin(time * 2) * .15)) : null, 0x3f8fb8); if (f && Math.random() < live * 20) puff(f.x, f.z, 0x7fd9ec, 1, 2, .4, .3, f.r); }
    if (b.goal.x !== undefined) mark('goal', ring(b.goal.x, b.goal.z, b.goal.r || 4), b.goal.held > 0 ? 0xff5a3a : 0xffd27a, .8);
    mark('ghost', ghost ? ring(ghost.x, ghost.z, ghost.r) : null, ghost?.c || 0);
    const lead = b.units.find(u => u.lead); if (lead) { const v = units.get(lead.id); candle.position.set(v.x, height(v.x, v.z) + 6, v.z); }
    gl.render(scene, cam);
  }
  return { load, frame, event, eye, ring, look(x, z) { eye.tx = x; eye.tz = z; }, screen(x, z) { tmp.set(x, height(x, z), z).project(cam); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; },
    pick(px, py) { ray.setFromCamera({ x: px / innerWidth * 2 - 1, y: 1 - py / innerHeight * 2 }, cam); const h = ray.intersectObject(ground)[0]; return h ? { x: h.point.x, z: h.point.z } : null; } };
}
