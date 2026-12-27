// Draws the simulation: camera, figures, shots, breakages and the packaging-card stage.
import * as T from './three-0.180.0/three.module.min.js';
import { figure, arm, pose, merge, plastic, rbox, ball, ring } from './figures.mjs';
import { buildRoom, canvas, itemMesh, SHOT, vacuumMesh, trapMesh, sprinklerMesh, pointMesh, FONT } from './props.mjs';
import { ray, clamp, ground } from './world.mjs';
import { angDiff, BLADES } from './sim.mjs';
const PI = Math.PI;
const LOOK = {
  kitchen: { fog: 0x1b2530, near: 34, far: 120, sky: 0x9fb8d8, gnd: 0x5a4a3a, hemi: 1.05, sun: 0xbcd3ff, sunI: 2.1, dir: [-18, 34, 20], exp: 1.12 },
  garage: { fog: 0x20221f, near: 36, far: 125, sky: 0xdfe6da, gnd: 0x4c463c, hemi: .95, sun: 0xfff2d6, sunI: 2, dir: [14, 36, 18], exp: 1.08 },
  yard: { fog: 0xe8b98f, near: 50, far: 170, sky: 0xc4d3ee, gnd: 0x6d7a45, hemi: 1.05, sun: 0xffd9a0, sunI: 3.1, dir: [-26, 24, 16], exp: 1.02 },
};
export class View {
  constructor(cv) {
    const r = this.r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping;
    this.cam = new T.PerspectiveCamera(60, 1, .08, 260); this.env = this.makeEnv(); this.dist = 4.6; this.fov = 60; this.side = 1; this.kick = 0; this.resize(); addEventListener('resize', () => this.resize());
  }
  makeEnv() { const s = new T.Scene(), p = new T.PMREMGenerator(this.r), b = (c, i, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); }; s.background = new T.Color(0x3d4348); b(0xffffff, 7, 0, 9, 0, 7, .2, 7); b(0xcfe0ff, 4, -9, 3, 0, .2, 6, 8); b(0xffd7a0, 3, 9, 2, 3, .2, 4, 5); b(0x5a4c3c, 1, 0, -6, 0, 20, .2, 20); const t = p.fromScene(s, .03).texture; p.dispose(); return t; }
  resize() { this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.r.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
  clear() { this.scene?.traverse(o => { if (o.isMesh && !o.userData.keep) { if (!o.geometry.userData.shared) { /* figure and weapon geometry is cached */ } for (const m of [].concat(o.material)) m.map?.dispose(); } }); this.scene = null; }
  base(L) {
    this.clear(); const s = this.scene = new T.Scene(); s.environment = this.env; s.environmentIntensity = .45; s.background = new T.Color(L.fog); s.fog = new T.Fog(L.fog, L.near, L.far); s.add(new T.HemisphereLight(L.sky, L.gnd, L.hemi)); const d = this.sun = new T.DirectionalLight(L.sun, L.sunI); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 }); d.shadow.bias = -.0004; d.shadow.normalBias = .03; this.sunDir = new T.Vector3(...L.dir); s.add(d, d.target); this.r.toneMappingExposure = L.exp; return s;
  }
  // ---- The shoebox: the squad on their backing card ----
  stage(kit) {
    this.mode = 'stage'; const s = this.base({ ...LOOK.garage, fog: 0x2c2a20, near: 60, far: 200, sunI: 2.6, dir: [5, 9, 12] });
    const card = new T.Mesh(new T.PlaneGeometry(26, 15), new T.MeshStandardMaterial({ roughness: .7, map: canvas(2048, 1180, (x, w, h) => { x.fillStyle = '#d9a52e'; x.fillRect(0, 0, w, h); x.save(); x.translate(w * .62, h * .6); for (let i = 0; i < 26; i++) { x.rotate(PI / 13); x.fillStyle = '#e8bd4e'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-130, -2200); x.lineTo(130, -2200); x.fill(); } x.restore(); x.fillStyle = '#4d5f2f'; x.beginPath(); x.moveTo(0, h * .8); x.lineTo(w, h * .66); x.lineTo(w, h); x.lineTo(0, h); x.fill(); x.fillStyle = '#b8392c'; x.beginPath(); x.moveTo(0, h * .8); x.lineTo(w, h * .66); x.lineTo(w, h * .685); x.lineTo(0, h * .825); x.fill(); x.fillStyle = '#2c2a20'; x.beginPath(); x.ellipse(w * .62, 60, 120, 26, 0, 0, 7); x.fill(); }) })); card.position.set(2, 4.6, -3.2); card.receiveShadow = true; s.add(card);
    const tray = new T.Mesh(rbox(12, .5, 5, .2), new T.MeshStandardMaterial({ color: 0xe9dfc6, roughness: .5 })); tray.position.set(3.2, -.25, 0); tray.receiveShadow = true; s.add(tray);
    this.cast = [['brick', 3.1, .9, -.1, 1.8], ['dial', 1.15, -.3, .25, 1.75], ['moss', 5, -.2, -.35, 1.75], ['patch', 6.6, -.7, -.5, 1.75]].map(([t, x, z, a, h]) => { const f = figure(t, h); f.root.position.set(x, 0, z); f.root.rotation.y = a; const [g, b] = { brick: [kit.gun || 'popgun', kit.blade || 'lolly'], dial: ['straw', 'lolly'], moss: ['pegrifle', 'sabre'], patch: ['popgun', 'lolly'] }[t]; arm(f, g, b); s.add(f.root); f.u = { mv: 0, act: null, grounded: true, aiming: t === 'moss' || t === 'dial', cd: 0, stun: 0, side: 0, gun: g, pitch: 0 }; return f; });
  }
  // ---- A mission ----
  load(g) {
    this.mode = 'play'; const L = LOOK[g.level.theme], s = this.base(L), room = buildRoom(g.level, g.w); s.add(room.group); this.flags = room.flags; this.g = g;
    this.figs = new Map(); this.shotM = new Map(); this.itemM = new Map(); this.debris = []; this.puffs = []; this.t = 0;
    this.traps = g.traps.map(t => { const m = trapMesh(); m.position.set(t.x, 0, t.z); m.rotation.y = t.r; s.add(m); return m; });
    this.haz = g.hazards.map(h => { const m = h.k === 'vacuum' ? vacuumMesh() : sprinklerMesh(); m.position.set(h.x || 0, 0, h.z || 0); s.add(m); return { h, m }; }); this.points = new Map();
    const chip = new T.InstancedMesh(rbox(.1, .1, .1, .02), new T.MeshStandardMaterial({ roughness: .4 }), 420); chip.frustumCulled = false; chip.castShadow = true; chip.instanceMatrix.setUsage(T.DynamicDrawUsage); s.add(chip); this.chip = chip; this.chips = [...Array(420)].map(() => ({ life: 0 })); this.ci = 0; for (let i = 0; i < 420; i++) chip.setColorAt(i, new T.Color(1, 1, 1));
    const puff = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .5, roughness: 1, depthWrite: false }), 120); puff.frustumCulled = false; puff.instanceMatrix.setUsage(T.DynamicDrawUsage); s.add(puff); this.puff = puff; this.pf = [...Array(120)].map(() => ({ life: 0 })); this.pi = 0; for (let i = 0; i < 120; i++) puff.setColorAt(i, new T.Color(1, 1, 1));
    const disc = (c, over) => { const m = new T.Mesh(new T.RingGeometry(.42, .56, 28), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, depthTest: !over, depthWrite: false })); m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 5; s.add(m); return m; }; this.discs = [0, 1, 2].map(() => disc(0xffd23f, true)); this.spots = [0, 1, 2].map(() => disc(0xcfe86a));
    this.yaw0 = null; this.pos = null;
  }
  fig(u) { let f = this.figs.get(u.id); if (!f) { f = figure(u.type, u.h); this.scene.add(f.root); this.figs.set(u.id, f); f.root.position.set(u.x, u.y, u.z); } return f; }
  burst(x, y, z, n, col, v = 4, size = 1) { for (let i = 0; i < n; i++) { const k = this.ci++ % 420, c = this.chips[k], a = Math.random() * PI * 2, s = Math.random() * v; Object.assign(c, { x, y, z, vx: Math.sin(a) * s, vy: 1.5 + Math.random() * v, vz: Math.cos(a) * s, life: 1 + Math.random(), s: size * (.4 + Math.random()), r: Math.random() * 6 }); this.chip.setColorAt(k, new T.Color(Array.isArray(col) ? col[i % col.length] : col)); } this.chip.instanceColor.needsUpdate = true; }
  smoke(x, y, z, n, col, size = .4, v = 1) { for (let i = 0; i < n; i++) { const k = this.pi++ % 120, a = Math.random() * PI * 2, s = Math.random() * v; Object.assign(this.pf[k], { x, y, z, vx: Math.sin(a) * s, vy: .3 + Math.random() * v * .6, vz: Math.cos(a) * s, life: 1, max: .45 + Math.random() * .5, s: size * (.6 + Math.random() * .7) }); this.puff.setColorAt(k, new T.Color(col)); } this.puff.instanceColor.needsUpdate = true; }
  breakUp(u, sx, sz, power) {
    const f = this.figs.get(u.id); if (!f || f.broken) return; f.mat.emissive.setRGB(0, 0, 0); f.flash = 0; f.root.updateMatrixWorld(true); const dx = u.x - (sx ?? u.x), dz = u.z - (sz ?? u.z), d = Math.hypot(dx, dz) || 1; const drop = f.gm && f.bm ? [f.gm, f.bm] : [f.bm || f.gm].filter(Boolean);
    for (const m of [...Object.values(f.J).map(j => j.mesh), ...drop, ...(f.lid ? [f.lid] : [])]) { const k = new T.Mesh(m.geometry, m.material); k.castShadow = true; m.matrixWorld.decompose(k.position, k.quaternion, k.scale); this.scene.add(k); this.debris.push({ m: k, id: u.id, own: u.side === 0, vx: dx / d * power * (.4 + Math.random()) + (Math.random() - .5) * 4, vy: 3 + Math.random() * 5, vz: dz / d * power * (.4 + Math.random()) + (Math.random() - .5) * 4, ax: new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), w: 6 + Math.random() * 12, t: 0 }); }
    f.root.visible = false; f.broken = true; this.burst(u.x, u.y + 1, u.z, 16, u.side ? [0x86b53c, 0xb5402f, 0xe9dfc2] : [0x5f7339, 0xb79b5e], 5); if (u.side === 1) { this.scene.remove(f.root); this.figs.delete(u.id); }
  }
  event(e) {
    if (e.k === 'break') this.breakUp(e.u, e.sx, e.sz, e.kind === 'blast' || e.kind === 'trap' ? 9 : 5);
    else if (e.k === 'rebuild') { const f = this.figs.get(e.u.id); this.debris = this.debris.filter(d => { if (d.id !== e.u.id) return true; this.scene.remove(d.m); return false; }); if (f) { f.broken = false; f.root.visible = true; f.pop = 1; } this.smoke(e.u.x, e.u.y + .8, e.u.z, 8, 0xfff3d0, .3, 2); }
    else if (e.k === 'shot') { this.smoke(e.x, e.y, e.z, e.gun === 'straw' ? 1 : 3, 0xf4f1e8, .11, .8); if (e.u === this.g.player) this.kick = Math.min(.05, this.kick + ({ straw: .008, spring: .05 }[e.gun] ?? .025)); }
    else if (e.k === 'impact') this.burst(e.x, e.y, e.z, e.flesh ? 6 : 4, e.flesh ? [0xe9dfc2, 0x86b53c] : [0xd8cfbb, 0xc9b48a], 2.6, .55);
    else if (e.k === 'hurt') { const f = this.figs.get(e.u.id); if (f) f.flash = 1; if (e.kind === 'melee') { this.burst(e.u.x, e.u.y + e.u.h * .6, e.u.z, e.crit ? 14 : 7, e.crit ? [0xffd23f, 0xffffff] : [0xf4f1e8], e.crit ? 5 : 3.5, .7); } if (e.u === this.g.player) this.hit = 1; }
    else if (e.k === 'clink' || e.k === 'parry') this.burst(e.x, e.y, e.z, e.k === 'parry' ? 18 : 6, [0xffe9a0, 0xffffff], e.k === 'parry' ? 6 : 3, .5);
    else if (e.k === 'blast') { this.smoke(e.x, e.y + .4, e.z, 26, 0xe8f6ff, 1.1, 6); this.burst(e.x, e.y + .3, e.z, 40, [0x2f8fcb, 0xf4f1e8, 0xbfe4ff], 9); }
    else if (e.k === 'slam') this.smoke(e.x, .2, e.z, 18, 0xd9c7a0, .7, 5); else if (e.k === 'trap') this.smoke(e.x, .3, e.z, 8, 0xd9c7a0, .4, 3); else if (e.k === 'splash') this.burst(e.x, e.y, e.z, 14, [0xcfeaff, 0x9fd2f4], 4, .8);
    else if (e.k === 'land' || e.k === 'roll' || e.k === 'bump') { const u = e.u || e; this.smoke(u.x, (u.y || 0) + .1, u.z, 5, 0xd9cdb4, .22, 1.6); }
    else if (e.k === 'swing' && e.u === this.g.player) this.swish = .16;
  }
  sync(g, dt, look, plan) {
    this.t += dt; const s = this.scene, p = g.player, sm = 1 - Math.exp(-30 * dt);
    for (const u of g.units) {
      const f = this.fig(u); arm(f, u.gun, u.blade); if (u.state === 'down') { if (!f.broken) this.breakUp(u, u.x, u.z, 1); continue; } if (f.broken) continue;
      f.root.position.x = u.x; f.root.position.z = u.z; f.root.position.y += (u.y - f.root.position.y) * (u.grounded ? sm * .7 : 1); f.root.rotation.y += angDiff(u.a, f.root.rotation.y) * (1 - Math.exp(-18 * dt)); pose(f, u, dt);
      f.flash = Math.max(0, (f.flash || 0) - dt * 5); const w = u.side === 1 && u.act?.k === 'swing' && !u.act.hit ? .35 + .3 * Math.sin(u.act.t * 30) : 0; if (f.flash > 0) f.mat.emissive.setRGB(f.flash * .13, f.flash * .11, f.flash * .07); else f.mat.emissive.setRGB(w * .24, w * .03, 0); f.mat.opacity = 1;
      if (f.pop) { f.pop = Math.max(0, f.pop - dt * 3); f.body.scale.setScalar(f.k * (1 + Math.sin(f.pop * PI * 2) * .12 * f.pop)); }
    }
    // Shots
    const live = new Set(); for (const q of g.shots) { live.add(q.id); let m = this.shotM.get(q.id); if (!m) { m = SHOT[q.kind](); m.scale.setScalar(q.kind === 'fizz' ? 1 : 1.35); s.add(m); this.shotM.set(q.id, m); } m.position.set(q.x, q.y, q.z); if (q.kind === 'fizz') { m.rotation.x += dt * 9; if (Math.random() < .5) this.smoke(q.x, q.y + .2, q.z, 1, 0xe8f6ff, .16, .5); } else m.lookAt(q.x + q.vx, q.y + q.vy, q.z + q.vz); } for (const [id, m] of this.shotM) if (!live.has(id)) { s.remove(m); m.geometry.dispose(); this.shotM.delete(id); }
    // Pickups
    const have = new Set(); for (const i of g.items) { have.add(i.uid); let m = this.itemM.get(i.uid); if (!m) { m = i.k === 'bomb' ? SHOT.fizz() : itemMesh(i); if (i.k === 'bomb') m.scale.setScalar(1.7); if (i.k !== 'spent') { const r = new T.Mesh(new T.RingGeometry(.62, .7, 30), new T.MeshBasicMaterial({ color: i.k === 'gun' || i.k === 'blade' ? 0xffd23f : i.k === 'glue' ? 0x8fe0ff : 0xf4ead2, transparent: true, opacity: .75, side: T.DoubleSide })); r.rotation.x = -PI / 2; m.userData.ring = r; r.position.set(i.x, i.y + .06, i.z); s.add(r); } s.add(m); this.itemM.set(i.uid, m); } if (i.k === 'spent') { m.position.set(i.x, i.y + .1, i.z); m.rotation.y = i.uid; } else { m.position.set(i.x, i.y + .65 + Math.sin(this.t * 2 + i.uid) * .08, i.z); m.rotation.y = this.t + i.uid; } } for (const [id, m] of this.itemM) if (!have.has(id)) { s.remove(m); if (m.userData.ring) s.remove(m.userData.ring); this.itemM.delete(id); }
    // Objective points
    for (const q of g.points) if (!this.points.has(q)) { const m = pointMesh(q.look); m.position.set(q.x, 0, q.z); m.rotation.y = q.x; s.add(m); this.points.set(q, m); } for (const [q, m] of this.points) if (q.done && m.visible) { m.visible = false; this.burst(q.x, 1, q.z, 24, [0xd0a566, 0xb9c0c4, 0xe9b52f], 6, 1.3); }
    g.traps.forEach((t, i) => { const b = this.traps[i].userData.bar; if (!t.set) b.rotation.x += (.02 - b.rotation.x) * Math.min(1, dt * 30); });
    for (const { h, m } of this.haz) { if (h.k === 'vacuum') { m.position.set(h.s.x, 0, h.s.z); m.rotation.y = h.a; } else { const on = g.hazards.includes(h); if (on) { m.userData.spin.rotation.y = h.a; for (let i = 0; i < 4; i++) { const a = h.a + (i % 2) * PI, d = Math.random() * h.r, k = this.ci++ % 420; Object.assign(this.chips[k], { x: h.x + Math.sin(a) * d, y: 1.2 + Math.sin(d / h.r * PI) * 1.8, z: h.z + Math.cos(a) * d, vx: Math.sin(a) * 9, vy: 1.2 - d / h.r * 5, vz: Math.cos(a) * 9, life: .45, s: .9, r: 0 }); this.chip.setColorAt(k, new T.Color(0xcfeaff)); } this.chip.instanceColor.needsUpdate = true; } } }
    for (const f of this.flags) { const a = f.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(this.t * 5 + a.getX(i) * 1.6) * .22 * (a.getX(i) + 1.7) / 3.4); a.needsUpdate = true; }
    // Broken pieces bounce, settle and are swept up
    const q = new T.Quaternion(); this.debris = this.debris.filter(d => { d.t += dt; if (!d.still) { d.vy -= 20 * dt; const o = d.m.position; o.x += d.vx * dt; o.y += d.vy * dt; o.z += d.vz * dt; d.m.quaternion.premultiply(q.setFromAxisAngle(d.ax, d.w * dt)); const h = ground(g.w, o.x, o.z, o.y).y + .13; if (o.y < h) { o.y = h; if (Math.abs(d.vy) < 1.5) d.still = true; d.vy = Math.abs(d.vy) * .35; d.vx *= .55; d.vz *= .55; d.w *= .5; } } if (d.own || d.t < 9) return true; d.m.position.y -= dt * .3; if (d.t > 10) { s.remove(d.m); return false; } return true; });
    const M = new T.Matrix4(), E = new T.Euler(), V = new T.Vector3(), S = new T.Vector3();
    this.chips.forEach((c, i) => { if (c.life > 0) { c.life -= dt; c.vy -= 16 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; if (c.y < .05) { c.y = .05; c.vy *= -.3; c.vx *= .6; c.vz *= .6; } S.setScalar(c.s * Math.min(1, Math.max(0, c.life * 3))); } else S.setScalar(0); this.chip.setMatrixAt(i, M.compose(V.set(c.x || 0, c.y || 0, c.z || 0), q.setFromEuler(E.set((c.r || 0) + c.life * 5, c.life * 4, 0)), S)); }); this.chip.instanceMatrix.needsUpdate = true;
    this.pf.forEach((c, i) => { if (c.life > 0) { c.life -= dt / c.max; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; S.setScalar(Math.max(0, c.s * (1.4 - c.life) * Math.min(1, c.life * 2.5))); } else S.setScalar(0); this.puff.setMatrixAt(i, M.compose(V.set(c.x || 0, c.y || 0, c.z || 0), q.identity(), S)); }); this.puff.instanceMatrix.needsUpdate = true;
    // Order discs: a preview while holding 1, and where each trooper has been told to stand
    this.discs.forEach((d, i) => { const o = plan?.[i]; d.visible = !!o; if (o) { d.position.set(o.spot.x, (o.spot.y ?? ground(g.w, o.spot.x, o.spot.z, 3).y) + .07, o.spot.z); d.scale.setScalar(1 + Math.sin(this.t * 8) * .06); } });
    const ms = g.units.filter(u => u.side === 0 && u !== p); this.spots.forEach((d, i) => { const m = ms[i], o = m?.state === 'up' && m.order.k === 'move' && m.order.spot; d.visible = !!o && !plan; if (o) { d.position.set(o.x, (o.y ?? 0) + .05, o.z); d.material.opacity = .45; } });
    this.camera(g, dt, look);
  }
  camera(g, dt, look) {
    const p = g.player, f = this.figs.get(p.id), aim = look.aim && p.state === 'up', cam = this.cam, k = 1 - Math.exp(-14 * dt), want = p.state !== 'up' ? 6.5 : aim ? 2.3 : 4.7; this.fov += ((aim ? 44 : look.run ? 66 : 60) - this.fov) * k * .7; this.kick *= Math.exp(-9 * dt); this.shake = Math.max(g.shake * .5, (this.shake || 0) * Math.exp(-6 * dt)); if (this.hit) { this.shake = Math.max(this.shake, .22); this.hit = 0; }
    const yaw = look.yaw, pitch = clamp(look.pitch + this.kick, -1.2, 1.1), low = p.crouch && !aim ? .45 : 0, tall = p.cover?.low && aim ? Math.max(0, p.cover.top - p.y + .35 - 1.45) : 0; this.head = this.head ?? 1.6; this.head += (1.62 - low + tall - this.head) * k;
    const pos = this.pos ??= new T.Vector3(p.x, p.y, p.z); const kp = 1 - Math.exp(-24 * dt); pos.x += (p.x - pos.x) * kp; pos.z += (p.z - pos.z) * kp; pos.y += (p.y - pos.y) * kp * .6;
    const fx = Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = Math.cos(yaw) * Math.cos(pitch), rx = -Math.cos(yaw), rz = Math.sin(yaw); this.side += ((look.left ? -1 : 1) - this.side) * k * .6;
    let sh = (aim ? .85 : .55) * this.side; const hx = pos.x, hy = pos.y + this.head + (aim ? .05 : .25), hz = pos.z, sg = Math.sign(sh) || 1, side = ray(g.w, hx, hy, hz, rx * sg, 0, rz * sg, Math.abs(sh) + .25); if (side) sh = sg * Math.max(0, side.t - .25); const ox = hx + rx * sh, oz = hz + rz * sh;
    const hit = ray(g.w, ox, hy, oz, -fx, -fy, -fz, want + .3); let d = hit ? Math.max(.35, hit.t - .3) : want; if (fy > 0) d = Math.min(d, (hy - .2) / Math.max(.01, fy)); const B = g.w, lim = (o, v, a, b) => v < -1e-4 ? (o - a - .3) / -v : v > 1e-4 ? (b + 0 - .3 - o) / v : 99; if (g.level.theme !== 'yard') d = Math.min(d, Math.max(.35, lim(ox, -fx, B.x0, B.x1)), Math.max(.35, lim(oz, -fz, B.z0, B.z1))); this.dist = d < this.dist ? d : this.dist + (d - this.dist) * k * .5;
    const j = this.shake * .18, jx = (Math.random() - .5) * j, jy = (Math.random() - .5) * j; cam.position.set(ox - fx * this.dist + jx, hy - fy * this.dist + jy, oz - fz * this.dist + jx); cam.lookAt(cam.position.x + fx, cam.position.y + fy, cam.position.z + fz); cam.fov = this.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    if (f && !f.broken) { f.root.visible = this.dist > 1; if (f.bm) f.bm.visible = f.held === 'b'; } this.fwd = { x: fx, y: fy, z: fz };
    // Nobody friendly stands in the shot.
    for (const u of g.units) if (u.side === 0 && u !== p) { const m = this.figs.get(u.id); if (!m || m.broken) continue; const c = cam.position, t = clamp((u.x - c.x) * fx + (u.z - c.z) * fz, 0, this.dist * .8); m.root.visible = Math.hypot(u.x - c.x - fx * t, u.z - c.z - fz * t) > (aim ? .75 : .85); }
    this.sun.target.position.set(p.x + fx * 9, 0, p.z + fz * 9); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, 1);
  }
  // What the crosshair rests on: {x,y,z, unit, d}
  aim(g) {
    const c = this.cam.position, f = this.fwd, p = g.player, skip = Math.max(0, (p.x - c.x) * f.x + (p.y + 1.2 - c.y) * f.y + (p.z - c.z) * f.z) + .3, o = { x: c.x + f.x * skip, y: c.y + f.y * skip, z: c.z + f.z * skip }; let t = 90, unit = null; const w = ray(g.w, o.x, o.y, o.z, f.x, f.y, f.z, t); if (w) t = w.t; if (f.y < 0) t = Math.min(t, o.y / -f.y); let near = null, na = .06;
    for (const u of g.units) { if (u.side !== 1 || u.state !== 'up') continue; const rx = u.x - o.x, rz = u.z - o.z, h2 = f.x * f.x + f.z * f.z || 1e-6, k = (rx * f.x + rz * f.z) / h2; if (k < 0 || k > 80) continue; const off = Math.hypot(rx - f.x * k, rz - f.z * k), y = o.y + f.y * k - u.y; if (off < (u.boss ? .75 : .5) && y > -.1 && y < u.h + .1 && k < t) { t = k; unit = u; } else { const a = Math.hypot(off, Math.max(0, y - u.h, -y)) / (k + 3); if (a < na && k < t + 1.5) { na = a; near = u; } } }
    return { x: o.x + f.x * t, y: o.y + f.y * t, z: o.z + f.z * t, d: t, unit, near: unit || near };
  }
  project(x, y, z) { const v = new T.Vector3(x, y, z).project(this.cam), back = v.z > 1; return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight, back }; }
  drawStage(dt, t, narrow) { const a = Math.sin(t * .35) * .1; for (const f of this.cast) pose(f, f.u, dt); this.cam.fov = narrow ? 52 : 38; this.cam.position.set((narrow ? 3.4 : 2.2) + a * 6, 2.1, narrow ? 9.2 : 10.4); this.cam.lookAt(narrow ? 3.4 : 1.9, 1.15, 0); this.cam.updateProjectionMatrix(); this.sun.position.set(7, 9, 12); this.sun.target.position.set(3, 0, 0); this.render(); }
  render() { this.r.render(this.scene, this.cam); }
}
