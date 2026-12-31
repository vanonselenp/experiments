// Input, screens and the loop. Rules live in sim.mjs, words in story.mjs.
import * as S from './sim.mjs';
import { View } from './view.mjs';
import { ITEMS, CLUES, NAN, ENDINGS, rank } from './story.mjs';
import * as A from './sound.mjs';
import { M, clamp } from './world.mjs';
const $ = id => document.getElementById(id), KEY = 'put-it-back:save', cv = $('stage');
const store = { get() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.v === 1 ? s : null; } catch { return null; } }, set(s) { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* private mode */ } } };
let view, g, mode = 'title', track = 'bell', cards = [], after = null, last = 0, acc = 0, act = false, tossAt = null, toastT = 0, muted = false, ending = null; const keys = new Set(), says = new Map(), hints = new Set();
try { view = new View(cv); } catch { $('title').querySelector('p').textContent = 'This game needs WebGL 2, and this browser would not start it. Try a current version of Safari, Chrome or Firefox.'; $('begin').hidden = true; throw new Error('WebGL unavailable'); }
const fresh = save => { g = S.newGame(save); view.dawn = 0; view.black = 0; view.load(g); for (const s of says.values()) s.el.remove(); says.clear(); ending = null; };
fresh(); if (store.get()) { $('resume').hidden = false; $('begin').textContent = 'New night'; $('begin').classList.add('alt'); $('resume').classList.remove('alt'); }

// ---- Screens ----
const save = () => store.set(S.saveOf(g));
function toast(text, t = 3.6) { $('toast').textContent = text; $('toast').hidden = false; toastT = t; }
const hint = (id, text) => { if (!hints.has(id)) { hints.add(id); toast(text, 5.5); } };
function show(list, then) { cards = [...list]; after = then; mode = 'card'; nextCard(); }
function nextCard() { const c = cards.shift(); if (!c) { $('card').hidden = true; mode = 'play'; after?.(); return; } $('card').hidden = false; $('card').querySelector('h2').textContent = c[0]; $('card').querySelector('p').textContent = c[1]; $('card').querySelector('button').textContent = c[2] || (cards.length ? 'Next' : 'Right'); A.play('talk'); }
$('card').addEventListener('click', nextCard);
function begin(saved) { A.start(); fresh(saved); $('title').hidden = true; $('hud').hidden = false; track = Object.keys(ITEMS).find(k => !g.placed[k]) || 'nan'; if (saved) { mode = 'play'; toast('Back on Nan\'s roof. The night is still young.'); } else show(NAN.intro, () => hint('move', matchMedia('(pointer:fine)').matches ? 'WASD to run, hold Shift to creep. E acts, Q turns the view, click to throw an acorn.' : 'Drag to move. A short drag creeps, a long drag runs and leaps.')); }
$('begin').onclick = () => { store.set(null); begin(null); }; $('resume').onclick = () => begin(store.get());
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function openList() {
  if (mode === 'list') { closeList(); return; } if (mode !== 'play') return; mode = 'list'; const box = $('list').firstElementChild; box.replaceChildren(el('h2', '', "Nan's list"));
  for (const [k, it] of Object.entries(ITEMS)) { const b = el('button', 'thing' + (g.placed[k] ? ' done' : track === k ? ' on' : '')); b.append(el('b', '', it.name)); if (g.placed[k]) b.append(el('span', '', `Left at ${it.spots[g.placed[k]].where}.`)); else { b.append(el('span', '', it.nan)); const o = S.secondHome(g, k); if (o) b.append(el('em', '', `Or: ${o.where}.`)); b.onclick = () => { track = k; closeList(); }; } box.append(b); }
  const known = [...g.clues]; for (const id of known) { const d = el('details'); d.append(el('summary', '', CLUES[id].title), el('p', '', CLUES[id].text)); box.append(d); } if (!known.length) box.append(el('span', '', 'What you overhear and read will be noted here.'));
  const r = el('div', 'row'), c = el('button', '', 'Back to it'), m = el('button', 'quiet', muted ? 'Sound on' : 'Sound off'); c.onclick = closeList; m.onclick = () => { muted = !muted; A.setMuted(muted); m.textContent = muted ? 'Sound on' : 'Sound off'; }; r.append(c, m); box.append(r); $('list').hidden = false; $('list').scrollTop = 0; c.focus({ preventScroll: true });
}
function closeList() { $('list').hidden = true; mode = 'play'; } $('list').addEventListener('click', e => { if (e.target === $('list')) closeList(); });
$('open').onclick = openList; $('turn').onclick = () => view.turn(); $('act').onclick = () => { act = true; };

