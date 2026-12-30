// The parts shop of the career: what there is to buy, what it costs, and the panel beside the car.
// Everything can be looked at on the car first. A part that was paid for once can be taken off and put back for free; paint is paid each time, as at a real painter.
import { stock } from './market.js';
import { fitted, rating, PARTS } from './career.js'; import { RIMS, canKit, canWing, canRim, canPipe, PIPESETS } from './kits.js';

const none = (name, desc) => ({ id: '', name, desc, price: 0 });
const KITS = [none('Standard body', 'As it left the factory'), { id: 'street', name: 'Street kit', desc: 'Lip, side skirts and rear corners', price: 1400 }, { id: 'track', name: 'Track kit', desc: 'Carbon splitter, fins, vents and diffuser', price: 3800 }, { id: 'wide', name: 'Wide body', desc: 'Bolted wide arches with the whole track kit', price: 8500 }];
const WINGS = [none('No extra wing', 'Clean boot lid'), { id: 'duck', name: 'Ducktail', desc: 'A lip in body colour', price: 600 }, { id: 'gt', name: 'GT wing', desc: 'Carbon blade on two stands', price: 1900 }, { id: 'twin', name: 'Twin wing', desc: 'Two blades on tall arms', price: 3600 }];
const WHEELS = [none('Standard rims', 'The ones it came with'), ...Object.entries(RIMS).map(([id, r]) => ({ id, name: r.name, desc: '', price: r.price }))];
const FINISH = { gloss: 0, metallic: 0, matte: 600, pearl: 1100, chrome: 2600 }, JOB = 250, RIMJOB = 120, FILM = 180, GLOW = 700;
const RIMCOLORS = [['#c9ced6', 'Silver'], ['#1b1c1f', 'Black'], ['#8a6a35', 'Bronze'], ['#d9a520', 'Gold'], ['#f1f2f0', 'White'], ['#c8101c', 'Red'], ['#1f4fd8', 'Blue'], ['#5b5f66', 'Graphite']];
const NEONS = ['#00e5ff', '#ff2bd6', '#7a2cff', '#22ff66', '#ff3b1f', '#ffb300'];
export const ownParts = (ups) => PIPESETS[Math.min(3, ups.exhaust || 0)]; // the tailpipes come with the exhaust

