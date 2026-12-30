// The takeover in the career: your own gang with its name, colour and sign, the racer you play, the bosses, the car market, and what to do next.
import { GANGS, bossRace } from './turf.js';
import { STREET } from './career.js';
import { CLASSES, forSale, priceOf, tierOf, stock } from './market.js';
import { fitted, rating } from './career.js';
import { PEOPLE } from './person.js';
import { pictures } from './bays.js';
import { clean } from './net.js';

// signs, drawn on a square of 24; what is inside twice is left out (evenodd)
export const SIGNS = {
  flame: 'M12 1.500c1.200 4.300 6.500 6.300 6.500 12.700a6.500 6.500 0 0 1-13 .2c0-3 1.900-4.600 2.300-7.400 1.700 1 2.600 2.100 2.800 3.700C12.100 8.400 12.500 5.100 12 1.500zM12 12.500c.3 2 2.600 2.900 2.600 5a2.600 2.600 0 0 1-5.200 0c0-2.100 2.200-2.800 2.600-5z',
  skull: 'M12 1.800a9 9 0 0 0-5.300 16.300v3.700h2.400v-2h1.700v2h2.400v-2h1.700v2h2.400v-3.700A9 9 0 0 0 12 1.800zM8.300 9.300a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400zM15.700 9.300a2.200 2.200 0 1 1 0 4.400 2.200 2.200 0 0 1 0-4.400zM12 14.200l1.300 2.600h-2.600z',
  star: 'M12 1.500l3 7 7.600.6-5.800 5 1.800 7.400-6.600-4-6.600 4 1.800-7.400-5.800-5 7.600-.6z',
  wings: 'M12 9.200C14 5.600 18 3.800 23.200 3.600c-.6 2.500-1.700 4.200-3.200 5 0 2.200-1.500 3.800-3.800 4.100-.7 2.100-2 3.200-2.700 3.400L12 21l-1.500-4.900c-.7-.2-2-1.300-2.700-3.400-2.300-.3-3.800-1.900-3.800-4.100-1.500-.8-2.600-2.500-3.200-5C6 3.800 10 5.600 12 9.200z',
  claw: 'M4.500 1.800c3.200 6 3.200 13.400-.8 20.400C10 17 11 8.500 4.500 1.800zM11 1.800c3.200 6 3.200 13.400-.8 20.400C16.500 17 17.500 8.500 11 1.800zM17.500 1.800c3.200 6 3.200 13.400-.8 20.400C23 17 24 8.500 17.500 1.800z',
  gem: 'M6.500 3h11L23 9.200 12 22 1 9.200zM8 5.200L5.200 8.600h4.300zM16 5.200l-1.500 3.400h4.300zM9.300 10.600L12 18.300l2.700-7.700z',
  arrows: 'M12 1.500l9 8.500v5l-9-8.500L3 15v-5zM12 9.500l9 8.500v5l-9-8.500L3 23v-5z',
  eye: 'M12 4.500C17 4.500 21 7.500 23.500 12 21 16.500 17 19.500 12 19.500S3 16.500.5 12C3 7.500 7 4.500 12 4.500zM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
};
export const COLOURS = ['#ffc53d', '#b6f23a', '#f2f4f8', '#2f6bff', '#e0102e', '#19e0c8'];
export const sign = (d, c, cls = '') => `<svg class="sgn ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="${c}" fill-rule="evenodd"/></svg>`;
export const mySign = (turf, cls) => sign(SIGNS[turf.me.sign] || SIGNS.flame, turf.me.color, cls);
export const STARTERS = ['leo', 'eva'];
export const racers = (turf) => (turf.champion ? PEOPLE : PEOPLE.filter((p) => STARTERS.includes(p.id)));
export const fill = (el) => pictures().then((P) => el.querySelectorAll('[data-pic]').forEach((i) => { if (P[i.dataset.pic]) i.src = 'data:image/webp;base64,' + P[i.dataset.pic]; }));
const cr = (n) => n.toLocaleString('en');