// The next morning, people are where the night's choices put them.
function stage() {
  g.staged = true; g.fade = 0; const put = (id, x, z, y, a) => Object.assign(g.npcs.find(n => n.id === id), { x, z, y, a, moving: 0, state: 'still', sus: 0 }), pl = g.placed; Object.assign(g.p, { x: 5.9, y: 2.8, z: 25.9, a: -2.2, state: 'ground', speed: 0 });
  if (pl.letters === 'pell') put('pell', 6.8, 30.3, 0, Math.PI); else put('pell', 29.6, 8.6, 6.5, 0);
  if (pl.book === 'ida') { put('ida', 32.6, 17.3, 4.5, -Math.PI / 2); put('oswin', 31.2, 17.3, 4.5, Math.PI / 2); } else { put('oswin', 4, 19.9, 2, .6); put('ida', 29.4, 21.6, 2, -.6); }
  put('bram', 32.3, 28.6, 0, pl.bell === 'hut' ? 2.4 : 0); put('dot', 18, 21.4, 2, .5); put('hobb', 19.2, 22.2, 2, -1); put('tully', 17.4, 22.6, 2, 1.6); put('lisle', 30.6, 9.8, 4, 0);
}
function finish() {
  mode = 'end'; store.set(null); $('hud').hidden = true; const scenes = Object.keys(ITEMS).map(k => ({ at: ITEMS[k].spots[g.placed[k]], text: ENDINGS[k][g.placed[k]], bell: k === 'bell' })); let i = -1; stage(); const box = $('end').firstElementChild;
  const next = () => {
    i++; $('end').hidden = false; if (i < scenes.length) { const s = scenes[i]; ending = s.text === ENDINGS.letters.pell ? { x: 6.8, y: .4, z: 29.8 } : { x: s.at.x, y: s.at.y + .2, z: s.at.z }; if (s.bell) A.play('bell'); const b = el('button', 'go', i ? 'And then' : 'Go on'); b.onclick = next; box.replaceChildren(el('h2', '', s.text[0]), el('p', '', s.text[1]), b); return; }
    ending = { x: 6, y: 3, z: 26.4 }; const d = el('dl'), t = Math.round(g.clock), row = (a, b) => d.append(el('dt', '', a), el('dd', '', b)); row('Time out', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); row('Spotted', g.spotted); row('Walked home by the ear', g.caught); row('Truths uncovered', `${g.clues.size} of ${Object.keys(CLUES).length}`); row('Cats petted', `${g.cats.size} of ${g.w.cats.length}`);
    const b = el('button', 'go', 'Another night'); b.onclick = () => { $('end').hidden = true; begin(null); }; box.replaceChildren(el('h2', '', rank(g)), el('p', '', '"All back where it belongs?" says Nan. "More or less," you say. "Good," says Nan. "I never could manage the more."'), d, b);
  }; next();
}

