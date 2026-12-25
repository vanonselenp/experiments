import * as S from './sim.mjs';
import * as K from './campaign.mjs';
import { createView } from './view.mjs';
const $ = q => document.querySelector(q), view = createView($('#c'), $('#labels')), KEY = 'candlewage:save', page = $('#page');
let c = null, b = null, job = null, sel = new Set(), paused = true, begun = false, speed = 1, spell = null, ending = 0, ghost = null, bring = new Set(), quitAsk = 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage blocked: play on */ } };
const stored = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.v === 1 && Array.isArray(s.roster) && s.roster.every(u => S.TYPES[u.type]) ? s : null; } catch { return null; } };
let toastT; const toast = (t, ms = 2400) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); };
const type = u => S.TYPES[u.type], els = { wind: 'Wind', earth: 'Earth', water: 'Water', fire: 'Fire' };
function show(html, full = false) { $('#hud').hidden = true; $('#labels').hidden = true; page.hidden = false; page.className = full ? 'full' : ''; page.innerHTML = html; page.scrollTop = 0; }
const lines = l => `<dl>${l.map(([who, t]) => `<dt>${who}</dt><dd>${t}</dd>`).join('')}</dl>`;

function backdrop() { const d = K.newCampaign(3); b = K.startBattle(d, 'ferry', [1, 2]); view.load(b, 'dawn'); view.eye.td = view.eye.d = 62; view.look(-14, 14); paused = true; begun = false; sel.clear(); }
function title() {
  const s = stored(); backdrop();
  show(`<div class="col"><h1>Candlewage</h1><p>Nine knights, twenty spears and a candle. You are hired by how long it burns.</p><p>Lead Captain Varr's company from ferry brawls to wars that matter. Hire regiments, keep them alive, and find out what your best customer is buying.</p>
  ${s && !s.finished ? `<button class="go" data-go="load">Continue, contract ${s.step + 1} of ${K.STEPS.length}</button><button data-go="new">New company</button>` : '<button class="go" data-go="new">Form the company</button>'}
  <details><summary>How to fight</summary><ul><li>Battles run in real time. Pause whenever you like and give orders while paused.</li><li>Tap a regiment or its card, then tap ground to move or an enemy to attack.</li><li>Hit flanks and rears. Riders need a run-up; spears facing them blunt the charge.</li><li>The thin pale bar is nerve. A regiment that loses it runs, and may rally if left alone.</li><li>Mages: tap a spell, then a friend or a patch of ground. Clay fears water, straw fears fire, moths fear wind, and shells fear earth.</li><li>If the captain falls, the battle is lost. Regiments destroyed in a battle you win do not come back.</li></ul><p>Drag to pan. Keyboard: Space pauses, 1–8 pick regiments, Shift adds, H holds, WASD and Q/E move the camera.</p></details><p><a href="../">All experiments</a></p></div>`);
}
function camp() {
  save(); if (c.finished) return epilogue(); job = null; const slots = K.STEPS[c.step];
  const unit = u => { const t = type(u), offer = K.owed(u) ? K.perkOffer(u) : null, mend = K.mendCost(u), next = K.XP[u.lv + 1];
    return `<div class="unit"><header><div><h3>${t.name}</h3><small>${u.lead ? 'Captain ' : ''}${u.name}. ${u.quirk}</small></div><small>Level ${u.lv}</small></header>
    <div class="bar" title="Strength"><i style="width:${u.hp * 100}%"></i></div><div class="bar x" title="Experience"><i style="width:${next ? Math.min(100, (u.xp - K.XP[u.lv]) / (next - K.XP[u.lv]) * 100) : 100}%"></i></div>
    ${u.perks.length ? `<small>${u.perks.map(p => S.PERKS[p].name).join(', ')}</small>` : ''}${offer ? `<div class="perk">They have learned something. Choose:${offer.map(p => `<button data-perk="${p}" data-u="${u.uid}"><b>${S.PERKS[p].name}</b><small>${S.PERKS[p].text}</small></button>`).join('')}</div>` : ''}
    <div class="row">${mend ? `<button data-mend="${u.uid}" ${c.gold < mend ? 'disabled' : ''}>Replace losses, ${mend}</button>` : ''}${[['arm', 'Armour'], ['wep', 'Weapons']].map(([k, n]) => u[k] >= 3 ? `<button disabled>${n} finest</button>` : `<button data-gear="${k}" data-u="${u.uid}" ${c.gold < K.gearCost(u, k) ? 'disabled' : ''}>${n} ${u[k]} to ${u[k] + 1}, ${K.gearCost(u, k)}</button>`).join('')}</div></div>`; };
  show(`<div class="wide"><div class="head"><div><h1>Camp</h1><p class="sub">Contract ${c.step + 1} of ${K.STEPS.length}. ${c.roster.length} of ${K.ROSTER} regiments.</p></div><div class="purse">${c.gold} silver</div></div>
  <div class="camp"><section><h2>${slots.length > 1 ? 'Choose a contract' : 'The next contract'}</h2>${slots.map(id => { const m = K.MISSIONS[id]; return `<button class="job" data-job="${id}"><b>${m.title}</b><small>${m.foe}. ${m.pay ? `Pays ${m.pay}` : 'No pay'}. Up to ${m.cap} regiments.</small></button>`; }).join('')}${slots.length > 1 ? '<p class="sub">You can only take one. The other goes to someone else.</p>' : ''}<br><h2>The company</h2>${c.roster.map(unit).join('')}</section>
  <section><h2>For hire</h2>${c.unlocked.length ? '' : '<p class="sub">Nobody yet. Finish a contract and word will get about.</p>'}${[...c.unlocked].sort((p, q) => K.isMage(q) - K.isMage(p)).map(t => { const k = S.TYPES[t], ok = K.canHire(c, t); return `<div class="hire"><div><b>${k.name}</b><small>${k.note}. ${k.el ? '' : `Strength ${k.hp}, attack ${k.att}${k.range ? ', shoots' : ''}${k.brace ? ', stops charges' : ''}.`}</small></div><button data-hire="${t}" ${ok === true ? '' : 'disabled'}>${ok === true || ok === 'Too dear' ? `Hire, ${k.cost}` : ok}</button></div>`; }).join('')}
  ${c.fallen.length ? `<br><h2>Not forgotten</h2>${c.fallen.map(f => `<p class="sub">${f.name}, ${S.TYPES[f.type].name}. ${f.at}.</p>`).join('')}` : ''}<br><button data-go="title">Leave camp</button></section></div></div>`, true);
}
function brief(id) {
  job = id; const m = K.MISSIONS[id]; if (!bring.size || [...bring].some(i => !c.roster.some(u => u.uid === i))) bring = new Set();
  for (const u of c.roster) if (bring.size < m.cap && u.hp > .3) bring.add(u.uid); while (bring.size > m.cap) bring.delete([...bring].pop()); bring.add(c.roster.find(u => u.lead).uid); drawBrief();
}
function drawBrief() {
  const m = K.MISSIONS[job], at = page.scrollTop;
  show(`<div class="col story"><h1>${m.title}</h1><p class="sub">${K.goalText(m)}.</p>${lines(m.brief)}<h2>Who goes?</h2><p class="sub">${bring.size} of ${m.cap} chosen. The captain always goes.</p><div class="row">${c.roster.map(u => `<button data-bring="${u.uid}" aria-pressed="${bring.has(u.uid)}">${type(u).name}, ${Math.round(u.hp * 100)}%</button>`).join('')}</div><br><button class="go" data-go="fight">Light the candle</button><button data-go="camp">Back to camp</button></div>`, true); page.scrollTop = at;
}
function fight() {
  const m = K.MISSIONS[job]; b = K.startBattle(c, job, c.roster.filter(u => bring.has(u.uid)).map(u => u.uid)); view.load(b, m.light); sel.clear(); paused = true; begun = false; speed = 1; spell = null; ending = 0; ghost = null; quitAsk = 0; seen = 0;
  page.hidden = true; $('#hud').hidden = false; $('#labels').hidden = false; $('#cards').dataset.key = ''; hud(true); toast('Paused. Give your first orders, then begin.', 5000);
}
function result() {
  const m = K.MISSIONS[job], r = K.settle(c, job, b); save();
  if (!r.win) return show(`<div class="col story"><h1>The candle is out</h1><p>${r.why} The company drags itself back to camp as it was, takes some odd jobs for ${r.pay} silver, and thinks again.</p><button class="go" data-go="retry">Try again</button><button data-go="camp">Back to camp</button></div>`, true);
  show(`<div class="col story"><h1>${r.why}</h1>${lines(m.after)}<p>${r.pay ? `Paid ${r.pay} silver` : 'No pay'}${r.loot ? `, and ${r.loot} picked up off the field` : ''}.</p>${r.units.map(u => `<p class="sub"><b>${S.TYPES[u.type].name}</b> came back at ${Math.round(u.left * 100)}% strength${u.up ? `, now level ${u.lv}` : ''}.</p>`).join('')}${r.lost.map(u => `<p><b>${S.TYPES[u.type].name}</b> are gone, and ${u.name} with them.</p>`).join('')}${r.unlock.length ? `<br><p>Now looking for work: ${r.unlock.map(t => S.TYPES[t].name).join(', ')}.</p>` : ''}<button class="go" data-go="camp">${c.finished ? 'Go home' : 'To camp'}</button></div>`, true);
}
function epilogue() { show(`<div class="col story"><h1>Everyone went home with a light</h1><p>Eight contracts, one candle. These are the ones who saw the end of it.</p>${c.roster.map(u => `<p><b>${u.name}</b>, ${type(u).name}, level ${u.lv}, ${u.wins} battle${u.wins === 1 ? '' : 's'}.</p>`).join('')}${c.fallen.length ? `<h2>And those who did not</h2><br>${c.fallen.map(f => `<p>${f.name}, ${S.TYPES[f.type].name}. ${f.at}.</p>`).join('')}` : ''}<button class="go" data-go="title">Finish</button></div>`, true); }
page.onclick = e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset, u = c?.roster.find(k => k.uid === +(d.u || d.mend)), at = page.scrollTop, redo = () => { camp(); page.scrollTop = at; };
  if (d.go === 'new') { c = K.newCampaign(crypto.getRandomValues(new Uint32Array(1))[0]); bring.clear(); show(`<div class="col story"><h1>By the candle</h1><p>The toll-knights of Harrow bridge had a good living until the bridge fell in the river. Captain Ysolde Varr was on it at the time.</p><p>What was left could ride, and hold a line, and was owed money by nobody. So the company hires out in the old way: light a candle, and we fight until it burns down. It is the same candle they were given with their spurs. It has never once been let go out.</p><p>Nobody has thought to ask why.</p><button class="go" data-go="camp">To camp</button></div>`, true); }
  if (d.go === 'load') { c = stored(); bring.clear(); camp(); } if (d.go === 'camp') camp(); if (d.go === 'title') title(); if (d.go === 'fight' || d.go === 'retry') fight();
  if (d.job) brief(d.job); if (d.hire) { if (K.hire(c, d.hire) === true) redo(); } if (d.mend && K.mend(c, u)) redo(); if (d.gear && K.gear(c, u, d.gear)) redo(); if (d.perk && K.takePerk(u, d.perk)) redo();
  if (d.bring) { const i = +d.bring, k = c.roster.find(o => o.uid === i); if (k.lead) return; if (bring.has(i)) bring.delete(i); else if (bring.size < K.MISSIONS[job].cap) bring.add(i); else return; drawBrief(); }
};

