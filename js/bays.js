// Which cars stand in the house and in which colours. A tap on a place, then its paint, or a tap on another car.
// the small pictures of the cars, all in one file
let at = 0, PICS = null; export const pictures = () => (PICS ||= fetch('./models/pics.json').then((r) => r.json()).catch(() => ((PICS = null), {})));
export function bays(el, { places, cars, mine, esc, set, go, drive, main, look, paint, paints, finishes }) { // drive(place): off at once, main(place): into the middle; places: [{ name, id }], set(place, car or ''): puts it there; look(car): its colours, paint(car, change)
  if (go != null) at = go; at = Math.min(at, places.length - 1); const P = places[at], where = (id) => places.findIndex((p) => p.id === id), pic = (id) => (id ? `<img data-pic="${id}" alt="">` : '<i></i>'), name = (id) => cars.find((c) => c.id === id)?.name || 'Empty', bike = (id) => !!cars.find((c) => c.id === id)?.bike;
  const L = P.id && look && paint ? look(P.id) : null; el.innerHTML = `<div class="spots">${places.map((p, i) => `<button data-p="${i}" class="${i === at ? 'sel' : ''}" aria-pressed="${i === at}">${pic(p.id)}<span><small>${p.name}</small>${esc(name(p.id))}</span></button>`).join('')}</div>
    ${P.id && drive ? `<div class="take"><button class="pri" data-do="drive">${bike(P.id) ? 'Ride this bike' : 'Drive this car'}</button><button data-do="main">${bike(P.id) ? 'Make it the main bike' : 'Make it the main car'}</button></div>` : ''}
    ${L ? `<h4>Colours of the ${esc(name(P.id))}</h4><div class="tint">${paints.map((c) => `<button class="sw${c === L.color ? ' sel' : ''}" style="background:${c}" data-t="${c}" aria-label="Paint ${c}"></button>`).join('')}</div>
    <div class="tint"><label>Any paint <input type="color" data-k="color" value="${L.color}"></label><label>Second colour <input type="color" data-k="accent" value="${L.accent}"></label><label>Rims <input type="color" data-k="rims" value="${L.rims}"></label><label>Finish <select data-k="finish">${Object.entries(finishes).map(([k, v]) => `<option value="${k}"${k === L.finish ? ' selected' : ''}>${v}</option>`).join('')}</select></label>${bike(P.id) ? '' : `<label>Window tint <input type="range" min="0" max="100" data-k="tint" value="${Math.round(L.tint * 100)}"></label>`}</div>` : ''}
    <h4 class="put">Put here: ${P.name}</h4><div class="pickcar">${cars.map((c) => { const w = where(c.id), own = c.id === mine; return `<button data-c="${c.id}" class="${c.id === P.id ? 'sel' : ''}"${own ? ' disabled' : ''}>${pic(c.id)}<span>${esc(c.name)}${own ? '<small>In the middle, ready to drive</small>' : w >= 0 && w !== at ? `<small>Now at ${places[w].name.toLowerCase()}, they swap</small>` : ''}</span></button>`; }).join('')}<button data-c=""${P.id ? '' : ' class="sel"'}><i></i><span>Leave it empty</span></button></div>`;
  const pics = [...el.querySelectorAll('[data-pic]')]; pictures().then((P) => pics.forEach((i) => { if (P[i.dataset.pic]) i.src = 'data:image/webp;base64,' + P[i.dataset.pic]; }));
  const again = (n) => { const box = el.parentElement, y = box.scrollTop, x = el.firstElementChild.scrollLeft; bays(el, { places: n || places, cars, mine, esc, set, drive, main, look, paint, paints, finishes }); box.scrollTop = y; el.firstElementChild.scrollLeft = x; };
  if (go) { const q = el.querySelector('.spots .sel'); q.parentElement.scrollLeft = q.offsetLeft - q.parentElement.offsetLeft - 60; }
  el.querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { paint(P.id, { color: b.dataset.t }); again(); })); el.querySelectorAll('[data-k]').forEach((q) => (q.onchange = () => { paint(P.id, { [q.dataset.k]: q.type === 'range' ? +q.value / 100 : q.value }); again(); }));
  el.querySelectorAll('[data-do]').forEach((b) => (b.onclick = () => (b.dataset.do === 'drive' ? drive(at) : main(at))));
  el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { at = +b.dataset.p; again(); })); el.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => again(set(at, b.dataset.c))));
}