// ---- What the town tells us ----
function hear(e) {
  view.event(e); const far = e.x != null ? Math.hypot(e.x - g.p.x, e.z - g.p.z) : 0;
  if (e.k === 'step') A.play(e.creep ? 'creep' : e.mat === M.GRASS || e.mat === M.CLOTH ? 'grass' : e.mat === M.TILE ? 'tile' : e.mat === M.PLANK ? 'plank' : 'step');
  else if (e.k === 'say') { const n = e.who === 'goose' ? g.goose : g.npcs.find(n => n.id === e.who); if (Math.hypot(n.x - g.p.x, n.z - g.p.z) > 11) return; let s = says.get(e.who); if (!s) { s = { el: el('div', 'say') }; $('says').append(s.el); says.set(e.who, s); } s.el.textContent = e.text; s.t = e.t; s.n = n; A.play('talk'); }
  else if (e.k === 'clue') { const c = CLUES[e.id], read = ['order', 'log', 'attempts', 'unsent', 'diary', 'rota'].includes(e.id); A.play('clue'); save(); const o = c.item && !g.placed[c.item] && S.secondHome(g, c.item), more = o ? `${ITEMS[c.item].name} could go to ${o.where} instead.` : ''; if (read) show([[c.title, c.text], ...(more ? [["On Nan's list", more]] : [])]); else toast(more ? `${c.title}. ${more}` : c.title, 6); }
  else if (e.k === 'placed') { A.play('placed'); save(); track = Object.keys(ITEMS).find(k => !g.placed[k]) || 'nan'; const left = Object.keys(ITEMS).filter(k => !g.placed[k]).length; show([[ITEMS[e.item].name, e.text], ['Your satchel', left ? `${left === 1 ? 'One thing' : 'Two things'} left.` : 'Empty. Time to go home and tell Nan.']]); }
  else if (e.k === 'cat') { A.play('cat'); save(); toast(`${e.name} approves of you. ${e.n} of ${e.of} cats.`); }
  else if (e.k === 'keys') { A.play('keys'); save(); toast('You have the sergeant\'s keys. Every lock in Quillby is a formality.', 5); }
  else if (e.k === 'toast') toast(e.text); else if (e.k === 'home') { save(); show([['The watch', e.text]]); } else if (e.k === 'over') finish();
  else if (e.k === 'land') A.play(e.soft ? 'soft' : e.fall > .6 ? 'land' : 'creep'); else if (e.k === 'lamp') { if (far < 14) A.play(e.on ? 'relight' : 'douse'); } else if (e.k === 'door') { if (far < 9) A.play('door'); } else if (e.k === 'picking') A.play(g.keys ? 'keys' : 'pick'); else if (e.k === 'plink' || e.k === 'honk' || e.k === 'flap') A.play(e.k); else if (e.k === 'leap' || e.k === 'mantle') A.play('leap'); else if (e.k === 'acorns') { A.play('plink'); toast('Pockets full of acorns.'); }
  else A.play(e.k);
  if (e.k === 'spotted') hint('run', 'Break their line of sight, climb out of reach, or hide once nobody is looking.'); if (e.k === 'huh') hint('huh', 'Somebody is curious. Leave the spot they heard and stay in the dark.'); if (e.k === 'grip') hint('climb', 'Pull away to climb down. Creep off a ledge above ivy to take hold again.');
}