// ------------------------------------------------------------------ battle
const mine = () => b.units.filter(u => u.side === 0 && u.uid), chosen = () => mine().filter(u => sel.has(u.id) && u.state === 'ready'), mage = () => { const l = chosen(); return l.length === 1 && type(l[0]).spells ? l[0] : null; };
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let hudT = 0, seen = 0;
function hud(force) {
  const g = b.goal, m = K.MISSIONS[job], left = S.active(b, 1).length, more = b.waves.filter(w => !w.done).length, l = chosen(), one = l.length === 1 ? l[0] : null, w = mage();
  $('#goal').innerHTML = `<b>${K.goalText(m)}</b><span>${g.k === 'hold' ? `${clock(Math.max(0, g.time - b.t))} left${g.held > 0 ? `. Ground lost in ${Math.ceil(15 - g.held)}` : ''}` : `${left} enemy regiment${left === 1 ? '' : 's'}${more ? ', more coming' : ''}. ${clock(b.t)}`}</span>`;
  const p = $('[data-a=pause]'); p.textContent = !begun ? 'Begin' : paused ? 'Resume' : 'Pause'; p.classList.toggle('go', paused); $('[data-a=speed]').textContent = `Speed ${speed}×`; $('[data-a=hold]').disabled = !l.length;
  $('#info').innerHTML = spell ? `<b>${S.SPELLS[spell].name}.</b> ${S.SPELLS[spell].text} Tap ${S.SPELLS[spell].on === 'ally' ? 'a friend' : 'the ground'}.` : one ? `<b>${type(one).name}</b>, level ${one.lv}. ${one.contacts.length ? 'Fighting' : one.order?.k === 'move' ? 'Moving' : one.order?.k === 'attack' ? 'Attacking' : one.hold ? 'Holding' : 'Waiting'}.` : l.length ? `<b>${l.length} regiments chosen.</b>` : 'Tap a regiment or a card below.';
  const sp = $('#spells'); sp.hidden = !w; if (w) { const key = w.id + spell + type(w).spells.map(s => w.mana >= S.SPELLS[s].cost).join(); if (sp.dataset.key !== key || force) { sp.dataset.key = key; sp.innerHTML = type(w).spells.map(s => `<button data-s="${s}" aria-pressed="${spell === s}" ${w.mana < S.SPELLS[s].cost ? 'disabled' : ''}>${S.SPELLS[s].name}<small>${els[type(w).el]}, on ${S.SPELLS[s].on === 'ally' ? 'a friend' : 'enemies'}</small></button>`).join(''); } } else spell = null;
  const box = $('#cards'), list = mine(), key = list.map(u => u.id).join(); if (box.dataset.key !== key) { box.dataset.key = key; box.style.setProperty('--n', Math.max(3, list.length)); box.innerHTML = list.map(u => `<button data-id="${u.id}"><span>${type(u).name}</span><i></i><i></i>${type(u).spells ? '<i></i>' : ''}</button>`).join(''); }
  [...box.children].forEach((el, i) => { const u = list[i]; el.setAttribute('aria-pressed', sel.has(u.id)); el.classList.toggle('out', u.state === 'dead' || u.state === 'gone'); el.classList.toggle('flee', u.state === 'rout'); el.style.setProperty('--h', u.hp / u.maxHp); el.style.setProperty('--m', Math.max(0, u.morale / u.maxMorale)); el.style.setProperty('--p', u.mana / 100); });
}
function choose(u, add) { if (u.state !== 'ready') return toast(u.state === 'rout' ? 'They are running. They may rally.' : 'They are gone.'); if (!add) { const only = sel.size === 1 && sel.has(u.id); sel.clear(); if (!only) sel.add(u.id); } else sel.has(u.id) ? sel.delete(u.id) : sel.add(u.id); spell = null; ghost = null; hud(true); }
function march(p) { const l = chosen(), cx = l.reduce((n, u) => n + u.x, 0) / l.length, cz = l.reduce((n, u) => n + u.z, 0) / l.length; for (const u of l) S.order(b, u, { k: 'move', x: p.x + (u.x - cx), z: p.z + (u.z - cz) }); }
function castAt(p) { const m = mage(); if (!m) return; const r = S.cast(b, m, spell, p.x, p.z); if (r !== true) return toast(r); spell = null; ghost = null; hud(true); }
function tap(px, py, add) {
  if (b.over) return; const p = view.pick(px, py); if (!p) return; if (spell) return castAt(p);
  const near = b.units.filter(u => (u.side === 0 && u.uid && u.state === 'ready') || (u.side === 1 && (u.state === 'ready' || u.state === 'rout'))).map(u => { const [x, y] = view.screen(u.x, u.z); return [Math.min(S.dist(p, u) / (u.w + .5), Math.hypot(x - px, y - 10 - py) / 26), u]; }).filter(k => k[0] < 1).sort((p, q) => p[0] - q[0])[0]?.[1];
  if (near?.side === 0) return choose(near, add); if (!chosen().length) return near ? toast(`${near.name}: ${S.TYPES[near.type].note}.`) : undefined;
  if (near) { for (const u of chosen()) S.order(b, u, { k: 'attack', id: near.id }); flash = { x: near.x, z: near.z, r: near.w, c: 0xff7a4d, t: .4 }; } else { march(p); flash = { ...p, r: 2, c: 0xffd27a, t: .4 }; } hud(true);
}
let flash = null;
function act(a) {
  if (b.over) return; if (a === 'pause') { paused = !paused; begun = true; } if (a === 'speed') speed = speed === 1 ? 2 : speed === 2 ? .5 : 1; if (a === 'all') { const l = mine().filter(u => u.state === 'ready'), all = l.every(u => sel.has(u.id)); sel.clear(); if (!all) l.forEach(u => sel.add(u.id)); spell = null; } if (a === 'hold') for (const u of chosen()) S.order(b, u, { k: 'hold' }); hud(true);
}
$('#acts').onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a) act(a); };
$('#cards').onclick = e => { const i = e.target.closest('button')?.dataset.id; if (!i) return; const u = S.byId(b, +i); if (spell && S.SPELLS[spell].on === 'ally') return castAt(u); choose(u, e.shiftKey); if (sel.has(u.id) && sel.size === 1) view.look(u.x, u.z + 8); };
$('#spells').onclick = e => { const s = e.target.closest('button')?.dataset.s; if (s) { spell = spell === s ? null : s; ghost = null; hud(true); } };
function story() {
  while (seen < b.events.length) { const e = b.events[seen++]; view.event(b, e); const u = e.id && typeof e.id === 'number' ? S.byId(b, e.id) : null, who = u && `${u.side === 0 ? 'Your ' : 'Enemy '}${S.TYPES[u.type].name}`;
    if (e.k === 'wave') toast(e.text, 3500); if (e.k === 'rout') { toast(`${who} are running!`); sel.delete(e.id); } if (e.k === 'rally' && u.side === 0) toast(`${who} have rallied.`); if (e.k === 'dead') { toast(`${who} are destroyed.`); sel.delete(e.id); } if (e.k === 'charge' && e.braced && S.byId(b, e.from).side === 0) toast('The charge breaks on their spears.'); }
}
const cv = $('#c'), eye = view.eye; let drag = null;
const pan = (dx, dy) => { const k = eye.d / innerHeight * .75, s = Math.sin(eye.yaw), q = Math.cos(eye.yaw); eye.tx = Math.max(-60, Math.min(60, eye.tx - (dx * q + dy * s * 1.35) * k)); eye.tz = Math.max(-42, Math.min(50, eye.tz - (-dx * s + dy * q * 1.35) * k)); }, zoom = f => eye.td = Math.max(34, Math.min(135, eye.td * f)), live = () => !$('#hud').hidden;
cv.addEventListener('pointerdown', e => { if (drag || !live()) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, turn: e.button === 2 }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (spell && live()) { const p = view.pick(e.clientX, e.clientY); ghost = p && { ...p, r: S.SPELLS[spell].r || 6, c: 0xffd27a }; } if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.far > 9) drag.turn ? eye.tyaw -= dx * .006 : pan(dx, dy); });
cv.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.far <= 9 && !d.turn) tap(e.clientX, e.clientY, e.shiftKey); });
cv.addEventListener('pointercancel', () => drag = null); cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('wheel', e => { e.preventDefault(); if (live()) zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
for (const t of ['touchstart', 'touchmove']) cv.addEventListener(t, e => e.preventDefault(), { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault());
$('#in').onclick = () => zoom(.8); $('#out').onclick = () => zoom(1.25); $('#rot').onclick = () => eye.tyaw += Math.PI / 4;
$('#quit').onclick = () => { if (performance.now() - quitAsk < 3000) { camp(); } else { quitAsk = performance.now(); paused = true; hud(true); toast('Tap × again to withdraw to camp. This battle will not count.', 3000); } };
const keys = new Set(); addEventListener('blur', () => keys.clear()); addEventListener('keyup', e => keys.delete(e.code)); document.addEventListener('visibilitychange', () => { if (document.hidden && live() && begun) { paused = true; hud(true); } });
addEventListener('keydown', e => { if (!live() || e.metaKey || e.ctrlKey) return; keys.add(e.code); if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) act('pause'); } if (e.code === 'Escape') { if (spell) spell = null; else sel.clear(); ghost = null; hud(true); } if (e.code === 'KeyH') act('hold'); const n = /^Digit([1-8])$/.exec(e.code); if (n && mine()[n[1] - 1]) choose(mine()[n[1] - 1], e.shiftKey); });
addEventListener('keyup', e => { if (e.code === 'Space' && live()) e.preventDefault(); });
let last = performance.now(), acc = 0;
requestAnimationFrame(function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; const v = dt * 700, k = q => keys.has(q); let t = 0;
  if (live()) {
    if (k('KeyW') || k('ArrowUp')) pan(0, v); if (k('KeyS') || k('ArrowDown')) pan(0, -v); if (k('KeyA') || k('ArrowLeft')) pan(v, 0); if (k('KeyD') || k('ArrowRight')) pan(-v, 0); if (k('KeyQ')) eye.tyaw += dt * 1.6; if (k('KeyE')) eye.tyaw -= dt * 1.6;
    if (!paused) { t = dt * speed; acc += t; while (acc >= S.STEP) { acc -= S.STEP; S.step(b); } } story(); if ((hudT -= dt) <= 0) { hudT = .15; hud(); }
    if (b.over) { if (!ending) toast(b.over.why, 3000); ending += dt; if (ending > 2.4) { ending = 0; paused = true; result(); } }
    if (flash && (flash.t -= dt) <= 0) flash = null;
  }
  view.frame(b, dt, live() ? t : 0, sel, spell ? ghost : flash); requestAnimationFrame(loop);
});
if (new URLSearchParams(location.search).has('debug')) window.game = { S, K, view, sel, get b() { return b; }, get c() { return c; }, set c(v) { c = v; }, camp, brief, fight, get paused() { return paused; } };
title();
