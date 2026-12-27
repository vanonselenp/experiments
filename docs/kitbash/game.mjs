// Input, heads-up display, menus and saving.
import { View } from './view.mjs';
import * as S from './sim.mjs';
import { LEVELS } from './levels.mjs';
import * as A from './sound.mjs';
import { dist, clamp } from './world.mjs';
import { FONT } from './props.mjs';

const $ = s => document.querySelector(s), ui = $('#ui'), hud = $('#hud'), hx = hud.getContext('2d'), KEY = 'kitbash:save';
const view = new View($('#view')), fresh = () => ({ v: 1, step: 0, bits: 0, gun: 'popgun', blade: 'lolly', owned: ['popgun', 'lolly'], kit: {}, mute: false, sens: 1, inv: false });
let save = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 1) save = { ...save, ...s }; } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }; A.setMuted(save.mute);
const loadout = () => ({ ...save.kit, gun: save.gun, blade: save.blade });

let g = null, state = 'title', keys = {}, mouse = { l: false, r: false }, edge = {}, look = { yaw: 0, pitch: 0, aim: false, run: false, left: false }, aimAt = null, plan = null, lines = [], pops = [], marks = [], banner = null, hurtDirs = [], hitT = 0, critT = 0, killT = 0, time = 0, level = 0, stepT = 0;