// ---- Stick, taps and keys ----
let finger = null; const REACH = 56;
cv.addEventListener('pointerdown', e => { e.preventDefault(); A.start(); if (mode !== 'play' || finger) return; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } finger = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, t: performance.now(), drag: false }; });
cv.addEventListener('pointermove', e => { if (!finger || finger.id !== e.pointerId) return; e.preventDefault(); finger.cx = e.clientX; finger.cy = e.clientY; const d = Math.hypot(e.clientX - finger.x, e.clientY - finger.y); if (d > 9) finger.drag = true; if (d > REACH * 1.35) { const k = (d - REACH * 1.35) / d; finger.x += (e.clientX - finger.x) * k; finger.y += (e.clientY - finger.y) * k; } });
const lift = e => { if (!finger || finger.id !== e.pointerId) return; if (e.type === 'pointerup' && !finger.drag && performance.now() - finger.t < 350 && mode === 'play') tossAt = view.pick(e.clientX, e.clientY); finger = null; };
cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
for (const n of ['touchstart', 'touchmove', 'touchend']) cv.addEventListener(n, e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = e.code; if (k === 'Tab' && (mode === 'play' || mode === 'list')) { e.preventDefault(); openList(); return; } if (mode === 'card' && (k === 'KeyE' || k === 'Space' || k === 'Enter')) { e.preventDefault(); nextCard(); return; } if (k === 'Escape' && mode === 'list') closeList(); if (mode !== 'play') return; if (k === 'KeyE' || k === 'Space') { e.preventDefault(); act = true; } if (k === 'KeyQ') view.turn(); keys.add(k); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); finger = null; });
function stick() { let x = 0, y = 0; if (finger?.drag) { x = (finger.cx - finger.x) / REACH; y = (finger.cy - finger.y) / REACH; } else { const h = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0; x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft'); y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp'); const l = Math.hypot(x, y); if (l) { const m = keys.has('ShiftLeft') || keys.has('ShiftRight') ? .55 : 1; x = x / l * m; y = y / l * m; } } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y, l: Math.min(1, l) }; }

// ---- The overlay ----
const moods = new Map(), put = (e, x, y) => { e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; };
function overlay(dt, s) {
  const p = g.p, W = innerWidth, H = innerHeight, lit = p.state === 'hide' ? 0 : p.lit; $('shade').setAttribute('cx', 22 - clamp(lit * 1.5, 0, 1) * 30); const L = p.state === 'hide' ? 'Hiding' : lit < .17 ? 'Hidden' : lit < .45 ? 'Dim' : 'In the light'; if ($('lit').textContent !== L) $('lit').textContent = L; const nuts = `${p.acorns} acorn${p.acorns === 1 ? '' : 's'}`; if ($('nuts').textContent !== nuts) $('nuts').textContent = nuts;
  const f = finger?.drag && mode === 'play'; $('stick').hidden = !f; if (f) { $('stick').style.left = finger.x + 'px'; $('stick').style.top = finger.y + 'px'; $('knob').style.transform = `translate(${s.x * 40}px,${s.y * 40}px)`; $('knob').className = s.l >= S.CREEP_AT ? 'run' : ''; }
  const q = mode === 'play' && !g.fade ? g.prompt : null, picking = p.state === 'pick'; $('act').hidden = !q && !picking; if (q || picking) { const t = picking ? 'Picking' : q.label; const sp = $('act').firstElementChild; if (sp.textContent !== t) sp.textContent = t; } $('bar').style.width = picking ? p.pick.t * 100 + '%' : 0;
  if (toastT > 0 && mode === 'play') { toastT -= dt; if (toastT <= 0) $('toast').hidden = true; } $('toast').style.visibility = mode === 'play' ? '' : 'hidden';
  const boxes = [];
  for (const [k, b] of says) { b.t -= dt; if (b.t <= 0) { b.el.remove(); says.delete(k); continue; } const v = view.project(b.n.x, b.n.y + 1.6, b.n.z), away = v.x < -30 || v.x > W + 30 || v.y < 40 || v.y > H + 40; b.el.style.visibility = away || mode !== 'play' ? 'hidden' : ''; if (!away) boxes.push({ e: b.el, x: v.x, y: v.y - 12, w: b.el.offsetWidth, h: b.el.offsetHeight }); }
  boxes.sort((a, b) => b.y - a.y); boxes.forEach((b, i) => { b.x = clamp(b.x - b.w / 2, 8, W - b.w - 8); b.y -= b.h; for (let j = 0; j < i; j++) { const o = boxes[j]; if (b.x < o.x + o.w + 4 && b.x + b.w + 4 > o.x && b.y < o.y + o.h + 5 && b.y + b.h + 5 > o.y) b.y = o.y - b.h - 6; } put(b.e, b.x, Math.max(64, b.y)); });
  for (const n of g.npcs) { let m = moods.get(n.id); const on = n.d.route && n.sus > .04 && !g.fade && Math.hypot(n.x - p.x, n.z - p.z) < 16; if (!on) { if (m) m.hidden = true; continue; } if (!m) { m = el('div', 'mood'); $('says').append(m); moods.set(n.id, m); } m.hidden = false; const hot = n.state === 'chase' || n.state === 'yelp', c = hot ? '#e2574c' : '#f2c14b'; m.textContent = hot ? '!' : '?'; m.style.background = `linear-gradient(0deg,${c} ${n.sus * 100}%,#f3e6c8 ${n.sus * 100}%)`; const v = view.project(n.x, n.y + 1.75, n.z); put(m, clamp(v.x, 20, W - 20), clamp(v.y, 80, H - 30)); }
  let at = null, name = ''; if (track === 'nan' || S.allPlaced(g)) { at = { x: 4.9, y: 2.8, z: 25.3 }; name = 'Nan'; } else { const list = [Object.values(ITEMS[track].spots).find(s => !s.needs), S.secondHome(g, track)].filter(Boolean); at = list.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; name = ITEMS[track].name.replace('The ', ''); name = name[0].toUpperCase() + name.slice(1); }
  const v = view.project(at.x, at.y + 1.6, at.z), off = v.x < 20 || v.x > W - 20 || v.y < 80 || v.y > H - 40, w = $('way'); w.hidden = !off || mode !== 'play' || p.state === 'air' && w.hidden; if (off) { const a = Math.atan2(v.y - H * .5, v.x - W / 2), bw = w.offsetWidth || 120, X = W / 2 - 24, Y = H / 2 - 128, k = Math.min(X / Math.max(.001, Math.abs(Math.cos(a))), Y / Math.max(.001, Math.abs(Math.sin(a)))); const x = W / 2 + Math.cos(a) * k, y = H / 2 + Math.sin(a) * k; w.firstElementChild.style.transform = `rotate(${a}rad)`; w.lastElementChild.textContent = name; put(w, clamp(x - bw / 2, 12, W - bw - 12), y - 9); }
}