// ---------- founding the gang: who you are, what it is called, its colour and its sign ----------
export function renderFound(el, x) { // x: { turf, career, esc, who, save({ who, name, color, sign }), reset(), cancel() }
  const { turf, esc } = x, was = turf.d.me, held = turf.areas, D = { who: x.who || 'leo', name: was?.name || '', color: was?.color || COLOURS[0], sign: was?.sign || 'flame' }, l = racers(turf);
  el.innerHTML = `<div class="chead"><h3>${was ? 'Your racer and your gang' : 'Start your own gang'}</h3><p class="muted">${was ? 'You can change all of this at any time.' : `Eight gangs run this city. Take their areas, beat their bosses, and put your own name on the map.${held ? ` The ${held} ${held === 1 ? 'area' : 'areas'} you already hold will carry it.` : ''}`}</p></div>
    <h4>Your racer</h4><div class="who2${l.length > 2 ? ' many' : ''}">${l.map((p) => `<button data-w="${p.id}" aria-pressed="${p.id === D.who}"><img data-pic="p:${p.id}" alt=""><span>${p.name}</span></button>`).join('')}</div>${turf.champion ? '' : '<p class="muted small">The other eight lead the gangs. Beat them all and you can race as any of them.</p>'}
    <h4><label for="tkName">Name of your gang</label></h4><input type="text" id="tkName" maxlength="14" autocomplete="off" placeholder="Up to 14 letters" value="${esc(D.name)}"><p class="muted small bad" id="tkBad" role="alert"></p>
    <h4>Colour</h4><div class="tint">${COLOURS.map((c) => `<button class="sw" style="background:${c}" data-c="${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
    <h4>Sign</h4><div class="signs">${Object.keys(SIGNS).map((k) => `<button data-s="${k}" aria-label="Sign: ${k}">${sign(SIGNS[k], 'currentColor')}</button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="pri" id="tkGo" style="flex:1">${was ? 'Save' : 'Start'}</button>${was ? '<button id="tkNo">Cancel</button>' : ''}</div>${was ? '<p style="margin-top:18px"><button class="sm" id="tkZero">Start the career from zero</button></p>' : ''}`;
  const mark = () => { el.querySelectorAll('[data-w]').forEach((b) => { b.classList.toggle('sel', b.dataset.w === D.who); b.ariaPressed = b.dataset.w === D.who; }); el.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('sel', b.dataset.c === D.color)); el.querySelectorAll('[data-s]').forEach((b) => { b.classList.toggle('sel', b.dataset.s === D.sign); b.style.color = D.color; }); }; mark(); fill(el);
  for (const [k, f] of [['w', 'who'], ['c', 'color'], ['s', 'sign']]) el.querySelectorAll(`[data-${k}]`).forEach((b) => (b.onclick = () => { D[f] = b.dataset[k]; mark(); }));
  el.querySelector('#tkGo').onclick = () => { const raw = el.querySelector('#tkName').value.trim(), name = raw ? clean(raw).trim() : ''; if (name.length < 2) { el.querySelector('#tkBad').textContent = 'Your gang needs a name of at least 2 letters.'; el.querySelector('#tkName').focus(); return; } if (Object.values(GANGS).some((g) => g.name.toLowerCase() === name.toLowerCase())) { el.querySelector('#tkBad').textContent = 'That name is taken by another gang.'; return; } x.save({ ...D, name }); };
  el.querySelector('#tkNo')?.addEventListener('click', x.cancel); el.querySelector('#tkZero')?.addEventListener('click', (e) => { const b = e.target; if (b.dataset.sure) x.reset(); else { b.dataset.sure = 1; b.textContent = 'Tap again: this deletes your career cars, parts, credits, medals and areas'; } });
}

// ---------- the head of every page of the career ----------
export function nextStep({ turf, career }) { // what makes sense now: { k, title, text, go: ['race', e] | ['tab', name] }
  const th = turf.threat(); if (th) return { k: `${GANGS[th.gang].name} want it back`, title: `Defend ${th.zone.name}`, text: 'Win this race to keep the area.', race: th };
  const best = Math.max(...career.d.own.map(tierOf)), done = STREET.filter((e) => career.d.stars[e.id]).length, cheap = forSale().filter((c) => !career.owns(c.id) && tierOf(c.id) > best).sort((a, b) => priceOf(a.id) - priceOf(b.id))[0];
  if (cheap && best < 2 && career.d.credits >= priceOf(cheap.id)) return { k: 'You have enough money', title: 'Buy a faster car', text: `${cheap.name} for ${cr(priceOf(cheap.id))} credits, for example.`, tab: 'cars' };
  if (best < 1) { const e = STREET.find((q) => !career.d.stars[q.id]) || STREET.find((q) => career.d.stars[q.id] < 3); if (e) return { k: done ? 'Race for money' : 'First race', title: e.name, text: cheap ? `Old cars against old cars. ${cr(Math.max(0, priceOf(cheap.id) - career.d.credits))} more credits buy you something faster.` : 'Old cars against old cars.', race: e }; }
  const e = turf.next(); if (!e) return { k: 'The city is yours', title: 'You run every street', text: 'All eight bosses are beaten. Every racer is yours to play now.', tab: 'events' }; const G = GANGS[e.gang];
  return e.boss ? { k: `Boss race, ${G.name}`, title: `Beat ${G.boss}`, text: 'Win and the car is yours.', race: e, G } : { k: `Take over ${e.zone.name}`, title: e.name, text: `${turf.wins(e.zone)} of 2 wins against ${G.name}.`, race: e, G };
}
export function renderHead(el, x) { // x: { turf, career, esc, badge, who, spec, edit(), pick(e), tab(k), garage() }
  const { turf, career, esc } = x, S = nextStep(x), G = S.G, c = x.spec, r = rating(x.live);
  el.innerHTML = `${x.badge}<div class="crest"><img data-pic="p:${x.who}" alt=""><span>${mySign(turf)}<b style="color:${turf.me.color}">${esc(turf.me.name)}</b><small>${turf.areas} of ${turf.total} areas, ${turf.bosses.length} of ${Object.keys(GANGS).length} bosses beaten</small></span><button class="sm" data-h="edit">Edit</button></div>
    <button class="card next step" data-h="go"${G ? ` style="--g:${G.color}"` : ''}><span class="tx"><span class="k"${G ? ` style="color:${G.color}"` : ''}>${esc(S.k)}</span><h3>${esc(S.title)}</h3><p>${esc(S.text)}</p></span>${S.race?.boss ? `<img class="bp" data-pic="p:${G.who}" alt="">` : ''}</button>
    <div class="ride"><img data-pic="${c.id}" alt=""><span><b>${esc(c.name)}</b><small>Your car. Class ${r.c} ${r.n}</small></span><button class="sm" data-h="tune">Upgrade</button><button class="sm" data-h="garage">Garage</button></div>`; fill(el);
  const on = (k, f) => (el.querySelector(`[data-h=${k}]`).onclick = f); on('edit', x.edit); on('go', () => (S.race ? x.pick(S.race) : x.tab(S.tab))); on('garage', x.garage); on('tune', () => x.tune(c.id));
}

// ---------- the bosses ----------
export function bossRow(turf, esc) { return `<div class="bosses">${Object.entries(GANGS).map(([g, G]) => { const ok = turf.beaten(g), out = turf.open(bossRace(g)); return `<button data-b="${g}" class="${ok ? 'won' : out ? 'out' : ''}" style="--g:${G.color}"><img data-pic="p:${G.who}" alt=""><b>${esc(G.boss)}</b><small>${ok ? 'Beaten' : out ? 'Wants to race' : esc(G.name)}</small></button>`; }).join('')}</div>`; }

// ---------- the car market ----------
export function renderCars(el, x) { // x: { career, esc, ride(id), buy(id), tune(id) }
  const { career: C, esc } = x, wrap = (id) => C.d.mod?.[id]?.wrap, own = forSale().filter((c) => C.owns(c.id)), rate = (c, up) => { const r = rating(fitted(stock(c), up)); return `Class ${r.c} ${r.n}`; }, img = (c) => `<img data-pic="${wrap(c.id) ? 'b:' + wrap(c.id) : c.id}" alt="">`;
  const mine = (c) => `<div class="mcar${C.d.ride === c.id ? ' sel' : ''}">${img(c)}<span class="tx"><b>${esc(c.name)}</b><small>${CLASSES[tierOf(c.id)]}. ${rate(c, C.ups(c.id))}</small></span><span class="acts">${C.d.ride === c.id ? '<i>In use</i>' : `<button class="sm" data-r="${c.id}">Drive it</button>`}<button class="sm" data-t="${c.id}">Upgrade</button></span></div>`;
  const shop = (c) => { const p = priceOf(c.id), ok = C.d.credits >= p; return `<div class="mcar${ok ? '' : ' far'}">${img(c)}<span class="tx"><b>${esc(c.name)}</b><small>${rate(c)}. ${esc(c.blurb.split('. ')[0].replace(/\.$/, ''))}.</small></span><span class="acts"><button class="sm${ok ? ' pri' : ''}" data-buy="${c.id}"${ok ? '' : ' disabled'}>${cr(p)}</button></span></div>`; };
  el.innerHTML = `<h4>Your cars</h4><div class="market">${own.map(mine).join('')}</div>${CLASSES.map((n, t) => { const l = forSale().filter((c) => tierOf(c.id) === t && !C.owns(c.id)); return l.length ? `<h4>${n} cars for sale</h4><div class="market">${l.map(shop).join('')}</div>` : ''; }).join('')}`; fill(el);
  el.querySelectorAll('[data-r]').forEach((b) => (b.onclick = () => x.ride(b.dataset.r))); el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => x.tune(b.dataset.t)));
  el.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => { if (!b.dataset.sure) { el.querySelectorAll('[data-sure]').forEach((q) => { delete q.dataset.sure; q.textContent = cr(priceOf(q.dataset.buy)); }); b.dataset.sure = 1; b.textContent = 'Buy it?'; return; } x.buy(b.dataset.buy); }));
}