// ---- Menus ----
const show = html => { ui.innerHTML = html; const b = ui.querySelector('.go'); b?.focus({ preventScroll: true }); };
const CONTROLS = `<dl><dt><kbd>W A S D</kbd></dt><dd>Move. <kbd>Shift</kbd> sprints, <kbd>Space</kbd> jumps, <kbd>Q</kbd> rolls</dd><dt>Left click</dt><dd>Swing. Three in a row ends with a heavy hit</dd><dt>Hold right click</dt><dd>Aim, then left click to shoot. <kbd>X</kbd> swaps shoulder</dd><dt><kbd>C</kbd></dt><dd>Take or leave cover. Aim to lean out</dd><dt><kbd>F</kbd></dt><dd>Block. Press it just before a hit lands to parry</dd><dt><kbd>G</kbd> <kbd>E</kbd></dt><dd>Throw a fizz bomb. Hold E to rebuild a friend, take or use</dd></dl><h3>Orders, at the crosshair</h3><dl><dt><kbd>1</kbd></dt><dd>Move there and take cover. Hold it to see where they will stand</dd><dt><kbd>2</kbd></dt><dd>Fire on that enemy to pin it down</dd><dt><kbd>3</kbd> <kbd>4</kbd></dt><dd>Charge that enemy. Fall in on you</dd><dt><kbd>Tab</kbd></dt><dd>Choose the whole squad or one trooper</dd></dl>`;
function title() {
  state = 'title'; g = null; A.hum(null); view.stage(loadout()); const on = save.step > 0 || save.bits > 0;
  show(`<div class="screen"><a class="back" href="../">← Experiments</a><h1>Kitbash</h1><div class="panel"><p>The house on Maple Row is asleep. The Yard Guard, four plastic troopers with one good cork each, are not. Orcs came in through the cat flap.</p><p class="muted">Pin them with the squad, go round the side, and hit them with a lollipop.</p><p id="phone">Kitbash needs a keyboard and mouse.</p><button class="go" data-a="camp">${on ? 'Continue' : 'Open the box'}</button><button class="go alt" data-a="help">How to play</button>${on ? '<button class="go alt" data-a="wipe">Start again</button>' : ''}</div></div>`);
}
function help(back) { show(`<div class="screen ${g ? 'dim' : ''}"><div class="panel"><h2>How to play</h2>${CONTROLS}<p>Ammunition is short, and squadmates count their own. Spent corks can often be picked up again. Toys hit from behind, while stunned or before they notice you take far more damage.</p><button class="go" data-a="${back}">Back</button></div></div>`); }
function camp() {
  state = 'camp'; g = null; A.hum(null); view.stage(loadout()); if (save.step >= LEVELS.length) return ending(); const L = LEVELS[save.step];
  const item = (id, o, kind) => { const own = kind === 'kit' ? save.kit[id] : save.owned.includes(id), on = kind === 'kit' ? own : save[kind] === id; return `<button data-buy="${kind}:${id}" class="${on ? 'on' : own || save.bits >= o.cost ? '' : 'poor'}" ${kind === 'kit' && own ? 'disabled' : ''}><i>${on ? (kind === 'kit' ? 'Fitted' : 'Carried') : own ? 'Owned' : o.cost + ' bits'}</i><b>${o.name}</b><small>${o.note}</small></button>`; }, list = (o, kind) => Object.entries(o).filter(([, v]) => v.note).map(([k, v]) => item(k, v, kind)).join('');
  show(`<div class="screen"><a class="back" href="#" data-a="title">← Title</a><div class="panel"><p class="muted">Mission ${save.step + 1} of ${LEVELS.length}. ${L.place}</p><h2>${L.name}</h2>${L.brief.map(p => `<p>${p}</p>`).join('')}<button class="go" data-a="play">Move out</button><h3><span class="bits">${save.bits} bits</span>The shoebox workbench</h3><p class="muted">Bits come from broken orcs and forgotten corners.</p><h3>Close combat</h3><div class="gear">${list(S.BLADES, 'blade')}</div><h3>Shooting</h3><div class="gear">${list(S.GUNS, 'gun')}</div><h3>Kit</h3><div class="gear">${list(S.KIT, 'kit')}</div></div></div>`);
}
function buy(v) {
  const [kind, id] = v.split(':'), o = { gun: S.GUNS, blade: S.BLADES, kit: S.KIT }[kind][id], own = kind === 'kit' ? save.kit[id] : save.owned.includes(id);
  if (!own) { if (save.bits < o.cost) return A.play('dry'); save.bits -= o.cost; if (kind === 'kit') save.kit[id] = true; else save.owned.push(id); A.play('rebuild'); } else A.play('click');
  if (kind !== 'kit') save[kind] = id; store(); const y = ui.querySelector('.screen').scrollTop; camp(); ui.querySelector('.screen').scrollTop = y; ui.querySelector(`[data-buy="${v}"]`)?.focus({ preventScroll: true });
}
function play(from = 0, kit = loadout()) {
  level = save.step; g = S.newMission(LEVELS[level], { from, kit, seed: Math.floor(Math.random() * 1e6) + 1, owned: save.owned }); if (from) { g.stats = { ...(play.stats || g.stats) }; g.found = [...(play.found || [])]; } view.load(g); view.head = 1.6; look.yaw = g.player.a; look.pitch = -.08; look.left = false; lines = []; pops = []; marks = []; hurtDirs = []; plan = null; keys = {}; mouse = { l: false, r: false }; edge = {}; aimAt = null; resume(); events();
}
function resume() { ui.innerHTML = ''; state = 'play'; last = performance.now(); if (!document.pointerLockElement) lock(); }
const DEBUG = new URLSearchParams(location.search).has('debug');
async function lock() { if (DEBUG) return; try { await $('#view').requestPointerLock(); } catch { needClick(); } }
document.addEventListener('pointerlockerror', needClick);
let refused = 0;
function needClick() { if (++refused > 2) return note('Mouse not captured. Look by moving it.'); if (state === 'play') { state = 'click'; show('<div class="screen dim"><div class="panel"><h2>Ready</h2><p>Click to take the mouse.</p><button class="go" data-a="resume">Go</button></div></div>'); } }
function pause() { if (state !== 'play') return; state = 'pause'; A.hum(null); keys = {}; mouse = { l: false, r: false }; plan = null; pauseMenu(); }
function pauseMenu() { show(`<div class="screen dim"><div class="panel"><h2>Paused</h2><p class="muted">${LEVELS[level].name}: ${LEVELS[level].objectives[g.obj]?.text || ''}</p><button class="go" data-a="resume">Carry on</button><button class="go alt" data-a="retry">Last objective</button><button class="go alt" data-a="helpP">Controls</button><button class="go alt" data-a="camp">Shoebox</button><h3>Settings</h3><label><input type="checkbox" data-s="mute" ${save.mute ? 'checked' : ''}> Mute sound</label><label><input type="checkbox" data-s="inv" ${save.inv ? 'checked' : ''}> Invert vertical look</label><label>Mouse speed <input type="range" min=".3" max="2.5" step=".1" value="${save.sens}" data-s="sens"></label></div></div>`); }
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function finish(win) {
  if (state !== 'play') return; state = 'over'; A.hum(null); A.play(win ? 'win' : 'lose'); document.exitPointerLock?.(); const s = g.stats;
  if (win) { const got = s.bits; save.bits += got; for (const id of g.found) if (!save.owned.includes(id)) save.owned.push(id); save.gun = save.owned.includes(g.player.gun) ? g.player.gun : save.gun; save.blade = save.owned.includes(g.player.blade) ? g.player.blade : save.blade; save.step = level + 1; store(); const f = g.found.map(i => (S.GUNS[i] || S.BLADES[i]).name).filter((n, i, a) => a.indexOf(n) === i);
    show(`<div class="screen dim"><div class="panel"><h2>${LEVELS[level].name}: done</h2><p>${LEVELS[level].after}</p><dl><dt>${clock(play.time)}</dt><dd>on the clock</dd><dt>${s.broken}</dt><dd>of the Horde broken, ${s.mine || 0} by Brick</dd><dt>${s.fired}</dt><dd>shots spent by Brick</dd><dt>${s.rebuilt}</dt><dd>times somebody was put back together</dd><dt>${got}</dt><dd>bits collected</dd></dl>${f.length ? `<p>Kept: ${f.join(', ')}.</p>` : ''}<button class="go" data-a="camp">${save.step >= LEVELS.length ? 'Back in the box' : 'To the shoebox'}</button></div></div>`); }
  else show(`<div class="screen dim"><div class="panel"><h2>Brick is in pieces</h2><p>Nobody was left to put the sergeant back together.</p><button class="go" data-a="retry">Try from the last objective</button><button class="go alt" data-a="camp">Shoebox</button></div></div>`);
}
function ending() { state = 'camp'; show(`<div class="screen"><a class="back" href="../">← Experiments</a><h1>At ease</h1><div class="panel"><p>Breakfast. A small hand lifts the lid of the shoebox. Four troopers, all present, all in slightly different poses from last night.</p><p>In the sandpit there is a gold plastic crown, and nobody can say whose it is.</p><button class="go" data-a="wipe">Start again</button><button class="go alt" data-a="ngp">Again, keeping the gear</button></div></div>`); }
const act = { title, camp, resume, play: () => { play.time = 0; play.stats = null; play.found = []; play(0); }, retry: () => play(Math.min(g.obj, LEVELS[level].objectives.length - 1), { ...loadout(), gun: g.player.gun, blade: g.player.blade }), help: () => help('title'), helpP: () => help('pauseB'), pauseB: pauseMenu, wipe: () => { save = { ...fresh(), mute: save.mute, sens: save.sens, inv: save.inv }; store(); title(); }, ngp: () => { save.step = 0; store(); camp(); } };
ui.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-buy]'); if (!b) return; A.start(); if (b.dataset.buy) return buy(b.dataset.buy); e.preventDefault(); A.play('click'); act[b.dataset.a](); });
ui.addEventListener('input', e => { const k = e.target.dataset.s; if (!k) return; save[k] = e.target.type === 'range' ? +e.target.value : e.target.checked; A.setMuted(save.mute); store(); });

