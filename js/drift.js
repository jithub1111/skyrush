// Drift zones in the open city: blue signs beside the road, and a line of light across it. Whoever slides through collects points until the signs at the
// other end, in either direction. Stopping or leaving the road ends the try, a crash or a spin loses the slide that was running.
import * as THREE from 'three';
import * as Land from './land.js';
export const rr = (g, x, y, w, h, r) => (g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h));
const LEAD = 44, REACH = 420, V3 = THREE.Vector3;
// road, from, to: metres along a canyon road. a (x, z, heading), b (x, z): over the streets. marks: street corners in the old city, in blocks
export const ZONES = [
  { id: 'exchange', name: 'Exchange Steps', where: 'Midtown', marks: [[4, 13], [7, 13], [7, 9], [10, 9]] },
  { id: 'tower', name: 'Tower Zigzag', where: 'Midtown', marks: [[0, -2], [-2, -2], [-2, -5], [-5, -5], [-5, -7]] },
  { id: 'lake', name: 'Lakeshore Bends', where: 'The Heights', a: [2873, 540, 1.52], b: [2976, 883] },
  { id: 'orchard', name: 'Orchard Swing', where: 'The Heights', a: [4161, 1827, 1.27], b: [4563, 1633] },
  { id: 'serpent', name: 'Serpent Coils', where: 'Serpent Ridge', road: 'serpent', from: 700, to: 1500 },
  { id: 'palm', name: 'Palm Curl', where: 'Goldcoast', a: [-365, 3876, -1.55], b: [-321, 3407] },
  { id: 'eagle', name: 'Eagle Ladder', where: 'Eagle Spine', road: 'eagle', from: 5100, to: 5900 },
  { id: 'yards', name: 'Switchyard', where: 'Ironside', a: [433, -2792, 1.45], b: [201, -2516] },
  { id: 'port', name: 'Quayside', where: 'Ironside', a: [-919, -3678, 1.5], b: [-729, -3373] },
  { id: 'coffin', name: 'Coffin Corners', where: 'Coffin Bend', road: 'coffin', from: 1800, to: 2600 },
  { id: 'canal', name: 'Canal Hook', where: 'Old Quarter', a: [541, -5129, -3.11], b: [816, -5158] },
  { id: 'wolfjaw', name: 'Wolfjaw Teeth', where: 'Wolfjaw Pass', road: 'wolfjaw', from: 600, to: 1400 },
  { id: 'rattle', name: 'Snake Coils', where: 'Rattlesnake Drop', road: 'rattle', from: 2350, to: 3150 },
  { id: 'raven', name: 'Raven Steps', where: 'Raven Stairs', road: 'raven', from: 4300, to: 5100 },
  { id: 'redstone', name: 'Dust Devils', where: 'Redstone Run', road: 'redstone', from: 5200, to: 6000 },
  { id: 'gannet', name: 'Cliff Swing', where: 'Gannet Cliffs', road: 'gannet', from: 2500, to: 3300 },
];
// the middle of the lane through a zone: { x, z, h, d } every two metres or so
const lines = {};
export function lineOf(z) {
  if (lines[z.id]) return lines[z.id]; let l;
  if (z.road) { const L = Land.canyon(z.road); l = []; for (let i = z.from - LEAD; i <= z.to; i += 2) l.push({ x: L[i].x, z: L[i].z, h: L[i].h }); } else if (z.marks) l = Land.course(z.marks, { R: 18 }).filter((_, i) => i % 2 === 0); else l = Land.wayTo({ x: z.a[0], z: z.a[1], h: z.a[2] }, { x: z.b[0], z: z.b[1], h: null });
  let d = 0; l = l.map((p, i) => { if (i) d += Math.hypot(p.x - l[i - 1].x, p.z - l[i - 1].z); return { x: p.x, z: p.z, h: p.h, d }; }); l.g0 = l.findIndex((p) => p.d >= LEAD); l.g1 = l.findLastIndex((p) => p.d <= d - 14); l.len = l[l.g1].d - l[l.g0].d; return (lines[z.id] = l);
}
let known = false; export const linesKnown = () => known;
export function* findLines() { for (const z of ZONES) { lineOf(z); yield; } known = true; } // all of them one after the other, while nobody drives
export const goals = (z) => [1.1, 2.6, 5.4].map((k) => Math.round(lineOf(z).len * k * (z.marks ? 0.7 : 1) / 50) * 50);
// as a place in the city, named '%' and the zone
export const driftSpot = (id) => { const z = ZONES.find((q) => '%' + q.id === id); if (!z) return null; const p = lineOf(z)[0]; return { id, z, name: z.name, street: { x: p.x, z: p.z, h: p.h } }; };
export const driftSpots = () => ZONES.map((z) => driftSpot('%' + z.id));

