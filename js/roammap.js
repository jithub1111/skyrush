// The city map of free roam: the small one that turns with the car, and the big one where the next place is chosen.
import { TOUR, HOMES, homeOf, roamTrack } from './roam.js';
import { road } from './roads.js';
const COL = ['#ff7a2a', '#ff4d6d', '#ffc53d', '#3df59a', '#36c5ff', '#b18cff', '#ff8fd0', '#8ee06a'], F = '"Chakra Petch", system-ui, sans-serif', lines = {};
export const color = (id) => COL[TOUR.indexOf(id) % COL.length];
const course = (id) => (lines[id] ||= (() => { const p = road(roamTrack(id)).path(), S = p.samples, a = []; for (let i = p.start; i <= p.finish; i += 8) a.push([S[i].p.x, S[i].p.z, S[i].brk]); a.push([S[p.finish].p.x, S[p.finish].p.z]); a.len = S[p.finish].dist - S[p.start].dist; return a; })());
export const length = (id) => course(id).len;
const arrow = (g, x, y, a, k) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.fillStyle = '#fff'; g.strokeStyle = '#05080f'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 7); g.lineTo(-12, 13); g.closePath(); g.stroke(); g.fill(); g.restore(); };
const house = (g, x, y, k, c = '#fff') => { g.fillStyle = '#05080f'; g.beginPath(); g.arc(x, y, 15 * k, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(x, y - 9 * k); g.lineTo(x + 10 * k, y); g.lineTo(x + 6.5 * k, y); g.lineTo(x + 6.5 * k, y + 8 * k); g.lineTo(x - 6.5 * k, y + 8 * k); g.lineTo(x - 6.5 * k, y); g.lineTo(x - 10 * k, y); g.closePath(); g.fill(); };
const pin = (g, x, y, r, c, t, on) => { g.fillStyle = on ? '#fff' : '#05080f'; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#05080f'; g.font = `700 ${Math.round(r * 1.25)}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + r * 0.08); };

// the small map: the car in the middle, driving upwards. North is where it is.
let R = null; // a round clip is drawn once
export function small(g, S, roam, car, fw, others, parks) {
  const Z = 0.42 * S / 340, c = S / 2, a = Math.atan2(fw.x, fw.z), P = car.pos; g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.clip(); g.fillStyle = 'rgba(16,20,32,.86)'; g.fillRect(0, 0, S, S); void R;
  g.translate(c, c * 1.22); g.rotate(a); const X = (x) => (P.x - x) * Z, Y = (z) => (P.z - z) * Z, reach = S / Z * 0.8; // x runs to the left when z runs up
  const i0 = Math.max(-16, Math.floor((P.x - reach) / 100)), i1 = Math.min(16, Math.ceil((P.x + reach) / 100)), j0 = Math.max(-16, Math.floor((P.z - reach) / 100)), j1 = Math.min(16, Math.ceil((P.z + reach) / 100));
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) { g.fillStyle = parks[((j + 16) * 32 + i + 16) * 4] > 100 ? '#1d4a34' : '#2b3247'; g.fillRect(X(i * 100 + 91), Y(j * 100 + 91), 82 * Z, 82 * Z); }
  const p = roam.x.path, T = p.samples; g.lineCap = g.lineJoin = 'round'; for (const [w, col] of [[11, 'rgba(5,8,18,.9)'], [6, color(roam.dest)]]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); let up = true; for (let i = 0; i < T.length; i += 6) { const s = T[i]; if (Math.abs(s.p.x - P.x) > reach + 60 || Math.abs(s.p.z - P.z) > reach + 60) { up = true; continue; } up ? g.moveTo(X(s.p.x), Y(s.p.z)) : g.lineTo(X(s.p.x), Y(s.p.z)); up = false; } g.stroke(); }
  if (roam.gps && !roam.live) { const l = roam.gps; g.lineWidth = 7; g.strokeStyle = '#2aa8ff'; g.beginPath(); for (let i = roam.at, n = 0; i < l.length; i += 3, n++) n ? g.lineTo(X(l[i].x), Y(l[i].z)) : g.moveTo(X(l[i].x), Y(l[i].z)); g.stroke(); }
  g.fillStyle = 'rgba(214,222,240,.75)'; for (const o of others) { g.beginPath(); g.arc(X(o.pos.x), Y(o.pos.z), 4, 0, 7); g.fill(); }
  // the goal, kept on the rim when it is further away
  for (const h of HOMES) if (!roam.live && Math.abs(h.cx - P.x) < reach + 60 && Math.abs(h.cz - P.z) < reach + 60) { g.save(); g.translate(X(h.cx), Y(h.cz)); g.rotate(-a); house(g, 0, 0, 0.9, roam.x.owned(h.id) ? '#ffc53d' : '#8fd8ff'); g.restore(); }
  const G = roam.home ? homeOf(roam.home).street : roam.road.in, gx = X(G.x), gy = Y(G.z), ca = Math.cos(a), sa = Math.sin(a); let ux = gx * ca - gy * sa, uy = gx * sa + gy * ca + c * 0.22; const l = Math.hypot(ux, uy), m = c - 24; if (l > m) { ux *= m / l; uy *= m / l; } g.setTransform(1, 0, 0, 1, 0, 0); if (!roam.live) { if (roam.home) house(g, c + ux, c + uy, 1); else pin(g, c + ux, c + uy, 12, color(roam.dest), String(TOUR.indexOf(roam.dest) + 1), false); }
  if (roam.live) { const n = T[roam.x.race.order[roam.x.race.next]].p; let nx = X(n.x), ny = Y(n.z), vx = nx * ca - ny * sa, vy = nx * sa + ny * ca + c * 0.22; const q = Math.hypot(vx, vy); if (q > m) { vx *= m / q; vy *= m / q; } g.fillStyle = '#3df59a'; g.beginPath(); g.arc(c + vx, c + vy, 8, 0, 7); g.fill(); }
  arrow(g, c, c * 1.22, 0, 1); g.restore(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, c - 3, 0, 7); g.stroke();
}

