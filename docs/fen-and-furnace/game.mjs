import * as S from './sim.mjs';
import { createView } from './view.mjs';
const $ = q => document.querySelector(q), view = createView($('#c'), $('#labels')), KEY = 'fen-and-furnace:best';
let g = S.newGame({ seed: 7 }), me = 0, map = 0, army = 0, foeArmy = 1, sel = null, cap = null, mode = 'move', wide = false, plan = null, busy = true, run = 0, ask = null, capMode = null;
view.load(g, 0);
const mine = r => r.side === me, wait = ms => new Promise(r => setTimeout(r, ms));
const best = { get() { try { return +localStorage.getItem(KEY) || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } } };
async function settle(id) { await wait(60); while (id === run && !view.settled()) await wait(40); return id === run; }
let toastT; function toast(text, ms = 2200) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
const nameOf = id => S.typ(S.byId(g, id)).name;
const group = () => sel && wide ? S.brigade(g, sel) : [sel];

const armyButtons = on => S.ARMIES.map((a, i) => `<button data-i="${i}" aria-pressed="${i === on}">${a.name}</button>`).join('');
const about = i => { const a = S.ARMIES[i], n = {}; a.line.forEach(t => n[t] = (n[t] || 0) + 1); return `${a.trait}. ${Object.entries(n).map(([t, k]) => `${k} ${S.TYPES[t].name}`).join(', ')}.`; };
function menu(result) {
  run++; ask = null; busy = true; $('#hud').hidden = true; $('#menu').hidden = false;
  $('#page').innerHTML = `${result || `<h1>Fen <em>&amp;</em> Furnace</h1><p>Six peoples, one moor and a long list of grudges. Your captains shout the orders. Whether anyone hears them is another matter.</p>`}
  <h2>Your army</h2><div class="opts two" id="army">${armyButtons(army)}</div><p class="about" id="aboutarmy">${about(army)}</p>
  <h2>Enemy army</h2><div class="opts two" id="foe">${armyButtons(foeArmy)}</div><p class="about" id="aboutfoe">${about(foeArmy)}</p>
  <h2>Battlefield</h2><div class="opts" id="maps">${S.MAPS.map((a, i) => `<button data-i="${i}" aria-pressed="${i === map}">${a.name}<small>${a.note}</small></button>`).join('')}</div>
  <button class="go" id="start">Start battle</button>
  <details><summary>How to play</summary><ol><li>Tap a regiment, then tap ground to march or an enemy to charge. Give order shows the chance it is obeyed.</li><li>Each further order to the same regiment is less likely to work. A failed order silences that captain until next turn, so give the vital ones first.</li><li>Enemies within ${S.FREE} paces can be charged once without an order.</li><li>Then you shoot, then charges are fought. Hit flanks and rears: most of the victim cannot fight back.</li><li>Win a bout and you may press for extra dice, or hold and stay in line. Friends close behind add to your result.</li><li>Destroy four of the eight enemy regiments, or lead on points after turn ${S.TURNS}.</li></ol><p>Hills and copses protect defenders. Riders and engines cannot enter copses. Drag to pan; use the buttons, wheel or right-drag for the camera.</p></details>
  <p>${best.get() ? `Best score ${best.get()}. ` : ''}<a href="../">All experiments</a></p>`;
  for (const [id, set] of [['#army', i => $('#aboutarmy').textContent = about(army = i)], ['#foe', i => $('#aboutfoe').textContent = about(foeArmy = i)], ['#maps', i => map = i]]) $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; set(+b.dataset.i); $(id).querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b)); };
  $('#start').onclick = start; $('#menu').scrollTop = 0;
}
async function start() {
  const id = ++run; g = S.newGame({ seed: crypto.getRandomValues(new Uint32Array(1))[0], map, armies: [army, foeArmy] }); view.load(g, me);
  sel = cap = plan = capMode = null; wide = false; mode = 'move'; $('#menu').hidden = true; $('#hud').hidden = false;
  if (g.active !== me) await foeTurn(id); else { busy = false; ui(); toast('Your orders. Tap a regiment.'); }
}
function clearPlan() { plan = null; for (const k of ['plan', 'plan1', 'plan2', 'plan3', 'path']) view.mark(k); }
function pick(r) { sel = r; clearPlan(); mode = 'move'; capMode = null; cap = null; ui(); }

