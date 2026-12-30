// Cars parked at the kerb. They stand in the city's own batches of props until somebody drives into one: then it becomes a loose body that slides,
// spins and tumbles, bends where it was struck, sounds its alarm and stays where it ends up. Far behind the player it goes back to its kerb.
import * as THREE from 'three';
import { KINDS } from './fleet.js';
import { touch } from './collide.js'; import { recoil } from './crumple.js';
import { depth } from './skyline.js';
import * as Land from './land.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, UP = new V3(0, 1, 0), ONE = new V3(1, 1, 1), CELL = 20, SIT = 0.6, BASE = 0.55, MASS = 1500;
const T = { n: new V3(), depth: 0, i: 0, j: 0 }, _a = new V3(), _b = new V3(), _r = new V3(), _v = new V3(), _n = new V3(), _g = new V3(), _q = new Q(), _iq = new Q(), _m = new THREE.Matrix4(), EM = { x: 0.92, y: BASE, top: 0.85 };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Where a car is bent: two dents, each [x, z of the blow on the car, how deep, how the lamps burn]. A new blow deepens the dent it falls on or replaces the lesser one
export function dent(old, x, z, deep) {
  const d = old ? old.slice() : [0, 0, 0, 0, 0, 0, 0, 0], near = (o) => d[o + 2] > 0 && Math.hypot(d[o] - x, d[o + 1] - z) < 0.9; let o = near(0) ? 0 : near(4) ? 4 : d[2] <= d[6] ? 0 : 4;
  if (!near(o) && d[o + 2] > deep) return d; const add = near(o) ? d[o + 2] * 0.6 : 0; d[o] = x; d[o + 1] = z; d[o + 2] = Math.min(0.62, add + deep); return d;
}
// the blow on car c along n (which points at it), struck with closing speed J: where on its outline, and how deep
export function struck(c, n, J) {
  if (J < 2.5) return; _iq.copy(c.q).invert(); _r.copy(n).applyQuaternion(_iq); const h = KINDS[c.k].h, l = Math.max(Math.abs(_r.x) / 0.95, Math.abs(_r.z) / h, 1e-3), x = -_r.x / l, z = -_r.z / l; const end = Math.abs(x) > 0.93 ? (c.at ?? 0) : 0;
  c.dent = dent(c.dent, clamp(x, -0.95, 0.95), clamp(z + end, -h, h), clamp((J - 1.5) * 0.028, 0.05, 0.42));
}

