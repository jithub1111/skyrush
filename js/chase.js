// Pursuit: some players drive police cars, the others run for the finish. Also the police patrol, where the runners are computer drivers.
// Every runner's own device counts how close they are to being caught; the police report their hits, so both sides see the same thing.
import * as THREE from 'three';
import { CARS, buildCarMesh, syncCarMesh, loadLite } from './cars.js';
import { Car } from './physics.js';
import { policeKit, flashKit } from './livery.js';
import { UNITS } from './police.js';
import { openRoad } from './traffic.js';

const V3 = THREE.Vector3, _v = new V3(), _u = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), int = (x, a, b) => (Number.isInteger(x) ? clamp(x, a, b) : null);
export const HEAD = 3.5, BLUE = '#5aa2ff', RED = '#ff5a4a'; // the runners' head start in seconds, and the colours of the two sides on the display
export const PAINT = { color: '#e9edf2', accent: '#0c1220', rims: '#c9ced6', finish: 'gloss', neonOn: false, spoiler: true };
export const coat = (c) => (c.bike ? { ...PAINT, color: c.paint } : PAINT); // the police motorcycle stays black
export const unit = (id) => CARS.find((c) => c.id === (UNITS.includes(id) ? id : UNITS[0]));
const BLOCK = 1, OIL = 2, WAIT = { [BLOCK]: 20, [OIL]: 13 }, LIFE = 45, STRIP = 3;

// who drives what: everybody's own wish, but always at least one on each side. ms: players in room order, wish(p): 'cop', 'run' or nothing
export function sides(ms, wish) {
  const w = ms.map(wish), r = w.map((x, i) => (x === 'cop' || x === 'run' ? x : i % 3 ? 'run' : 'cop')); if (r.length < 2) return r;
  for (const [need, k] of [['cop', 0], ['run', r.length - 1]]) if (!r.includes(need)) { const free = w.findIndex((x) => x !== 'cop' && x !== 'run'); r[free >= 0 ? free : k] = need; } return r;
}
// where everybody waits: runners in rows of three, the police a stretch behind them. Returns [sample, metres to the right]
export function grid(start, cop, k, runners) { const row = start - Math.floor(k / 3) * 10, back = Math.min(start - 18, start - Math.ceil(runners / 3) * 10 - 6); return [Math.max(1, cop ? back - Math.floor(k / 3) * 9 : row), [-3.3, 3.3, 0][k % 3]]; }

export class Chase {
  // x: { car, path, idx, bots, traffic, net, scene, glow, place(i, speed), over(), busted(), flash, pop, cue, buzz }
  constructor(x) { this.x = x; this.on = false; this.role = null; this.things = []; this.pool = []; }
  // role: 'cop' or 'run'; run: number of the round, so that messages of the last one do not count
  start(role, run = 0) {
    this.stop(); const b = this.x.bots; this.on = true; this.role = role; this.run = run; this.t = 0; this.cool = this.jump = 0; this.bust = this.sent = 0; this.n = 0; this.caught = 0; this.near = 1e9; this.by = null; this.target = null; this.slip = this.flat = 0; this.quiet = 0;
    this.cops = b.filter((q) => q.cop); this.free = b.filter((q) => !q.cop); this.all = this.free.length; for (const q of b) { q.mark = q.cop ? BLUE : RED; q.bust = 0; q.busted = false; q.acts = 0; q.hits = 0; q.touch = -9; if (q.cop) { q.onMesh = (m) => (q.kit = policeKit(m, q.spec, this.x.glow)); q.onMesh(q.mesh); } }
    this.x.traffic.dress = () => this.cars(); this.cars();
  }
  stop() { if (!this.on) return; this.on = false; this.role = null; this.target = null; for (const o of this.things) this.x.scene.remove(o.mesh); this.things = []; this.x.car.slick = 1; this.x.traffic.dress = null; for (const o of this.pool) if (o.mesh) o.mesh.visible = false; }
  save() { const { t, cool, jump, bust, caught, slip, flat } = this; return this.on ? { t, cool, jump, bust, caught, slip, flat, told: true, bots: this.x.bots.map(({ bust, busted, hits, acts, flat, stall }) => ({ bust, busted, hits, acts, flat, stall })) } : null; }
  load({ bots, ...o }) { Object.assign(this, o); this.x.bots.forEach((b, i) => Object.assign(b, bots[i])); }
  held(t) { return this.on && this.role === 'cop' && t < HEAD; }
  // metres of road from us to them, forward counting as positive
  gap(i, from = this.x.idx) { const p = this.x.path, n = p.samples.length; let d = i - from; if (p.closed) { d = ((d % n) + n) % n; if (d > n / 2) d -= n; } return d; }
  wrap(i) { const n = this.x.path.samples.length; return this.x.path.closed ? ((i % n) + n) % n : clamp(i, 2, n - 2); }