function board() { // the blue sign: a sliding car with its two marks
  const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); rr(g, 0, 0, 256, 320, 30); g.fill(); g.fillStyle = '#0b57d8'; g.beginPath(); rr(g, 10, 10, 236, 300, 22); g.fill(); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 13;
  for (const o of [0, 40]) { g.beginPath(); g.moveTo(58 + o, 226); g.bezierCurveTo(52 + o, 160, 84 + o, 150, 112 + o * 0.7, 118 + o * 0.35); g.stroke(); }
  g.save(); g.translate(158, 88); g.rotate(-0.95); g.beginPath(); rr(g, -27, -46, 54, 92, 18); g.fill(); g.fillStyle = '#0b57d8'; g.fillRect(-18, -22, 36, 17); g.fillRect(-17, 22, 34, 11); g.restore();
  g.fillStyle = '#fff'; g.font = '700 58px "Chakra Petch", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('DRIFT', 128, 288); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function gateMesh(mats) { // two signs and the line on the road, facing whoever drives in
  const G = new THREE.Group(), post = new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), face = new THREE.PlaneGeometry(1.25, 1.56); G.pair = [];
  for (const s of [1, -1]) { const q = new THREE.Group(), p = new THREE.Mesh(post, mats.post), f = new THREE.Mesh(face, mats.face), b = new THREE.Mesh(face, mats.back); p.position.y = 1.3; f.position.set(0, 2.9, -0.06); f.rotation.y = Math.PI; b.position.set(0, 2.9, -0.05); p.castShadow = true; q.add(p, f, b); G.add(q); G.pair.push([q, s]); }
  const n = 8, g = new THREE.PlaneGeometry(1, 1.1, n, 1); G.strip = new THREE.Mesh(g, mats.line); G.strip.renderOrder = 4; G.add(G.strip); G.visible = false; return G;
}

export class Drifts {
  // x: { scene, car, skills, store, flash, get race, done(zone, score, medal, old) }
  constructor(x) { this.x = x; this.on = false; this.live = null; this.t = 0; this.set = []; this.pool = []; }
  get best() { return this.x.store.get('drifts', {}); }
  open() { this.on = true; this.live = null; this.was = new Map(); this.lookT = 0; if (this.pool.length) return; const mats = { post: new THREE.MeshStandardMaterial({ color: '#9aa3b0', roughness: 0.5, metalness: 0.7 }), face: new THREE.MeshBasicMaterial({ map: board() }), back: new THREE.MeshStandardMaterial({ color: '#7d8592', roughness: 0.6 }), line: new THREE.MeshBasicMaterial({ color: '#2f8dff', transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }) }; for (let i = 0; i < 4; i++) { const g = gateMesh(mats); this.pool.push(g); this.x.scene.add(g); } }
  close() { this.on = false; this.end(false); for (const g of this.pool) { g.visible = false; g.key = null; } }
  // the two gates of a zone; dir 1: along the line, -1: back
  gates() { return (this.all ||= ZONES.flatMap((z) => { const l = lineOf(z); return [[l.g0, 1], [l.g1, -1]].map(([i, dir]) => ({ z, l, i, dir, x: l[i].x, zz: l[i].z, h: dir > 0 ? l[i].h : l[i].h + Math.PI, key: z.id + dir })); })); }
  show(P) { // the signs nearest to the player stand there, the rest are not made
    const near = this.gates().map((g) => ({ g, d: Math.hypot(g.x - P.x, g.zz - P.z) })).filter((q) => q.d < REACH).sort((a, b) => a.d - b.d).slice(0, 4).map((q) => q.g); for (const m of this.pool) if (m.key && !near.some((g) => g.key === m.key)) { m.key = null; m.visible = false; }
    for (const g of near) { if (this.pool.some((m) => m.key === g.key)) continue; const m = this.pool.find((q) => !q.key); m.key = g.key; m.visible = true; this.lay(m, g); } }
  lay(m, g) {
    const sx = Math.cos(g.h), sz = -Math.sin(g.h), y = (a, b) => Land.height(a, b, null, 1e3), W = this.width(g); m.position.set(g.x, 0, g.zz); for (const [q, s] of m.pair) { const o = s > 0 ? W.l + 1.1 : -(W.r + 1.1), a = sx * o, b = sz * o; q.position.set(a, y(g.x + a, g.zz + b), b); q.rotation.y = g.h; }
    const p = m.strip.geometry.attributes.position, n = 8; for (let k = 0; k <= n; k++) { const o = W.l - 0.4 - (W.l + W.r - 0.8) * k / n; for (const r of [0, 1]) { const f = r ? -0.55 : 0.55, a = sx * o + Math.sin(g.h) * f, b = sz * o + Math.cos(g.h) * f; p.setXYZ(r * (n + 1) + k, a, y(g.x + a, g.zz + b) + 0.035, b); } } p.needsUpdate = true; m.strip.geometry.computeBoundingSphere(); }
  width(g) { // how far the edges of the road are from the line, left and right
    if (g.z.road) return { l: 6, r: 6 }; const sx = Math.cos(g.h), sz = -Math.sin(g.h), out = {}; for (const [k, s] of [['l', 1], ['r', -1]]) { let o = 1; for (; o < 18; o += 0.5) { const a = g.x + sx * o * s, b = g.zz + sz * o * s, r = Land.at(a, b); if (r) { if (r.nearStreet && r.nearStreet(...r.toGrid(...r.turn.out(a, b))).e > -0.2) break; } else { const da = Math.abs(a - Math.round(a / 100) * 100), db = Math.abs(b - Math.round(b / 100) * 100); if (Math.min(da, db) > 7.6) break; } } out[k] = o; } return out; }