// ---------- all cars at once: a window over the garage with a picture of every car, so nothing has to load before one sees it ----------
// x: { el, esc, cars(): the ones to choose from, more(): [{ c, note }] still to be bought, now(): the chosen one, rate(c), pick(c), buy() }
// Keys: arrows, Enter, Escape. Controller: Y opens it, stick or D-pad moves, A takes the car, B closes
export class Picker {
  constructor(x) {
    this.x = x; this.open = this.wait = false; this.was = {}; this.next = 0; const el = x.el;
    el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (e.target === el || b?.dataset.x != null) return this.close(); if (b?.dataset.kind) return this.draw(b.dataset.kind === 'bike'); if (b?.dataset.buy != null) { this.close(); return x.buy(); } if (b?.dataset.c) { const c = x.cars().find((q) => q.id === b.dataset.c); this.close(); if (c && c !== x.now()) x.pick(c); } });
    addEventListener('keydown', (e) => { if (!this.open) return; const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (d) this.move(...d); else if (e.code === 'Escape') this.close(); else if (!/^(Tab|Enter|Space)$/.test(e.code)) return; else { e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); }, true);
  }
  get on() { return this.open || this.wait; } // stays true until the button that closed it is let go, so that press does nothing else
  show() { if (this.open) return; this.open = true; this.back = document.activeElement; this.x.el.classList.add('on'); this.x.el.classList.toggle('keys', !!(this.was.a || this.was.y)); this.draw(!!this.x.now().bike); }
  close() { if (!this.open) return; this.open = false; this.x.el.classList.remove('on'); this.back?.focus?.({ preventScroll: true }); }
  draw(bike) {
    const { el, esc, cars, more, now, rate } = this.x, own = cars().filter((c) => !c.bike === !bike), rest = more().filter((m) => !m.c.bike === !bike), me = now(), all = [...cars(), ...more().map((m) => m.c)], kinds = [false, true].filter((k) => all.some((c) => !c.bike === !k));
    const tile = (c, note) => { const r = rate(c); return `<button ${note ? 'aria-disabled="true"' : `data-c="${c.id}"`} class="${c === me ? 'sel' : ''}"${c === me ? ' aria-current="true"' : ''}><img data-pic="${c.id}" alt=""><span><b>${esc(c.name)}</b><small>${note || (c === me ? 'Chosen now' : '')}</small></span><em class="rate"><b class="${r.c}">${r.c}</b><span>${r.n}</span></em></button>`; };
    el.innerHTML = `<div class="panel" role="dialog" aria-label="All cars"><div class="pkTop">${kinds.length > 1 ? `<div class="seg">${kinds.map((k) => `<button data-kind="${k ? 'bike' : 'car'}" class="${k === bike ? 'sel' : ''}" aria-pressed="${k === bike}">${k ? 'Motorcycles' : 'Cars'} ${all.filter((c) => !c.bike === !k).length}</button>`).join('')}</div>` : `<h3>All cars</h3>`}<button class="sm" data-x>Close</button></div>
      <div class="pkB bays"><div class="pickcar">${own.map((c) => tile(c)).join('')}</div>${rest.length ? `<div class="pkBuy"><h4>Not yours yet</h4><button class="sm" data-buy>Go to the car market</button></div><div class="pickcar">${rest.map((m) => tile(m.c, m.note)).join('')}</div>` : ''}</div></div>`;
    pictures().then((P) => el.querySelectorAll('[data-pic]').forEach((i) => { if (P[i.dataset.pic]) i.src = 'data:image/webp;base64,' + P[i.dataset.pic]; }));
    const s = el.querySelector('.pkB .sel') || el.querySelector('[data-c]'); s?.scrollIntoView({ block: 'center' }); s?.focus({ preventScroll: true });
  }
  move(dx, dy) { // to the nearest button in that direction, also up to the tabs and the close button
    const { el } = this.x; el.classList.add('keys'); const l = [...el.querySelectorAll('button:not(:disabled)')], a = el.contains(document.activeElement) ? document.activeElement : null; if (!a) return l.find((b) => b.dataset.c)?.focus();
    const R = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = R(a); let best = null, d = 1e9;
    for (const b of l) { if (b === a) continue; const [u, v] = R(b), f = (u - x) * dx + (v - y) * dy, s = Math.abs(dx ? v - y : u - x); if (f < 8 || dx && s > 40) continue; const k = f + s * 2; if (k < d) { d = k; best = b; } }
    if (!best && dx && a.closest('.pickcar')) best = l.filter((b) => b.closest('.pickcar'))[l.filter((b) => b.closest('.pickcar')).indexOf(a) + dx]; // the end of a row goes on in the next one
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); }
  }
  pad(may, now) { // every picture; may: the garage menu is up, so Y may open it
    if (!may && !this.on) { this.was.y = true; return; } const g = navigator.getGamepads?.()[0]; if (!g) { this.wait = false; return; }
    const p = (i) => !!g.buttons[i]?.pressed, w = this.was, B = { a: p(0), b: p(1), y: p(3) }, ax = g.axes[0] || 0, ay = g.axes[1] || 0, dx = p(15) || ax > 0.55 ? 1 : p(14) || ax < -0.55 ? -1 : 0, dy = dx ? 0 : p(13) || ay > 0.55 ? 1 : p(12) || ay < -0.55 ? -1 : 0, dir = dx * 3 + dy;
    this.was = { ...B, dir }; if (this.wait) { this.wait = B.a || B.b || B.y; return; }
    if (!this.open) { if (B.y && !w.y) { this.show(); this.x.el.classList.add('keys'); } return; }
    if (B.b && !w.b || B.y && !w.y) this.close(); else if (B.a && !w.a) (this.x.el.contains(document.activeElement) ? document.activeElement : null)?.click(); else if (dir && (dir !== w.dir || now > this.next)) { this.next = now + (dir !== w.dir ? 380 : 130); this.move(dx, dy); }
    if (!this.open) this.wait = true;
  }
}