  step(dt) {
    if (!this.on) return; const c = this.x.car; this.t += dt; this.cool = Math.max(0, this.cool - dt); this.jump = Math.max(0, this.jump - dt); this.quiet -= dt;
    for (const b of this.x.bots) if (b.live && !b.gone) this.hear(b);
    c.assist = 1; if (this.role === 'cop') this.hunt(dt); else this.flee(dt); if (!this.on) return;
    this.road(dt); this.slip = Math.max(0, this.slip - dt); this.flat = Math.max(0, this.flat - dt); c.slick = this.slip > 0 ? 0.34 : this.flat > 0 ? 0.8 : 1; if (this.flat > 0) c.assist = 0.62;
  }
  // ---------- the runner ----------
  flee(dt) {
    const c = this.x.car; let near = 1e9, who = null; for (const b of this.cops) if (!b.gone) { const d = b.car.pos.distanceTo(c.pos); if (d < near) { near = d; who = b; } } this.near = near;
    if (!this.told && this.t > HEAD) { this.told = true; this.x.flash('Here they come', 1.3, 'Reach the finish. Do not let them box you in'); this.x.cue([392, 523, 392, 523], 0.18, 0.12, 0.16); }
    this.bust = clamp(this.bust + dt * rate(near, c.speed), 0, 1); const b = Math.round(this.bust * 100); if (b !== this.sent && (this.pubT = (this.pubT || 0) - dt) <= 0) { this.pubT = 0.2; this.sent = b; this.x.net.put({ b }); }
    if (this.bust > 0.5 && !this.warned) { this.warned = true; this.x.flash('They nearly have you', 1.1); } else if (this.bust < 0.3) this.warned = false;
    if (this.bust >= 1) { this.by = this.last || who; this.x.net.put({ b: 100, x: [this.run, this.by?.peer || ''] }); this.x.busted(this.by?.name); }
  }
  // ---------- the police ----------
  hunt(dt) {
    const c = this.x.car; if (!this.told && this.t > HEAD) { this.told = true; this.x.flash('Go, go, go', 1.1, 'Ram them, box them in, block the road'); }
    let best = null, bd = 1e9; const open = this.free.filter((b) => !b.done && !b.gone && !b.busted);
    for (const b of open) { const g = this.gap(b.idx), d = g < -40 ? 60 - g * 2 : Math.abs(g) + (b === this.target ? -25 : 0); if (d < bd) { bd = d; best = b; } } this.target = best; this.away = best ? this.gap(best.idx) : 0;
    for (const b of this.free) { // computer drivers are counted here, friends count for themselves
      if (!b.live && !b.busted && !b.done) { if (b.flat > 0) { b.flat -= dt; b.car.assist = Math.min(b.car.assist, 0.6); } b.bust = clamp(b.bust + dt * 1.25 * rate(b.car.pos.distanceTo(c.pos), b.car.speed), 0, 1); if (b.bust >= 1) { b.busted = b.stall = true; b.finishT = 9999; b.halt = 3.4; this.caught++; this.arrest(b, true); } }
      if (b.live && b.busted && !b.seen) { b.seen = true; const mine = b.by === this.x.net.self(); if (mine) this.caught++; this.arrest(b, mine); }
      if (b.busted && !b.gone && (b.halt = (b.halt ?? 3.4) - dt) < 0) b.gone = true;
    }
    if (best) { c.assist = 1.05 + clamp((this.away - 20) / 420, 0, 0.24); if (this.away > 40) c.nitro = Math.min(1, c.nitro + dt * 0.05); } // the radio helps a car that has dropped back
    if (!open.length && (this.over = (this.over || 0) + dt) > 1.6) this.x.over(); else if (open.length) this.over = 0;
  }
  arrest(b, mine) { this.x.arrested(b, mine); }
  // ---------- contact ----------
  hit(a, b, v, n) {
    if (!this.on) return; const c = this.x.car, o = a === c ? b : b === c ? a : null, q = o && this.x.bots.find((r) => r.car === o); if (!q || q.gone || q.done || q.busted) return; if (this.t - q.touch < 0.55) return; q.touch = this.t;
    if (this.role === 'run') { if (q.cop) this.knock(q, v); return; } if (q.cop || this.t < HEAD) return;
    this.x.pop('Hit', q.name); this.x.buzz(60); if (q.live) this.x.net.put({ h: [this.run, ++this.n, q.peer, Math.round(v * 10)] }); else { q.bust = clamp(q.bust + force(v) * 1.35, 0, 1); q.car.vel.addScaledVector(n, (a === c ? 1 : -1) * Math.min(3, v * 0.25)); }
  }
  knock(q, v) { this.last = q; q.touch = this.t; this.bust = clamp(this.bust + force(v), 0, 1); this.x.buzz(80); }
  hear(b) { // what a friend's page has sent: catches, hits and things on the road, numbers checked
    const d = this.x.net.of(b.peer); if (!d) return; if (!b.cop) b.bust = clamp((int(d.b, 0, 100) ?? 0) / 100, 0, 1);
    const h = d.h; if (this.role === 'run' && b.cop && Array.isArray(h) && h[0] === this.run && Number.isInteger(h[1]) && h[1] > b.hits) { b.hits = h[1]; if (h[2] === this.x.net.self() && this.t - b.touch > 0.8 && b.car.pos.distanceTo(this.x.car.pos) < 30) this.knock(b, clamp(+h[3] || 0, 0, 300) / 10); }
    const a = d.a; if (Array.isArray(a) && a[0] === this.run && Number.isInteger(a[1]) && a[1] > b.acts) { b.acts = a[1]; if (this.t - (b.actT ?? -9) < 4) return; const i = int(a[3], 0, this.x.path.samples.length - 1), k = int(a[4], -4000, 4000); if (i == null || k == null || a[2] !== (b.cop ? BLOCK : OIL)) return; b.actT = this.t; this.lay(a[2], i, k, b); }
  }
  // ---------- the special button ----------
  button() { // what it does right now: { name, fill (0..1), ready }
    if (this.role === 'cop') { const lost = this.target && (this.away > 210 || this.away < -90); if (lost) return { name: 'CLOSE IN', fill: 1 - this.jump / 6, ready: this.jump <= 0, go: 'jump' }; return { name: 'ROAD BLOCK', fill: 1 - this.cool / WAIT[BLOCK], ready: this.cool <= 0 && !!this.target, go: BLOCK }; }
    return { name: 'OIL', fill: 1 - this.cool / WAIT[OIL], ready: this.cool <= 0, go: OIL };
  }
  use() {
    if (!this.on || this.held(this.t)) return; const u = this.button(), c = this.x.car; if (!u.ready) return;
    if (u.go === 'jump') { this.close(); return; }
    if (u.go === OIL) { if (c.contacts < 3) return; const S = this.x.path.samples, i = this.wrap(this.x.idx - 5), s = S[i], k = Math.round(_v.subVectors(c.pos, s.p).dot(s.R) * 100); this.act(OIL, i, k); this.x.pop('Oil', 'on the road'); return; }
    const i = this.spot(); if (i == null) { if (this.quiet <= 0) { this.quiet = 1.5; this.x.flash('No room for a road block here', 0.9); } return; }
    this.act(BLOCK, i, Math.random() < 0.5 ? -1 : 1); this.x.flash('Road block called', 1, `${this.gap(i, this.target.idx)} m in front of ${this.target.name}`);
  }
  act(kind, i, k) { this.cool = WAIT[kind]; this.lay(kind, i, k, null); this.x.net.put({ a: [this.run, ++this.n, kind, i, k] }); this.x.cue([330, 440], 0.12, 0.1, 0.07); }
  spot() { // a straight, level piece of road far enough in front of the runner to see it coming
    const p = this.x.path, S = p.samples, open = openRoad(p), b = this.target, from = Math.round(clamp(b.car.speed * 4.2, 150, 330)); for (let k = from; k < from + 260; k += 6) { const i = b.idx + k; if (!p.closed && i > p.finish - 45) return null; const j = this.wrap(i), s = S[j]; if (open[j] > 40 && s.U.y > 0.985 && s.T.dot(S[this.wrap(j - 60)].T) > 0.93 && !this.things.some((o) => o.kind === BLOCK && Math.abs(this.gap(o.i, j)) < 120)) return j; } return null;
  }
  close() { // the radio brings a police car that lost them back into the chase, a little behind
    const b = this.target; if (!b) return false; const p = this.x.path, open = openRoad(p); let i = b.idx - 70; for (let k = 0; k < 160 && !(open[this.wrap(i)] > 30); k += 8) i -= 8; if (!p.closed && i < 3) i = 3; this.jump = 6; this.x.place(this.wrap(i), clamp(b.car.speed + 4, 16, 75), b.car.pos); this.x.flash('Back in the chase', 0.9); return true;
  }
  // ---------- things on the road ----------
  lay(kind, i, k, from) {
    const p = this.x.path, s = p.samples[i], o = { kind, i, k, t: LIFE, from }; let lat = k / 100;
    if (kind === BLOCK) { // police cars across one side, a spike strip beside them, and one gap to aim for
      const W = p.W, side = k < 0 ? -1 : 1, room = Math.max(4.4, W * 0.3), cars = Math.min(4, Math.max(1, Math.round((W - room - STRIP) / 4.1))), at = []; for (let j = 0; j < cars; j++) at.push(side * (W / 2 - 2.1 - j * 4.1)); lat = side * (W / 2 - cars * 4.1 - STRIP / 2 - 0.1); o.lat = lat; this.x.traffic.blocks.push({ i, side, at }); o.mesh = strip();
      if (this.role === 'run' && this.gap(i) > 0) { this.x.flash('Road block ahead', 1.4, 'Find the gap'); this.x.cue([700, 520], 0.16, 0.14, 0.1); }
    } else { const half = p.W / 2; lat = clamp(lat, -half, half); o.lat = lat; o.mesh = slick(); }
    _m.makeBasis(_u.copy(s.R).negate(), s.U, s.T); o.mesh.quaternion.setFromRotationMatrix(_m); o.mesh.position.copy(s.p).addScaledVector(s.R, lat).addScaledVector(s.U, 0.02); this.x.scene.add(o.mesh); this.things.push(o); if (this.things.length > 14) this.x.scene.remove(this.things.shift().mesh);
  }
  road(dt) {
    for (const o of [...this.things]) {
      if ((o.t -= dt) < 0) { this.x.scene.remove(o.mesh); this.things.splice(this.things.indexOf(o), 1); continue; } const s = this.x.path.samples[o.i], over = (c, w, l) => { _v.subVectors(c.pos, o.mesh.position); return c.contacts > 1 && Math.abs(_v.dot(s.U)) < 2.2 && Math.abs(_v.dot(s.R)) < w && Math.abs(_v.dot(s.T)) < l + c.speed * 0.02; }, c = this.x.car;
      if (o.kind === OIL && this.role === 'cop' && !this.slip && over(c, 2.9, 2.6)) { this.slip = 1.25; this.x.flash('Oil', 0.8, 'Ease off and hold it straight'); this.x.buzz(120); }
      if (o.kind === BLOCK) { if (this.role === 'run' && !this.flat && over(c, STRIP / 2 + 0.7, 0.8)) { this.flat = 3.6; c.vel.multiplyScalar(0.88); this.bust = clamp(this.bust + 0.1, 0, 1); this.x.flash('Spikes', 1.1, 'Tyres are down for a moment'); this.x.buzz(160); } for (const b of this.free) if (!b.live && !(b.flat > 0) && !b.busted && over(b.car, STRIP / 2 + 0.7, 0.8)) { b.flat = 3.6; b.car.vel.multiplyScalar(0.86); b.bust = clamp(b.bust + 0.12, 0, 1); this.x.pop('Spikes', b.name); } }
    }
  }
  cars() { // the police cars that stand in the road blocks: two real ones, taking turns
    if (!this.pool.length) for (const id of ['summit', 'outlaw', 'summit', 'outlaw']) { const spec = CARS.find((c) => c.id === id), o = { spec, mesh: null }; this.pool.push(o); loadLite(spec).catch(() => {}).then(() => { const c = new Car(spec); o.mesh = buildCarMesh(spec, PAINT); c.pos.set(0, 0, 0); c.q.identity(); for (const w of c.wheels) w.len = w.rest * 0.55; syncCarMesh(o.mesh, c); o.kit = policeKit(o.mesh, spec, this.x.glow); o.up = c.wheels[0].r + c.wheels[0].len - c.wheels[0].local.y; o.mesh.visible = false; this.x.scene.add(o.mesh); }); } return this.pool.filter((o) => o.mesh);
  }
  // lights of every police car; called for each picture, in the race and behind menus
  blink(eye, own) {
    const now = performance.now() / 1000; if (own) flashKit(own, now, true, 1.5); if (this.on) this.cops.forEach((b, i) => { if (b.kit && !b.gone) flashKit(b.kit, now + 0.17 * (i + 1), true, clamp(0.35 + 0.035 * b.car.pos.distanceTo(eye), 0.55, 2.6)); }); this.pool.forEach((o, i) => { if (o.mesh?.visible) flashKit(o.kit, now + i * 0.23, true, clamp(0.35 + 0.035 * o.mesh.position.distanceTo(eye), 0.55, 2.6)); });
  }
  siren() { return !this.on ? 0 : this.role === 'cop' ? 0.42 : clamp(1 - this.near / 240, 0, 1); }
  status() { // what stands at the top of the display
    if (this.role === 'cop') { const b = this.target, n = this.all; return { label: b ? b.name : 'No runners left', value: '', bar: b ? b.bust : 0, hot: !!b && b.bust > 0.6, sub: `${this.free.filter((q) => q.busted).length} of ${n} caught${b ? ` · ${Math.abs(this.away)} m ${this.away < 0 ? 'behind you' : ''}` : ''}` }; }
    return { label: 'Busted', value: '', bar: this.bust, hot: this.bust > 0.35, sub: this.near < 600 ? `Police ${Math.round(this.near)} m` : 'No police near' };
  }
}
const force = (v) => clamp(0.055 + v * 0.013, 0.06, 0.22); // how much one hit counts
const rate = (near, speed) => (near < 12 && speed < 9 ? 0.32 : near < 15 ? 0.045 : near > 60 ? -0.03 : -0.004); // boxed in, with a police car on the bumper, or free of them