// ---- Input ----
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); else refused = 0; });
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => document.hidden && pause());
addEventListener('mousemove', e => { if (state !== 'play') return; const k = .0022 * save.sens * (look.aim ? .55 : 1), dx = clamp(e.movementX, -250, 250), dy = clamp(e.movementY, -250, 250); look.yaw -= dx * k; look.pitch = clamp(look.pitch - dy * k * (save.inv ? -1 : 1), -1.15, .95); });
addEventListener('mousedown', e => { if (state !== 'play') return; if (!document.pointerLockElement) lock(); if (e.button === 0) { mouse.l = true; edge.l = true; } if (e.button === 2) mouse.r = true; }); addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; }); addEventListener('contextmenu', e => { if (g) e.preventDefault(); });
const PICK = ['all', ...S.SQUAD];
addEventListener('keydown', e => {
  if (state === 'pause' && e.code === 'Escape' && !e.repeat) { return; } if (state !== 'play') return; if (e.metaKey || e.ctrlKey) return; if (e.code !== 'Escape') e.preventDefault(); if (e.repeat) return; const k = e.code; keys[k] = true; edge[k] = true;
  if (k === 'Escape' && !document.pointerLockElement) pause(); if (k === 'KeyX') look.left = !look.left; if (k === 'KeyM') { save.mute = !save.mute; A.setMuted(save.mute); store(); }
  if (k === 'Tab') { let i = PICK.indexOf(g.pick); do i = (i + (e.shiftKey ? 3 : 1)) % 4; while (i && g.units.find(u => u.type === PICK[i])?.state !== 'up'); g.pick = PICK[i]; A.play('click'); }
  const t = aimAt?.near; if (k === 'Digit2' || k === 'Digit3') { if (t) S.order(g, k === 'Digit2' ? 'fire' : 'charge', { target: t }); else note('Point at an enemy first'); } if (k === 'Digit4') S.order(g, 'follow');
});
addEventListener('keyup', e => { const k = e.code; if (state === 'play' && k === 'Digit1' && keys[k] && aimAt) S.order(g, 'move', { x: aimAt.x, y: aimAt.y, z: aimAt.z }); if (k === 'Digit1') plan = null; keys[k] = false; });
const note = text => { banner = { text, t: 1.6, small: true }; };
function input() {
  const I = S.noInput(), f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), r = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), s = Math.sin(look.yaw), c = Math.cos(look.yaw); I.mx = s * f - c * r; I.mz = c * f + s * r; I.yaw = look.yaw; I.pitch = look.pitch; I.sprint = !!(keys.ShiftLeft || keys.ShiftRight); I.aim = mouse.r;
  I.fire = mouse.r && (S.GUNS[g.player.gun].auto ? mouse.l : !!edge.l || mouse.l && g.player.cd < -.12); I.swing = !mouse.r && !!edge.l; I.jump = !!edge.Space; I.roll = !!edge.KeyQ; I.cover = !!edge.KeyC; I.block = !!keys.KeyF; I.bomb = !!edge.KeyG; I.use = !!keys.KeyE; if (aimAt) I.aimPt = { x: aimAt.x, y: aimAt.y, z: aimAt.z }; edge = {}; return I;
}

