// Scene, camera, highlights and playback of simulation events.
import * as T from './three-0.180.0/three.module.min.js';
import * as M from './models.mjs';
import { FACTIONS, UNITS, CARDS, ENERGY } from './data.mjs';
import { CELLS, DIRS, NB, R, at, thing, unitAt, coreAt } from './sim.mjs';

const PI = Math.PI, S3 = Math.sqrt(3), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const X = i => S3 * (CELLS[i].q + CELLS[i].r / 2), Z = i => 1.5 * CELLS[i].r;
const ease = t => 1 - (1 - t) ** 3, back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const SKY = ['#33406f', '#8a6f9c', '#eba08a', '#ffd9a6'];
const flat = o => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o });

export class View {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    const s = this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(34, 1, 1, 220);
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); SKY.forEach((k, i) => gr.addColorStop([0, .35, .72, 1][i], k)); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    s.background = new T.CanvasTexture(c); s.background.colorSpace = T.SRGBColorSpace; s.fog = new T.Fog('#c98f93', 46, 120);
    s.add(this.hemi = new T.HemisphereLight('#dfe4ff', '#b06a63', 1.5)); const d = this.sun = new T.DirectionalLight('#ffe0b0', 3); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); d.shadow.bias = -.0008; d.shadow.normalBias = .03;
    Object.assign(d.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 70 }); d.position.set(-14, 26, -12); s.add(d, d.target);
    const rim = new T.DirectionalLight('#9fb2ff', .8); rim.position.set(16, 10, 16); s.add(rim);
    this.world = new T.Group(); s.add(this.world); this.tw = []; this.t = 0; this.speed = 1; this.look = { x: 0, z: 0, yaw: PI / 2, pitch: .92, dist: 34 }; this.goal = { ...this.look }; this.shake = 0;
    this.buildFixed(); this.clear(); this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 46 : 34; this.cam.updateProjectionMatrix(); }

  // ---- things that outlive a match ----
  buildFixed() {
    const hex = new T.CylinderGeometry(1, 1, 1, 6), rnd = () => Math.random();
    // Cloud sea: clusters of soft hexagonal slabs.
    const N = 420, cl = this.clouds = new T.InstancedMesh(hex, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, emissive: '#8f5f70', emissiveIntensity: .35 }), N), col = new T.Color(); cl.frustumCulled = false; this.cd = [];
    for (let i = 0; i < N; i++) { if (i % 10 === 0) this.ck = { x: (rnd() - .5) * 120, z: (rnd() - .5) * 120, y: -9 - rnd() * 13, v: .15 + rnd() * .3 }; const k = this.ck, a = rnd() * 6.28, q = rnd() * 6.5, r = 2.6 * (1 - q / 9) * (.6 + rnd() * .7); this.cd.push({ k, x: Math.cos(a) * q, z: Math.sin(a) * q, y: (rnd() - .5) * .8, r, h: .5 + rnd() * 1.1 }); cl.setColorAt(i, col.set(['#ffe9d8', '#ffd3c4', '#f3c2c6', '#fff6ea'][i % 4])); }
    this.scene.add(cl);
    // Stormwall: everything beyond the edge.
    const far = []; for (let q = -R - 4; q <= R + 4; q++) for (let r = -R - 4; r <= R + 4; r++) { const d = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2; if (d > 2 && d <= R + 4) far.push({ x: S3 * (q + r / 2), z: 1.5 * r, d, p: rnd() * 6.28, h: rnd() }); }
    this.far = far; const st = this.storm = new T.InstancedMesh(hex, new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true, transparent: true, opacity: .8 }), far.length); st.frustumCulled = false; far.forEach((f, i) => st.setColorAt(i, col.set(['#4b3a63', '#5c4470', '#3c3156'][i % 3]))); this.scene.add(st);
    // Highlights.
    const ring = new T.RingGeometry(.8, .95, 6, 1, PI / 2), disc = new T.CircleGeometry(.8, 6, PI / 2); ring.rotateX(-PI / 2); disc.rotateX(-PI / 2);
    this.hRing = new T.InstancedMesh(ring, flat({ opacity: .95 }), 260); this.hFill = new T.InstancedMesh(disc, flat({ opacity: .32 }), 260); for (const m of [this.hRing, this.hFill]) { m.count = 0; m.frustumCulled = false; m.renderOrder = 3; m.setColorAt(0, col); this.scene.add(m); }
    this.border = new T.Mesh(new T.BufferGeometry(), flat({ vertexColors: true, opacity: .9, side: T.DoubleSide })); this.border.renderOrder = 2; this.border.frustumCulled = false; this.scene.add(this.border);
    this.sel = new T.Mesh(new T.TorusGeometry(.62, .035, 6, 32), new T.MeshBasicMaterial({ color: '#fff4cf', toneMapped: false })); this.sel.rotation.x = PI / 2; this.sel.visible = false; this.scene.add(this.sel);
    // Shards for every kind of burst.
    const P = 360, ch = this.chip = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), new T.MeshBasicMaterial({ toneMapped: false }), P); ch.frustumCulled = false; this.chips = Array.from({ length: P }, () => ({ life: 0 })); this.ci = 0; for (let i = 0; i < P; i++) ch.setColorAt(i, col); this.scene.add(ch);
    this.ghost = new T.Group(); this.scene.add(this.ghost); this.o = new T.Object3D(); this.cv = new T.Color(); this.edge = R; this.edgeAt = R; this.ray = new T.Raycaster();
  }
  clear() {
    this.world.traverse(o => { if (o.isMesh) o.geometry.dispose(); if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } }); this.world.clear();
    this.tiles = CELLS.map(() => null); this.units = new Map(); this.cores = new Map(); this.builds = new Map(); this.tox = []; this.hl = []; this.colors = []; this.doomed = 0;
  }

  // ---- timing ----
  tween(dur, f) { return new Promise(res => this.tw.push({ t: 0, dur: Math.max(.001, dur), f, res })); }
  wait(s) { return this.tween(s, () => {}); }

  // ---- camera ----
  focus(i, near) { this.goal.x = X(i); this.goal.z = Z(i); if (near) this.goal.dist = Math.min(this.goal.dist, near); }
  /** Bring a hex into view only when it is off screen or under the controls. */
  attend(i) { if (i == null || i < 0) return; this.keep([i]); }
  /** Pan until most of these hexes sit in the part of the screen no panel covers. */
  keep(list, share = 1) {
    if (!list.length) return; const w = innerWidth, a = this.safe || { top: innerHeight * .15, bottom: innerHeight * .7 }, L = this.goal; this.place(L); const pts = list.map(i => this.screen(i)); this.place(this.look);
    const seen = pts.filter(p => p.x > w * .06 && p.x < w * .9 && p.y > a.top + 24 && p.y < a.bottom - 20).length; if (seen >= list.length * share) return;
    const k = L.dist * Math.tan(this.cam.fov * PI / 360) * 2 / innerHeight, mx = list.reduce((s, i) => s + X(i), 0) / list.length, mz = list.reduce((s, i) => s + Z(i), 0) / list.length;
    const off = ((a.top + a.bottom) / 2 - innerHeight * (.5 - (this.lift ?? .09))) * k / Math.sin(L.pitch); const q = list.length > 1 ? 1 : .8, gx = mx - Math.sin(L.yaw) * off, gz = mz - Math.cos(L.yaw) * off; this.goal.x = clamp(L.x + (gx - L.x) * q, -16, 16); this.goal.z = clamp(L.z + (gz - L.z) * q, -15, 15);
  }
  screen(i, up = .3) { this.pv ??= new T.Vector3(); const v = this.pv.set(X(i), this.height(i) + up, Z(i)).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
  pan(dx, dy) { const k = this.look.dist * Math.tan(this.cam.fov * PI / 360) * 2 / innerHeight, c = Math.cos(this.look.yaw), s = Math.sin(this.look.yaw), f = dy * k / Math.sin(this.look.pitch), r = dx * k; const x = clamp(this.goal.x - r * c - f * s, -14, 14), z = clamp(this.goal.z + r * s - f * c, -13, 13); this.look.x += x - this.goal.x; this.look.z += z - this.goal.z; this.goal.x = x; this.goal.z = z; }
  zoom(k) { this.goal.dist = clamp(this.goal.dist * k, 11, 52); }
  turn(a, p = 0) { this.goal.yaw += a; this.goal.pitch = clamp(this.goal.pitch + p, .5, 1.35); }
  place(L, q = 0) {
    const j = () => (Math.random() - .5) * q, w = innerWidth, h = innerHeight; this.cam.position.set(L.x + Math.sin(L.yaw) * Math.cos(L.pitch) * L.dist + j(), Math.sin(L.pitch) * L.dist, L.z + Math.cos(L.yaw) * Math.cos(L.pitch) * L.dist + j());
    this.cam.lookAt(L.x, 0, L.z); this.cam.setViewOffset(w, h, 0, h * (this.lift ?? .09), w, h); this.cam.updateMatrixWorld();
  }
  height(i) { return M.topY(this.tiles[i]?.t); }

  /** Hex under a screen point, or -1. Units win over the ground behind them. */
  pick(x, y) {
    this.ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: 1 - y / innerHeight * 2 }, this.cam); const o = this.ray.ray, v = new T.Vector3(); let best = -1, bd = 1e9;
    for (const u of this.units.values()) { if (u.gone) continue; v.copy(u.g.position); v.y += .5; const d = o.distanceToPoint(v), z = v.distanceTo(o.origin); if (d < .42 && z < bd) { bd = z; best = u.i; } }
    if (best >= 0) return best;
    for (const h of [M.LV, 0, -.12]) { const k = (h - o.origin.y) / o.direction.y; v.copy(o.direction).multiplyScalar(k).add(o.origin); const r = v.z / 1.5, q = v.x / S3 - r / 2; let rq = Math.round(q), rr = Math.round(r); const rs = Math.round(-q - r), a = Math.abs(rq - q), b = Math.abs(rr - r), c = Math.abs(rs + q + r); if (a > b && a > c) rq = -rr - rs; else if (b > c) rr = -rq - rs; const i = at(rq, rr); if (i < 0) continue; const t = this.tiles[i]; if (t ? Math.abs(M.topY(t.t) - h) < .01 : h === -.12) return i; }
    return -1;
  }

  // ---- highlights ----
  /** list: [{i, c: colour, fill}] */
  mark(list) { this.hl = list; this.hRing.count = this.hFill.count = list.length; const o = this.o; o.rotation.set(0, 0, 0); o.scale.setScalar(1); list.forEach((h, n) => { o.position.set(X(h.i), this.height(h.i) + .05, Z(h.i)); o.updateMatrix(); this.hRing.setMatrixAt(n, o.matrix); o.scale.setScalar(h.fill === 0 ? .001 : 1); o.updateMatrix(); this.hFill.setMatrixAt(n, o.matrix); o.scale.setScalar(1); this.cv.set(h.c); this.hRing.setColorAt(n, this.cv); this.hFill.setColorAt(n, this.cv); }); for (const m of [this.hRing, this.hFill]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
  select(id) { this.selId = id; }
  /** Translucent preview of land that would rise. */
  preview(cells, tile, color) { const key = cells ? cells.join() + tile.t + tile.br : ''; if (key === this.gk) return; this.gk = key; M.free(this.ghost); this.ghost.clear(); if (!cells) return; for (const i of cells) { const m = M.tileMesh({ h: 0, cov: false, ...tile }, i, color); m.position.set(X(i), tile.br ? -.12 : 0, Z(i)); m.scale.setScalar(.94); this.ghost.add(m); } }

  // ---- state ----
  sync(s) {
    this.colors = s.players.map(p => FACTIONS[p.f].color); this.facs = s.players.map(p => p.f); this.edgeAt = s.edge; this.doomed = s.edge > 2 && s.fall - s.round <= 1 ? s.edge : 0;
    CELLS.forEach(({ i }) => { const t = s.tiles[i], v = this.tiles[i]; if (!t) { if (v) this.dropTile(i); return; } const k = `${t.t}${t.h}${t.cov}${t.br}${t.br ? t.o : ''}`; if (!v || v.k !== k) this.addTile(i, t); else v.t = { ...t };
      const b = this.builds.get(i), bk = t.b && t.b.k + t.o; if (b && b.k !== bk) { this.world.remove(b.g); this.builds.delete(i); } if (t.b && !this.builds.has(i)) this.addBuild(i, t); });
    for (const [i, b] of this.builds) if (!s.tiles[i]?.b) { this.world.remove(b.g); this.builds.delete(i); } else this.bar(b, s.tiles[i].b.hp, { dynamo: 2, turret: 3, spire: 3 }[s.tiles[i].b.k], this.colors[s.tiles[i].o] || '#999');
    for (const [id, u] of this.units) if (!s.units.some(o => o.id === id)) { this.world.remove(u.g); this.units.delete(id); }
    for (const u of s.units) { const v = this.units.get(u.id) || this.addUnit(u); if (v.i !== u.i) { v.i = u.i; } v.g.position.set(X(u.i), this.stand(u), Z(u.i)); v.g.scale.setScalar(1 + (u.grown || 0) * .08); v.d = { ...u }; this.dress(v); }
    for (const [id, c] of this.cores) if (!s.cores.some(o => o.id === id)) { this.world.remove(c.g); this.cores.delete(id); }
    for (const c of s.cores) { const v = this.cores.get(c.id); if (!v || v.o !== c.o) this.addCore(c); this.bar(this.cores.get(c.id), c.hp, c.max, this.colors[c.o]); this.cores.get(c.id).g.position.y = this.height(c.i); }
    for (const m of this.tox) this.world.remove(m); this.tox = []; for (const i of new Set(s.tox.map(x => x.i))) { const m = new T.Mesh(new T.CylinderGeometry(.8, .8, .22, 6), flat({ color: '#b6ff5a', opacity: .3 })); m.position.set(X(i), this.height(i) + .16, Z(i)); this.world.add(m); this.tox.push(m); }
    this.borders(s);
  }
  stand(u) { return UNITS[u.k].fly ? Math.max(0, this.height(u.i)) + .25 : this.height(u.i); }
  borders(s) {
    const p = [], c = [], col = new T.Color(); for (const { i } of CELLS) { const t = s.tiles[i]; if (!t || t.o < 0) continue; col.set(this.colors[t.o]); const x = X(i), z = Z(i), y = M.topY(t) + .025;
      NB[i].forEach((j, k) => { if (j >= 0 && s.tiles[j] && s.tiles[j].o === t.o) return; const dx = S3 * (DIRS[k][0] + DIRS[k][1] / 2) / S3, dz = 1.5 * DIRS[k][1] / S3, tx = -dz, tz = dx, A = .84, B = .74, La = .485, Lb = .427;
        const q = [[A, -La], [A, La], [B, Lb], [A, -La], [B, Lb], [B, -Lb]]; for (const [a, b] of q) { p.push(x + dx * a + tx * b, y, z + dz * a + tz * b); c.push(col.r, col.g, col.b); } }); }
    const g = this.border.geometry; g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeBoundingSphere();
  }
  addTile(i, t) { const old = this.tiles[i]; if (old) { this.world.remove(old.g); M.free(old.g); } const g = M.tileMesh(t, i, this.colors[t.o] || '#aaa'); g.position.set(X(i), M.topY(t), Z(i)); this.world.add(g); return this.tiles[i] = { g, t: { ...t }, k: `${t.t}${t.h}${t.cov}${t.br}${t.br ? t.o : ''}` }; }
  dropTile(i) { const v = this.tiles[i]; if (!v) return; this.tiles[i] = null; const r = (Math.random() - .5) * 1.6, y = v.g.position.y, b = this.builds.get(i); if (b) { this.builds.delete(i); v.g.add(b.g); b.g.position.set(0, 0, 0); } for (const [id, c] of this.cores) if (c.i === i) { this.cores.delete(id); v.g.add(c.g); c.g.position.set(0, 0, 0); } this.tween(1.3, t => { v.g.position.y = y - t * t * 22; v.g.rotation.set(r * t, 0, r * .7 * t); if (t === 1) { this.world.remove(v.g); M.free(v.g); } }); }
  addBuild(i, t) { const g = M.buildMesh(t.b.k, this.colors[t.o] || '#999', t.t); g.position.set(X(i), this.height(i), Z(i)); this.world.add(g); const b = { g, i, k: t.b.k + t.o, tall: t.b.k === 'spire' ? 1.85 : 1.3 }; this.builds.set(i, b); return b; }
  addCore(c) { const old = this.cores.get(c.id); if (old) this.world.remove(old.g); const col = this.colors[c.o] || '#8f8a9c', g = M.coreBase(col, c.great), gem = M.coreGem(col, c.great), beam = new T.Mesh(new T.CylinderGeometry(.05, .16, 9, 6, 1, true), flat({ color: col, opacity: c.o < 0 ? 0 : .22, side: T.DoubleSide })); beam.position.y = 5; gem.position.y = 1.15; g.add(gem, beam); g.position.set(X(c.i), this.height(c.i), Z(c.i)); this.world.add(g); const v = { g, gem, beam, i: c.i, o: c.o, tall: c.great ? 2.2 : 1.95 }; this.cores.set(c.id, v); if (c.o >= 0) this.bar(v, c.hp, c.max, col); return v; }
  addUnit(u) {
    const g = new T.Group(), body = M.unitMesh(u.k, this.facs[u.p]), mat = M.litMat.clone(); body.traverse(o => { if (o.material === M.litMat) o.material = mat; }); const s = u.k === 'ratling' ? 1.05 : UNITS[u.k].cmd ? 1.28 : 1.15; body.scale.setScalar(s); body.position.y = .07;
    const k = new M.Kit(2); k.cyl(FACTIONS[this.facs[u.p]].color, .5, .54, .07, 0, .035, 0, 0, 0, 0, 24); if (UNITS[u.k].cmd) k.cyl('#fff0c0', .56, .58, .035, 0, .018, 0, 0, 0, 0, 24); const pl = k.bake(), pm = M.litMat.clone(); pl.children[0].material = pm; g.add(pl, body);
    if (UNITS[u.k].fly) { pl.position.y = -.25; pl.scale.setScalar(.8); }
    g.position.set(X(u.i), this.stand(u), Z(u.i)); g.rotation.y = Math.atan2(-X(u.i), -Z(u.i)); this.world.add(g); const v = { g, body, mat, pm, i: u.i, d: { ...u }, tall: u.k === 'frigate' ? 1.75 : UNITS[u.k].cmd ? 1.85 : u.k === 'ratling' ? 1.1 : 1.5, ph: Math.random() * 6 }; this.units.set(u.id, v); this.dress(v); return v;
  }
  dress(v) { const c = v.d.ready && !v.d.shock ? 1 : .5; v.mat.color.setScalar(c); v.pm.color.setScalar(c === 1 ? 1 : .6); this.bar(v, v.d.hp, v.d.max, this.colors[v.d.p], v.d.shock); }
  /** Health pips drawn once per distinct state. */
  bar(v, hp, max, col, shock) {
    if (!v) return; const key = `${hp}/${max}${col}${shock || ''}`; if (v.bk === key) return; v.bk = key; if (v.bar) { v.bar.material.map.dispose(); v.bar.material.dispose(); v.g.remove(v.bar); } if (col === undefined) { v.bar = null; return; }
    const n = Math.max(1, Math.round(max)), w = 22, W = n * w + 12, H = shock ? 74 : 34, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = 'rgba(28,20,44,.86)'; g.beginPath(); g.roundRect(0, H - 34, W, 34, 9); g.fill();
    for (let i = 0; i < n; i++) { g.fillStyle = i < hp ? col : 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(8 + i * w, H - 27, w - 5, 20, 4); g.fill(); if (i < hp) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(9 + i * w, H - 26, w - 7, 5); } }
    if (shock) { g.fillStyle = '#ffe14d'; g.strokeStyle = '#1c142c'; g.lineWidth = 5; g.beginPath(); const x = W / 2; g.moveTo(x + 6, 0); g.lineTo(x - 13, 22); g.lineTo(x - 1, 22); g.lineTo(x - 7, 38); g.lineTo(x + 13, 15); g.lineTo(x + 1, 15); g.closePath(); g.stroke(); g.fill(); }
    const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; const sp = new T.Sprite(new T.SpriteMaterial({ map: m, transparent: true, depthTest: false, toneMapped: false })); sp.scale.set(W / 118, H / 118, 1); sp.position.y = v.tall + (shock ? .17 : 0); sp.renderOrder = 6; v.g.add(sp); v.bar = sp;
  }

  // ---- effects ----
  burst(i, col, n = 14, v = 3, y = .5) { this.burstAt(X(i), this.height(i) + y, Z(i), col, n, v); }
  burstAt(x, y, z, col, n, v) { for (let k = 0; k < n; k++) { const id = this.ci++ % this.chips.length, a = Math.random() * 6.28, s = Math.random() * v; Object.assign(this.chips[id], { x, y, z, vx: Math.sin(a) * s, vy: 1 + Math.random() * v, vz: Math.cos(a) * s, life: 1, s: .04 + Math.random() * .08 }); this.chip.setColorAt(id, this.cv.set([].concat(col)[k % [].concat(col).length])); } this.chip.instanceColor.needsUpdate = true; }
  bolt(a, b, col, w = .05, zig = 0, dur = .35) {
    const n = zig ? 7 : 1, pts = []; for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); if (i && i < n) p.add(new T.Vector3((Math.random() - .5) * zig, (Math.random() - .5) * zig, (Math.random() - .5) * zig)); pts.push(p); }
    const g = new T.Group(), m = flat({ color: col }); for (let i = 0; i < n; i++) { const d = pts[i + 1].clone().sub(pts[i]), c = new T.Mesh(new T.CylinderGeometry(w, w, d.length(), 5), m); c.position.copy(pts[i]).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); g.add(c); }
    this.world.add(g); this.tween(dur, t => { m.opacity = 1 - t * t; if (t === 1) { this.world.remove(g); M.free(g); } });
  }
  ring(i, col, r = 1.8, dur = .6) { const m = new T.Mesh(new T.RingGeometry(.8, 1, 36), flat({ color: col, side: T.DoubleSide })); m.rotation.x = -PI / 2; m.position.set(X(i), this.height(i) + .35, Z(i)); this.world.add(m); this.tween(dur, t => { m.scale.setScalar(.2 + r * ease(t)); m.material.opacity = 1 - t; if (t === 1) this.world.remove(m); }); }
  point(i, up) { return new T.Vector3(X(i), this.height(i) + up, Z(i)); }
  float(i, text, col) { this.onFloat?.(i, text, col); }
  face(v, to) { const a = Math.atan2(X(to) - v.g.position.x, Z(to) - v.g.position.z); if (X(to) === v.g.position.x && Z(to) === v.g.position.z) return; v.g.rotation.y = a; }

  /** Play a list of simulation events in order. `hud(e)` runs first and may return a promise. */
  async play(events, hud) {
    for (const e of events) { const p = hud?.(e); if (p) await p; await this[`on_${e.t}`]?.(e); }
  }
  async on_summon({ u }) { this.attend(u.i); const v = this.addUnit(u), y = v.g.position.y; this.burst(u.i, [this.colors[u.p], '#fff6d8'], 18, 3); this.ring(u.i, this.colors[u.p], 1.3); await this.tween(.42, t => { v.g.scale.setScalar(.01 + .99 * back(t)); v.g.position.y = y + (1 - ease(t)) * 1.6; }); }
  async on_move({ id, path }) {
    const v = this.units.get(id); if (!v) return; this.attend(path[path.length - 1]); const fly = UNITS[v.d.k].fly;
    for (let n = 1; n < path.length; n++) { const a = path[n - 1], b = path[n]; v.i = b; this.face(v, b); const y0 = this.stand({ k: v.d.k, i: a }), y1 = this.stand({ k: v.d.k, i: b }); this.sound?.('step'); await this.tween(.2, t => { v.g.position.set(X(a) + (X(b) - X(a)) * t, y0 + (y1 - y0) * t + (fly ? 0 : Math.sin(t * PI) * .28), Z(a) + (Z(b) - Z(a)) * t); }); }
  }
  async on_strike(e) {
    const v = e.id && this.units.get(e.id); this.attend(e.to); if (v) this.face(v, e.to); const from = e.from >= 0 ? this.point(e.from, .7) : this.point(e.to, 7), to = this.point(e.to, .55), hit = e.hits > 0;
    const near = e.from >= 0 && NB[e.from].includes(e.to) && e.kind === 'strike';
    if (near && v) { const p = v.g.position.clone(), q = p.clone().lerp(new T.Vector3(X(e.to), p.y, Z(e.to)), .5); await this.tween(.13, t => v.g.position.lerpVectors(p, q, t * t)); this.impact(e, hit); await this.tween(.2, t => v.g.position.lerpVectors(q, p, ease(t))); }
    else { const c = { ray: '#c6f6ff', arc: '#ffe14d', bolt: '#ff5f8a', blast: '#ffb35c' }[e.kind] || this.colors[v?.d.p] || '#fff'; if (e.kind === 'ray') { this.bolt(from, to, c, .14, 0, .7); this.shake = .25; } else if (e.kind === 'arc' || e.kind === 'bolt') this.bolt(from, to, c, .035, .5, .45); else if (e.kind !== 'blast') { const s = new T.Mesh(new T.OctahedronGeometry(.11), flat({ color: c })); this.world.add(s); this.sound?.('shot'); await this.tween(.2, t => { s.position.lerpVectors(from, to, t); s.position.y += Math.sin(t * PI) * .4; if (t === 1) this.world.remove(s); }); } this.impact(e, hit); await this.wait(.16); }
  }
  impact(e, hit) { if (hit) { this.burst(e.to, ['#fff3c4', '#ffb35c'], 8 + e.hits * 4, 3.5); this.shake = Math.max(this.shake, .06 + e.hits * .04); this.sound?.('hit', e.hits); } else { this.float(e.to, 'Miss', '#fff'); this.sound?.('miss'); } }
  async on_hurt(e) { this.float(e.i, '−' + Math.round(e.n), '#ff8a7a'); const v = e.w === 'u' ? this.units.get(e.id) : e.w === 'b' ? this.builds.get(e.i) : [...this.cores.values()].find(c => c.i === e.i); if (!v) return; if (e.w === 'u') { v.d.hp = e.hp; this.dress(v); } else { const [, max] = (v.bk || '0/5').match(/\/(\d+)/) || [0, 5]; const o = e.w === 'c' ? v.o : this.tiles[e.i]?.t.o; this.bar(v, e.hp, +max, this.colors[o] || '#999'); } const x = v.g.position.x; this.tween(.3, t => { v.g.position.x = x + Math.sin(t * 28) * .07 * (1 - t); }); await this.wait(.12); }
  async on_heal(e) { const v = this.units.get(e.id); if (!v) return; if (e.max) v.d.max = e.max; v.d.hp = e.hp; this.dress(v); this.burst(v.i, '#8dffb0', 6, 1.6); if (e.grown) { this.float(v.i, 'Grows', '#b9f28c'); await this.tween(.3, t => v.g.scale.setScalar(1 + e.grown * .08 * back(t))); } }
  async on_mend(e) { this.float(e.i, '+1', '#b9f28c'); }
  async on_shock(e) { const v = this.units.get(e.id); if (!v) return; v.d.shock = e.on; this.dress(v); if (e.on) { this.burst(v.i, '#ffe14d', 14, 2.5, .8); this.float(v.i, 'Shocked', '#ffe14d'); this.sound?.('shock'); await this.wait(.15); } }
  async on_ready(e) { const v = this.units.get(e.id); if (v) { v.d.ready = true; this.dress(v); this.ring(v.i, '#fff3c4', 1); } }
  async on_die(e) {
    const v = this.units.get(e.id); if (!v) return; this.units.delete(e.id); v.gone = true; v.bar && v.g.remove(v.bar); const g = v.g, y = g.position.y; this.sound?.(e.fall ? 'fall' : 'die');
    if (e.fall) { this.float(e.i, 'Falls!', '#ffd9a6'); this.tween(1.2, t => { g.position.y = y + .5 * Math.sin(Math.min(1, t * 4) * PI) - t * t * 20; g.rotation.x = t * 5; if (t === 1) this.world.remove(g); }); await this.wait(.55); }
    else { this.burst(e.i, [this.colors[e.p], '#fff3c4', '#5b5380'], 26, 4); this.tween(.4, t => { g.rotation.z = t * 1.5; g.scale.setScalar(Math.max(.01, 1 - t * t)); if (t === 1) this.world.remove(g); }); await this.wait(.3); }
  }
  async on_rise({ cells, p }) {
    this.attend(cells[0].i); this.sound?.('rise'); this.shake = Math.max(this.shake, .08); const all = cells.map(({ i, tile }, n) => { const v = this.addTile(i, tile), y = v.g.position.y; v.g.position.y = -9; return this.wait(n * .09).then(() => this.tween(.6, t => { v.g.position.y = y - 9 * (1 - back(t)); if (t === 1) this.burst(i, [M.LAND[tile.t].top, '#fff6d8'], 8, 2, .1); })); }); await Promise.all(all);
  }
  async on_drop({ cells }) { this.attend(cells[0]); this.sound?.('fall'); this.shake = Math.max(this.shake, cells.length > 6 ? .4 : .14); for (const i of cells) { if (this.tiles[i]) this.burst(i, [M.LAND[this.tiles[i].t.t].rock, M.LAND[this.tiles[i].t.t].top], 4, 2, 0); this.dropTile(i); } await this.wait(.35); }
  async on_core({ c }) { const v = this.addCore(c); this.ring(c.i, this.colors[c.o], 3, .9); this.sound?.('core'); await this.tween(.5, t => v.g.scale.setScalar(.01 + .99 * back(t))); }
  async on_capture(e) { this.attend(e.i); const old = this.cores.get(e.id); if (!old) return; const great = old.tall > 2; const max = +((old.bk || '').match(/\/(\d+)/)?.[1] || (great ? 8 : 5)); this.addCore({ id: e.id, i: e.i, o: e.p, hp: e.hp, max, great }); this.shake = e.from >= 0 ? .4 : .12; this.sound?.(e.from >= 0 ? 'capture' : 'core'); this.ring(e.i, this.colors[e.p], 3.6, 1); this.burst(e.i, [this.colors[e.p], '#fff3c4'], 40, 5, 1); for (const i of e.cells) this.ring(i, this.colors[e.p], .9, .8); await this.wait(e.from >= 0 ? .9 : .5); }
  async on_shift(e) {
    const v = this.units.get(e.id); if (!v) return; this.attend(e.to); const a = v.g.position.clone(), b = new T.Vector3(X(e.to), this.stand({ k: v.d.k, i: e.to }), Z(e.to)); v.i = e.to; this.sound?.(e.kind === 'warp' ? 'warp' : 'shove');
    if (e.kind === 'warp') { this.burstAt(a.x, a.y + .5, a.z, ['#ff8fb0', '#c9c6ff'], 14, 2.5); await this.tween(.16, t => v.g.scale.set(1 - t * .95, 1 + t, 1 - t * .95)); v.g.position.copy(b); this.burstAt(b.x, b.y + .5, b.z, ['#ff8fb0', '#c9c6ff'], 14, 2.5); await this.tween(.2, t => v.g.scale.set(.05 + .95 * t, 2 - t, .05 + .95 * t)); v.g.scale.setScalar(1); }
    else await this.tween(.32, t => v.g.position.lerpVectors(a, b, ease(t)));
  }
  async on_build({ i, b }) { this.attend(i); const t = { ...this.tiles[i].t, b, cov: false }; this.addTile(i, t); const v = this.addBuild(i, t); this.sound?.('build'); this.burst(i, ['#fff3c4', '#c9923a'], 16, 3); await this.tween(.45, t => v.g.scale.set(1, Math.max(.01, back(t)), 1)); }
  async on_raze({ i }) { const b = this.builds.get(i); if (b) { this.world.remove(b.g); this.builds.delete(i); } this.burst(i, ['#c9923a', '#7f8794', '#ff8a4d'], 26, 4.5); this.sound?.('die'); await this.wait(.2); }
  async on_cover({ cells }) { for (const i of cells) if (this.tiles[i]) { this.addTile(i, { ...this.tiles[i].t, cov: true }); this.burst(i, '#74b353', 6, 2); } await this.wait(.25); }
  async on_edge({ r }) { this.edgeAt = r; this.goal.dist = Math.max(this.goal.dist, 34); this.shake = .5; this.sound?.('edge'); await this.wait(.7); }
  async on_fx(e) {
    if (e.to != null) this.attend(e.to);
    if (e.kind === 'meteor') { const m = M.meteorMesh(), b = this.point(e.to, .3), a = b.clone().add(new T.Vector3(-7, 15, -5)); m.scale.setScalar(1.8); m.rotation.z = .45; this.world.add(m); this.sound?.('shot'); await this.tween(.55, t => m.position.lerpVectors(a, b, t * t)); this.world.remove(m); M.free(m); this.burst(e.to, ['#ff8a4d', '#ffd08a', '#4a2f3b'], 50, 7); this.ring(e.to, '#ffb35c', 2.6); this.shake = .45; this.sound?.('blast'); await this.wait(.2); }
    else if (e.kind === 'ring') { this.ring(e.to, '#fff3c4', e.big ? 4 : 2.4); this.sound?.('blast'); await this.wait(.25); } else if (e.kind === 'burst') { this.ring(e.to, '#ff8a4d', 2.2); this.sound?.('blast'); }
    else if (e.kind === 'rift') { this.ring(e.to, '#ff5f8a', 1.6); this.sound?.('warp'); await this.wait(.3); } else if (e.kind === 'vines') { this.ring(e.to, '#74b353', 2.4); this.sound?.('rise'); await this.wait(.2); }
  }
  async on_power(e) { this.float(e.i, e.name, '#fff3c4'); this.sound?.('power'); this.ring(e.i, '#fff3c4', 1.1, .4); await this.wait(.25); }
  async on_out({ p }) { for (const [id, u] of this.units) if (u.d.p === p) { this.units.delete(id); this.burst(u.i, this.colors[p], 12, 3); this.world.remove(u.g); } this.shake = .4; await this.wait(.6); }

  // ---- frame ----
  frame(dt) {
    this.t += dt; const t = this.t, o = this.o, L = this.look, G = this.goal, k = 1 - Math.exp(-dt * 7);
    for (const a of this.tw.slice()) { a.t += dt * this.speed / a.dur; const u = Math.min(1, a.t); a.f(u); if (u === 1) { this.tw.splice(this.tw.indexOf(a), 1); a.res(); } }
    for (const n in L) L[n] += (G[n] - L[n]) * k; this.shake *= Math.exp(-dt * 6); if (this.calm) this.shake = 0;
    this.place(L, this.shake);
    o.rotation.set(0, 0, 0); this.cd.forEach((c, i) => { const x = ((c.k.x + t * c.k.v + 300) % 120) - 60; o.position.set(x + c.x, c.k.y + c.y, c.k.z + c.z); o.scale.set(c.r, c.h, c.r); o.updateMatrix(); this.clouds.setMatrixAt(i, o.matrix); }); this.clouds.instanceMatrix.needsUpdate = true;
    this.edge += (this.edgeAt - this.edge) * Math.min(1, dt * 1.4); this.far.forEach((f, i) => { const v = clamp((f.d - this.edge) * 1.4 - .3, 0, 1); o.position.set(f.x, -2.7 + (f.d - this.edge) * .2 + Math.sin(t * .9 + f.p) * .22, f.z); o.scale.set(Math.max(.001, v * (.96 + f.h * .2)), v ? 1.1 + f.h * 1.5 : .001, Math.max(.001, v * (.96 + f.h * .2))); o.updateMatrix(); this.storm.setMatrixAt(i, o.matrix); }); this.storm.instanceMatrix.needsUpdate = true;
    this.chips.forEach((c, i) => { if (c.life > 0) { c.life -= dt * 1.5; c.vy -= dt * 9; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; } const s = c.life > 0 ? c.s * Math.min(1, c.life * 2) : 0; o.position.set(c.x || 0, c.y || 0, c.z || 0); o.rotation.set(t * 5 + i, i, 0); o.scale.setScalar(Math.max(.0001, s)); o.updateMatrix(); this.chip.setMatrixAt(i, o.matrix); }); this.chip.instanceMatrix.needsUpdate = true;
    for (const c of this.cores.values()) { c.gem.rotation.y = t * .7 + c.i; c.gem.position.y = 1.15 + Math.sin(t * 1.4 + c.i) * .07; }
    for (const u of this.units.values()) { const fly = UNITS[u.d.k].fly; u.body.position.y = .07 + (fly ? Math.sin(t * 1.6 + u.ph) * .06 : 0); const b = u.d.ready ? Math.sin(t * 2.4 + u.ph) * .012 : 0; if (!u.gone) u.body.scale.y = u.body.scale.x * (1 + b); }
    if (this.doomed && !this.tw.length) CELLS.forEach(c => { const v = this.tiles[c.i]; if (v && c.d >= this.doomed) v.g.rotation.set(Math.sin(t * 21 + c.i) * .012, 0, Math.cos(t * 17 + c.i * 2) * .012); });
    this.hFill.material.opacity = .24 + Math.sin(t * 4) * .08; this.tox.forEach((m, i) => { m.rotation.y = t * .3; m.material.opacity = .24 + Math.sin(t * 2 + i) * .08; });
    const s = this.selId && this.units.get(this.selId); this.sel.visible = !!s; if (s) { this.sel.position.set(s.g.position.x, this.height(s.i) + .12, s.g.position.z); this.sel.scale.setScalar(1 + Math.sin(t * 5) * .04); }
    this.r.render(this.scene, this.cam);
  }

  // ---- card art: every card shows the model it puts on the board ----
  portraits(factions) {
    const out = {}, S = 300, H = 230, s = new T.Scene(), cam = new T.PerspectiveCamera(28, S / H, .1, 40); s.add(new T.HemisphereLight('#e8eaff', '#a8655c', 1.7)); const d = new T.DirectionalLight('#ffe4bb', 3.2); d.position.set(3, 6, 5); s.add(d);
    const pr = this.r.getPixelRatio(), sh = this.r.shadowMap.enabled; this.r.shadowMap.enabled = false; this.r.setPixelRatio(1); this.r.setSize(S, H, false);
    const shot = (key, bg, make, f = 1.7, y = .55) => { const g = make(); s.add(g); s.background = new T.Color(bg); f *= .86; cam.position.set(f * 1.5, y + f * .85, f * 2.1); cam.lookAt(0, y, 0); this.r.render(s, cam); const c = document.createElement('canvas'); c.width = S; c.height = H; c.getContext('2d').drawImage(this.r.domElement, 0, 0, S, H); out[key] = c.toDataURL('image/jpeg', .86); s.remove(g); M.free(g); };
    const land = (t, o = {}) => M.tileMesh({ t, h: 0, cov: false, br: false, ...o }, 11, '#e8bd4e'), grp = (...a) => { const g = new T.Group(); a.forEach(([m, x = 0, yy = 0, z = 0, k = 1]) => { m.position.set(x, yy, z); m.scale.setScalar(k); g.add(m); }); return g; };
    for (const f of factions) {
      const F = FACTIONS[f], bg = new T.Color(F.color).lerp(new T.Color('#5a4668'), .62), tr = F.en[0];
      for (const u of [F.cmd, ...F.units]) shot(u, bg, () => { const m = M.unitMesh(u, f); m.rotation.y = .75; return grp([land(tr)], [m, 0, 0, 0, 1.05]); }, UNITS[u].cmd || u === 'frigate' ? 1.62 : 1.4, UNITS[u].cmd || u === 'frigate' ? .72 : .55);
      if (f === 'nez') shot('shadow', bg, () => { const m = M.unitMesh('assassin', f); m.rotation.y = .75; return grp([land(tr)], [m, 0, 0, 0, 1.05]); }, 1.35, .5);
      for (const k of F.sig) if (k !== 'shadow') shot(k, bg, () => grp([M.sigil(k, F.color)]), 1.5, .6);
    }
    const p = factions[0], C = FACTIONS[p].color, bg = '#6f6794';
    for (const t of 'EVBF') shot('landrise' + t, bg, () => grp([land(t, { cov: true }), -S3 / 2, 0, -.5], [land(t), S3 / 2, .25, -.5], [land(t), 0, -.2, 1]), 3, -.2);
    shot('skyway', bg, () => { const g = grp([land('B', { br: true }), 0, 0, 0], [land('B', { br: true }), S3, 0, 0], [land('B', { br: true }), -S3, 0, 0]); return g; }, 2.4, 0);
    shot('anchor', bg, () => { const b = M.coreBase(C, false), g = M.coreGem(C, false); return grp([land('E')], [b], [g, 0, 1.05, 0]); }, 1.9, .55);
    for (const b of ['dynamo', 'turret', 'spire']) shot(b, bg, () => grp([land('V')], [M.buildMesh(b, C, 'V')]), b === 'spire' ? 1.9 : 1.5, b === 'spire' ? .8 : .5);
    shot('meteor', '#5a3a55', () => { const m = M.meteorMesh(); m.rotation.z = .5; return grp([m, 0, .3, 0, 1.4]); }, 1.6, .55); shot('rally', bg, () => grp([M.sigil('rally', C)]), 1.4, .6);
    this.r.shadowMap.enabled = sh; this.r.setPixelRatio(pr); this.resize(); return out;
  }
}