  step(dt, busy) {
    if (!this.on) return; const { car, skills, race } = this.x, P = car.pos; this.t += dt; if ((this.lookT -= dt) <= 0) { this.lookT = 0.5; if (known) this.show(P); }
    const L = this.live; if (L) {
      if (busy) return this.end(false); const l = L.g.l, n = l.length, D = L.g.dir; let bi = L.i, bd = 1e9; for (let k = -4; k < 26; k++) { const i = L.i + k * D; if (i < 0 || i >= n) continue; const d = (l[i].x - P.x) ** 2 + (l[i].z - P.z) ** 2; if (d < bd) { bd = d; bi = i; } } L.i = bi; bd = Math.sqrt(bd);
      L.still = car.speed < 3 ? L.still + dt : 0; if (bd > 24) return this.end(false, 'You left the drift zone'); if (L.still > 2.5) return this.end(false, 'Stopped in the drift zone'); if (D > 0 ? bi >= l.g1 : bi <= l.g0) this.end(true); return; }
    if (busy || !known) return; for (const g of this.gates()) { const dx = P.x - g.x, dz = P.z - g.zz; if (dx * dx + dz * dz > 900) { if (this.was.has(g.key)) this.was.delete(g.key); continue; }
      const al = dx * Math.sin(g.h) + dz * Math.cos(g.h), w = this.was.get(g.key); this.was.set(g.key, al); if (w == null || w >= 0 || al < 0 || al > 10 || Math.abs(dx * Math.cos(g.h) - dz * Math.sin(g.h)) > 13 || car.vel.x * Math.sin(g.h) + car.vel.z * Math.cos(g.h) < 4) continue;
      skills.bank(); this.live = { g, i: g.i, s0: skills.s.total, still: 0, at: goals(g.z) }; skills.only = 'drift'; this.x.flash(g.z.name, 1.3, 'Drift to the next blue signs'); this.x.cue([660, 990], 0.18, 0.14, 0.06); race.zone = g.z.id; const l = g.dir > 0 ? g.l.slice(g.i) : g.l.slice(0, g.i + 1).reverse().map((p) => ({ ...p, h: p.h + Math.PI })), d0 = l[0].d; this.x.guide(l.map((p) => ({ ...p, d: Math.abs(p.d - d0) }))); return; }
  }
  get score() { const s = this.x.skills; return this.live ? s.s.total - this.live.s0 + Math.round(s.live * s.s.mult) : 0; }
  end(full, why) {
    const L = this.live; if (!L) return; const { skills, race } = this.x; if (full && skills.s.drift > 0) skills.slideOver(); skills.bank(); const v = skills.s.total - L.s0; this.live = null; skills.only = ''; if (race) race.zone = null; this.x.guide(null); if (!full) { if (why) this.x.flash(why, 1.4); return; }
    const m = L.at.filter((a) => v >= a).length, all = this.best, old = all[L.g.z.id]; if (v > 0 && (!old || v > old.s)) all[L.g.z.id] = { s: v, m: Math.max(m, old?.m || 0) }; this.x.store.set('drifts', all); this.x.done(L.g.z, v, m, old);
  }
  status() { const L = this.live; if (!L) return null; const v = this.score, g = L.at.find((a) => v < a), l = L.g.l, left = Math.abs(l[L.i].d - l[L.g.dir > 0 ? l.g1 : l.g0].d); return { label: `${L.g.z.name}, ${Math.round(left / 10) * 10} m`, value: v.toLocaleString('en'), sub: g ? `next medal ${g.toLocaleString('en')}` : 'Gold', bar: Math.min(1, v / L.at[2]) }; }
}