// A rival's parts: 0 is a plain car, 1 a little, 3 everything. The same seed always gives the same car
export function kitFor(level, seed = 1) {
  const r = (k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, of = (k, l) => l[Math.floor(r(k) * l.length)], w = Object.keys(RIMS); if (level <= 0) return {};
  if (level === 1) return { kit: r(1) < 0.5 ? 'street' : '', wing: r(2) < 0.4 ? 'duck' : '', wheel: r(3) < 0.7 ? of(4, w.slice(0, 3)) : '', rims: of(5, RIMCOLORS)[0], pipes: r(6) < 0.5 ? 'steel' : '' };
  if (level === 2) return { kit: of(1, ['street', 'track', 'track']), wing: of(2, ['duck', 'gt', '']), wheel: of(4, w.slice(1, 5)), rims: of(5, RIMCOLORS)[0], pipes: 'blue' };
  return { kit: of(1, ['track', 'wide', 'wide']), wing: of(2, ['gt', 'twin']), wheel: of(4, w.slice(2)), rims: of(5, RIMCOLORS)[0], pipes: 'cannon' };
}

const cr = (n) => n.toLocaleString('en') + ' cr';
export class Shop {
  // x: { el, career, paints, finishes, base(car) = the car's look without a trial, changed() = build the car again, look(where) = turn it, buzz(ok), close() }
  constructor(x) { this.x = x; this.car = null; this.on = false; this.tab = 'body'; this.trial = {}; }
  open(car) { this.car = car; this.on = true; this.trial = {}; this.tab = canKit(car) ? 'body' : 'power'; this.draw(); this.x.look(this.tab); }
  close() { this.on = false; this.trial = {}; this.car = null; }
  get mod() { return ((this.x.career.d.mod ||= {})[this.car.id] ||= {}); }
  get have() { return (this.mod.have ||= []); }
  // what the things being tried on would cost together
  bill() {
    const T = this.trial, B = this.x.base(this.car), l = [], has = (k, id) => !id || this.have.includes(k + ':' + id), item = (k, L) => { if (T[k] === undefined || T[k] === (B[k] || '')) return; const p = L.find((q) => q.id === T[k]); l.push([p.name, has(k, p.id) ? 0 : p.price]); };
    item('kit', KITS); item('wing', WINGS); item('wheel', WHEELS); const recolor = T.color && T.color !== B.color, refinish = T.finish && T.finish !== B.finish;
    if (recolor || refinish) l.push(['Paint job', JOB + FINISH[T.finish || B.finish || 'metallic']]); if (T.rims && T.rims !== B.rims) l.push(['Rim colour', RIMJOB]); if (T.tint != null && Math.abs(T.tint - B.tint) > 0.004) l.push(['Window film', FILM]);
    if (T.neonOn !== undefined && T.neonOn !== !!B.neonOn || T.neonOn && T.neon && T.neon !== B.neon) l.push([T.neonOn ? 'Underglow' : 'No underglow', !T.neonOn || has('neon', T.neon) ? 0 : GLOW]);
    return { list: l, sum: l.reduce((a, q) => a + q[1], 0) };
  }
  fit() {
    const b = this.bill(), C = this.x.career, T = this.trial; if (!b.list.length || b.sum && !C.spend(b.sum)) return this.x.buzz(false);
    const M = this.mod; for (const k of ['kit', 'wing', 'wheel']) if (T[k] && !this.have.includes(k + ':' + T[k])) this.have.push(k + ':' + T[k]); if (T.neonOn && T.neon && !this.have.includes('neon:' + T.neon)) this.have.push('neon:' + T.neon);
    if (T.color || T.finish) M.wrap = ''; Object.assign(M, T); this.trial = {}; C.save(); this.x.buzz(true); this.x.changed(); this.draw();
  }
  try(patch) { Object.assign(this.trial, patch); this.x.changed(); this.draw(); }
  power(k) { const C = this.x.career; if (!C.buy(this.car.id, k, this.price(k))) return this.x.buzz(false); this.x.buzz(true); this.x.changed(); this.draw(); }
  // parts for a fast car cost more than parts for a small one
  price(k) { const n = this.x.career.ups(this.car.id)[k] || 0; return n >= 3 ? 0 : Math.round(this.x.career.cost(n) * PARTS[k].cost * Math.max(0.55, Math.min(1.35, this.car.power / 520)) / 10) * 10; }
  draw() {
    const { el, career: C, base, paints, finishes } = this.x, car = this.car, B = base(car), L = { ...B, ...this.trial }, tab = this.tab, real = C.on ? stock(car) : car /* as strong as it is in the career */, up = C.ups(car.id), now = rating(fitted(real, up)), money = C.d.credits, top = el.querySelector('.shopB')?.scrollTop || 0;
    const tabs = [canKit(car) && ['body', 'Body'], canRim(car) && ['wheels', 'Wheels'], ['power', 'Engine'], ['paint', 'Paint']].filter(Boolean);
    const cards = (k, list) => `<div class="parts">${list.map((p) => { const own = !p.id || this.have.includes(k + ':' + p.id), sel = (L[k] || '') === p.id, on = (B[k] || '') === p.id; return `<button class="part${sel ? ' sel' : ''}" data-k="${k}" data-v="${p.id}" aria-pressed="${sel}"><b>${p.name}</b>${p.desc ? `<small>${p.desc}</small>` : ''}<span class="cost">${on ? 'On the car' : own ? 'Yours' : cr(p.price)}</span></button>`; }).join('')}</div>`;
    const dots = (k, list, cur) => `<div class="row" style="margin-top:8px">${list.map((p) => { const [c, n] = Array.isArray(p) ? p : [p, p]; return `<button class="sw${c === cur ? ' sel' : ''}" style="background:${c}" data-c="${k}" data-v="${c}" aria-label="${n}"></button>`; }).join('')}<label>Your own <input type="color" data-i="${k}" value="${cur}"></label></div>`;
    let h = ''; if (tab === 'body') h = `<h3>Body kits</h3>${cards('kit', KITS)}<h3 class="gap">Wings</h3>${canWing(car) ? cards('wing', WINGS) : '<p class="muted">This car already has its own racing wing.</p>'}`;
    else if (tab === 'wheels') h = `<h3>Rims</h3>${cards('wheel', WHEELS)}<h3 class="gap">Rim colour <small class="muted">${cr(RIMJOB)}</small></h3>${dots('rims', RIMCOLORS, L.rims)}`;
    else if (tab === 'power') h = `<div class="parts">${Object.entries(PARTS).filter(([k]) => k !== 'exhaust' || canPipe(car) || car.bike).map(([k, p]) => { const n = up[k] || 0, c = this.price(k), after = n < 3 ? rating(fitted(real, { ...up, [k]: n + 1 })).n - now.n : 0; return `<button class="part" data-p="${k}"${n >= 3 || money < c ? ' aria-disabled="true"' : ''}><b>${p.name}</b><span class="pips">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><small>${n < 3 ? p.steps[n] : p.desc}</small><span class="cost">${n >= 3 ? 'Fully fitted' : `${cr(c)}${after ? ` <em>+${after}</em>` : ''}`}</span></button>`; }).join('')}</div>`;
    else h = `<h3>Colour <small class="muted">from ${cr(JOB)}</small></h3>${dots('color', paints, L.color)}<h3 class="gap">Finish</h3><div class="chips">${Object.entries(finishes).map(([k, n]) => `<button data-f="${k}" class="${(L.finish || 'metallic') === k ? 'sel' : ''}">${n}${FINISH[k] ? ` <small>+${FINISH[k]}</small>` : ''}</button>`).join('')}</div>${car.bike ? '' : `<div class="tune" style="margin-top:12px"><label for="shTint">Window tint</label><input type="range" id="shTint" min="0" max="100" value="${Math.round(L.tint * 100)}"><span>${Math.round(L.tint * 100)}%</span><small>${cr(FILM)}</small></div>`}<h3 class="gap">Underglow <small class="muted">${cr(GLOW)} a colour</small></h3><div class="row" style="margin-top:8px"><button class="sm${L.neonOn ? '' : ' sel'}" data-n="">Off</button>${NEONS.map((c) => `<button class="sw${L.neonOn && L.neon === c ? ' sel' : ''}" style="background:${c}" data-n="${c}" aria-label="Underglow ${c}"></button>`).join('')}</div>`;
    const b = this.bill(), short = b.sum > money;
    el.innerHTML = `<div class="row" style="justify-content:space-between"><h2>Parts shop</h2><button class="sm" data-x>Done</button></div><div class="row" style="justify-content:space-between;margin:6px 0 8px"><b>${car.name}</b><span class="rate"><b class="${now.c}">${now.c}</b><span>${now.n}</span></span><span class="pay">${cr(money)}</span></div><div class="seg wide">${tabs.map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'sel' : ''}" aria-pressed="${k === tab}">${n}</button>`).join('')}</div><div class="shopB">${h}</div>${b.list.length ? `<div class="bill"><span>${b.list.map((q) => q[0]).join(', ')}${short ? `<small>You need ${cr(b.sum - money)} more</small>` : ''}</span><button data-u class="sm">Undo</button><button data-b class="pri"${short ? ' aria-disabled="true"' : ''}>${b.sum ? `Buy ${cr(b.sum)}` : 'Fit it'}</button></div>` : ''}`;
    const all = (q, f) => el.querySelectorAll(q).forEach(f); el.querySelector('.shopB').scrollTop = top; el.querySelector('[data-x]').onclick = () => this.x.close();
    all('[data-t]', (e) => (e.onclick = () => { this.tab = e.dataset.t; this.draw(); el.querySelector('.shopB').scrollTop = 0; this.x.look(this.tab); })); all('[data-k]', (e) => (e.onclick = () => { this.try({ [e.dataset.k]: e.dataset.v }); this.x.look(e.dataset.k); })); all('[data-c]', (e) => (e.onclick = () => this.try({ [e.dataset.c]: e.dataset.v }))); all('[data-i]', (e) => (e.onchange = () => this.try({ [e.dataset.i]: e.value })));
    all('[data-f]', (e) => (e.onclick = () => this.try({ finish: e.dataset.f }))); all('[data-n]', (e) => (e.onclick = () => this.try(e.dataset.n ? { neonOn: true, neon: e.dataset.n } : { neonOn: false }))); all('[data-p]', (e) => (e.onclick = () => { this.x.look(e.dataset.p); this.power(e.dataset.p); })); const t = el.querySelector('#shTint'); if (t) t.onchange = () => this.try({ tint: +t.value / 100 });
    const u = el.querySelector('[data-u]'); if (u) { u.onclick = () => { this.trial = {}; this.x.changed(); this.draw(); }; el.querySelector('[data-b]').onclick = () => this.fit(); }
  }
}