let stripG = null, slickM = null, slickG = null;
function strip() { // a spike strip: a folded belt with two rows of steel points
  if (!stripG) { const g = new THREE.BoxGeometry(STRIP, 0.03, 0.46), cone = new THREE.ConeGeometry(0.028, 0.11, 5); stripG = { g, cone, a: new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.8 }), b: new THREE.MeshStandardMaterial({ color: '#dfe5ee', roughness: 0.25, metalness: 1 }), c: new THREE.MeshStandardMaterial({ color: '#f2b705', roughness: 0.6, emissive: '#f2b705', emissiveIntensity: 0.35 }) }; }
  const o = new THREE.Group(), n = 34, pts = new THREE.InstancedMesh(stripG.cone, stripG.b, n * 2); o.add(new THREE.Mesh(stripG.g, stripG.a), pts); for (let i = 0; i < n * 2; i++) pts.setMatrixAt(i, _m.compose(_v.set(-STRIP / 2 + (Math.floor(i / 2) + 0.5) * STRIP / n, 0.065, i % 2 ? 0.12 : -0.12), _q.identity(), _u.set(1, 1, 1)));
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.6), stripG.c); e.position.set(s * (STRIP / 2 + 0.05), 0.03, 0); o.add(e); } o.traverse((m) => { if (m.isMesh) m.receiveShadow = true; }); return o;
}
function slick() { // a pool of oil: nearly black, very smooth, with a ragged edge
  if (!slickM) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#fff'; g.filter = 'blur(3px)'; for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r() ** 0.7 * 78, w = 14 + r() * 30 * (1 - d / 110); g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, w, w * (0.6 + r() * 0.5), a, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); slickM = new THREE.MeshPhysicalMaterial({ color: '#030304', roughness: 0.06, metalness: 0.35, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [180, 420], transparent: true, opacity: 0.94, alphaMap: t, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); slickG = new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2); }
  const o = new THREE.Mesh(slickG, slickM); o.receiveShadow = true; o.renderOrder = 1; return o;
}
