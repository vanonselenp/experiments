// Input, interface and match flow.
import { View } from './view.mjs';
import * as S from './sim.mjs';
import { think } from './ai.mjs';
import * as A from './sound.mjs';
import { FACTIONS, UNITS, CARDS, ENERGY, TERRAIN, BASICS } from './data.mjs';

const $ = q => document.querySelector(q), KEY = 'horizons-edge:', load = k => { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } }, store = (k, v) => { try { v === null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private mode */ } };
const view = new View($('#c')), art = view.portraits(['imp', 'nez', 'cho', 'ver']);
const prefs = { f: 'imp', rivals: 1, level: 1, sound: true, fast: false, ...load('prefs') }; A.audio.on = prefs.sound; view.calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let s = null, busy = false, gen = 0, U = { mode: null }, bag = [], cur = -1, hover = -1, touch = matchMedia('(pointer:coarse)').matches;
view.sound = A.play;
const P = () => s.players[0], fac = p => FACTIONS[s.players[p].f], mine = () => s && !busy && s.win < 0 && s.cur === 0 && P().alive;
const pip = e => `<i style="background:${ENERGY[e].color};display:inline-block;width:.75em;height:.75em;border-radius:50%;margin:0 .1em"></i>`;

// ---- match flow -----------------------------------------------------------
function start(state) {
  gen++; s = state; busy = false; U = { mode: null }; $('#ui').innerHTML = ''; $('#hud').hidden = $('#dice').hidden = false; view.clear(); view.sync(s); view.lift = innerWidth < 821 ? .07 : .08; bag = s.bag.slice(); cur = s.cur;
  const home = S.coresOf(s, 0)[0]; Object.assign(view.goal, { yaw: Math.PI / 2, pitch: .95, dist: innerWidth < innerHeight ? 36 : 32 }); if (home) { view.focus(home.i); view.goal.x *= .72; view.goal.z *= .72; }
  render(); if (s.round === 1 && s.tokens === 1) banner('Round 1', 'Each token drawn from the bag buys one action'); if (s.act && s.cur === 0) U = { mode: 'unit', u: s.act.u }; render(); next(gen);
}
function begin() {
  const pool = Object.keys(FACTIONS).filter(f => f !== prefs.f).sort(() => Math.random() - .5); store('prefs', prefs);
  start(S.newGame({ seed: (Math.random() * 2 ** 31) | 0, factions: [prefs.f, ...pool.slice(0, prefs.rivals)], level: prefs.level }));
}
async function run(acts, g = gen) {
  busy = true; U = { mode: null }; view.preview(null); view.mark([]);
  const who = s.cur; if (who === 0) { renderInfo(); renderSide(); }
  for (const a of acts) {
    if (g !== gen || s.win >= 0 || s.cur !== who) break; const token = s.tokens;
    let ev; try { ev = S.apply(s, a); } catch (e) { console.warn(e.message, a); A.play('no'); break; }
    if (s.win < 0 && P().alive) store('save', s); else store('save', null);
    if (who === 0) renderHand(); await view.play(ev, e => g === gen ? hud(e) : null); if (g !== gen) return; view.sync(s); if (s.tokens !== token) break;
  }
  busy = false;
}
/** Hand control to whoever owns the drawn token. */
async function next(g) {
  while (g === gen && s.win < 0 && P().alive) {
    if (s.cur === 0) {
      if (s.act) { const u = S.unitById(s, s.act.u); if (!u || !more(u)) { await run([{ k: 'done' }], g); if (g !== gen) return; continue; } U = { mode: 'unit', u: u.id }; } else U = { mode: null };
      render(); measure(); view.keep(s.act ? [S.unitById(s, s.act.u).i] : s.units.filter(u => u.p === 0 && (u.ready || u.shock)).map(u => u.i), .6); return;
    }
    render(); measure(); busy = true; await view.wait(.25); if (g !== gen) return;
    const plan = think(s); view.speed = prefs.fast ? 2.2 : 1.15; const u = plan.find(a => a.u); if (u) { const o = S.unitById(s, u.u); if (o) { view.select(o.id); view.attend(o.i); await view.wait(.25); } }
    await run(plan, g); view.speed = 1.15; view.select(null); if (g !== gen) return;
  }
  if (g === gen) finish();
}
const more = u => S.strikes(s, u).length > 0 || (S.def(u).ab && S.abilTargets(s, u).length > 0 && canFuel({ k: 'power', u: u.id }));
const commit = async acts => { const g = gen; A.play('tap'); await run(acts, g); if (g === gen) next(g); };
function canFuel(a) { return S.afford(P(), { ...a, burn: P().hand.filter(c => c.id !== a.c && !c.cmd).map(c => c.id) }, s); }

