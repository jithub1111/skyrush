// Replay: the whole race is kept in small steps and shown again through trackside, drone and on-car cameras.
import * as THREE from 'three'; import { keepBike, showBike } from './lean.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, UP = new V3(0, 1, 0), N = 19, STEP = 1 / 15, LONGEST = 300;
const _a = new V3(), _b = new V3(), _f = new V3(), _s = new V3(), _u = new V3(), _q = new Q(), _q2 = new Q(), _p = new V3(), _r = new V3();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (r, dt) => 1 - Math.exp(-dt * r);

export class Replay {
  constructor() { this.clear(); }
  clear() { this.T = []; this.F = []; this.R = []; this.P = []; this.H = []; this.B = []; this.ev = []; this.marks = []; this.now = 0; this.lag = 0; this.t = 0; this.on = false; this.actors = []; this.parts = null; }
  get length() { return this.T.length ? this.T[this.T.length - 1] : 0; }
  get ready() { return this.T.length > 45; }
  // ---------- recording ----------
  record(dt, actors, traffic, parked) { // actors: [{ car, mesh, inp, idx, gone }], always in the same order; dt: time the physics really moved
    this.now += dt; this.actors = actors; for (let i = 0; i < actors.length; i++) { const c = actors[i].car; if (c.hit && c.hit.v > 4) this.ev.push({ t: this.now, i, p: c.hit.p.clone(), n: c.hit.n.clone(), v: c.hit.v, s: c.hit.scrape }); else if (c.justLanded > 0.25) this.ev.push({ t: this.now, i, land: c.justLanded }); }
    if ((this.lag += dt) < STEP || this.now > LONGEST) return; this.lag = 0; const d = new Float32Array(actors.length * N);
    actors.forEach((a, i) => { const c = a.car, w = c.wheels, f = (c.boost > 0 || c.nitroOn ? 1 : 0) | (a.inp.brake > 0.1 ? 2 : 0) | (c.contacts > 0 ? 4 : 0) | (a.gone ? 8 : 0) | (c.dd ? 16 : 0) | (a.out ? 32 : 0); d.set([c.pos.x, c.pos.y, c.pos.z, c.q.x, c.q.y, c.q.z, c.q.w, c.vel.x, c.vel.y, c.vel.z, w[0].len, w[1].len, w[2].len, w[3].len, c.steer + (c.caster || 0), c.rpm, Math.max(...w.map((x) => (x.contact ? x.slide || 0 : 0))), a.idx, f + 64 * c.gear], i * N); });
    this.T.push(this.now); this.F.push(d); this.P.push(parked?.save()); this.H.push(actors.map((a) => a.car.harm || null)); this.B.push(actors.map((a) => keepBike(a.car))); this.R.push(traffic?.on ? traffic.film() : null);
  }
  mark(name, w = 1) { this.marks.push({ t: this.now, name, w }); }
  rewound(seconds) { this.now = Math.max(0, this.now - seconds); while (this.T.length && this.T[this.T.length - 1] > this.now) { this.T.pop(); this.F.pop(); this.R.pop(); this.P.pop(); this.H.pop(); this.B.pop(); } this.ev = this.ev.filter((e) => e.t < this.now); this.marks = this.marks.filter((e) => e.t < this.now); this.lag = 0; }
  // ---------- showing ----------
  start(parts) { this.on = true; this.parts = null; this.shot = null; this.turn = 0; this.k = 0; this.rate = 1; this.slow = 1; this.paused = false; this.pin = -1; this.dir = null;
    if (parts) { // the best moments, then the finish
      const end = this.length, l = [], add = (a, b) => { a = Math.max(0, a); b = Math.min(end, b); if (b - a < 1.5) return; const p = l[l.length - 1]; if (p && a < p[1] + 1.5) p[1] = Math.max(p[1], b); else l.push([a, b]); };
      this.marks.filter((m) => m.t < end - 6).sort((a, b) => b.w - a.w).slice(0, 4).sort((a, b) => a.t - b.t).forEach((m) => add(m.t - 3.4, m.t + 2)); add(end - 7.5, end); this.parts = l; this.at = 0; this.t = l[0]?.[0] || 0;
    } else this.t = 0; this.seen = this.t; }
  stop() { this.on = false; }
  seek(t) { this.t = clamp(t, 0, this.length); this.k = 0; this.shot = null; this.seen = this.t; this.cut = true; }
  // moves on by dt and puts every car where it was; returns the time that passed in the race
  step(dt, path, traffic, parked) {
    if (!this.ready) return 0; const end = this.length, me = this.actors[0].car; this.cut = false;
    const want = this.parts && this.shot?.kind === 'jump' ? 0.5 : this.parts && this.at === this.parts.length - 1 && this.t > end - 2.4 ? 0.6 : 1; this.slow += (want - this.slow) * ease(5, dt);
    const go = this.paused ? 0 : dt * this.rate * this.slow; this.t += go;
    if (this.parts) { const p = this.parts[this.at]; if (this.t >= p[1]) { this.at = (this.at + 1) % this.parts.length; this.seek(this.parts[this.at][0]); } } else if (this.t >= end) this.seek(0);
    const T = this.T; let k = this.k; while (k < T.length - 2 && T[k + 1] < this.t) k++; while (k > 0 && T[k] > this.t) k--; this.k = k; const a = this.F[k], b = this.F[k + 1], h = Math.max(0.001, T[k + 1] - T[k]), x = clamp((this.t - T[k]) / h, 0, 1);
    this.actors.forEach((ac, i) => {
      const o = i * N, c = ac.car, jump = Math.hypot(b[o] - a[o], b[o + 1] - a[o + 1], b[o + 2] - a[o + 2]) > 14; const y = jump ? 0 : x, y2 = y * y, y3 = y2 * y;
      for (let j = 0; j < 3; j++) { const p0 = a[o + j], p1 = jump ? p0 : b[o + j], v0 = a[o + 7 + j] * h, v1 = b[o + 7 + j] * h; c.pos.setComponent(j, jump ? p0 : (2 * y3 - 3 * y2 + 1) * p0 + (y3 - 2 * y2 + y) * v0 + (3 * y2 - 2 * y3) * p1 + (y3 - y2) * v1); c.vel.setComponent(j, a[o + 7 + j] + (b[o + 7 + j] - a[o + 7 + j]) * y); }
      _q.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]); _q2.set(b[o + 3], b[o + 4], b[o + 5], b[o + 6]); c.q.copy(jump ? _q : _q.slerp(_q2, y)); c.p0.copy(c.pos); c.q0.copy(c.q); c.harm = this.H[k]?.[i] || null;
      const f = a[o + 18], bits = f & 63, s = path.samples[Math.min(path.samples.length - 1, a[o + 17] | 0)]; c.caster = 0; c.steer = a[o + 14] + (b[o + 14] - a[o + 14]) * y; c.rpm = a[o + 15] + (b[o + 15] - a[o + 15]) * y; c.gear = f >> 6; c.boost = 0; c.nitroOn = !!(bits & 1); c.dd = bits & 16 ? c.dd || 1 : 0; c.contacts = bits & 4 ? 4 : 0; c.speed = c.vel.length(); c.vf = c.vel.dot(c.fw(_f)); c.hit = null; c.justLanded = 0; c.lastSample = s; ac.showing = !(bits & 8); ac.view = { brake: bits & 2 ? 1 : 0, throttle: bits & 2 ? 0 : 1, steer: 0, nitro: !!(bits & 1) }; ac.wasOut = !!(bits & 32); ac.at = a[o + 17] | 0;
      if (c.spec.bike && this.B[k]?.[i]) showBike(c, this.B[k][i], jump ? null : this.B[k + 1]?.[i], y);
      c.wheels.forEach((w, j) => { w.len = a[o + 10 + j] + (b[o + 10 + j] - a[o + 10 + j]) * y; w.contact = c.contacts > 0; w.n.copy(s.U); w.ground = undefined; w.whirl = 0; w.spin += c.vf / w.r * go; w.slide = !w.front || a[o + 16] > 0.6 ? a[o + 16] : 0; });
    });
    if (go > 0) for (const e of this.ev) if (e.t > this.seen && e.t <= this.t) { const c = this.actors[e.i]?.car; if (!c) continue; if (e.land) c.justLanded = e.land; else c.hit = { p: e.p, n: e.n, v: e.v, scrape: e.s }; } this.seen = this.t;
    parked?.load(this.P[k]); const ra = this.R[k], rb = this.R[k + 1]; if (ra && traffic) traffic.show(ra, rb, x);
    this.me = me; this.cars = ra && traffic ? traffic.list : null; return go;
  }
  // ---------- cameras ----------
  ahead(path, i) { const S = path.samples, n = S.length; return S[path.closed ? ((i % n) + n) % n : clamp(i, 0, n - 1)]; }
  spot(path) { // where the car is along the road, in samples with a fraction. The recording holds whole samples 15 times a second: used as they are, a camera on the road stands still and then jumps by metres
    const n = path.samples.length, p = this.me.pos, off = (i) => { const s = this.ahead(path, i); return _a.subVectors(p, s.p).dot(s.T); }; let i = this.actors[0].at, d0 = off(i), d1 = off(i + 1), k = 0;
    while (d1 >= 0 && k++ < 40 && (path.closed || i < n - 2)) { i++; d0 = d1; d1 = off(i + 1); } while (d0 < 0 && k++ < 40 && (path.closed || i > 0)) { i--; d1 = d0; d0 = off(i); }
    return i + clamp(d0 - d1 > 1e-4 ? d0 / (d0 - d1) : 0, 0, 1);
  }
  along(path, out, m, lat, h) { // a point over the road, m metres from the car: follows the road through loops and tubes
    const at = this.spot(path), i = Math.floor(at), f = at - i, s0 = this.ahead(path, i), n0 = this.ahead(path, i + 1), o = clamp(_a.subVectors(this.me.pos, s0.p).dot(s0.R) * (1 - f) + _a.subVectors(this.me.pos, n0.p).dot(n0.R) * f + lat, -path.W / 2 + 0.8, path.W / 2 - 0.8);
    const len = (k) => (path.closed || k >= 0 && k + 1 < path.samples.length ? this.ahead(path, k).p.distanceTo(this.ahead(path, k + 1).p) : 1), GAP = 1.5; let j = i, g = f, over = 0; // over: metres past the edge where the road is broken off by a jump, straight on from there
    if (len(i) > GAP) { over = m < 0 ? m - (1 - f) * len(i) : m + f * len(i); if (m < 0) j++; g = 0; } else { let q = at + m; const step = m < 0 ? -1 : 1, last = Math.floor(q); for (let k = i + step; step > 0 ? k <= last : k >= last; k += step) if (len(k) > GAP) { const edge = step > 0 ? k : k + 1; over = q - edge; q = edge; break; } j = Math.floor(q); g = q - j; }
    const s = this.ahead(path, j), n = g > 0 ? this.ahead(path, j + 1) : s, t = this.tube; return out.copy(s.p).lerp(n.p, g).addScaledVector(s.T, over).addScaledVector(_a.copy(s.R).lerp(n.R, g), o * (1 - t)).addScaledVector(_a.copy(s.U).lerp(n.U, g), h + 1.5 * t);
  }
  blocked(p, r) { // another car at the lens, or about to be
    const near = (q) => q.distanceToSquared(p) < r * r; return this.actors.some((a, i) => i && a.showing && near(a.car.pos)) || !!this.cars?.some((c) => near(c.pos));
  }
  pick(path) {
    const c = this.me, i = this.actors[0].at, v = Math.max(8, c.speed), S = (k) => this.ahead(path, i + k), up = c.up(_u); let tight = false, gap = false; for (let k = -6; k < 90; k += 3) { const s = S(k); if (s.pipe || s.U.y < 0.6) tight = true; if (s.brk) gap = true; }
    const side = (this.turn % 2 ? 1 : -1); this.turn++; const order = ['track', 'wheel', 'track', 'drone', 'high', 'nose', 'track', 'quarter']; let kind = this.pin >= 0 ? ['track', 'drone', 'wheel', 'nose', 'chase'][this.pin] : order[this.turn % order.length];
    if (c.contacts === 0 && c.pos.y - S(0).p.y > 2.5 && this.pin < 0) kind = 'jump'; else if ((kind === 'track' || kind === 'high') && (tight || v < 12)) kind = tight ? (this.turn % 2 ? 'chase' : 'nose') : 'drone'; else if (tight && kind === 'drone') kind = 'chase';
    const sh = { kind, side, t: 0, max: { track: 7, high: 6, drone: 4.6, wheel: 3.2, nose: 3.6, quarter: 3.4, chase: 4, jump: 6 }[kind], p: new V3(), l: new V3(), fov: 40 };
    if (kind === 'track' || kind === 'high') { // beside the road ahead, on the outside of the bend so that the car comes towards the lens
      const s = S(Math.round(clamp(v * (kind === 'high' ? 1.5 : 1.25), 22, 95))), s2 = S(Math.round(clamp(v * 1.25, 22, 95)) + 25), bend = _a.subVectors(s2.T, s.T).dot(s.R), sd = Math.abs(bend) > 0.12 ? -Math.sign(bend) : side; if (s.brk) { sh.kind = 'drone'; } else { sh.p.copy(s.p).addScaledVector(s.R, sd * (path.W / 2 - 0.75)).addScaledVector(s.U, kind === 'high' ? 5.2 : [0.55, 1.1, 1.9][this.turn % 3]); sh.T = s.T.clone(); }
    }
    if (kind === 'nose' || kind === 'quarter') { // not where a rival drives
      this.tube = S(0).pipe ? 1 : 0; const t = this.tall || 1, clear = (sd) => { sh.side = sd; this.lens(path, sh, _s.crossVectors(UP, _b.copy(c.vel).normalize()).normalize(), _b, t, 1); return !this.blocked(sh.p, 4); }; if (!clear(side) && !clear(-side) && !tight && this.pin < 0) { sh.kind = 'drone'; sh.max = 4.6; } }
    this.shot = sh; this.cut = true; return sh;
  }
  lens(path, s, side, d, tall, g) { // g: 1 wheels on the road, 0 in the air
    const c = this.me, k = s.kind; if (g > 0) { if (k === 'nose') this.along(path, s.p, 6.8 * tall, s.side * 1.3, 0.95); else if (k === 'quarter') this.along(path, s.p, (tall > 1 ? 7.6 : 5.4) - s.t * 1.2, s.side * (tall > 1 ? 3.4 : 3), 0.75); else this.along(path, s.p, -5.8 * tall, s.side * 0.5, 1.5); } if (g >= 1) return;
    const p = _p.copy(c.pos); if (k === 'nose') p.addScaledVector(d, 6.8 * tall).addScaledVector(UP, 0.4); else if (k === 'quarter') p.addScaledVector(d, 5 * tall).addScaledVector(side, 3 * s.side); else p.addScaledVector(d, -5.8 * tall).addScaledVector(UP, 1); if (g > 0) s.p.lerp(p, 1 - g); else s.p.copy(p);
  }
  view(dt, path, director) { // puts the camera of the moment in place
    if (!this.me) return; const c = this.me; let s = this.shot; if (!this.paused && s) s.t += dt; const air = c.contacts === 0 && c.pos.y - this.ahead(path, this.actors[0].at).p.y > 2.5;
    let over = !s || s.t > s.max; if (s && !over) { if (s.T) { const past = _a.subVectors(c.pos, s.p).dot(s.T); if (past > 30 || _a.length() > 170) over = true; } if (air && s.kind !== 'jump' && this.pin < 0 && s.t > 0.4 && c.vel.y > -2) over = true; if (s.kind === 'jump' && !air && s.t > 1.1) over = true; }
    if (s && !over && s.t > 0.8 && (s.kind === 'nose' || s.kind === 'quarter') && this.blocked(s.p, 3.6)) over = true;
    this.tall = director.cam.aspect < 0.8 ? 1.3 : 1; if (this.pin >= 0 && s && !s.T) over = false; if (over) s = this.pick(path);
    c.fw(_f); const up = c.up(_u); if (c.speed > 4) _b.copy(c.vel).normalize(); else _b.copy(_f); this.dir ||= _b.clone(); if (this.cut) this.dir.copy(_b); else this.dir.lerp(_b, ease(3.2, dt)).normalize(); const d = this.dir, on = c.contacts ? 1 : 0; this.grip = this.cut ? on : clamp(this.grip + (on - this.grip) * ease(7, dt), 0, 1); if (Math.abs(on - this.grip) < 0.004) this.grip = on; const g = this.grip, tube = this.ahead(path, this.actors[0].at).pipe ? 1 : 0; this.tube = this.cut ? tube : this.tube + (tube - this.tube) * ease(7, dt);
    const road = _r.copy(UP).lerp(up, g); if (road.lengthSq() < 0.01) road.copy(up); road.normalize(); _s.crossVectors(UP, d).normalize(); if (_s.lengthSq() < 0.1) _s.set(1, 0, 0);
    let fov = 46; const tall = director.cam.aspect < 0.8 ? 1.3 : 1; director.cam.up.copy(UP); let roll = UP;
    switch (s.kind) {
      case 'track': case 'high': { const dist = s.p.distanceTo(c.pos); fov = clamp(2 * Math.atan(3.4 / Math.max(dist, 1)) * 57.3, 11, 58); s.l.copy(c.pos).addScaledVector(UP, 0.25); break; }
      case 'drone': { const a = s.side * (0.35 + s.t * 0.22); s.p.copy(c.pos).addScaledVector(d, -Math.cos(a) * 7.6 * tall * tall).addScaledVector(_s, Math.sin(a) * 7.6 * tall * tall).addScaledVector(road, 2.7); s.l.copy(c.pos).addScaledVector(d, 1.5); fov = 50; break; }
      case 'jump': { const a = s.side * (1.15 - s.t * 0.16); s.p.copy(c.pos).addScaledVector(d, Math.cos(a) * 7 * tall).addScaledVector(_s, Math.sin(a) * 7 * tall).addScaledVector(UP, -0.9 + s.t * 0.3); s.l.copy(c.pos); fov = 46; break; }
      case 'nose': this.lens(path, s, _s, d, tall, g); s.l.copy(c.pos).addScaledVector(road, 0.25); fov = 42; roll = road; break;
      case 'quarter': this.lens(path, s, _s, d, tall, g); s.l.copy(c.pos).addScaledVector(d, 0.4).addScaledVector(road, 0.1); fov = 46; roll = road; break;
      case 'chase': this.lens(path, s, _s, d, tall, g); s.l.copy(c.pos).addScaledVector(d, 4).addScaledVector(road, 0.5); fov = 60; roll = road; break;
      case 'wheel': _s.crossVectors(up, _f).normalize(); s.p.copy(c.pos).addScaledVector(_s, s.side * (c.spec.look.w / 2 + (tall > 1 ? 0.95 : 0.72))).addScaledVector(_f, -c.spec.look.l / 2 - (tall > 1 ? 2.2 : 0.7)).addScaledVector(up, 0.32); s.l.copy(c.pos).addScaledVector(_s, s.side * (c.spec.look.w / 2 + 0.05)).addScaledVector(_f, 6).addScaledVector(up, 0.25); fov = 58; roll = up; break;
    }
    const cam = director.cam; if (s.T && !this.cut) fov = s.fov + (fov - s.fov) * ease(6, dt); s.fov = fov; cam.position.copy(s.p); cam.up.copy(roll); cam.lookAt(s.l); cam.fov = fov * (cam.aspect < 0.8 && s.T ? 1.5 : cam.aspect < 0.8 ? 1.2 : this.parts ? 1.3 : 1); cam.updateProjectionMatrix();
  }
}
