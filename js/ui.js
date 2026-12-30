// Menus built around the race: career, track list, parts shop and the results screen.
import { daily, TYPES, CHAPTERS, ORDER, PARTS, fitted, rating, targets, pace } from './career.js';
import { buildPath } from './track.js';

export const icon = (t, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${TYPES[t]?.icon || ''}"/></svg>`;
const STAR = '<path d="M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6l-5.9 3.2 1.2-6.6L2.5 9.6l6.6-.9z"/>';
export const stars = (n, cls = '') => `<span class="stars ${cls}" aria-label="${n} of 3 medals">${[1, 2, 3].map((i) => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}">${STAR}</svg>`).join('')}</span>`;
export const goalText = (T, i, fmt) => (T.kind === 'place' ? T.label[i] : T.kind === 'time' ? (T.at[i] > 1e6 ? 'Escape' : fmt(T.at[i])) : T.kind === 'speed' || T.kind === 'count' ? `${T.at[i]}` : T.at[i].toLocaleString('en'));

// small drawing of a track's shape, made once per track while the list is on screen
const shapes = {};
export function outline(track) {
  if (shapes[track.id]) return shapes[track.id]; const p = buildPath(track), S = p.samples; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const s of S) { x0 = Math.min(x0, s.p.x); x1 = Math.max(x1, s.p.x); z0 = Math.min(z0, s.p.z); z1 = Math.max(z1, s.p.z); }
  const k = 88 / Math.max(x1 - x0, z1 - z0, 1), ox = (100 - (x1 - x0) * k) / 2, oz = (100 - (z1 - z0) * k) / 2, st = Math.max(2, Math.floor(S.length / 220)), P = (s) => `${(100 - ox - (s.p.x - x0) * k).toFixed(1)} ${(oz + (s.p.z - z0) * k).toFixed(1)}`; let d = ''; for (let i = 0; i < S.length; i += st) d += (i ? 'L' : 'M') + P(S[i]); if (p.closed) d += 'Z';
  const out = { d, start: P(S[0]).split(' '), len: p.length, top: S.reduce((a, s) => Math.max(a, s.p.y), 0), par: pace(p).lap }; if (!String(track.id).startsWith('custom')) shapes[track.id] = out; return out;
}
export const shapeSvg = (o, a = '#ff6a1f', b = '#36e2ff') => `<svg class="shape" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="g${a.slice(1)}${b.slice(1)}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="${o.d}" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="7" stroke-linejoin="round"/><path d="${o.d}" fill="none" stroke="url(#g${a.slice(1)}${b.slice(1)})" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${o.start[0]}" cy="${o.start[1]}" r="4" fill="#fff"/></svg>`;
function lazyShapes(root, find) { const els = [...root.querySelectorAll('[data-shape]')]; let i = 0; const go = () => { const e = els[i++]; if (!e || !e.isConnected) return; const t = find(e.dataset.shape); if (t) { const o = outline(t); e.innerHTML = shapeSvg(o, t.theme?.a, t.theme?.b); const l = e.parentElement.querySelector('.len'); if (l) l.textContent = `${(o.len / 1000).toFixed(1)} km`; } setTimeout(go, shapes[els[i]?.dataset.shape] ? 0 : 25); }; go(); }

const PICS = 'harbor ring skyline loops tubes insane wall grandprix speedway crossover descent highway rooftops gravity airtime stratos redstone rattle raven gannet'.split(' ');
export const pic = (t) => (!PICS.includes(t.id) ? '' : ` style="--pic:url(img/${t.id}.jpg)"`); // a picture taken on the track itself
export function badge(C) { return `<div class="wallet"><span class="lvl" title="Driver level"><b>${C.level}</b><i style="--p:${(C.progress * 100).toFixed(0)}%"></i></span><span class="cr">${C.d.credits.toLocaleString('en')}<small>cr</small></span><span class="st"><svg viewBox="0 0 24 24">${STAR}</svg>${C.stars}</span></div>`; }

export function renderCareer(el, x, open) { // x: { career, esc, presets, pick(ev) }
  const C = x.career, nx = C.next(); if (open == null) open = nx ? nx.chapter : 0; const ch = CHAPTERS[open];
  const D = daily(), dt = x.presets.find((p) => p.id === D.track), done = C.d.day?.n === D.daily ? C.d.day.medal : 0, run = C.d.day && C.d.day.n >= D.daily - 1 ? C.d.day.run : 0; // a fresh one every day
  el.innerHTML = `<button class="card evc day"${pic(dt)} data-day><span class="tx"><span class="k">${icon(D.type)}Daily challenge${run > 1 ? ` · ${run} days in a row` : ''}</span><h3>${TYPES[D.type].name}: ${x.esc(dt.name)}</h3><span class="ft">${stars(done)}<span class="pay">${done ? 'Done. New one tomorrow' : `${(Math.round(D.pay * 1.2) + 800).toLocaleString('en')} cr`}</span></span></span></button><div class="chaps" role="tablist">${ORDER.map((i, n) => [CHAPTERS[i], i, n]).map(([c, i, n]) => `<button role="tab" aria-selected="${i === open}" class="${i === open ? 'sel' : ''}${C.open(i) ? '' : ' locked'}" data-c="${i}"><b>${n + 1}</b><span>${x.esc(c.name)}</span></button>`).join('')}</div>
    <div class="chead"><h3>${x.esc(ch.name)}</h3><p class="muted">${C.open(open) ? x.esc(ch.blurb) + (x.about?.(ch.events[0].tier) || '') : `Opens at ${ch.need} medals. You have ${C.stars}.`}</p></div>
    <div class="cards">${ch.events.map((e) => { const t = x.presets.find((p) => p.id === e.track), T = TYPES[e.type], ok = C.open(open); return `<button class="card evc${ok ? '' : ' locked'}${nx === e ? ' next' : ''}"${pic(t)} data-e="${e.id}" ${ok ? '' : 'disabled'}><span class="shp" data-shape="${t.id}"></span><span class="tx"><span class="k">${icon(e.type)}${T.name}</span><h3>${x.esc(e.name)}</h3><p>${x.esc(t.name)} · ${e.time}${(e.laps || (t.laps > 1 ? t.laps : 0)) > 1 ? ` · ${e.laps || t.laps} laps` : ''}</p><span class="ft">${stars(C.d.stars[e.id] || 0)}<span class="pay">${Math.round(e.pay * 1.2).toLocaleString('en')} cr</span></span></span></button>`; }).join('')}</div>`;
  el.querySelector('[data-day]').onclick = () => x.pick(D); el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => renderCareer(el, x, +b.dataset.c))); el.querySelectorAll('[data-e]').forEach((b) => (b.onclick = () => x.pick(ch.events.find((e) => e.id === b.dataset.e))));
  el.querySelector('.chaps .sel')?.scrollIntoView?.({ inline: 'center', block: 'nearest' }); lazyShapes(el, (id) => x.presets.find((p) => p.id === id));
}