function setPlan(p) {
  clearPlan(); if (!sel) return;
  const foe = S.alive(g, 1 - me).find(r => Math.abs(p.x - r.x) < 6 && S.dist(p, r) < 6 && S.overlap({ ...p, a: r.a }, .6, r, S.halfW(r) + .6));
  if (foe && mode !== 'face') {
    const q = S.planCharge(g, sel, foe); if (!q.ok) return toast(q.why), ui();
    plan = { act: { kind: 'charge', target: foe.id }, at: q, free: S.canFree(g, sel, foe), text: `Charge ${S.typ(foe).name}, ${q.face}` }; view.mark('plan', view.box(q, S.halfW(sel)), 0xff7a4d);
  } else if (mode === 'face') {
    const q = S.planFace(g, sel, p.x, p.z); if (!q.ok) return toast(q.why), ui();
    plan = { act: { kind: 'face', ...p }, at: q, text: 'Turn to face' }; view.mark('plan', view.box(q, S.halfW(sel)), 0xffc247);
  } else {
    const gr = group(), q = S.planMove(g, sel, p.x, p.z, { keep: gr.length > 1, group: gr }); if (!q.ok) return toast(q.why), ui();
    plan = { act: { kind: 'move', ...p }, at: q, text: gr.length > 1 ? `March ${gr.length} regiments` : 'March' };
    gr.forEach((m, i) => view.mark(i ? 'plan' + i : 'plan', view.box({ x: m.x + q.dx, z: m.z + q.dz, a: gr.length > 1 ? m.a : q.a }, S.halfW(m)), 0xffc247));
  }
  view.mark('path', [0, .25, .5, .75, 1].map(k => [sel.x + (plan.at.x - sel.x) * k, sel.z + (plan.at.z - sel.z) * k]), 0xfff3c4); ui();
}
const who = () => cap && !cap.silent ? cap : sel && S.bestCaptain(g, sel);
async function give() {
  if (!plan || busy) return; const id = run, c = who(), gr = plan.act.kind === 'move' ? group() : [sel], ev = S.order(g, c, sel, plan.act, gr);
  if (!ev.ok) { toast(ev.why); return; }
  clearPlan(); busy = true; ui(); say(ev); await showOrder(ev, id); if (id !== run) return; busy = false;
  if (sel && (sel.hp <= 0 || sel.target !== null)) sel = null; if (S.checkEnd(g)) return finish(); ui();
  if (!g.captains.some(k => k.side === me && !k.silent)) toast('Both captains are silent. Near charges are still free.', 3500);
}
function say(ev) {
  const n = nameOf(ev.reg), c = ev.cap === undefined ? '' : g.captains.find(k => k.id === ev.cap).name;
  if (!ev.success) toast(`${n} never got the word (${ev.roll} against ${ev.chance}). ${c} is silent.`, 3200);
  else if (ev.kind === 'charge') toast(`${n} charge ${nameOf(ev.target)}${ev.face === 'front' ? '' : ` in the ${ev.face}`}!`);
}
async function showOrder(ev, id) {
  if (ev.reaction) view.volley(ev.reaction.from, ev.reaction.to, ev.reaction.wounds, false);
  if (!await settle(id)) return; view.sync(); if (ev.kind === 'charge' && ev.success) { view.clash([ev.reg, ev.target]); await wait(250); }
}
async function showShot(ev, id) {
  const r = S.byId(g, ev.from); view.volley(ev.from, ev.to, ev.wounds, S.typ(r).arc);
  if (!await settle(id)) return; view.sync(); toast(`${S.typ(r).name}: ${ev.wounds} wound${ev.wounds === 1 ? '' : 's'} on ${nameOf(ev.to)}${ev.dead ? ', destroyed' : ev.shoved ? ', driven back' : ''}`); await wait(500);
}
const shooters = () => S.alive(g, me).filter(r => S.targets(g, r).length);
async function endOrders() {
  if (busy) return; sel = null; clearPlan(); S.toVolley(g);
  if (!shooters().length) return melee(run); ui(); toast('Shooting. Tap a marked regiment, then a target.');
}
async function fire(r, t) { const id = run; busy = true; ui(); const ev = S.shoot(g, r, t); if (ev) await showShot(ev, id); if (id !== run) return; busy = false; sel = null; if (S.checkEnd(g)) return finish(); if (!shooters().length) return melee(id); ui(); }
async function fireAll() { const id = run; busy = true; ui(); for (const r of shooters()) { const t = S.targets(g, r)[0], ev = t && S.shoot(g, r, t); if (ev) await showShot(ev, id); if (id !== run) return; } if (S.checkEnd(g)) return finish(); melee(id); }