// the big map
export class Map2 {
  constructor(el, api) { this.el = el; this.api = api; this.c = el.querySelector('canvas'); this.sel = null; this.c.addEventListener('click', (e) => { const r = this.c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * this.c.width, y = (e.clientY - r.top) / r.height * this.c.height; let b = null, bd = 60 * this.k; for (const q of this.spots) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; b = q; } } if (b) { this.pick(b.id); } }); }
  open() { const r = this.api.roam; this.pick(r.home ? '@' + r.home : r.dest); }
  pick(id) { this.sel = id; this.draw(); this.panel(); }
  draw() {
    const roam = this.api.roam, c = this.c, S = (c.width = c.height = 1000), g = c.getContext('2d'), k = (this.k = Math.max(1, Math.min(1.6, 620 / (c.getBoundingClientRect().width || 620)))), W = 4240, Z = S / W, X = (x) => (W / 2 + 270 - x) * Z, Y = (z) => (W / 2 + 90 - z) * Z, best = roam.best; this.spots = [];
    g.fillStyle = '#0a1622'; g.fillRect(0, 0, S, S); g.fillStyle = '#141a28'; g.fillRect(0, 0, X(-1650), S); g.strokeStyle = 'rgba(120,190,230,.10)'; g.lineWidth = 2; for (let y = 14; y < S; y += 18) { g.beginPath(); for (let x = X(-1650) + 6; x < S + 10; x += 10) g.lineTo(x, y + Math.sin(x * 0.12 + y) * 2.5); g.stroke(); }
    for (let i = -16; i < 16; i++) for (let j = -16; j < 16; j++) { const d = Math.hypot(i * 100 + 50, j * 100 - 450); g.fillStyle = this.api.parks[((j + 16) * 32 + i + 16) * 4] > 100 ? '#1c4632' : d < 700 ? '#38415c' : d < 1150 ? '#2d3549' : '#252c3d'; g.fillRect(X(i * 100 + 92), Y(j * 100 + 92), 84 * Z, 84 * Z); }
    g.lineJoin = g.lineCap = 'round'; const stroke = (id, w, col, al = 1) => { g.globalAlpha = al; g.lineWidth = w; g.strokeStyle = col; g.beginPath(); course(id).forEach(([x, z, brk], n) => (n && !brk ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.stroke(); g.globalAlpha = 1; };
    for (const id of TOUR) if (id !== this.sel) stroke(id, 3.2, color(id), 0.42); if (TOUR.includes(this.sel)) { stroke(this.sel, 13, '#05080f'); stroke(this.sel, 7, color(this.sel)); }
    if (roam.gps && !roam.live) { const l = roam.gps; g.lineWidth = 6; g.strokeStyle = '#2aa8ff'; g.beginPath(); for (let i = roam.at; i < l.length; i += 4) g.lineTo(X(l[i].x), Y(l[i].z)); g.stroke(); }
    TOUR.forEach((id, n) => { const w = roamTrack(id), [x, , z] = w.start?.pos || [0, 0, 0], q = { id, x: X(x), y: Y(z) }; for (const o of this.spots) if (Math.hypot(o.x - q.x, o.y - q.y) < 35 * k) q.x += 35 * k; this.spots.push(q); const m = best[id]?.m || 0; pin(g, q.x, q.y, (id === this.sel ? 19 : 14) * k, color(id), String(n + 1), id === this.sel); if (m) { g.fillStyle = ['', '#d08a55', '#cfd6e2', '#ffc53d'][m]; g.strokeStyle = '#05080f'; g.lineWidth = 2.5; g.beginPath(); g.arc(q.x + 13 * k, q.y - 13 * k, 6.5 * k, 0, 7); g.fill(); g.stroke(); } });
    for (const w of HOMES) { const h = { id: '@' + w.id, x: X(w.cx), y: Y(w.cz) }, on = this.sel === h.id, own = this.api.owned(w.id); this.spots.push(h); house(g, h.x, h.y, (on ? 1.6 : own ? 1.2 : 1) * k, own ? '#ffc53d' : '#8fd8ff'); if (on) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(h.x, h.y, 26 * k, 0, 7); g.stroke(); } } const P = this.api.car.pos, f = this.api.fw(); arrow(g, X(P.x), Y(P.z), Math.atan2(-f.x, f.z), 1.05 * k);
  }
  panel() {
    const { roam, esc, fmt } = this.api, id = this.sel, b = this.el.querySelector('.mpInfo'), home = id[0] === '@' ? homeOf(id.slice(1)) : null, own = home && this.api.owned(home.id), t = home ? null : roamTrack(id), B = home ? null : roam.best[id], medals = ['', 'Bronze', 'Silver', 'Gold'], won = TOUR.filter((i) => roam.best[i]?.m === 3).length;
    b.innerHTML = home ? `<img src="./models/homes/${home.id}.jpg" alt=""><div class="k" style="color:${own ? '#ffc53d' : '#8fd8ff'}">${own ? 'Your house' : `For sale, ${home.price.toLocaleString('en')} credits`}</div><h2>${esc(home.name)}</h2><p class="muted">${esc(home.perk)}. ${own ? 'Drive in and stop in the ring of light to go inside.' : 'Stop at the gate to buy it.'}</p>` : `<div class="k" style="color:${color(id)}">Track ${TOUR.indexOf(id) + 1} of ${TOUR.length}</div><h2>${esc(t.name)}</h2><p class="muted">${(length(id) / 1000).toFixed(1)} km${B ? `. Best ${fmt(B.t)}${B.m ? ', ' + medals[B.m].toLowerCase() : ''}` : '. Not driven yet'}</p>`;
    b.insertAdjacentHTML('beforeend', `<div class="row"><button class="pri" data-a="go">Show me the way</button><button data-a="jump">${own ? 'Go inside' : 'Go there now'}</button></div><p class="muted small">${home ? `${HOMES.filter((h) => this.api.owned(h.id)).length} of ${HOMES.length} houses are yours` : `${won} of ${TOUR.length} gold medals in free roam`}</p>`);
    b.querySelector('[data-a=go]').onclick = () => this.api.go(id, false); b.querySelector('[data-a=jump]').onclick = () => this.api.go(id, true);
  }
}
