// Everyday cars using the race track: they keep their lanes, brake for each other, get knocked flying, and can be police road blocks.
import * as THREE from 'three';
import { CAR_COLORS } from './props.js';
import { KINDS, kindOf, standIn, dress } from './fleet.js';
import { touch } from './collide.js'; import { struck } from './parked.js'; import { recoil } from './crumple.js';
import { markLanes } from './track.js';
// headlamp seen head on: a bright core, a soft halo and the thin sideways streak a camera lens adds
export function flareTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const dot = (r, s) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, r); s.forEach(([p, k]) => q.addColorStop(p, `rgba(255,255,255,${k})`)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }; dot(30, [[0, 1], [0.25, 0.6], [1, 0]]); dot(64, [[0, 0.22], [0.5, 0.05], [1, 0]]); g.save(); g.translate(64, 64); g.scale(1, 0.035); g.translate(-64, -64); g.globalCompositeOperation = 'lighter'; dot(64, [[0, 1], [0.4, 0.4], [1, 0]]); g.restore(); return new THREE.CanvasTexture(c); }
const V3 = THREE.Vector3, _p = new V3(), _u = new V3(), _r = new V3(), _t = new V3(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const DECK = { p: new V3(), U: new V3(), R: new V3(), half: 0, wall: false }, T = { n: new V3(), depth: 0, i: 0, j: 0 }, MAX = 26, SHARP = 40 ** 2; // cars nearer than 40 m are drawn in full detail
export const paintOf = (c) => Math.max(0, PAINT.indexOf(c));
const NONE = [], ONE = new V3(1, 1, 1), PAINT = [...CAR_COLORS, '#e8ecf0'], COP = CAR_COLORS.length, RGB = PAINT.map((c) => new THREE.Color(c)), LAMPS = [[-0.6, 1], [0.6, 1], [-0.62, -1], [0.62, -1]];

// The cars of a race come from a fixed pool: one that is left behind goes back and is the next one to turn up ahead, so nothing is made while driving.
// id: a new number each time a car is sent out, for whoever has to tell it from the car it was before.
let ids = 0;
class Unit {
  constructor() { this.own = true; this.pos = new V3(); this.vel = new V3(); this.f = new V3(0, 0, 1); this.w = new V3(); this.q = new THREE.Quaternion(); this.mass = 1500; this.reset(); }
  reset() { this.id = ++ids; this.k = this.ci = this.s = this.lat = this.v = this.v0 = this.hit = this.rest = this.h = this.side = this.at = 0; this.dir = 1; this.seen = this.brake = this.cop = false; this.z0 = this.dent = null; this.pos.set(0, 0, 0); this.vel.set(0, 0, 0); this.f.set(0, 0, 1); this.w.set(0, 0, 0); this.q.identity(); return this; }
  get c() { return PAINT[this.ci]; }
  fw() { return this.f; }
}
// one moment of all cars as plain numbers. FULL: for the rewind (goes on driving from there), SHOW: for the replay (only to be looked at)
const FULL = 31, SHOW = 18, vec = (a, o, v) => { a[o] = v.x; a[o + 1] = v.y; a[o + 2] = v.z; }, flags = (c) => (c.seen ? 1 : 0) | (c.brake ? 2 : 0) | (c.cop ? 4 : 0) | (c.z0 != null ? 8 : 0);
const dents = (l) => { let d = null; for (let i = 0; i < l.length; i++) if (l[i].dent) (d ||= []).push([i, l[i].dent]); return d; };

// metres of ordinary road ahead of every sample: no loops, tubes, jumps or steep banking
export function openRoad(path) {
  if (path.open) return path.open; const S = path.samples, n = S.length, out = new Uint16Array(n), ok = (s, i) => !s.pipe && s.U.y > 0.93 && !s.brk && path.track.pieces[s.piece]?.type !== 'loop'; let run = 0;
  for (let k = path.closed ? 2 * n - 1 : n - 1; k >= 0; k--) { const i = k % n; run = ok(S[i], i) ? Math.min(60000, run + 1) : 0; out[i] = run; }
  return (path.open = out);
}
// metres of ordinary road behind every sample
function sinceJump(path) { if (path.since) return path.since; const o = openRoad(path), n = o.length, out = new Uint16Array(n); let run = path.closed ? 999 : 200; for (let k = 0; k < (path.closed ? 2 * n : n); k++) { const i = k % n; run = o[i] ? Math.min(60000, run + 1) : 0; out[i] = run; } return (path.since = out); }
export class Traffic {
  constructor(scene, mat, glowTex) {
    this.scene = scene; this.list = []; this.pool = []; this.tapes = []; this.near = []; this.on = false; this.idx = 0; this.n = new Int32Array(KINDS.length * 2);
    this.mesh = KINDS.concat(KINDS).map((_, i) => { const k = i % KINDS.length, far = i >= KINDS.length, m = new THREE.InstancedMesh(standIn(k, far ? 'lo' : 'full'), mat, MAX); dress(m, k, far); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.setColorAt(0, _c); m.count = 0; m.visible = false; scene.add(m); return m; });
    // lamp glow: head and tail lights of every car, brighter when they face the camera
    const g = (this.pg = new THREE.BufferGeometry()); this.pp = new Float32Array(MAX * 12); this.pc = new Float32Array(MAX * 12); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pc, 3));
    this.glow = new THREE.Points(g, new THREE.PointsMaterial({ map: flareTex(), size: 1.5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.glow.frustumCulled = false; this.glow.visible = false; this.glow.renderOrder = 6; scene.add(this.glow);
  }
  start(path, { density = 1, oncoming = false, blocks = false, calm = false, seed = 1 } = {}) { // calm: none just behind a jump or a loop, where nobody can see them coming
    this.path = path; this.open = openRoad(path); this.calm = calm ? sinceJump(path) : null; this.on = true; this.dens = density; this.onc = oncoming; this.empty(); while (this.pool.length < MAX + 4) this.pool.push(new Unit()); this.seed = seed * 7919 + 13; this.t = 0; this.near = []; path.two ||= oncoming; this.lanes = markLanes(path).at; // the lines on the road follow the traffic
    this.blocks = []; if (blocks) { const S = path.samples; for (let i = 420; i < S.length - 200; i++) if (this.open[i] > 160 && S[i].U.y > 0.985 && (!this.blocks.length || S[i].dist - S[this.blocks.at(-1).i].dist > 850)) this.blocks.push({ i, side: this.rnd() < 0.5 ? -1 : 1 }); }
  }
  stop() { for (const o of this.dress?.() || []) o.mesh.visible = false; this.dress = null; this.on = false; this.empty(); this.blocks = []; this.near = []; for (const m of this.mesh) { m.count = 0; m.visible = false; } this.glow.visible = false; }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  empty() { for (const c of this.list) if (c.own) this.pool.push(c); this.list.length = 0; }
  take() { return this.pool.pop()?.reset() || new Unit(); }
  save() { // a used tape is written over, see done()
    const t = this.tapes.pop() || { a: [], d: null }, a = t.a, l = this.list; let o = 0;
    for (const c of l) { a[o] = c.id; a[o + 1] = c.k; a[o + 2] = c.ci; a[o + 3] = c.s; a[o + 4] = c.lat; a[o + 5] = c.v; a[o + 6] = c.v0; a[o + 7] = c.dir; a[o + 8] = c.hit; vec(a, o + 9, c.w); a[o + 12] = c.h; a[o + 30] = c.rest; a[o + 13] = flags(c); a[o + 14] = c.side; a[o + 15] = c.at; a[o + 16] = c.z0 ?? 0; vec(a, o + 17, c.pos); vec(a, o + 20, c.vel); vec(a, o + 23, c.f); vec(a, o + 26, c.q); a[o + 29] = c.q.w; o += FULL; }
    a.length = o; t.d = dents(l); return t;
  }
  load(t) {
    if (!t?.a || t.a.length % FULL) return; this.empty(); const a = t.a; // anything else is a note kept by an older version of the game
    for (let o = 0; o < a.length; o += FULL) { const c = this.take(), f = a[o + 13]; c.id = a[o]; c.k = a[o + 1]; c.ci = a[o + 2]; c.s = a[o + 3]; c.lat = a[o + 4]; c.v = a[o + 5]; c.v0 = a[o + 6]; c.dir = a[o + 7]; c.hit = a[o + 8]; c.w.fromArray(a, o + 9); c.h = a[o + 12]; c.rest = a[o + 30]; c.seen = !!(f & 1); c.brake = !!(f & 2); c.cop = !!(f & 4); c.side = a[o + 14]; c.at = a[o + 15]; c.z0 = f & 8 ? a[o + 16] : null; c.pos.fromArray(a, o + 17); c.vel.fromArray(a, o + 20); c.f.fromArray(a, o + 23); c.q.fromArray(a, o + 26); this.list.push(c); if (c.id > ids) ids = c.id; }
    if (t.d) for (const [i, d] of t.d) this.list[i].dent = d;
  }
  done(t) { if (t?.a && this.tapes.length < 8) this.tapes.push(t); } // this moment is not needed any more
  // the same for the replay
  film() { const l = this.list, a = new Float32Array(l.length * SHOW); let o = 0; for (const c of l) { a[o] = c.id % 1e6; a[o + 1] = c.k; a[o + 2] = c.ci; a[o + 3] = c.s; a[o + 4] = c.h; a[o + 5] = c.hit; a[o + 6] = flags(c); a[o + 7] = c.dir; vec(a, o + 8, c.pos); vec(a, o + 11, c.q); a[o + 14] = c.q.w; vec(a, o + 15, c.f); o += SHOW; } return { a, d: dents(l) }; }
  show(t, n, x) { // the cars at x (0 to 1) between two moments
    this.empty(); const a = t.a, b = n?.a;
    for (let o = 0; o < a.length; o += SHOW) { const c = this.take(), f = a[o + 6]; c.k = a[o + 1]; c.ci = a[o + 2]; c.s = a[o + 3]; c.h = a[o + 4]; c.hit = a[o + 5]; c.brake = !!(f & 2); c.cop = !!(f & 4); c.dir = a[o + 7]; c.pos.fromArray(a, o + 8); c.q.fromArray(a, o + 11); c.f.fromArray(a, o + 15); this.list.push(c);
      if (b) for (let j = 0; j < b.length; j += SHOW) if (b[j] === a[o]) { if (_p.fromArray(b, j + 8).distanceToSquared(c.pos) < 100) { c.pos.lerp(_p, x); c.q.slerp(_q.fromArray(b, j + 11), x); } break; } }
    if (t.d) for (const [i, d] of t.d) this.list[i].dent = d;
  }
  make(o) { const c = this.take(); c.k = kindOf(this.rnd()); c.ci = Math.floor(this.rnd() * COP); c.v0 = 17 + this.rnd() * 8; Object.assign(c, o); this.pose(c); this.list.push(c); return c; }
  gap(s) { let d = s - this.idx; if (this.path.closed) { const n = this.path.samples.length; d = ((d % n) + n) % n; if (d > n * 0.6) d -= n; } return d; } // metres in front of the player
  at(s) { const n = this.path.samples.length; return this.path.closed ? ((Math.floor(s) % n) + n) % n : Math.max(0, Math.min(n - 1, Math.floor(s))); }
  pose(c) { if (c.hit) return; const s = this.path.samples[this.at(c.s)], f = c.s - Math.floor(c.s); c.pos.copy(s.p).addScaledVector(s.R, c.lat).addScaledVector(s.T, f).addScaledVector(s.U, 0.55 + c.h); { c.f.copy(s.T).multiplyScalar(c.dir); if (c.side) c.f.copy(s.R).multiplyScalar(c.side).addScaledVector(s.T, 0.35).normalize(); c.q.setFromRotationMatrix(_m.makeBasis(_r.crossVectors(s.U, c.f), s.U, c.f)); c.vel.copy(s.T).multiplyScalar(c.v * c.dir); } }
  taken(d, lat) { for (const c of this.list) if (Math.abs(this.gap(c.s) - d) < (c.lat === lat ? 26 : 11)) return true; return false; }
  // a car that slides across the road takes others with it
  shunt(c) {
    for (const o of this.list) { if (o === c || o.dead || c.pos.distanceToSquared(o.pos) > 30 || !touch(c.pos, o.pos, c.f, o.f, T)) continue; const rv = _u.subVectors(o.vel, c.vel).dot(T.n); c.pos.addScaledVector(T.n, -T.depth * 0.5); if (o.hit) { o.pos.addScaledVector(T.n, T.depth * 0.5); o.rest = 0; } if (rv > -2) continue; const J = -rv, i = T.i, j = T.j;
      _r.copy(T.n); this.toss(o, _r, J * 0.55, j); o.at = j * 1.25; struck(o, _r, J); _r.negate(); this.toss(c, _r, J * 0.55, i); c.at = i * 1.25; struck(c, _r, J); }
  }
  toss(c, n, dv, end) { this.body?.toss(c, n, dv, end); }
  // idx: where the player is; cars: everyone who can hit traffic; me: the player's car. onHit(car, c, speed)
  update(dt, idx, cars, me, onHit) {
    this.near.length = 0; if (!this.on) return; this.t += dt; const S = this.path.samples, n = S.length, closed = this.path.closed; this.idx = idx;
    // keep a handful of cars on the road in front of the player
    let room = 0, want = Math.round(9 * this.dens); for (const c of this.list) if (!c.hit && this.gap(c.s) > 0) room++;
    if (room < want && this.list.length < MAX - 3 && (this.t > 0.1 || this.list.length < 4)) { this.t = 0; const start = this.list.length < want * 0.6, d = start ? 70 + this.rnd() * 330 : 330 + this.rnd() * 90, s = idx + d, li = Math.floor(this.rnd() * this.lanes.length), lat = this.lanes[li], back = this.onc && lat < 0, i = this.at(s);
      if ((closed || s < n - 60) && this.open[i] > 130 && !(this.calm && this.calm[i] < 140) && (!back || this.open[this.at(s - 330)] > 330) && !this.taken(d, lat)) this.make({ s, lat, dir: back ? -1 : 1, v: 18 }); }
    for (const b of this.blocks) { const d = this.gap(b.i); if (!b.out && d > 0 && d < 340) { b.out = true; const e = this.path.W / 2; if (b.at) b.at.forEach((lat, j) => this.make({ k: 0, ci: COP, cop: true, s: b.i + (j % 2 ? 1.4 : 0), lat, v: 0, v0: 0, side: j % 2 ? -1 : 1 })); else for (const x of [0.36, -0.2]) this.make({ k: 0, ci: COP, cop: true, s: b.i + x * 4, lat: b.side * (x * e + 0.2), v: 0, v0: 0, side: x > 0 ? 1 : -1 }); } }
    for (const c of this.list) {
      const s = S[this.at(c.s)], d = this.gap(c.s);
      if (c.hit) { // knocked out of its lane: slides, spins, hops and comes to rest
        c.hit += dt; DECK.p.copy(s.p); DECK.U.copy(s.U); DECK.R.copy(s.R); DECK.half = this.path.W / 2; DECK.wall = !!(s.walls || s.rail || s.pipe); this.body?.roll(c, dt, DECK);
        _p.subVectors(c.pos, s.p); c.s = Math.floor(c.s) + _p.dot(s.T); if (!closed) c.s = Math.max(0, Math.min(n - 1, c.s)); c.lat = _p.dot(s.R); c.h = _p.dot(s.U) - 0.55; if (c.vel.lengthSq() > 9) this.shunt(c); continue;
      }
      // drive: ease off for whatever is in front and before the open road ends
      let vmax = c.v0; const left = c.dir > 0 ? this.open[this.at(c.s)] : 999; if (left < 70) vmax = Math.max(0, (left - 12) * 0.35);
      for (const o of this.list) if (o !== c && Math.abs(o.lat - c.lat) < 1.8) { const g = (this.gap(o.s) - d) * c.dir; if (g > 0 && g < 22) vmax = Math.min(vmax, Math.max(0, (o.dir === c.dir ? o.v : 0) + (g - 9) * 0.6)); }
      c.brake = vmax < c.v - 1 || c.v0 === 0; c.v += Math.max(-9 * dt, Math.min(3 * dt, vmax - c.v)); c.s += c.v * c.dir * dt; this.pose(c);
    }
    for (const car of cars) for (const c of this.list) { if (car.pos.distanceToSquared(c.pos) > 30) continue; if (!touch(car.pos, c.pos, car.fw(_t), c.f, T, car.spec)) continue; const rv = _u.subVectors(c.vel, car.vel).dot(T.n); T.n.y *= 0.2; T.n.normalize(); car.pos.addScaledVector(T.n, -T.depth * 0.6); car.p0.addScaledVector(T.n, -T.depth * 0.6); if (rv >= 0) continue; const J = -rv, k = c.mass / (c.mass + car.mass);
      recoil(car, T.n, J, k, T.i); if (J > 1.5) this.toss(c, T.n, J * (1 - k) * 1.35, T.j); c.at = T.j * 1.25; struck(c, T.n, J); onHit?.(car, c, J, T.n); if (car === me) c.seen = true; }
    // near misses: the player goes past without touching
    for (const c of this.list) { const s = S[this.at(c.s)], z = _p.subVectors(me.pos, c.pos).dot(s.T), x = Math.abs(_p.dot(s.R)), y = Math.abs(_p.dot(s.U)); if (c.z0 != null && !c.seen && c.z0 < 0 && z >= 0 && y < 3) { c.seen = true; const v = me.vel.dot(s.T) - c.vel.dot(s.T); if (x < 3.4 && v > 9 && !c.hit) this.near.push({ gap: x - 2, v, oncoming: c.dir < 0 }); } c.z0 = z; }
    let k = 0; for (const c of this.list) { const d = this.gap(c.s); if (d > -70 && d < 470 && (c.hit ? (c.hit < 9 || d > -12) && c.h < 60 && c.h > -70 : true) && (closed || c.s > 2)) this.list[k++] = c; else this.pool.push(c); } this.list.length = k; // left behind: back to the pool
  }
  draw(cam, night) {
    const K = KINDS.length, n = this.n.fill(0), real = this.dress?.() || NONE; let cop = 0; let g = 0, on = this.on && this.list.length > 0; this.glow.visible = on && night > 0.2; this.glow.material.size = 2.0 + night * 1.2;
    for (const o of real) o.mesh.visible = false;
    if (on) for (const c of this.list) { const s = this.path.samples[this.at(c.s)]; if (c.cop && cop < real.length) { const o = real[cop++]; o.mesh.visible = true; o.mesh.quaternion.copy(c.q); o.mesh.position.copy(c.pos).addScaledVector(c.hit ? _u.set(0, 1, 0).applyQuaternion(c.q) : s.U, o.up - 0.55); continue; } const j = c.k + (cam.distanceToSquared(c.pos) < SHARP ? 0 : K), i = n[j]++; if (i >= MAX) continue; _p.copy(c.pos).addScaledVector(c.hit ? _u.set(0, 1, 0).applyQuaternion(c.q) : s.U, this.sit ?? -0.545); _m.compose(_p, c.q, ONE); this.mesh[j].setMatrixAt(i, _m); this.mesh[j].setColorAt(i, RGB[c.ci]); { const e = this.mesh[j].geometry.attributes; if (e.aDent) for (let q = 0; q < 4; q++) { e.aDent.array[i * 4 + q] = q < 3 && c.dent ? c.dent[q] : 0; e.aDent2.array[i * 4 + q] = q < 3 && c.dent ? c.dent[4 + q] : 0; } }
      if (this.glow.visible) { _r.set(1, 0, 0).applyQuaternion(c.q); _t.subVectors(cam, c.pos).normalize(); const face = _t.dot(c.f), hd = Math.max(0, face) ** 1.5 * 2.4, tl = Math.max(0, -face) * (c.brake ? 2.4 : 0.9), fl = c.cop ? Math.floor(performance.now() / 110) % 4 : -1;
        for (const [side, end] of LAMPS) { const o = g++ * 3; _p.copy(c.pos).addScaledVector(c.f, end * (KINDS[c.k].h - 0.06)).addScaledVector(_r, side); if (fl >= 0) { _p.copy(c.pos).addScaledVector(_r, side * 0.8); _p.y += 1.05; } this.pp[o] = _p.x; this.pp[o + 1] = _p.y; this.pp[o + 2] = _p.z; if (fl >= 0) { const k = (side < 0) === fl < 2 && fl % 2 === 0 && end > 0 ? 5 : 0.0; this.pc[o] = side < 0 ? k : k * 0.05; this.pc[o + 1] = k * 0.06; this.pc[o + 2] = side < 0 ? k * 0.05 : k; } else { const k = end > 0 ? hd : tl; this.pc[o] = k; this.pc[o + 1] = end > 0 ? k * 0.92 : k * 0.05; this.pc[o + 2] = end > 0 ? k * 0.8 : k * 0.03; } } } }
    for (let i = 0; i < K * 2; i++) { const m = this.mesh[i]; m.count = Math.min(MAX, n[i]); m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; const e = m.geometry.attributes; if (e.aDent) e.aDent.needsUpdate = e.aDent2.needsUpdate = true; } }
    if (this.glow.visible) { this.pg.setDrawRange(0, g); this.pg.attributes.position.needsUpdate = this.pg.attributes.color.needsUpdate = true; }
  }
}