// ---- event captions -------------------------------------------------------
let bt; function banner(t, sub = '', ms = 1700) { const b = $('#banner'); b.textContent = t; if (sub) { const m = document.createElement('small'); m.textContent = sub; b.append(m); } b.classList.add('on'); clearTimeout(bt); bt = setTimeout(() => b.classList.remove('on'), ms); }
let dt;
function hud(e) {
  switch (e.t) {
    case 'token': { bag = e.bag; cur = e.p; const d = $('#drawn'); d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); A.play(e.p === 0 ? 'mine' : 'theirs'); renderTop(); return view.wait(e.p === 0 ? .1 : .3); }
    case 'round': bag = []; banner('Round ' + e.n, ''); return view.wait(.7);
    case 'claim': if (e.p < 0) { banner('Claim broken', e.was === 0 ? 'You dropped below the line' : `${fac(e.was).name} must start again`); return view.wait(.5); } banner(e.p === 0 ? 'You claim the sky' : `${fac(e.p).name} claims the sky`, e.p === 0 ? 'Hold your cores until the next round to win' : 'Take a core from them this round or lose', 2600); renderTop(); return view.wait(.9);
    case 'play': if (e.p !== 0) { const el = $('#show'); el.innerHTML = cardHTML(e.card, e.p); el.classList.add('on'); $('#banner').classList.remove('on'); A.play('card'); return view.wait(1).then(() => { el.classList.remove('on'); }); } A.play('card'); learn('card'); if (e.card.k === 'skyway' || s.round > 1) learn('burn'); return null;
    case 'burn': A.play('burn'); if (e.p === 0) renderSide(); return null;
    case 'basic': if (e.p !== 0) { view.attend(e.to); return view.wait(.35).then(() => floatText(e.to, BASICS[e.b].name, '#fff')); } return null;
    case 'bag': for (let n = 0; n < e.n; n++) bag.push(e.p); renderTop(); return null;
    case 'regroup': if (e.p !== 0) { const c = S.coresOf(s, e.p)[0]; if (c) floatText(c.i, 'Regroups', '#fff'); } return view.wait(.25);
    case 'strike': {
      if (!e.dice.length) return null; const d = $('#dice'); A.play('dice'); const bolt = e.kind === 'bolt';
      d.innerHTML = e.dice.map(n => `<i class="${n >= e.need ? 'hit' : ''}">${n}</i>`).join('') + `<span>${bolt ? 'damage' : 'hits on ' + e.need + '+' + (e.mul === 2 ? ', doubled' : e.mul === 0 ? ', luck fails' : '')}</span>`;
      d.classList.remove('roll'); void d.offsetWidth; d.classList.add('on', 'roll'); clearTimeout(dt); dt = setTimeout(() => d.classList.remove('on'), 1500 / view.speed); return view.wait(.5);
    }
    case 'capture': if (e.from >= 0) banner(e.p === 0 ? 'Core captured' : e.from === 0 ? 'You lost a core' : `${fac(e.p).name} takes a core`, 'The island and its buildings change hands'); else if (e.p === 0) { floatText(e.i, 'Core wakes', '#fff3c4'); if (s.round > 1) learn('wake'); } renderFolk(); return null;
    case 'out': if (e.p !== 0) banner(`${fac(e.p).name} is finished`, 'No cores left'); return null;
  }
  return null;
}
function floatText(i, text, col) { const p = view.screen(i, 1.5), el = document.createElement('div'); el.className = 'float'; el.textContent = text; el.style.cssText = `left:${p.x + (Math.random() - .5) * 18}px;top:${p.y}px;color:${col}`; document.body.append(el); setTimeout(() => el.remove(), 1050); }
view.onFloat = floatText;