// ---------- posts at the inside of the bends, for the drift events ----------
// Coming past one closely while sliding is worth extra, like the clipping points of a real drift contest
export function clipsOf(path) {
  if (path.clips) return path.clips; const S = path.samples, end = path.closed ? S.length : path.finish, out = []; let i = path.closed ? 0 : (path.start || 0) + 40; const turn = (k) => { const a = S[Math.max(0, k - 5)], b = S[Math.min(S.length - 1, k + 5)], d = b.dist - a.dist; return d > 1 ? _a.copy(b.T).sub(a.T).dot(S[k].R) / d : 0; };
  for (; i < end - 30; i++) { if (S[i].pipe || S[i].brk || S[i].U.y < 0.75 || Math.abs(turn(i)) < 0.011) continue; const s = Math.sign(turn(i)), i0 = i; let sum = 0, bi = i, bk = 0; while (i < end - 30 && Math.sign(turn(i)) === s && Math.abs(turn(i)) > 0.007 && S[i].U.y > 0.7 && !S[i].brk) { const k = Math.abs(turn(i)); sum += k * (S[i + 1].dist - S[i].dist); if (k > bk * 1.02) { bk = k; bi = i; } i++; } if (sum < 0.6) continue; const mid = S[(i0 + i) >> 1] && Math.abs(turn((i0 + i) >> 1)) > bk * 0.8 ? (i0 + i) >> 1 : bi, q = S[mid], e = path.W / 2 - 0.7; out.push({ i: mid, p: q.p.clone().addScaledVector(q.R, s * e), U: q.U.clone(), s }); } return (path.clips = out);
}
const _a = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new V3(0, 1, 0), _s = new V3(1, 1, 1);
export class Clips {
  constructor(scene) { const g = new THREE.CylinderGeometry(0.09, 0.13, 1.25, 10); g.translate(0, 0.62, 0); this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ff7a1a', emissiveIntensity: 0.9, roughness: 0.5 }), 40); this.m.frustumCulled = false; this.m.visible = false; this.m.count = 0; scene.add(this.m); this.l = []; }
  start(path) { this.l = clipsOf(path).slice(0, 40).map((c) => ({ ...c, near: 9, sway: 0, lap: -1 })); this.m.count = this.l.length; this.m.visible = this.l.length > 0; this.l.forEach((_, k) => this.put(k)); this.m.instanceMatrix.needsUpdate = true; }
  stop() { this.l = []; this.m.visible = false; this.m.count = 0; }
  put(k) { const c = this.l[k]; _q.setFromUnitVectors(UP, c.U); if (c.sway) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_a.set(1, 0, 0.4).normalize(), Math.sin(c.sway * 22) * c.sway * 0.5)); this.m.setMatrixAt(k, _m.compose(c.p, _q, _s)); }
  // calls hit(closeness 0..1) once a post is behind the car and was passed in a slide
  step(dt, car, lap, hit) {
    if (!this.l.length) return; car.fw(_f); let dirty = false; this.l.forEach((c, k) => { if (c.sway > 0) { c.sway = Math.max(0, c.sway - dt * 0.9); this.put(k); dirty = true; } if (c.lap === lap) return; _a.subVectors(car.pos, c.p); const d2 = _a.lengthSq(); if (d2 > 400) { c.near = 9; return; }
      let best = 9; for (const o of [2, 0, -2]) best = Math.min(best, _a.subVectors(car.pos, c.p).addScaledVector(_f, o).length() - 0.95); if (Math.abs(car.driftA) > 0.2 && car.contacts > 2 && car.speed > 8) c.near = Math.min(c.near, best); if (c.near < 9 && best > c.near + 1.2) { if (c.near < 2.8) { c.lap = lap; c.sway = Math.max(0, 1 - c.near / 2.8); hit(1 - Math.max(0, c.near) / 2.8); } c.near = 9; } }); if (dirty) this.m.instanceMatrix.needsUpdate = true;
  }
  get n() { return this.l.length; }
}
const _f = new V3();