// ---- What happened since the last frame ----
function events() {
  const p = g.player, d = e => Math.hypot((e.x ?? e.u?.x ?? p.x) - p.x, (e.z ?? e.u?.z ?? p.z) - p.z);
  for (const e of g.ev) {
    view.event(e); const k = e.k, far = d(e);
    if (k === 'shot') A.play(e.gun, far); else if (k === 'smack') A.play(e.heavy ? 'heavy' : 'smack', far); else if (k === 'hurt') { if (e.u === p) { A.play('hurt'); if (e.sx !== undefined) hurtDirs.push({ x: e.sx, z: e.sz, t: 1 }); } else if (e.kind === 'shot') A.play('impact', far); } else A.play(k, far);
    if (k === 'hurt' && e.u.side === 1) { e.u.seen = time; hitT = .16; critT = e.crit ? .3 : critT; if (e.crit) pops.push({ x: e.u.x, y: e.u.y + e.u.h + .3, z: e.u.z, t: .8, text: e.u.stun > 0 ? 'Crack!' : 'From behind!' }); }
    if (k === 'break' && e.u.side === 1) killT = .35; if (k === 'parry') pops.push({ x: e.x, y: e.y + .8, z: e.z, t: .8, text: 'Parry!' }); if (k === 'break' && e.u === p) { banner = { text: 'Brick is down. Hold on.', t: 4, small: true }; }
    if (k === 'say' && e.line !== 'flank') { lines.push({ who: e.who, line: e.line, t: 3 + e.line.length * .05 }); if (lines.length > 3) lines.shift(); }
    if (k === 'objective') { banner = { text: LEVELS[level].objectives[g.obj].text, t: 4 }; play.stats = { ...g.stats }; play.found = [...g.found]; } if (k === 'wave') note('More of them!');
    if (k === 'alert') marks.push({ u: e.u, t: 1.1 }); if (k === 'order' && e.x !== undefined) marks.push({ x: e.x, z: e.z, order: e.o, t: 1 });
    if (k === 'pick') pops.push({ x: p.x, y: p.y + 2, z: p.z, t: 1, text: { ammo: 'Shots for everyone', glue: 'Glued', bomb: 'Fizz bomb', bits: '+' + (e.i.b || 15) + ' bits', spent: '+1' }[e.i.k] }); if (k === 'take') note((S.GUNS[e.id] || S.BLADES[e.id]).name); if (k === 'dry') note('No shots left');
    if (k === 'win') endT = 1.8; if (k === 'lose') endT = 1.6;
  } g.ev.length = 0;
}
let endT = 0;