async function melee(id) {
  busy = true; sel = null; S.toMelee(g); ui();
  for (let m; (m = S.nextMelee(g));) {
    const a = S.byId(g, m.ids[0]); view.look(a.x, a.z); await wait(450); if (id !== run) return;
    while (!m.over) {
      const e = S.bout(g, m); view.clash(e.ids); await wait(750); if (id !== run) return; view.sync();
      const sup = e.support[me] ? `, +${e.support[me]} support` : '';
      toast(`Bout ${e.n}. You dealt ${e.wounds[me]}${sup}; they dealt ${e.wounds[1 - me]}${e.support[1 - me] ? `, +${e.support[1 - me]} support` : ''}. ${e.winner === null ? 'Neither side gives way.' : e.winner === me ? 'You win.' : 'They win.'}`, 3600); await wait(1100); if (id !== run) return;
      if (!m.over) {
        const press = m.winner === me ? await choose(m) : S.wantsPress(g, m); if (id !== run) return;
        const d = S.decide(g, m, press); if (m.winner !== me) toast(press ? 'The enemy presses on.' : 'The enemy holds.'); if (!await settle(id)) return; view.sync();
        const bad = d.results.find(r => r.res !== 'back'); if (bad) toast(`${nameOf(bad.id)} ${bad.res === 'fled' ? 'fled the field' : 'were crushed in the retreat'}.`); await wait(350); if (id !== run) return;
      }
    }
    if (S.checkEnd(g)) return finish();
  }
  const mended = S.endTurn(g); view.sync(); if (g.phase === 'over') return finish(); if (mended.length && g.active !== me) toast(`${mended.length} regiment${mended.length > 1 ? 's' : ''} mended.`);
  if (g.active === me) { busy = false; ui(); toast(`Turn ${g.turn}. Your orders.`); } else foeTurn(id);
}
const choose = m => new Promise(res => { ask = { m, res: v => { ask = null; ui(); res(v); } }; ui(); });
async function foeTurn(id) {
  busy = true; sel = null; ui(); toast('The enemy gives orders.'); await wait(800); if (id !== run) return;
  for (const ev of S.aiOrders(g)) {
    if (id !== run) return; if (ev.type === 'ride') { await settle(id); continue; }
    const r = S.byId(g, ev.reg); view.look(r.x * .7, r.z * .7); if (ev.success) say(ev); else toast(`An enemy captain is ignored by the ${nameOf(ev.reg)}.`); await showOrder(ev, id); if (id !== run) return; ui(); await wait(ev.success ? 180 : 900); if (S.checkEnd(g)) return finish();
  }
  if (id !== run) return; S.toVolley(g); ui(); for (const ev of S.aiVolley(g)) { await showShot(ev, id); if (id !== run) return; }
  if (S.checkEnd(g)) return finish(); melee(id);
}
async function finish() {
  const id = run; busy = true; ui(); view.sync(); await wait(1500); if (id !== run) return; const pts = S.finalScore(g, me), foe = S.finalScore(g, 1 - me), win = g.winner === me;
  const record = win && pts > best.get(); if (record) best.set(pts);
  menu(`<h1>${win ? 'The field is yours' : g.winner === -1 ? 'Even at nightfall' : 'Your army breaks'}</h1><p>${g.broken ? (win ? 'Half their army is gone and the rest are running.' : 'Half your regiments are gone.') : `Eight turns passed and ${g.winner === -1 ? 'nobody' : win ? 'you' : 'the enemy'} came out ahead.`}</p><p><b>You ${pts}, enemy ${foe}.</b>${record ? ' A new best.' : ''}</p>`);
}