// ---- interface ------------------------------------------------------------
function artOf(c) { return art[c.k === 'landrise' ? 'landrise' + c.e : c.k]; }
function cardHTML(c, p, cls = '', tag = 'div', extra = '') {
  const C = CARDS[c.k], own = UNITS[c.k] || c.k in { deathray: 1, pressure: 1, shadow: 1, dishonour: 1, voidrift: 1, drain: 1, lifesurge: 1, tangle: 1 };
  return `<${tag} class="card ${cls}" style="--c:${own ? fac(p).color : '#8d83b3'}" ${extra}><img alt="" src="${artOf(c)}"><span class="cost">${C.cost}</span><span class="fuel">${`<i style="background:${ENERGY[c.e].color}"></i>`.repeat(S.burnValue(c))}</span><span class="nm">${C.name}</span></${tag}>`;
}
function renderTop() {
  const r = $('#round'), k = s.claim; r.innerHTML = `<b>Round ${s.round}</b><span>${k === 0 ? 'Hold on to win' : k > 0 ? 'Break their claim' : `${tally(0)}`}</span>`; r.classList.toggle('near', k >= 0);
  const d = $('#drawn'), c = cur >= 0 ? fac(cur) : null; d.style.background = c ? c.color : ''; d.innerHTML = c ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="#1d1330"><path d="${cur === 0 ? 'M12 3l2.6 5.9 6.4.6-4.8 4.3 1.4 6.3L12 16.8 6.4 20.1l1.4-6.3L3 9.5l6.4-.6z' : 'M12 4l8 14H4z'}"/></svg>` : '';
  $('#left').innerHTML = bag.length ? bag.slice().sort().map(p => `<i style="background:${fac(p).color}"></i>`).join('') : '<em>Last token</em>';
}
const tally = p => { const n = S.coresOf(s, p).length, k = S.claimNeed(s); return n > k ? `${n} cores` : `${n} of ${k} cores`; };
function renderFolk() { $('#folk').innerHTML = s.players.slice(1).map(p => `<div class="foe solid ${cur === p.id ? 'act' : ''} ${p.alive ? '' : 'gone'}" style="--c:${fac(p.id).color}"><b>${fac(p.id).name}</b><span>${s.claim === p.id ? 'Claiming, ' : ''}${tally(p.id)}, ${s.units.filter(u => u.p === p.id).length} units, ${S.total(p)} energy</span></div>`).join(''); }
function renderSide() {
  const inc = S.income(s, 0); $('#energy').innerHTML = ['E', 'V', 'B', 'F'].map(e => `<div class="en ${P().en[e] ? '' : 'zero'}" style="--c:${ENERGY[e].color}" title="${ENERGY[e].name}: ${inc[e]} next round" aria-label="${ENERGY[e].name} ${P().en[e]}"><i></i>${P().en[e]}</div>`).join('');
  const m = $('#main'); m.disabled = !mine(); m.textContent = !mine() ? (cur === 0 ? 'Acting' : 'Rivals act') : s.act ? 'End activation' : U.mode ? 'Cancel' : 'Regroup'; m.classList.toggle('go', mine() && !(U.mode && !s.act)); m.title = 'Space';
}
function renderHand() {
  const h = $('#hand'), short = U.mode && !paid(); h.innerHTML = P().hand.map(c => { const staged = U.burn?.includes(c.id), can = canFuel({ k: 'play', c: c.id }); return cardHTML(c, 0, `${U.c === c.id ? 'sel' : ''} ${staged ? 'staged' : ''} ${can ? '' : 'poor'}`, 'button', `data-card="${c.id}" aria-label="${CARDS[c.k].name}, cost ${CARDS[c.k].cost}, burns for ${S.burnValue(c)} ${ENERGY[c.e].name}"`); }).join(''); h.classList.toggle('short', !!short);
  $('#always').innerHTML = Object.entries(BASICS).map(([k, b]) => `<button class="card perm ${U.b === k ? 'sel' : ''} ${mine() && !s.act ? '' : 'off'}" data-basic="${k}" aria-label="${b.name}, always available"><img alt="" src="${art[k]}"><span class="cost">${b.cost || 1}</span><span class="nm">${b.name}</span></button>`).join('');
  const n = h.children.length, w = h.firstChild?.offsetWidth || 0, room = $('#middle').clientWidth - 8 - ($('#always').parentNode.id === 'middle' ? $('#always').offsetWidth + 16 : 0); h.style.setProperty('--ov', n > 1 ? Math.max(0, (n * (w + 6) - room) / (n - 1)) + 'px' : '0px');
}
const cardOf = id => P().hand.find(c => c.id === id), unit = () => S.unitById(s, U.u);
/** Is the selected card or power payable, counting the cards staged to burn? */
const basic = (to = U.armed) => ({ k: 'basic', b: U.b, to, rot: U.rot || 0, size: U.size || 2, burn: U.burn });
function paid() { if (U.mode === 'basic') return S.afford(P(), basic(), s); if (U.mode === 'card') return S.afford(P(), { k: 'play', c: U.c, burn: U.burn }, s); if (U.mode === 'power') return S.afford(P(), { k: 'power', u: U.u, burn: U.burn }, s); return true; }
function energyAfter() { const en = { ...P().en }; for (const id of U.burn || []) { const c = cardOf(id); en[c.e] += S.burnValue(c); } return en; }

function binom(n, p, k) { let r = 0; for (let i = Math.max(0, k); i <= n; i++) { let c = 1; for (let j = 0; j < i; j++) c = c * (n - j) / (j + 1); r += c * p ** i * (1 - p) ** (n - i); } return r; }
function odds(from, to, n, mul = 1) { const x = S.thing(s, to); if (!x) return ''; const nd = S.need(s, from, to), p = (7 - nd) / 6, k = Math.ceil(x.hp / mul), kill = Math.round(100 * binom(n, p, k) * (mul > 1 ? 2 / 3 : 1)); return `${n} dice, hits on ${nd}+. ${kill}% to ${x.t === 'c' ? 'capture' : 'destroy'} (${x.hp} health).`; }
function describe(i) { // text for a hex under the pointer
  const x = S.thing(s, i), t = s.tiles[i], u = S.unitAt(s, i), c = S.coreAt(s, i);
  if (u) return unitInfo(u);
  if (x) return `<h3>${x.name}${x.t === 'c' ? `, level ${c.lv || 1}` : ''}</h3><div class="stats"><span>${fac(x.o)?.name || ''}</span><span>Health <b>${x.hp}</b> of ${x.max}</span></div><p>${x.t === 'c' ? 'Break it and it joins you, island and all.' : CARDS[t.b.k].d}</p>`;
  if (c) return `<h3>${c.great ? 'Great core' : 'Dormant core'}</h3><p>Keep a unit beside it until the round ends to wake it for yourself. A rival beside it blocks you. Gives ${c.great ? 'both your energies' : '1 ' + ENERGY[c.t].name} each round.</p>`;
  if (t) return `<h3>${t.br ? 'Skyway' : TERRAIN[t.t]}</h3><p>${t.br ? 'Anyone can cross. Fragile.' : `${t.cov ? 'Cover: units here are harder to hit. ' : ''}${t.h ? 'High ground: easier to hit units below. ' : ''}A dynamo here makes ${ENERGY[t.t].name}.`}</p>`;
  return '';
}
function unitInfo(u) { const d = S.def(u), a = d.ab, tr = u.k === 'ratling' ? '' : a ? `<p><b>${a.name}</b> ${pip(a.e).repeat(a.c)} ${a.d}</p>` : ''; return `<h3>${d.name}${' ★'.repeat(u.rank || 0)}</h3><div class="stats"><span>Health <b>${u.hp}</b>/${u.max}</span><span>Dice <b>${u.atk}</b></span><span>Range <b>${d.rng}</b></span><span>Move <b>${d.mv}</b></span>${d.def ? `<span>Armour <b>${d.def}</b></span>` : ''}${d.fly ? '<span><b>Flies</b></span>' : ''}</div>${tr}${u.shock ? '<p class="odds">Shocked. Its owner must spend a token to clear it.</p>' : ''}`; }

function renderInfo() {
  const el = $('#info'); let h = '', acts = [];
  if (U.mode === 'card') {
    const c = cardOf(U.c), C = CARDS[c.k], d = UNITS[C.unit], need = C.cost - S.total({ en: energyAfter() });
    h = `<h3>${C.name}${c.k === 'landrise' ? ': ' + TERRAIN[c.e] : ''}</h3>`;
    if (d) h += `<div class="stats"><span>Health <b>${d.hp}</b></span><span>Dice <b>${d.atk}</b></span><span>Range <b>${d.rng}</b></span><span>Move <b>${d.mv}</b></span>${d.def ? `<span>Armour <b>${d.def}</b></span>` : ''}${d.fly ? '<span><b>Flies</b></span>' : ''}</div><p>${C.tg === 'summon' ? `Deploy ${d.n ? d.n + ' of them ' : ''}near your cores. ` : C.d + ' '}<b>${d.ab.name}</b> ${pip(d.ab.e).repeat(d.ab.c)} ${d.ab.d}</p>`; else h += `<p>${C.d}</p>`;
    if (C.surge) h += `<p class="surge ${energyAfter()[C.surge[0]] >= C.surge[1] ? 'lit' : ''}">Surge ${pip(C.surge[0]).repeat(C.surge[1])} ${C.s}</p>`;
    const tg = S.targets(s, 0, c.k);
    if (need > 0) h += `<p class="odds">${canFuel({ k: 'play', c: c.id }) ? `Needs ${need} more energy. Tap other cards to burn them.` : 'Not enough energy, even burning your whole hand.'}</p>`;
    else if (!tg.length) h += '<p class="odds">Nowhere to use this right now.</p>'; else if (U.armed != null) h += `<p class="odds">${hint(U.armed)}</p>`; else if (tg[0] !== null) h += '<p class="odds">Pick a lit hex.</p>';
    if (need <= 0 && tg[0] === null) acts.push(['play', 'Play', 1]); if (U.armed != null && need <= 0) acts.push(['ok', 'Confirm', 1]); if (c.k === 'landrise' && need <= 0) acts.push(['rot', 'Rotate']);
    if (!c.cmd && !U.burn?.length) acts.push(['burn', `Burn for ${pip(c.e).repeat(S.burnValue(c))}`]);
  } else if (U.mode === 'basic') {
    const B = BASICS[U.b], cost = S.basicCost(s, 0, basic()), need = cost - S.total({ en: energyAfter() }), tg = S.basicTargets(s, 0, U.b);
    h = `<h3>${B.name}</h3><p>${B.d}</p>`;
    if (!tg.length) h += '<p class="odds">Nowhere to use this right now.</p>'; else if (need > 0) h += `<p class="odds">Costs ${cost}. ${canFuel(basic()) ? `Tap other cards to burn ${need} more energy.` : 'You cannot pay for that, even burning your whole hand.'}</p>`; else h += `<p class="odds">${U.armed != null ? hint(U.armed) : 'Pick a lit hex.'}</p>`;
    if (U.armed != null && need <= 0) acts.push(['ok', 'Confirm', 1]); if (U.b === 'land') acts.push(['rot', 'Rotate'], ['size', `Size: ${U.size || 2}`]);
  } else if (U.mode === 'unit' || U.mode === 'power') {
    const u = unit(), d = S.def(u), a = d.ab; h = unitInfo(u);
    if (U.mode === 'power') { const nd = a.c - energyAfter()[a.e]; h += `<p class="odds">${nd > 0 ? `Needs ${nd} more ${ENERGY[a.e].name}. Tap matching cards to burn them.` : U.armed != null ? hint(U.armed) : S.abilTargets(s, u)[0] === null ? 'Ready.' : 'Pick a target.'}</p>`; if (nd <= 0 && S.abilTargets(s, u)[0] === null) acts.push(['power!', a.name, 1]); if (U.armed != null && nd <= 0) acts.push(['ok', 'Confirm', 1]); acts.push(['back', 'Back']); }
    else {
      if (U.armed != null) { h += `<p class="odds">${hint(U.armed)}</p>`; acts.push(['ok', 'Confirm', 1]); }
      if (u.shock) acts.push(['steady', 'Shake off shock', 1]); else if (!u.ready) h += '<p class="odds">Already acted this round.</p>';
      else if (a) { const tg = S.abilTargets(s, u).length, ok = tg && canFuel({ k: 'power', u: u.id }); acts.push(['power', `${a.name} ${pip(a.e).repeat(a.c)}`, 0, !ok]); }
    }
  } else if (U.peek != null && describe(U.peek)) h = describe(U.peek);
  else h = mine() ? `<h3>Your token</h3><p>Activate a unit, play a card, or regroup to draw one${P().f === 'imp' ? ' and gain 1 Voltage' : ''}.</p>` : cur === 0 ? '<h3>Your token</h3><p>Playing it out.</p>' : `<h3>${cur > 0 ? fac(cur).name : 'Rivals'}</h3><p>Waiting for one of your tokens.</p>`;
  if (!mine()) acts = [];
  el.innerHTML = h + `<div id="acts">${acts.map(([k, t, go, off]) => `<button class="btn ${go ? 'go' : ''}" data-act="${k}" ${off ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
}
/** What confirming hex i would do, in words. */
function hint(i) {
  if (U.mode === 'basic') { const a = basic(i), c = S.basicCost(s, 0, a), n = S.basicCells(s, 0, a).length, core = S.coreAt(s, i); return (U.b === 'up' ? `Raise this core to level ${(core.lv || 1) + 1}` : `${U.b === 'land' ? 'Raise' : 'Bridge'} ${n} hex${n === 1 ? '' : 'es'}`) + ` for ${c} energy.`; }
  if (U.mode === 'card') {
    const k = cardOf(U.c).k; if (k === 'meteor') return S.thing(s, i) ? odds(-1, i, 3) : 'Nothing stands here. The hex falls.'; if (k === 'deathray') { const u = s.units.filter(u => u.p === 0).sort((a, b) => S.dist(a.i, i) - S.dist(b.i, i))[0]; return odds(u.i, i, 5); }
    if (k === 'dishonour') return `${S.def(S.unitAt(s, i)).name} will die here.`; return { landrise: 'Raise this land.', skyway: `Build ${(S.wayCells(s, 0, i) || []).length} hexes of skyway.`, anchor: 'Found a core here.' }[k] || 'Use it here.';
  }
  const u = unit(); if (U.mode === 'power') {
    const a = S.def(u).ab, n = S.dicePool(s, u, i); switch (a.id) { case 'over': return odds(u.i, i, n + 2); case 'lance': return odds(u.i, i, n + Math.min(3, s.act?.n || 0)); case 'lucky': return odds(u.i, i, n, 2); case 'baton': case 'chain': return odds(u.i, i, n); case 'bolt': { const x = S.thing(s, i); return `1 to 4 damage against ${x.hp} health.`; }
      case 'pull': { const e = S.pullEnd(s, u.i, i), o = S.unitAt(s, i); return !s.tiles[e] && !S.def(o).fly ? 'Dragged into the void. It falls.' : S.dist(e, u.i) === 1 ? 'Dragged beside the golem, then struck.' : 'Dragged closer.'; } case 'warp': { const o = S.unitAt(s, i); return !s.tiles[u.i] && !S.def(o).fly ? 'It lands over the void and falls.' : 'Trade places.'; } } return a.name + ' here.';
  }
  const plan = U.plan?.get(i); if (plan) { const n = S.dicePool(s, u, i); return (plan !== u.i ? 'Move in and strike. ' : '') + odds(plan, i, n); } return 'Move here.';
}

function render() { if (!s) return; renderTop(); renderFolk(); renderSide(); renderHand(); renderInfo(); lights(); coach(); }
/** Tell the camera which band of the screen is free of panels. */
function measure() { const c = $('#coach'), wide = innerWidth > 820; view.safe = { top: (wide || c.hidden ? $('#folk') : c).getBoundingClientRect().bottom, bottom: (wide ? $('#hand') : $('#bottom')).getBoundingClientRect().top }; }
function lights() {
  const L = []; view.select(null); U.plan = null; U.reach = null; view.preview(null); if (!mine()) { view.mark([]); return; }
  const arm = U.armed ?? (touch ? null : hover);
  if (U.mode === 'basic') {
    U.tg = S.basicTargets(s, 0, U.b); for (const i of U.tg) L.push({ i, c: i === arm ? '#fff4cf' : S.afford(P(), basic(i), s) ? '#8dffe0' : '#c79a6a' });
    if (arm != null && U.tg.includes(arm) && U.b !== 'up') view.preview(S.basicCells(s, 0, basic(arm)), { t: U.b === 'land' ? S.groundFor(s, 0, arm) : 'E', br: U.b === 'bridge' }, fac(0).color);
  } else if (U.mode === 'card' && paid()) {
    const c = cardOf(U.c), tg = S.targets(s, 0, c.k), bad = ['meteor', 'ray', 'enemy', 'tangle', 'shadow'].includes(CARDS[c.k].tg); U.tg = tg; if (tg[0] !== null) for (const i of tg) L.push({ i, c: i === arm ? '#fff4cf' : bad ? '#ff7a6b' : '#8dffe0' });
    if (arm != null && tg.includes(arm)) { if (c.k === 'landrise') view.preview(S.landCells(s, 0, arm, U.rot || 0), { t: c.e, br: false }, '#fff'); if (c.k === 'skyway') view.preview(S.wayCells(s, 0, arm), { t: c.e, br: true }, fac(0).color); if (c.k === 'anchor') view.preview(S.anchorCells(s, arm), { t: c.e, br: false }, '#fff'); }
  } else if (U.mode === 'power') { view.select(U.u); const u = unit(); U.tg = S.abilTargets(s, u); if (paid() && U.tg[0] !== null) for (const i of U.tg) L.push({ i, c: i === arm ? '#fff4cf' : ['blink', 'heal'].includes(S.def(u).ab.tg) ? '#8dffe0' : '#ff7a6b' }); if (S.def(u).ab.id === 'pull' && U.tg.includes(arm)) { const e = S.pullEnd(s, u.i, arm); L.push({ i: e, c: '#ffd257' }); } }
  else if (U.mode === 'unit') {
    const u = unit(); view.select(U.u); U.plan = new Map();
    if (u.ready && !u.shock) {
      const spots = [u.i]; if (!s.act?.moved) { const m = U.reach = S.reach(s, u); for (const i of m.keys()) if (S.canStand(m, i)) { spots.push(i); L.push({ i, c: i === arm ? '#fff4cf' : '#cfd9ff', fill: 1 }); } }
      const val = (i, t) => { const T = s.tiles[i]; return (T?.cov ? 2 : 0) + (T ? T.h : 0) + Math.min(S.dist(i, t), 3) * .8 - (i === u.i ? 0 : U.reach.get(i).c * .3) - (T?.br ? 1 : 0) + (i === u.i ? .5 : 0); };
      for (const i of spots) for (const t of S.strikes(s, u, i)) { const o = U.plan.get(t); if (o === undefined || val(i, t) > val(o, t)) U.plan.set(t, i); }
      for (const t of U.plan.keys()) L.push({ i: t, c: t === arm ? '#fff4cf' : '#ff7a6b' });
    }
  } else for (const u of s.units) if (u.p === 0 && (u.ready || u.shock)) L.push({ i: u.i, c: '#fff4cf', fill: 0 });
  view.mark(L); const key = U.mode + (U.c || U.u || U.b) + (U.mode === 'basic' || paid()); if (U.mode && L.length && key !== U.kept) { U.kept = key; const all = L.map(l => l.i); requestAnimationFrame(() => { measure(); view.keep(all, .6); }); }
}

// ---- choices --------------------------------------------------------------
function idle() { U = { mode: null }; render(); }
function tapCard(id) {
  if (!P().alive) return; const c = cardOf(id); if (!c) return; A.play('tap');
  if (!mine() || s.act && U.mode !== 'power') { U.peek = null; if (!mine()) { $('#info').innerHTML = `<h3>${CARDS[c.k].name}</h3><p>${CARDS[c.k].d || UNITS[c.k].ab.d}</p>`; } return; }
  if (U.burn?.includes(id)) { U.burn = U.burn.filter(x => x !== id); render(); return; }
  if (U.mode && U.mode !== 'unit' && U.c !== id && !paid() && !c.cmd) { const need = U.mode === 'power' ? S.def(unit()).ab.e : null; if (need && c.e !== need) { A.play('no'); return; } U.burn = [...(U.burn || []), id]; render(); return; }
  if (s.act) return; if (U.c === id) return idle(); U = { mode: 'card', c: id, burn: [], rot: U.rot || 0 }; render();
}
function tapBasic(b) { A.play('tap'); if (!mine() || s.act) { $('#info').innerHTML = `<h3>${BASICS[b].name}</h3><p>${BASICS[b].d}</p>`; return; } if (U.b === b) return idle(); U = { mode: 'basic', b, burn: [], rot: 0, size: 2 }; learn('build'); render(); }
function tapHex(i, isTouch) {
  if (!s) return; if (!mine()) { U.peek = i; if (i >= 0) renderInfo(); return; }
  const lit = legal(i); if (lit) { if (isTouch && U.armed !== i) { U.armed = i; A.play('tap'); render(); return; } return go(i); }
  const u = i >= 0 && S.unitAt(s, i); if (u && u.p === 0 && !s.act) { A.play('tap'); U = { mode: 'unit', u: u.id, burn: [] }; return render(); }
  if (s.act) return; U = { mode: null, peek: i >= 0 ? i : null }; render();
}
function legal(i) { if (i < 0) return false; if (U.mode === 'basic') return !!U.tg?.includes(i); if (U.mode === 'card' || U.mode === 'power') return paid() && U.tg?.includes(i); if (U.mode === 'unit') return U.plan?.has(i) || (U.reach && S.canStand(U.reach, i)); return false; }
function go(i) {
  if (U.mode === 'basic') { if (S.afford(P(), basic(i), s)) return commit([basic(i)]); U.armed = i; A.play('no'); return render(); }
  if (U.mode === 'card') return commit([{ k: 'play', c: U.c, to: i, rot: U.rot || 0, burn: U.burn }]); if (U.mode === 'power') return commit([{ k: 'power', u: U.u, to: i, burn: U.burn }]);
  const u = unit(), p = U.plan.get(i); if (p !== undefined) return commit([...(p !== u.i ? [{ k: 'move', u: u.id, to: p }] : []), { k: 'strike', u: u.id, to: i }]); commit([{ k: 'move', u: u.id, to: i }]);
}
const ACT = {
  play: () => commit([{ k: 'play', c: U.c, to: null, burn: U.burn }]), ok: () => U.armed != null && go(U.armed), size: () => { U.size = (U.size || 2) >= BASICS.land.max ? 1 : U.size + 1; render(); }, rot: () => { U.rot = ((U.rot || 0) + 1) % 6; render(); }, burn: async () => { const id = U.c; U = { mode: null }; await commit([{ k: 'burn', burn: [id] }]); },
  power: () => { U = { mode: 'power', u: U.u, burn: [] }; render(); }, 'power!': () => commit([{ k: 'power', u: U.u, to: null, burn: U.burn }]), back: () => { U = { mode: 'unit', u: U.u, burn: [] }; render(); }, steady: () => commit([{ k: 'steady', u: U.u }]),
};
function mainBtn() { if (!mine()) return; if (s.act) return commit([{ k: 'done' }]); if (U.mode) return idle(); commit([{ k: 'regroup' }]); }
$('#hud').addEventListener('click', e => { A.wake(); const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.basic) tapBasic(b.dataset.basic); else if (b.dataset.card) tapCard(+b.dataset.card); else if (b.dataset.act) { if (mine()) ACT[b.dataset.act](); } else if (b.id === 'main') mainBtn(); else if (b.id === 'menu') menu(); else if (b.id === 'speed') { prefs.fast = !prefs.fast; b.setAttribute('aria-pressed', prefs.fast); store('prefs', prefs); } else if (b.dataset.cam) ({ in: () => view.zoom(.8), out: () => view.zoom(1.25), turn: () => view.turn(Math.PI / 3) })[b.dataset.cam](); });

// ---- pointer and keys -----------------------------------------------------
const cv = $('#c'), ptr = new Map(); let moved = 0, pinch = 0;
cv.addEventListener('pointerdown', e => { A.wake(); touch = e.pointerType !== 'mouse'; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (ptr.size === 1) moved = 0; pinch = 0; });
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { touch = false; const i = view.pick(e.clientX, e.clientY); if (i !== hover) { hover = i; if (s && mine()) { lights(); if (legal(i)) { U.armed = null; const o = $('#info .odds'), t = hint(i); if (o) o.textContent = t; else $('#acts').insertAdjacentHTML('beforebegin', `<p class="odds"></p>`), $('#info .odds').textContent = t; } else if (!U.mode) { U.peek = i >= 0 ? i : null; renderInfo(); } else renderInfo(); } cv.style.cursor = s && mine() && (legal(i) || (i >= 0 && S.unitAt(s, i)?.p === 0)) ? 'pointer' : ''; } } return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) view.zoom(pinch / d); pinch = d; moved = 99; view.pan(dx / 2, dy / 2); } else if (moved > 9) { if (p.b === 2) view.turn(-dx * .006, dy * .004); else view.pan(dx, dy); }
});
const up = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (e.type === 'pointerup' && moved <= 9 && !ptr.size && p.b !== 2 && !$('#hud').hidden) tapHex(view.pick(e.clientX, e.clientY), e.pointerType !== 'mouse'); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('wheel', e => { e.preventDefault(); view.zoom(Math.exp(clampW(e.deltaY) * .0016)); }, { passive: false }); const clampW = d => Math.max(-120, Math.min(120, d));
for (const n of ['touchstart', 'touchmove']) cv.addEventListener(n, e => e.preventDefault(), { passive: false }); addEventListener('gesturestart', e => e.preventDefault());
addEventListener('keydown', e => {
  if ($('#hud').hidden || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(); if ($('#ui').innerHTML) { if (k === 'escape' && $('#ui .menu')) $('#ui').innerHTML = ''; return; }
  if (k === 'q') view.turn(-Math.PI / 6); else if (k === 'e') view.turn(Math.PI / 6); else if (k === 'escape') { if (U.mode && !s.act) idle(); else if (U.mode === 'power') ACT.back(); else menu(); } else if (k === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!U.mode || s.act) mainBtn(); } else if (k === 'r' && mine() && (U.mode === 'card' || U.mode === 'basic')) ACT.rot(); else if (k === 'b') tapBasic('bridge'); else if (k === 'l') tapBasic('land'); else if (k === 'u') tapBasic('up'); else if (k >= '1' && k <= '9') { const c = P().hand[+k - 1]; if (c) tapCard(c.id); }
});

// ---- first-match coaching -------------------------------------------------
const TIPS = [
  ['unit', () => mine() && !U.mode, 'Your token came out of the bag, so you get one action. Pick your commander, the big one on the lit base.'],
  ['move', () => mine() && U.mode === 'unit', 'Lit hexes are in reach. Red marks something you can strike. Head for the gap that faces the centre.'],
  ['build', () => mine() && !U.mode && s.tokens > 1, 'Bridge, Raise land and Upgrade core are yours every turn and never run out. Bridge the gap to the next island for 1 energy a hex. Short of energy? Tap cards in your hand to burn them.'],
  ['card', () => mine() && !U.mode && s.tokens > 1, 'Now try a card. Each also burns for the coloured energy at its corner.'],
  ['burn', () => mine() && U.mode === 'card' && !paid(), 'You are short. Tap other cards to burn them, and the targets light up once you can pay. Your hand refills to 5 each round.'],
  ['wake', () => mine() && !U.mode && s.round >= 2, 'Grey cores belong to nobody. Keep a unit beside one until the round ends and it wakes for you. You deploy units near cores, and every 2 more cores add a token to the bag.'],
  ['claim', () => mine() && !U.mode && (s.claim >= 0 || s.round >= 4), 'Start a round with enough cores and you claim the sky. Keep them for the full round and you win. Rivals can too, so watch the counts at the top.'],
];
let seen = load('coach') || [], tip = null;
function learn(k) { if (!seen.includes(k)) { seen.push(k); store('coach', seen); } if (tip?.[0] === k) { tip = null; $('#coach').hidden = true; } }
function coach() { const el = $('#coach'); if (tip && !tip[1]()) { if (tip[0] === 'unit' || tip[0] === 'move' || tip[0] === 'burn') { seen.push(tip[0]); store('coach', seen); tip = null; } } if (!tip) { tip = TIPS.find(t => !seen.includes(t[0]) && t[1]()) || null; } if (el.hidden = !tip || !tip[1]()) return; el.innerHTML = '<span></span><button>Got it</button>'; el.firstChild.textContent = tip[2]; el.lastChild.onclick = e => { e.stopPropagation(); seen.push(tip[0]); store('coach', seen); tip = null; coach(); }; }

// ---- screens --------------------------------------------------------------
const HOW = `<h3>Tokens</h3><p>Everyone's tokens go in one bag. When yours is drawn, take one action: play a card, activate a unit, or regroup to draw a card. The bag refills when it is empty. You put in 4 tokens, plus 1 for every 2 cores beyond your first.</p>
<h3>Energy</h3><p>Cores and dynamos make energy each round. Burn any card, at any time in your action, for the colour at its corner. Bridge, Raise land and Upgrade core are always there and never run out. Bridges and land cost 1 energy a hex. Cards take any mix. Paying part of the cost in the surge colour adds the surge effect. Unit powers need their own colour.</p>
<h3>Fighting</h3><p>A unit moves, then strikes or uses its power, once a round. Each die that shows 4 or more does 1 damage. Armour and cover each make that 1 harder, high ground 1 easier. Units roll 2 extra dice against cores. A unit that destroys something or takes a core by striking becomes a veteran, up to twice: 1 more die, 1 more health, and all wounds healed. Shocked units cannot act until you spend a token on them.</p>
<h3>Land</h3><p>Units deploy within 2 hexes of your cores, or further from upgraded ones. A grey core wakes for whoever has the only units beside it when the round ends. Break an enemy core to take it with its whole island. A unit left over the void falls unless it can fly. A fallen commander returns to hand.</p>
<h3>Winning</h3><p>Start a round holding 7 cores (6 with two rivals) and you claim the sky. Still hold them when the next round starts and you win. Cores you found with a Horizon Anchor count. Drop below the line at any moment and the claim breaks. You also win by being the last commander with a core.</p>`;
function overlay(html, cls = 'menu') { $('#ui').innerHTML = `<div class="screen ${cls}"><div class="panel">${html}</div></div>`; return $('#ui'); }
function menu() {
  const u = overlay(`<h2>Paused</h2><div class="row"><button class="btn go" data-m="back">Resume</button><button class="btn" data-m="how">How to play</button><button class="btn" data-m="snd">Sound: ${A.audio.on ? 'on' : 'off'}</button><button class="btn" data-m="fast">Rivals: ${prefs.fast ? 'fast' : 'normal'}</button><button class="btn" data-m="quit">Leave match</button></div><p>Your match is saved after every action.</p><p><b>${fac(0).name}.</b> ${fac(0).trait}</p>`);
  u.onclick = e => { const m = e.target.dataset.m; if (m === 'back') u.innerHTML = ''; if (m === 'how') { overlay(`<h2>How to play</h2>${HOW}<div class="row"><button class="btn go" data-m="back">Back to the match</button></div>`); } if (m === 'snd') { prefs.sound = A.audio.on = !A.audio.on; store('prefs', prefs); menu(); } if (m === 'fast') { prefs.fast = !prefs.fast; $('#speed').setAttribute('aria-pressed', prefs.fast); store('prefs', prefs); menu(); } if (m === 'quit') title(); };
}
function finish() {
  const won = s.win === 0; busy = false; U = { mode: null }; store('save', null); view.sync(s); render(); A.play(won ? 'win' : 'lose'); banner(''); $('#banner').classList.remove('on'); view.goal.dist = 40; const g = gen;
  setTimeout(() => { if (g !== gen) return; const u = overlay(`<h2 class="big">${won ? 'The sky is yours' : 'The sky is lost'}</h2><p>${won ? (s.how === 'land' ? 'You held your claim for a full round.' : 'Yours is the last core burning.') : s.win > 0 ? `${fac(s.win).name} ${s.how === 'land' ? 'held its claim for a full round.' : 'took every core.'}` : 'Your last core is gone.'}</p><table><tr><th>Commander</th><th>Units destroyed</th><th>Cores taken</th></tr>${s.players.map(p => `<tr><td style="color:${fac(p.id).color}">${fac(p.id).name}</td><td>${p.kills}</td><td>${p.caps}</td></tr>`).join('')}</table><p>${s.round} rounds.</p><div class="row"><button class="btn go" data-m="again">Play again</button><button class="btn" data-m="title">Change faction</button></div>`, ''); u.onclick = e => { const m = e.target.dataset.m; if (m === 'again') begin(); if (m === 'title') title(); }; }, 1500);
}
let demo = 0;
function title() {
  gen++; s = null; $('#hud').hidden = $('#dice').hidden = true; $('#banner').classList.remove('on'); const d = S.newGame({ seed: 20 + demo++, factions: ['ver', 'nez', 'imp'], human: false }); view.clear(); view.sync(d); view.mark([]); view.select(null); view.preview(null); view.lift = 0;
  Object.assign(view.goal, { x: 0, z: 0, pitch: .62, dist: innerWidth < innerHeight ? 44 : 33 }); let save = load('save'); if (save && save.v !== 2) { store('save', null); save = null; } // older rules
  const u = $('#ui'); u.innerHTML = `<div class="screen" id="title"><div class="in"><h1>Horizon's Edge</h1><p class="lead">Raise islands, bridge the void and win the sky one core at a time.</p>
    <div id="facs">${Object.entries(FACTIONS).map(([k, f]) => `<button data-f="${k}" style="--c:${f.color}"><img alt="" src="${art[f.cmd]}"><span>${f.name}</span></button>`).join('')}</div><p id="fline"></p>
    <div class="opts"><div role="group" aria-label="Rivals"><button data-r="1">1 rival</button><button data-r="2">2 rivals</button></div><div role="group" aria-label="Difficulty"><button data-l="0">Calm</button><button data-l="1">Steady</button><button data-l="2">Sharp</button></div></div>
    <div class="row">${save ? '<button class="btn go" data-m="resume">Resume match</button><button class="btn" data-m="go">New match</button>' : '<button class="btn go" data-m="go">Start match</button>'}<button class="btn" data-m="how">How to play</button></div><p><a href="../">All experiments</a></p></div></div>`;
  const mark = () => { for (const b of u.querySelectorAll('[data-f]')) b.setAttribute('aria-pressed', b.dataset.f === prefs.f); for (const b of u.querySelectorAll('[data-r]')) b.setAttribute('aria-pressed', +b.dataset.r === prefs.rivals); for (const b of u.querySelectorAll('[data-l]')) b.setAttribute('aria-pressed', +b.dataset.l === prefs.level); const f = FACTIONS[prefs.f]; $('#fline').innerHTML = `${f.line} <b>${f.trait}</b>`; }; mark();
  u.onclick = e => { A.wake(); const b = e.target.closest('button'); if (!b) return; A.play('tap'); const { f, r, l, m } = b.dataset; if (f) prefs.f = f; if (r) prefs.rivals = +r; if (l) prefs.level = +l; if (m === 'go') return begin(); if (m === 'resume') return start(save); if (m === 'how') { overlay(`<h2>How to play</h2>${HOW}<div class="row"><button class="btn go" data-m="t">Back</button></div>`, ''); return; } if (m === 't') return title(); store('prefs', prefs); mark(); };
}

// The permanent cards sit beside the hand, or up the left edge on smaller screens.
const narrow = matchMedia('(max-width:1120px)'), seat = () => { (narrow.matches ? $('#mid') : $('#middle')).prepend($('#always')); if (s) renderHand(); }; narrow.addEventListener('change', seat); seat();

// ---- loop -----------------------------------------------------------------
let last = performance.now();
function tick(now) { const d = Math.min(.05, (now - last) / 1000); last = now; if (!s) view.turn(d * .05); view.frame(d); requestAnimationFrame(tick); }
$('#speed').setAttribute('aria-pressed', prefs.fast); title(); requestAnimationFrame(tick);
if (new URLSearchParams(location.search).has('debug')) window.game = { view, S, think, get s() { return s; }, get busy() { return busy; }, get U() { return U; }, start, run, next: () => next(gen), art };
