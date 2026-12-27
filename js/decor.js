// The colours of the house: ready-made styles, and every surface on its own.
import { FLOORS, WALLS, WOODS, LOOK, STYLES } from './house.js';
const pic = (n) => `background-image:url(./models/house/tex/${n}.webp)`;
const LEDS = ['#ffa860', '#fff1dc', '#3aa0ff', '#28e0d0', '#7a5cff', '#ff2fb0', '#ff3a30', '#4cff7a'], LIGHTS = [['#ffd9b0', 'Warm'], ['#ffffff', 'Natural'], ['#dbe8ff', 'Cool']];
export function decor(el, look, set) {
  const L = { ...LOOK, ...look }, same = (s) => Object.keys(LOOK).every((k) => (s[k] ?? LOOK[k]) === L[k]), col = (k, n) => `<label>${n} <input type="color" data-c="${k}" value="${L[k]}"></label>`;
  const chips = (k, list) => `<div class="chips">${Object.entries(list).map(([id, o]) => `<button data-k="${k}" data-v="${id}" class="chip${L[k] === id ? ' sel' : ''}" aria-pressed="${L[k] === id}"><i style="${id === 'plain' ? 'background:#8a8d94' : pic(o.pic || id)}"></i>${o.name}</button>`).join('')}</div>`;
  const sw = (k, list) => `<div class="row sws">${list.map((c) => `<button class="sw${L[k] === c ? ' sel' : ''}" style="background:${c}" data-k="${k}" data-v="${c}" aria-label="Colour ${c}"></button>`).join('')}<input type="color" data-c="${k}" value="${L[k]}" aria-label="Own colour"></div>`;
  el.innerHTML = `<h4>Style</h4><div class="chips">${Object.entries(STYLES).map(([id, s]) => `<button data-s="${id}" class="chip${same(s) ? ' sel' : ''}"><i style="background:linear-gradient(135deg,${s.led} 0 34%,${s.ceil} 34% 67%,${s.sofa} 67%)"></i>${s.name}</button>`).join('')}</div>
    <h4>Floor</h4>${chips('floor', FLOORS)}<div class="row">${col('floorC', 'Floor tint')}</div>
    <h4>Floor upstairs</h4>${chips('floor2', FLOORS)}<div class="row">${col('floor2C', 'Floor tint')}</div>
    <h4>Walls behind the cars</h4>${chips('bays', WALLS)}<div class="row">${col('baysC', 'Wall tint')}</div>
    <h4>Stone walls and pillars</h4>${chips('stone', WALLS)}<div class="row">${col('stoneC', 'Stone tint')}</div>
    <h4>Wood slats</h4>${chips('wood', WOODS)}<div class="row">${col('woodC', 'Wood tint')}${col('ceil', 'Ceiling')}${col('metal', 'Metal')}</div>
    <h4>Light strips</h4>${sw('led', LEDS)}<h4>Room light</h4><div class="chips">${LIGHTS.map(([c, n]) => `<button class="chip${L.light === c ? ' sel' : ''}" data-k="light" data-v="${c}"><i style="background:${c}"></i>${n}</button>`).join('')}<label><input type="color" data-c="light" value="${L.light}" aria-label="Own room light"></label></div>
    <h4>Couches and rug</h4><div class="row">${col('sofa', 'Couches')}${col('leather', 'Leather')}${col('chairs', 'Chairs')}${col('rug', 'Rug')}${col('pillow', 'Pillows')}</div>
    <div class="row"><button class="sm" data-s="villa">Back to the start</button></div>`;
  const put = (o, draw = 1) => { const n = { ...L, ...o }; delete n.name; Object.assign(L, n); set(n); if (draw) { const y = el.scrollTop; decor(el, n, set); el.scrollTop = y; } };
  el.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => put({ ...LOOK, ...STYLES[b.dataset.s] }))); el.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => put({ [b.dataset.k]: b.dataset.v })));
  el.querySelectorAll('[data-c]').forEach((i) => { i.oninput = () => put({ [i.dataset.c]: i.value }, 0); i.onchange = () => put({ [i.dataset.c]: i.value }); });
}