export function renderTracks(el, x) { // x: { list:[{t,user}], best, fmt, esc, act(kind, t, user) }
  el.innerHTML = x.list.map(({ t, user }, i) => `<div class="card trk" data-i="${i}"${pic(t)}><button class="hit" data-a="race" aria-label="Race ${x.esc(t.name)}"></button><span class="shp" data-shape="${x.esc(String(t.id))}"></span><span class="tx"><span class="k">${x.esc(t.kind || 'Custom')}${t.laps > 1 ? ` · ${t.laps | 0} laps` : ''} · <span class="len"></span></span><h3>${x.esc(t.name)}</h3><p>${x.esc(t.desc || '')}</p><span class="ft">${x.best[t.id] ? `<span class="best">Best ${x.fmt(x.best[t.id])}</span>` : '<span class="muted">No time yet</span>'}<span class="acts">${t.west ? '' : `<button class="sm" data-a="edit">${user ? 'Edit' : 'Copy'}</button>`}${user ? '<button class="sm" data-a="del">Delete</button>' : ''}</span></span></span></div>`).join('');
  el.querySelectorAll('[data-a]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const { t, user } = x.list[+b.closest('.card').dataset.i]; x.act(b.dataset.a, t, user); })); lazyShapes(el, (id) => x.list.find(({ t }) => String(t.id) === id)?.t);
}

export function renderParts(el, x) { // x: { career, spec, buy(part) }
  const C = x.career, up = C.ups(x.spec.id), now = rating(fitted(x.spec, up));
  el.innerHTML = `<div class="parts">${Object.entries(PARTS).map(([k, p]) => { const n = up[k] || 0, cost = n < 3 ? C.cost(n) : 0, after = n < 3 ? rating(fitted(x.spec, { ...up, [k]: n + 1 })).n - now.n : 0; return `<button class="part" data-k="${k}" ${n >= 3 || C.d.credits < cost ? 'aria-disabled="true"' : ''}><b>${p.name}</b><span class="pips">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><small>${p.desc}</small><span class="cost">${n >= 3 ? 'Fully fitted' : `${cost.toLocaleString('en')} cr <em>+${after}</em>`}</span></button>`; }).join('')}</div>`;
  el.querySelectorAll('.part').forEach((b) => (b.onclick = () => { if (b.getAttribute('aria-disabled')) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; } x.buy(b.dataset.k); }));
}
export function goalsHtml(T, best, fmt) { return `<div class="goals">${[2, 1, 0].map((i) => `<span class="g${i}${best > i ? ' got' : ''}"><b>${['Bronze', 'Silver', 'Gold'][i]}</b>${goalText(T, i, fmt)}</span>`).join('')}</div>`; }

export function renderResults(el, r, x) { // r: { title, medal, big, rows, pay, prev }, x: { fmt, tick }
  el.innerHTML = `<div class="rmed">${stars(r.medal, 'big')}</div><h2>${r.title}</h2><div class="rbig">${r.big}</div>${r.note ? `<p class="rnote">${r.note}</p>` : ''}<dl class="rrows">${r.rows.map(([a, b, c]) => `<div${c ? ' class="hi"' : ''}><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${r.pay ? `<div class="pay2">${r.pay.lines.map(([a, b], i) => `<div style="animation-delay:${0.5 + i * 0.16}s"><span>${a}</span><b>+${b.toLocaleString('en')}</b></div>`).join('')}<div class="tot" style="animation-delay:${0.6 + r.pay.lines.length * 0.16}s"><span>Credits</span><b id="rCr">0</b></div></div><div class="xpbar"><span>Level ${r.level}</span><i><u style="width:${(r.xp * 100).toFixed(0)}%"></u></i></div>` : ''}`;
  if (r.pay) { const t0 = performance.now(), e = el.querySelector('#rCr'), run = () => { if (!e.isConnected) return; const k = Math.min(1, Math.max(0, (performance.now() - t0 - 700) / 900)); e.textContent = Math.round(r.pay.total * (1 - (1 - k) ** 3)).toLocaleString('en'); if (k < 1) setTimeout(run, 30); }; run(); }
}
export { TYPES, CHAPTERS, targets, rating, fitted, PARTS };