// ---- Heads-up display ----
const CREAM = '#fff6dc', OLIVE = '#c5d58a', RED = '#ff6a4d', GOLD = '#ffd23f';
function text(s, x, y, size, col = CREAM, al = 'left', font = FONT, w = '') { hx.font = `${w} ${size}px ${font}`; hx.textAlign = al; hx.lineJoin = 'round'; hx.strokeStyle = 'rgba(20,18,10,.85)'; hx.lineWidth = Math.max(3, size * .2); hx.strokeText(s, x, y); hx.fillStyle = col; hx.fillText(s, x, y); }
const BODYF = '"Avenir Next","Segoe UI",system-ui,sans-serif';
function bar(x, y, w, h, f, col) { hx.fillStyle = 'rgba(20,18,10,.8)'; hx.fillRect(x - 2, y - 2, w + 4, h + 4); hx.fillStyle = 'rgba(255,246,220,.18)'; hx.fillRect(x, y, w, h); hx.fillStyle = col; hx.fillRect(x, y, w * clamp(f, 0, 1), h); }
function drawHud(dt) {
  const W = innerWidth, H = innerHeight, D = Math.min(devicePixelRatio, 2); if (hud.width !== Math.round(W * D) || hud.height !== Math.round(H * D)) { hud.width = Math.round(W * D); hud.height = Math.round(H * D); } hx.setTransform(D, 0, 0, D, 0, 0); hx.clearRect(0, 0, W, H); if (!g || state === 'title' || state === 'camp') return;
  const p = g.player, up = S.up(p), cx = W / 2, cy = H / 2;
  // Enemy health, above anything hit or aimed at lately
  for (const u of g.units) { if (u.side === 1 && S.up(u) && (time - (u.seen ?? -9) < 3 || aimAt?.unit === u || u.boss && u.alert)) { const q = view.project(u.x, u.y + u.h + .35, u.z); if (!q.back) { const w = u.boss ? 90 : 44; bar(q.x - w / 2, q.y, w, 5, u.hp / u.maxHp, u.stun > 0 ? GOLD : RED); if (u.supp > .6 && u.gun) text('Pinned', q.x, q.y - 5, 12, GOLD, 'center', BODYF, '700'); } } }
  // Squadmates
  for (const m of S.mates(g)) { const q = view.project(m.x, m.y + (S.up(m) ? m.h + .35 : 1), m.z), far = dist(m, p); if (q.back) continue; if (!S.up(m)) { text('Rebuild ' + m.name, q.x, q.y, 15, RED, 'center', BODYF, '700'); } else if (far > 3.5) { const sel = g.pick === 'all' || g.pick === m.type; hx.globalAlpha = sel ? .95 : .5; text(m.name, q.x, q.y, 13, OLIVE, 'center', BODYF, '700'); hx.globalAlpha = 1; } }
  // Objective
  const o = S.objectiveSpot(g), O = LEVELS[level].objectives[g.obj]; if (o && up) { const q = view.project(o.x, (o.y || 0) + 3, o.z), m = 46; let x = q.x, y = q.y; if (q.back) { x = W - x; y = H; } const off = q.back || x < m || x > W - m || y < m || y > H - 120; if (q.back) { x = x < cx ? m : W - m; y = clamp(y, H * .4, H * .6); } x = clamp(x, m, W - m); y = clamp(y, m + 40, H - 130); hx.save(); hx.translate(x, y); hx.rotate(Math.PI / 4); hx.fillStyle = 'rgba(20,18,10,.8)'; hx.fillRect(-9, -9, 18, 18); hx.fillStyle = GOLD; hx.fillRect(-6, -6, 12, 12); hx.restore(); text(Math.round(dist(o, p) * 5.5) + ' cm', x, y + 27, 13, off ? GOLD : CREAM, 'center', BODYF, '700'); }
  if (O) { text(O.text, 24, 40, 23); let sub = ''; if (O.k === 'use') sub = `${g.points.filter(q => q.done).length} of ${g.points.length}`; if (O.k === 'clear') sub = `${g.units.filter(u => u.side === 1 && S.up(u) && O.groups.includes(u.group)).length} left`; if (O.k === 'hold') { bar(26, 54, 180, 8, g.useT / O.time, GOLD); const inside = [p, ...S.mates(g)].some(u => S.up(u) && dist(u, O) < O.r); if (!inside) sub = 'Get back to the cat flap'; } if (sub) text(sub, 24, O.k === 'hold' ? 84 : 62, 15, OLIVE, 'left', BODYF, '700'); }
  // Boss
  const b = g.units.find(u => u.boss && u.alert && S.up(u)); if (b) { text(b.name, cx, 40, 24, CREAM, 'center'); bar(cx - 170, 52, 340, 10, b.hp / b.maxHp, RED); }
  // Squad cards
  let y = H - 24 - 3 * 42; for (const [i, t] of S.SQUAD.entries()) { const m = g.units.find(u => u.type === t); if (!m) continue; const sel = g.pick === 'all' || g.pick === t, Y = y + i * 42; hx.fillStyle = sel ? 'rgba(77,95,47,.88)' : 'rgba(30,28,18,.66)'; hx.fillRect(24, Y, 208, 36); text(m.name, 33, Y + 24, 18, S.up(m) ? CREAM : RED); if (S.up(m)) { hx.fillStyle = 'rgba(20,18,10,.7)'; hx.fillRect(84, Y + 9, 62, 7); hx.fillStyle = m.hp < m.maxHp * .35 ? RED : OLIVE; hx.fillRect(84, Y + 9, 62 * m.hp / m.maxHp, 7); hx.fillStyle = 'rgba(20,18,10,.7)'; hx.fillRect(84, Y + 21, 62, 5); hx.fillStyle = GOLD; hx.fillRect(84, Y + 21, 62 * m.ammo / m.maxAmmo, 5); text(m.ammo ? { follow: 'With you', move: 'Holding', fire: 'Firing', charge: 'Charging' }[m.order.k] : 'No shots', 155, Y + 23, 13, m.ammo ? CREAM : GOLD, 'left', BODYF, '600'); } else text('In pieces', 84, Y + 23, 14, RED, 'left', BODYF, '700'); }
  // Brick
  const G = S.GUNS[p.gun], low = p.hp < p.maxHp * .35; text('Brick', W - 252, H - 64, 20); bar(W - 200, H - 78, 176, 14, p.hp / p.maxHp, low ? RED : OLIVE); bar(W - 200, H - 58, 176, 4, p.stam, CREAM); text(`${p.ammo}`, W - 24, H - 24, 30, p.ammo ? CREAM : RED, 'right'); text(G.name, W - 66 - (p.ammo > 9 ? 6 : 0), H - 35, 14, CREAM, 'right', BODYF, '600'); text(`${S.BLADES[p.blade].name}   Fizz ${p.bombs}`, W - 66 - (p.ammo > 9 ? 6 : 0), H - 19, 13, OLIVE, 'right', BODYF, '600');
  // Crosshair
  if (up) { hitT -= dt; critT -= dt; killT -= dt; const hot = aimAt?.unit; hx.lineWidth = 2; if (look.aim) { const s = 7 + Math.max(0, p.cd) * 12 + (p.mv > 1 && !p.cover ? 6 : 0); for (const pass of [['rgba(20,18,10,.8)', 5], [p.ammo ? hot ? RED : CREAM : '#8d8671', 2]]) { hx.strokeStyle = pass[0]; hx.lineWidth = pass[1]; hx.beginPath(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { hx.moveTo(cx + a * s, cy + c * s); hx.lineTo(cx + a * (s + 8), cy + c * (s + 8)); } hx.stroke(); } } hx.fillStyle = 'rgba(20,18,10,.8)'; hx.beginPath(); hx.arc(cx, cy, 4, 0, 7); hx.fill(); hx.fillStyle = hot || aimAt?.near ? RED : CREAM; hx.beginPath(); hx.arc(cx, cy, 2.2, 0, 7); hx.fill(); if (hitT > 0 || killT > 0) { const s = killT > 0 ? 15 : 10; hx.strokeStyle = killT > 0 ? RED : critT > 0 ? GOLD : CREAM; hx.lineWidth = 3; hx.beginPath(); for (const [a, c] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { hx.moveTo(cx + a * 6, cy + c * 6); hx.lineTo(cx + a * s, cy + c * s); } hx.stroke(); } }
  const u = S.useTarget(g); if (u) { text(`${u.k === 'take' ? 'E' : 'Hold E'}: ${u.text}`, cx, cy + 74, 18, CREAM, 'center', BODYF, '700'); if (u.f) bar(cx - 60, cy + 86, 120, 7, u.f, GOLD); } else if (up && !p.cover && S.coverAt(g, p, 1.3) && (p.hurtT < 2.5 || p.supp > .25)) text('C: take cover', cx, cy + 74, 15, OLIVE, 'center', BODYF, '700'); if (keys.Digit1 && plan) text('Let go to send them', cx, cy + 98, 15, GOLD, 'center', BODYF, '700');
  // Where hits came from
  hurtDirs = hurtDirs.filter(h => (h.t -= dt * 1.1) > 0); for (const h of hurtDirs) { const a = S.angDiff(look.yaw, Math.atan2(h.x - p.x, h.z - p.z)); hx.globalAlpha = Math.min(1, h.t * 1.5); hx.strokeStyle = RED; hx.lineWidth = 7; hx.beginPath(); hx.arc(cx, cy, 96, a - Math.PI / 2 - .3, a - Math.PI / 2 + .3); hx.stroke(); hx.globalAlpha = 1; }
  if (low && up || !up) { const v = hx.createRadialGradient(cx, cy, H * .35, cx, cy, H * .85); v.addColorStop(0, 'rgba(150,30,15,0)'); v.addColorStop(1, `rgba(150,30,15,${up ? .45 : .75})`); hx.fillStyle = v; hx.fillRect(0, 0, W, H); }
  if (!up && p.fix > 0) bar(cx - 90, cy + 60, 180, 9, p.fix, OLIVE);
  marks = marks.filter(m => (m.t -= dt) > 0); for (const m of marks) { const q = m.u ? view.project(m.u.x, m.u.y + m.u.h + .7, m.u.z) : view.project(m.x, .5, m.z); if (!q.back) text(m.u ? '!' : { move: 'Go', fire: 'Fire', charge: 'Charge' }[m.order] || '', q.x, q.y, m.u ? 30 : 18, m.u ? RED : GOLD, 'center'); }
  pops = pops.filter(m => (m.t -= dt) > 0); for (const m of pops) { const q = view.project(m.x, m.y + (1 - m.t) * .8, m.z); hx.globalAlpha = Math.min(1, m.t * 3); if (!q.back && m.text) text(m.text, q.x, q.y, 17, GOLD, 'center'); hx.globalAlpha = 1; }
  lines = lines.filter(l => (l.t -= dt) > 0); lines.forEach((l, i) => { const Y = H - 46 - (lines.length - 1 - i) * 26, foe = !S.SQUAD.some(t => S.TYPES[t].name === l.who); hx.globalAlpha = Math.min(1, l.t * 2); hx.font = `700 16px ${BODYF}`; const a = hx.measureText(l.who + '  ').width; hx.font = `500 16px ${BODYF}`; const t = a + hx.measureText(l.line).width, X = clamp(cx - t / 2, 250, Math.max(250, W - 270 - t)); text(l.who, X, Y, 16, foe ? RED : OLIVE, 'left', BODYF, '700'); text(l.line, X + a, Y, 16, CREAM, 'left', BODYF, '500'); hx.globalAlpha = 1; });
  if (banner) { banner.t -= dt; hx.globalAlpha = clamp(banner.t * 1.5, 0, 1); text(banner.text, cx, banner.small ? H * .3 : H * .24, banner.small ? 24 : 40, CREAM, 'center'); hx.globalAlpha = 1; if (banner.t <= 0) banner = null; }
}

// ---- Loop ----
let last = performance.now();
function tick(dt) {
  time += dt;
  if (g && state === 'play') {
    play.time = (play.time || 0) + dt; const p = g.player, I = kb.auto ? kb.auto(g) : input(); if (kb.auto) { look.yaw += S.angDiff(I.yaw, look.yaw) * Math.min(1, dt * 6); if (I.aim || Math.random() < 0) look.pitch = -.05; }
    look.aim = I.aim && S.up(p) && !p.act; look.run = I.sprint && p.mv > 6; S.step(g, dt, I); plan = keys.Digit1 && aimAt ? S.planMove(g, aimAt.x, aimAt.z, aimAt.y) : null; events(); view.sync(g, dt, look, plan); aimAt = view.aim(g);
    if (p.mv > 1 && p.grounded && (stepT -= dt * p.mv) < 0) { stepT = 2.1; A.play('step'); } const v = g.hazards.find(h => h.k === 'vacuum'); A.hum(v ? dist(v.s, p) : null); if (g.over && (endT -= dt) <= 0) finish(g.over.win);
  }
  if (view.mode === 'stage') view.drawStage(dt, time, innerWidth < 900); else if (view.scene) view.render(); drawHud(state === 'play' ? dt : 0);
}
function frame(now) { const dt = Math.min(.04, Math.max(.001, (now - last) / 1000)); last = now; tick(dt); requestAnimationFrame(frame); }
const kb = { get g() { return g; }, view, look, S, tick, play: (n, from = 0) => { save.step = n; play(from); state = 'play'; ui.innerHTML = ''; }, auto: null, get state() { return state; }, set state(s) { state = s; } }; if (DEBUG) window.kb = kb;
title(); requestAnimationFrame(frame);