function ui() {
  const left = s => S.alive(g, s).length;
  $('#state').innerHTML = `<b>Turn ${g.turn} of ${S.TURNS}</b><span>You ${left(me)} left, ${S.points(g, me)} points<br>Enemy ${left(1 - me)} left, ${S.points(g, 1 - me)} points</span>`;
  const orders = !busy && g.phase === 'orders', c = who(), can = new Set(!busy && g.phase === 'volley' ? shooters().map(r => r.id) : []), hit = new Set(sel && g.phase === 'volley' ? S.targets(g, sel).map(r => r.id) : []);
  for (const r of g.regs) { view.tag(r.id, 'can', hit.size ? hit.has(r.id) : can.has(r.id)); view.tag(r.id, 'spent', orders && mine(r) && r.target !== null); }
  $('#caps').hidden = !orders;
  $('#caps').innerHTML = g.captains.filter(k => k.side === me).map(k => `<button data-c="${k.id}" aria-pressed="${capMode === k || (!capMode && c === k && !!sel)}">${k.name}<small>${k.silent ? 'Silent this turn' : k.rode ? 'Ready to order' : 'Ready, can ride'}</small></button>`).join('');
  let info = '', acts = '';
  if (ask) { info = `<b>You won the bout</b><small>Press to follow with extra dice, or hold and end this fight.</small>`; acts = `<button data-a="press" class="go">Press</button><button data-a="hold" class="go">Hold</button>`; }
  else if (busy) info = `<b>${g.active === me ? 'Your turn' : 'Enemy turn'}</b><small>${{ orders: 'Orders', volley: 'Shooting', melee: 'Fighting', over: 'The battle is over' }[g.phase]}</small>`;
  else if (g.phase === 'volley') { info = `<b>${sel ? S.typ(sel).name : 'Shooting'}</b><small>${sel ? 'Tap a marked enemy to shoot.' : 'Tap a marked regiment, or let everyone shoot the nearest enemy.'}</small>`; acts = `<button data-a="all" class="go">Shoot nearest</button><button data-a="skip">Skip</button>`; }
  else if (capMode) { info = `<b>${capMode.name}</b><small>${capMode.rode ? 'Already rode this turn. Pick a regiment to order.' : 'Tap ground to ride there. Being closer makes orders more likely to work.'}</small>`; acts = `<button data-a="cancel">Back</button>`; }
  else if (sel) {
    const t = S.typ(sel), gr = plan?.act.kind === 'move' || !plan ? group() : [sel], odds = c && S.chance(g, c, sel, gr);
    info = `<b>${t.name}</b> ${plan ? plan.text : ''}<small>${sel.target !== null ? 'Committed to a charge.' : `${t.note}. Moves ${t.move}${t.range ? `, shoots ${t.range}` : ''}. Armour ${t.save > 6 ? 'none' : t.save + '+'}. ${sel.hp} of ${S.maxHp(sel)} strength.${mode === 'face' ? ' Tap where to face.' : ''}`}</small>`;
    acts = sel.target !== null ? '' : `<button data-a="give" class="go" ${plan && (plan.free || (c && sel.orders < 4)) ? '' : 'disabled'}>${plan?.free ? 'Charge, no order needed' : c ? `Give order ${odds}%` : 'Captains silent'}</button><button data-a="face" aria-pressed="${mode === 'face'}">Turn</button><button data-a="wide" aria-pressed="${wide}">Brigade</button>`;
  } else { info = `<b>Your orders</b><small>Tap a regiment, or a captain to ride. End orders to shoot and fight.</small>`; acts = `<button data-a="end" class="go">End orders</button>`; }
  $('#info').innerHTML = info; $('#acts').innerHTML = acts; $('#acts').hidden = !acts;
  if (orders && sel && sel.target === null) { const v = sel; view.mark('reach', view.ring(v.x, v.z, S.typ(v).move), 0x8fe0d8); view.mark('arc', S.typ(v).range ? view.arc(v, S.typ(v).range) : null, 0xd8b8ff); }
  else { view.mark('reach', capMode && !capMode.rode && orders ? view.ring(capMode.x, capMode.z, 32) : null, 0xffc247); view.mark('arc', sel && g.phase === 'volley' ? view.arc(sel, S.typ(sel).range) : null, 0xd8b8ff); }
}
$('#acts').onclick = e => {
  const a = e.target.closest('button')?.dataset.a; if (!a) return;
  if (ask) return ask.res(a === 'press'); if (busy) return;
  if (a === 'give') give(); if (a === 'end') endOrders(); if (a === 'all') fireAll(); if (a === 'skip') melee(run); if (a === 'cancel') { capMode = null; ui(); }
  if (a === 'face') { mode = mode === 'face' ? 'move' : 'face'; clearPlan(); ui(); } if (a === 'wide') { wide = !wide; const p = plan?.act.kind === 'move' ? plan.act : null; clearPlan(); p ? setPlan(p) : ui(); }
};
$('#caps').onclick = e => { const b = e.target.closest('button'); if (!b || busy) return; const k = g.captains.find(c => c.id === +b.dataset.c); if (sel && !k.silent && cap !== k) { cap = k; ui(); } else { sel = null; clearPlan(); capMode = k; view.look(k.x, k.z * .7); ui(); } };