// ---- The loop ----
let titleT = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000 || 0, .05); last = now; let s = { x: 0, y: 0, l: 0 };
  if (mode === 'play' && !document.hidden) {
    s = stick(); const d = view.dir(s.x, s.y); acc += dt; while (acc >= 1 / 60 && mode === 'play') { acc -= 1 / 60; S.step(g, 1 / 60, { ...d, act, toss: tossAt }); act = false; tossAt = null; const ev = g.events.splice(0); for (const e of ev) hear(e); }
    if (!hints.has('lamp') && g.p.y < 2.2 && g.p.lit > .3) hint('lamp', 'You are in the light. Tap a lamp to knock it out with an acorn, or tap the ground to draw the watch.'); if (g.p.edge > .1 && g.p.creep) hint('edge', 'Creeping stops at edges. Run to leap, or to drop.');
  } else act = false;
  let focus = null; if (mode === 'title') { titleT += dt; focus = { x: 18.5 + Math.sin(titleT * .09) * 4, y: 4.2, z: 15 + Math.cos(titleT * .07) * 5 }; } if (mode === 'end') { view.dawn = Math.min(1, view.dawn + dt * .5); focus = ending; } if (mode === 'title') g.t += dt;
  view.draw(dt, focus); if (!$('hud').hidden) overlay(dt, s); const heat = Math.max(0, ...g.npcs.map(n => n.kind === 'guard' ? n.state === 'chase' ? 1 : n.state === 'patrol' ? 0 : .5 : 0)); if (mode !== 'title') A.music(mode === 'play' ? heat : 0); requestAnimationFrame(frame);
}
if (/[?&]debug\b/.test(location.search)) window.__pib = { get g() { return g; }, view, S, get mode() { return mode; } };
requestAnimationFrame(frame);