export class Parked {
  constructor(city) { this.city = city; this.cells = new Map(); this.loose = []; this.sets = null; this.t = 0; this.near = () => []; this.n = 0; this.clear = []; /* circles { x, z, r } of street kept free of parked cars; call refresh() after a change */ }
  // the city has been built anew: note where every parked car stands
  scan() {
    const S = this.city.sets; if (this.sets === S) return; const keep = this.sets ? this.loose : []; this.sets = S; this.cells = new Map(); this.loose = []; this.n = 0;
    for (const k in S) if (k.startsWith('car')) { const s = S[k], M = s.mat; s.dent = new Float32Array(s.n * 8); for (let i = 0; i < s.n; i++) { const o = i * 16; this.put({ s, key: k, k: +k.slice(3), i, x: M[o + 12], z: M[o + 14], y0: M[o + 13], y: Math.atan2(M[o + 8], M[o]), loose: false }); this.n++; } }
    for (const q of this.clear) this.refresh(q.x, q.z, q.r);
    // free roam swaps the city round the player: cars that lie about stay as they are
    for (const c of keep) for (const d of this.cells.get(this.id(c.x0, c.z0)) || []) if (d.k === c.k && Math.abs(d.x - c.x0) < 0.1 && Math.abs(d.z - c.z0) < 0.1) { this.wake(d); for (const q of ['pos', 'vel', 'w', 'f', 'q']) d[q].copy(c[q]); Object.assign(d, { dent: c.dent, rest: c.rest, t: c.t, alarm: c.alarm }); this.move(d); this.write(d); break; }
  }
  id(x, z) { return Math.floor(x / CELL) * 10007 + Math.floor(z / CELL); }
  put(c) { c.cell = this.id(c.x, c.z); let a = this.cells.get(c.cell); if (!a) this.cells.set(c.cell, a = []); a.push(c); }
  move(c) { c.x = c.pos.x; c.z = c.pos.z; const k = this.id(c.x, c.z); if (k === c.cell) return; const a = this.cells.get(c.cell); a.splice(a.indexOf(c), 1); this.put(c); }
  // takes away or puts back the cars round a place, as `clear` says; nothing changes for cars that lie about loose
  refresh(x, z, r) { this.scan(); this.round({ x, z }, r, (c) => { const off = this.clear.some((q) => Math.hypot(c.x - q.x, c.z - q.z) < q.r); if (c.loose || off === !!c.off) return; c.off = off; const M = c.s.mat, o = c.i * 16; if (off) { c.m0 = M.slice(o, o + 12); M.fill(0, o, o + 12); } else M.set(c.m0, o); this.city.touched.add(c.key); }); }
  // every parked car within reach of a place
  round(p, r, f) { for (let i = Math.floor((p.x - r) / CELL); i <= Math.floor((p.x + r) / CELL); i++) for (let j = Math.floor((p.z - r) / CELL); j <= Math.floor((p.z + r) / CELL); j++) { const a = this.cells.get(i * 10007 + j); if (a) for (let n = a.length - 1; n >= 0; n--) f(a[n]); } }
  body(c) { if (!c.pos) { c.pos = new V3(c.x, BASE + c.y0 + 0.05, c.z); c.f = new V3(Math.sin(c.y), 0, Math.cos(c.y)); c.q = new Q().setFromAxisAngle(UP, c.y); c.vel = new V3(); c.w = new V3(); c.mass = MASS; } return c; }
  wake(c) { this.body(c); c.rest = 0; if (c.loose) return; c.loose = true; c.t = 0; c.alarm = 0; c.x0 = c.x; c.z0 = c.z; this.loose.push(c); }
  // back to its place at the kerb
  home(c) { c.loose = false; c.dent = null; c.pos.set(c.x0, BASE + c.y0 + 0.05, c.z0); c.q.setFromAxisAngle(UP, c.y); c.f.set(Math.sin(c.y), 0, Math.cos(c.y)); c.vel.set(0, 0, 0); c.w.set(0, 0, 0); this.move(c); this.write(c); }
  reset() { this.scan(); for (const c of this.loose) this.home(c); this.loose = []; }
  write(c) { // into the batch the city draws from
    _a.copy(c.pos).addScaledVector(_b.set(0, 1, 0).applyQuaternion(c.q), -SIT); _m.compose(_a, c.q, ONE).toArray(c.s.mat, c.i * 16); const d = c.dent, D = c.s.dent, o = c.i * 8; if (d) D.set(d, o); else D.fill(0, o, o + 8);
    D[o + 3] = c.loose ? (c.alarm > 0 ? (Math.floor(c.alarm * 2.6) % 2 ? 9 : -1) : d && d[2] + d[6] > 0.2 ? -0.85 : 0) : 0; this.city.touched.add(c.key);
  }
  // cars: everyone who can run into them. onHit(car, c, speed, n)
  update(dt, cars, me, onHit) {
    this.scan(); this.t += dt; const P = me.pos;
    for (const car of cars) { if (car.pos.y > 4 || car.ghost) continue; this.round(car.pos, 5, (c) => {
      if (c.off || Math.abs(c.x - car.pos.x) > 5 || Math.abs(c.z - car.pos.z) > 5) return; this.body(c); if (!touch(car.pos, c.pos, car.fw(_b), c.f, T, car.spec)) return;
      T.n.y *= 0.2; T.n.normalize(); const rv = _a.subVectors(c.vel, car.vel).dot(T.n), k = MASS / (MASS + car.mass); car.pos.addScaledVector(T.n, -T.depth * 0.85); car.p0.addScaledVector(T.n, -T.depth * 0.85); this.wake(c); c.pos.addScaledVector(T.n, T.depth * 0.15); if (rv >= 0) return;
      // it stands on its brakes: at town speed it hardly moves and the other car stops dead, only a really hard blow throws it
      const J = -rv, hard = clamp((J - 10) / 20, 0, 1); recoil(car, T.n, J, 1.08 * Math.min(1, 0.5 + k) * (1 - 0.2 * hard), T.i); c.at = T.j * 1.25; struck(c, T.n, J); this.blow(c, T.n, J * (1 - k) * (0.4 + 0.45 * hard), T.j * 1.25, 0.1 * hard); if (J > 3) c.alarm = 9; onHit?.(car, c, J, T.n); }); }
    if (!this.loose.length) return; let away = false; const steps = Math.max(1, Math.ceil(dt * 90)), h = dt / steps;
    for (const c of this.loose) { c.t += dt; if (c.alarm > 0) { c.alarm -= dt; this.write(c); } if (c.rest > 0.5) { if (c.t > 25 && Math.max(Math.abs(c.x - P.x), Math.abs(c.z - P.z)) > 320) { this.home(c); away = true; } continue; }
      for (let i = 0; i < steps; i++) this.step(c, h); c.f.set(0, 0, 1).applyQuaternion(c.q); this.move(c);
      const v = c.vel.length(); if (v > 1.5) this.round(c.pos, 5, (o) => { if (o === c || o.off) return; this.body(o); if (!touch(c.pos, o.pos, c.f, o.f, T)) return; T.n.y *= 0.2; T.n.normalize(); const rv = _a.subVectors(o.vel, c.vel).dot(T.n); if (!o.loose && rv > -1) return; this.wake(o); c.pos.addScaledVector(T.n, -T.depth * 0.5); o.pos.addScaledVector(T.n, T.depth * 0.5); if (rv >= 0) return; const J = -rv; o.at = T.j * 1.25; c.at = T.i * 1.25; struck(o, T.n, J); this.blow(o, T.n, J * 0.5, T.j * 1.25, 0); _n.copy(T.n).negate(); struck(c, _n, J); this.blow(c, _n, J * 0.5, T.i * 1.25, 0); if (J > 3) o.alarm = 7; });
      c.rest = v < 0.25 && c.w.lengthSq() < 0.06 ? c.rest + dt : 0; if (c.rest > 0.5) { c.vel.set(0, 0, 0); c.w.set(0, 0, 0); } this.write(c); }
    if (away) this.loose = this.loose.filter((c) => c.loose);
  }
  // a push of dv m/s along n, taken at one end (end metres along the car) and a little below its middle, so a hard one lifts and turns it
  blow(c, n, dv, end, lift) { c.vel.addScaledVector(n, dv); c.vel.y += Math.min(3.6, dv * lift); _r.copy(c.f).multiplyScalar(end * 0.8).addScaledVector(n, -0.5); _r.y -= 0.16; c.w.addScaledVector(_v.crossVectors(_r, n), dv / 2.1); c.w.clampLength(0, 7); c.rest = 0; }
  // a car of the traffic is knocked loose: from now on roll() moves it, like a parked one. dv: speed it gets along n, taken at `end`
  toss(c, n, dv, end) { (c.w ||= new V3()); if (!c.hit) { c.hit = 0.001; c.w.set(0, 0, 0); c.rest = 0; } this.blow(c, n, dv, end * 1.25, 0.1 * clamp((dv - 9) / 9, 0, 1)); } // tons of steel: a push slides it along and turns it, only a very hard one takes its wheels off the road
  // deck: the piece of a race track under it (p, U, R: a point, up and sideways; half: half its width; wall: is there one). Without it, the city and the hills
  roll(c, dt, deck) { if (c.rest > 0.5) return; const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) this.step(c, h, deck); c.f.set(0, 0, 1).applyQuaternion(c.q); c.rest = c.vel.lengthSq() < 0.06 && c.w.lengthSq() < 0.06 ? (c.rest || 0) + dt : 0; if (c.rest > 0.5) { c.vel.set(0, 0, 0); c.w.set(0, 0, 0); } }
  onDeck(c, h, D) { // the same small step on a race track: its road may lie at any angle, end at the sides or have a wall there
    const L = KINDS[c.k].h - 0.12; let deep = 0, out = 0;
    for (let i = 0; i < 8; i++) { _r.set(i & 1 ? EM.x : -EM.x, i & 2 ? EM.top : -EM.y, i & 4 ? L : -L).applyQuaternion(c.q); _a.copy(c.pos).add(_r).sub(D.p); const y = _a.dot(D.U), x = _a.dot(D.R);
      if (D.wall && Math.abs(x) > D.half && y > -0.5 && y < 2.5) { out = Math.abs(x) - D.half > Math.abs(out) ? Math.sign(x) * (Math.abs(x) - D.half) : out; const J = this.push(c, _n.copy(D.R).multiplyScalar(-Math.sign(x)), 0.35, 0.3, h); if (J > 3) { c.at = 0; struck(c, _n, J); } }
      if (y < 0 && y > -1.5 && (D.wall || Math.abs(x) < D.half + 0.6)) { deep = Math.max(deep, -y); this.push(c, D.U, i & 2 ? 0.5 : 0.75, 0.12, h); } }
    c.pos.addScaledVector(D.U, deep * 0.6).addScaledVector(D.R, -out); c.w.multiplyScalar(1 - 0.35 * h);
  }
  // one small step of a loose car: a box that meets the ground and the walls with its eight corners
  step(c, h, deck) {
    c.vel.y -= 9.81 * h; c.pos.addScaledVector(c.vel, h); const w = c.w.length(); if (w > 1e-4) c.q.premultiply(_q.setFromAxisAngle(_a.copy(c.w).divideScalar(w), w * h)).normalize();
    _iq.copy(c.q).invert(); if (deck) { this.onDeck(c, h, deck); return; } const hills = !!Land.at(c.pos.x, c.pos.z), L = KINDS[c.k].h - 0.12; let deep = 0, px = 0, pz = 0;
    for (let i = 0; i < 8; i++) { _r.set(i & 1 ? EM.x : -EM.x, i & 2 ? EM.top : -EM.y, i & 4 ? L : -L).applyQuaternion(c.q); const x = c.pos.x + _r.x, y = c.pos.y + _r.y, z = c.pos.z + _r.z, g = hills ? Land.height(x, z, _g) : (_g.set(0, 1, 0), Land.curb(x, z));
      if (y < g) { deep = Math.max(deep, g - y); this.push(c, _g, i & 2 ? 0.5 : 0.75, 0.12, h); }
      if (y < 0.3 + g || c.pos.y > 1.5) for (const b of this.near(_a.set(x, y, z))) { _n.y = 0; const m = depth(b, x, y, z, _n); if (m < 0 || m > 1.6) continue; if (Math.abs(_n.x) * m > Math.abs(px)) px = _n.x * m; if (Math.abs(_n.z) * m > Math.abs(pz)) pz = _n.z * m; const J = this.push(c, _n, 0.35, 0.3, h); if (J > 3) { c.at = 0; struck(c, _n, J); } } }
    c.pos.y += deep * 0.6; c.pos.x += px; c.pos.z += pz; c.w.multiplyScalar(1 - 0.35 * h);
  }
  // the ground or a wall answers at corner _r: bounce e, friction mu. Returns the speed it was met with
  push(c, n, mu, e, h) {
    _v.crossVectors(c.w, _r).add(c.vel); const vn = _v.dot(n); if (vn >= 0) return 0; const j = this.give(c, n) * -vn * (1 + (vn < -0.8 ? e : 0)) * 0.6; this.kick(c, n, j); _b.copy(_v).addScaledVector(n, -vn); const s = _b.length(); if (s > 1e-3) { _b.multiplyScalar(-1 / s); this.kick(c, _b, Math.min(this.give(c, _b) * s * 0.35, mu * Math.max(j, 9.81 * h * 0.25))); } return -vn;
  }
  give(c, n) { _a.crossVectors(_r, n).applyQuaternion(_iq); return 1 / (1 + _a.x * _a.x / 2.3 + _a.y * _a.y / 2.5 + _a.z * _a.z / 0.55); } // how much of a push goes into speed there, for a car's shape
  kick(c, n, j) { c.vel.addScaledVector(n, j); _a.crossVectors(_r, n).applyQuaternion(_iq).multiplyScalar(j); _a.x /= 2.3; _a.y /= 2.5; _a.z /= 0.55; c.w.add(_a.applyQuaternion(c.q)); }
  // keeps a car of the moving traffic out of the buildings after a crash
  wall(c) { for (const e of [2.2, -2.2]) { const x = c.pos.x + c.f.x * e, z = c.pos.z + c.f.z * e, y = Math.max(0.1, c.pos.y); for (const b of this.near(_a.set(x, y, z))) { const m = depth(b, x, y, z, _n); if (m < 0) continue; const vn = c.vel.x * _n.x + c.vel.z * _n.z; c.x += _n.x * m; c.z += _n.z * m; if (vn < 0) { c.vel.x -= _n.x * vn * 1.3; c.vel.z -= _n.z * vn * 1.3; } return true; } } return false; }
  // for the rewind and the replay: what lies about at this moment
  save() { const l = this.loose.map((c) => ({ c, p: c.pos.toArray(), q: c.q.toArray(), v: c.vel.toArray(), w: c.w.toArray(), d: c.dent, r: c.rest, a: c.alarm, t: c.t })); l.toJSON = () => []; /* not kept when the app is closed */ return l; }
  load(l) { if (!l || !l.length && !this.loose.length) return; const has = new Set(l.map((o) => o.c)); for (const c of this.loose) if (!has.has(c)) this.home(c); this.loose = this.loose.filter((c) => c.loose);
    for (const o of l) { const c = o.c; if (!c.pos || c.s !== this.sets?.[c.key]) continue; if (!c.loose) this.wake(c); c.pos.fromArray(o.p); c.q.fromArray(o.q); c.f.set(0, 0, 1).applyQuaternion(c.q); c.vel.fromArray(o.v); c.w.fromArray(o.w); c.dent = o.d; c.rest = o.r; c.alarm = o.a; c.t = o.t; this.move(c); this.write(c); } }
}