function tap(px, py) {
  if (busy) return; const p = view.pick(px, py); if (!p) return;
  const near = list => list.map(r => { const [x, y] = view.screen(r.x, r.z); return [Math.min(S.dist(p, r) / S.halfW(r), Math.hypot(x - px, y - 12 - py) / 24), r]; }).filter(k => k[0] < 1.05).sort((a, b) => a[0] - b[0])[0]?.[1];
  if (g.phase === 'volley') { const t = sel && near(S.targets(g, sel)); if (t) return fire(sel, t); const r = near(shooters()); sel = r || null; return ui(); }
  if (capMode) { const r = near(S.alive(g, me)); if (r) return pick(r); if (S.ride(g, capMode, p.x, p.z)) { capMode = null; ui(); } else toast('Already rode this turn.'); return; }
  if (sel && mode === 'face') return setPlan(p);
  const hitReg = near(S.alive(g)), own = hitReg && mine(hitReg) ? hitReg : null; if (own && own !== sel) return pick(own); if (own === sel && sel) { sel = null; clearPlan(); return ui(); }
  const k = g.captains.find(c => c.side === me && S.dist(c, p) < 3.5); if (k && !plan) { sel = null; capMode = k; return ui(); }
  if (!sel) return; if (sel.target !== null) return toast('Committed to a charge.');
  const foe = hitReg;
  if (plan && (foe ? plan.act.target === foe.id : plan.act.kind === 'move' && S.dist(p, plan.at) < 2.5)) return give(); setPlan(foe ? { x: foe.x, z: foe.z } : p);
}
const cv = $('#c'), eye = view.eye; let drag = null;
const pan = (dx, dy) => { const k = eye.d / innerHeight * .75, s = Math.sin(eye.yaw), c = Math.cos(eye.yaw); eye.tx = Math.max(-60, Math.min(60, eye.tx - (dx * c + dy * s * 1.35) * k)); eye.tz = Math.max(-45, Math.min(45, eye.tz - (-dx * s + dy * c * 1.35) * k)); }, zoom = f => eye.td = Math.max(38, Math.min(135, eye.td * f));
cv.addEventListener('pointerdown', e => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, turn: e.button === 2 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.far > 9) drag.turn ? eye.tyaw -= dx * .006 : pan(dx, dy); });
cv.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.far <= 9 && !d.turn) tap(e.clientX, e.clientY); });
cv.addEventListener('pointercancel', () => drag = null); cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
for (const t of ['touchstart', 'touchmove']) cv.addEventListener(t, e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
$('#in').onclick = () => zoom(.8); $('#out').onclick = () => zoom(1.25); $('#rot').onclick = () => eye.tyaw += Math.PI / 4; $('#quit').onclick = () => menu();
const keys = new Set(); addEventListener('blur', () => keys.clear()); addEventListener('keyup', e => keys.delete(e.code));
addEventListener('keydown', e => { if ($('#hud').hidden || e.metaKey || e.ctrlKey) return; keys.add(e.code); if (e.code === 'Escape') { sel = null; capMode = null; clearPlan(); ui(); } if (e.code === 'Enter' && plan && document.activeElement.tagName !== 'BUTTON') give(); });
let last = performance.now();
requestAnimationFrame(function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const v = dt * 700, k = c => keys.has(c);
  if (k('KeyW') || k('ArrowUp')) pan(0, v); if (k('KeyS') || k('ArrowDown')) pan(0, -v); if (k('KeyA') || k('ArrowLeft')) pan(v, 0); if (k('KeyD') || k('ArrowRight')) pan(-v, 0); if (k('KeyQ')) eye.tyaw += dt * 1.6; if (k('KeyE')) eye.tyaw -= dt * 1.6;
  view.frame(dt, sel); requestAnimationFrame(loop);
});
if (new URLSearchParams(location.search).has('debug')) window.fen = { S, view, get g() { return g; }, get busy() { return busy; } };
menu();
