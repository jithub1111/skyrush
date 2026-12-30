// The streets in free roam: cars that keep their lanes, stop at red lights, turn off at junctions and can be knocked about; and the blue line that
// shows the way. Streets run every 100 m both ways; a stretch is named by its axis, its line and the junction it starts from.
import * as THREE from 'three';
import { Traffic, paintOf } from './traffic.js';
import { touch } from './collide.js'; import { struck } from './parked.js';
import { U } from './env.js';
import * as Land from './land.js';
import { recoil } from './crumple.js';
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), B = 100, N = 16, DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]], T = { n: new V3(), depth: 0, i: 0, j: 0 }, _a = new V3(), _b = new V3(), _c = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
export const seg = (ax, line, k) => (ax ? 1e6 : 0) + (line + 50) * 1000 + k + 50, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), CYCLE = 22;
// green for the streets along x (ax = 1) or along z: 2 green, 1 amber, 0 red
export const light = (t, ax) => { const k = (t + (ax ? CYCLE / 2 : 0)) % CYCLE; return k < 8 ? 2 : k < 9.6 ? 1 : 0; };

// what lies across the streets: roads at ground level and anything solid. Returns a map from stretch to the blocked part [from, to] in metres
export function closed(path, solid) {
  const M = new Map(), put = (ax, line, u0, u1) => { for (let k = Math.floor(u0 / B); k <= Math.floor(u1 / B); k++) { const id = seg(ax, line, k), o = M.get(id), a = Math.max(0, u0 - k * B), b = Math.min(B, u1 - k * B); M.set(id, o ? [Math.min(o[0], a), Math.max(o[1], b)] : [a, b]); } };
  const box = (x0, x1, z0, z1, w) => { for (let i = Math.ceil((x0 - w) / B); i <= Math.floor((x1 + w) / B); i++) put(0, i, z0, z1); for (let j = Math.ceil((z0 - w) / B); j <= Math.floor((z1 + w) / B); j++) put(1, j, x0, x1); };
  if (path) for (let i = 0; i < path.samples.length; i += 3) { const s = path.samples[i], r = path.W / 2 + 0.5; if (s.p.y < 5.6 && !(s.p.y < 0.12 && !s.walls)) box(s.p.x - r, s.p.x + r, s.p.z - r, s.p.z + r, 6); }
  for (const b of solid) if (b.h > 0.3 && !(b.y0 > 5)) box(b.x0, b.x1, b.z0, b.z1, 6.4);
  return M;
}

// ---------- the way there ----------
// from: { x, z, h }, to: { x, z, h } with h = the direction to arrive in (or null). Returns [{ x, z, h, d }] every two metres
export function way(from, to, shut) {
  const snap = (p, h) => { const i = Math.round(p.x / B), j = Math.round(p.z / B), dx = Math.abs(p.x - i * B), dz = Math.abs(p.z - j * B), ax = h == null ? dz < dx : Math.abs(dx - dz) > 14 ? dz < dx : Math.abs(Math.sin(h)) > 0.7; return ax ? { ax: 1, line: j, u: p.x } : { ax: 0, line: i, u: p.z }; };
  const a = snap(from, from.h), b = snap(to, to.h), at = (s, u = s.u) => (s.ax ? [u, s.line * B] : [s.line * B, u]), dirOf = (ax, sg) => (ax ? (sg > 0 ? 1 : 3) : sg > 0 ? 0 : 2), across = (s, u0, u1) => { let c = 0; if (s === b) { const e = Math.sign(u1 - u0) * Math.min(18, Math.abs(u1 - u0)); u1 -= e; } /* the road that starts at the goal does not block it */ const lo = Math.min(u0, u1), hi = Math.max(u0, u1); for (let k = Math.floor(lo / B); k <= Math.floor(hi / B); k++) { const o = shut?.get(seg(s.ax, s.line, k)); if (o && o[0] + k * B < hi - 2 && o[1] + k * B > lo + 2) c += 2600; } return c; };
  const go = a.ax ? Math.sign(Math.sin(from.h)) || 1 : Math.sign(Math.cos(from.h)) || 1, want = to.h == null ? 0 : b.ax ? Math.sign(Math.sin(to.h)) : Math.sign(Math.cos(to.h)); let pts = null;
  if (a.ax === b.ax && a.line === b.line && (b.u - a.u) * go > 0 && (!want || want === go) && Math.abs(b.u - a.u) < 100 && !across(b, a.u, b.u)) pts = [at(a), at(b)];
  else {
    const D = new Map(), F = new Map(), Q = [], key = (i, j, d) => (i + 50) * 1000 + (j + 50) * 4 + d, push = (i, j, d, c, f) => { const k = key(i, j, d); if (D.get(k) <= c) return; D.set(k, c); F.set(k, f); let n = Q.length; Q.push(null); while (n > 0) { const p = (n - 1) >> 1; if (Q[p].c <= c) break; Q[n] = Q[p]; n = p; } Q[n] = { i, j, d, c, k }; };
    const pop = () => { const r = Q[0], e = Q.pop(); if (Q.length) { let n = 0; for (;;) { let m = 2 * n + 1; if (m >= Q.length) break; if (m + 1 < Q.length && Q[m + 1].c < Q[m].c) m++; if (Q[m].c >= e.c) break; Q[n] = Q[m]; n = m; } Q[n] = e; } return r; };
    for (const sg of [go, -go]) { let k = sg > 0 ? Math.ceil((a.u + 6) / B) : Math.floor((a.u - 6) / B); push(a.ax ? k : a.line, a.ax ? a.line : k, dirOf(a.ax, sg), Math.abs(k * B - a.u) + across(a, a.u, k * B) + (sg === go ? 0 : 160), null); }
    const ends = new Map(); for (const sg of want ? [want] : [1, -1]) { const k = sg > 0 ? Math.floor((b.u - 6) / B) : Math.ceil((b.u + 6) / B); ends.set(key(b.ax ? k : b.line, b.ax ? b.line : k, dirOf(b.ax, sg)), Math.abs(k * B - b.u) + across(b, k * B, b.u)); }
    let best = null; while (Q.length) { const s = pop(); if (s.c > D.get(s.k)) continue; if (best && s.c >= best.c) break; // s.d: the direction in which the junction was reached
      for (const t of [0, 1, 3]) { const d = (s.d + t) % 4, turn = t ? 34 : 0, e = ends.get(key(s.i, s.j, d)); if (e != null && (!best || s.c + turn + e < best.c)) best = { c: s.c + turn + e, k: s.k }; const i = s.i + DIR[d][0], j = s.j + DIR[d][1]; if (Math.abs(i) > N || Math.abs(j) > N) continue; const o = shut?.get(d % 2 ? seg(1, s.j, Math.min(s.i, i)) : seg(0, s.i, Math.min(s.j, j))); push(i, j, d, s.c + B + turn + (o ? 2600 : 0), s.k); } }
    if (!best) return null; const c = [at(b)]; for (let k = best.k; k != null; k = F.get(k)) c.push([(Math.floor(k / 1000) - 50) * B, (Math.floor(k % 1000 / 4) - 50) * B]); c.push(at(a)); pts = c.reverse();
  }
  // corners become arcs, the line keeps to the right-hand side of the street
  const P = pts.filter((p, i) => !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 1), out = [], add = (x, z, h) => { const e = out.at(-1); out.push({ x, z, h, d: e ? e.d + Math.hypot(x - e.x, z - e.z) : 0 }); }; let used = 0;
  for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], l = Math.hypot(dx, dz), h = Math.atan2(dx, dz), q = P[i + 2]; let t = 0, a = 0, R = 0; if (q) { const h2 = Math.atan2(q[0] - P[i + 1][0], q[1] - P[i + 1][1]), l2 = Math.hypot(q[0] - P[i + 1][0], q[1] - P[i + 1][1]); a = wrap(h2 - h); if (Math.abs(a) > 0.02 && Math.abs(a) < 3) { R = Math.min(11, (l - used) * 0.9, l2 * 0.45); t = R * Math.tan(Math.abs(a) / 2); } else a = 0; }
    const u0 = used, u1 = l - t, n = Math.max(1, Math.round((u1 - u0) / 2)); for (let k = out.length ? 1 : 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; add(P[i][0] + dx / l * u, P[i][1] + dz / l * u, h); }
    if (a) { const s = Math.sign(a), e = out.at(-1), cx = e.x + Math.cos(h) * R * s, cz = e.z - Math.sin(h) * R * s, m = Math.max(3, Math.round(Math.abs(a) * R / 2)); for (let k = 1; k <= m; k++) { const g = h + a * k / m; add(cx - Math.cos(g) * R * s, cz + Math.sin(g) * R * s, g); } } used = t; }
  return out;
}
// where the next corner is: { d: metres to it, side: 1 left, -1 right }
export function corner(line, i) { for (let k = i; k < line.length - 1; k++) { const a = wrap(line[k + 1].h - line[k].h); if (Math.abs(a) > 0.05) return { d: line[k].d - line[i].d, side: Math.sign(a), k }; } return null; }

const VS = 'attribute vec2 a; varying vec2 v; varying float w; void main(){ v = a; vec4 p = modelViewMatrix * vec4(position, 1.0); w = -p.z; gl_Position = projectionMatrix * p; }';
const FS = `uniform float t, at, k; uniform vec3 col; varying vec2 v; varying float w; void main(){ float s = v.y - at; if (s < 3.0) discard; float x = abs(v.x), q = fract((v.y - t * 9.0 - (1.0 - x) * 1.7) / 7.0), e = fwidth(v.y) / 7.0 + 0.004, on = smoothstep(0.0, e, q) * (1.0 - smoothstep(0.42, 0.42 + e, q)), side = smoothstep(1.0, 0.9, x);
  float a = side * (0.16 + 0.84 * on) * smoothstep(3.0, 14.0, s) * (1.0 - smoothstep(190.0, 330.0, s)); gl_FragColor = vec4(col * k, a); }`;
export class Line { // the blue line on the road
  constructor(scene) { this.max = 2400; const g = (this.g = new THREE.BufferGeometry()); this.p = new Float32Array(this.max * 6); this.a = new Float32Array(this.max * 4); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 2)); const ix = []; for (let i = 0; i < this.max - 1; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); g.setIndex(ix);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { t: { value: 0 }, at: { value: 0 }, k: { value: 1 }, col: { value: new THREE.Color('#1c9dff') } } })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 4; scene.add(this.m); }
  set(l) { this.m.visible = !!l; this.l = l; this.n = 0; this.g.setDrawRange(0, 0); if (l) this.reach(l[0]?.d || 0); }
  // only the stretch that can be seen is laid on the ground, a few steps a picture: heights far off would have to be made first
  reach(at) {
    const l = this.l, n0 = this.n, end = Math.min(this.max, l.length), t0 = performance.now(); let i = n0; const G = (x, z, y) => (Land.at(x, z) ? Math.max(y, Land.height(x, z)) : -Land.KERB) + 0.05;
    for (; i < end && l[i].d < at + 345 && (i % 8 || performance.now() - t0 < 3 || i === n0); i++) { const q = l[i], c = Math.cos(q.h) * 0.95, s = Math.sin(q.h) * 0.95, y = q.y || 0; this.p.set([q.x + c, G(q.x + c, q.z - s, y - 0.2), q.z - s, q.x - c, G(q.x - c, q.z + s, y - 0.2), q.z + s], i * 6); this.a.set([1, q.d, -1, q.d], i * 4); }
    if (i === n0) return; this.n = i; const A = this.g.attributes; A.position.needsUpdate = A.a.needsUpdate = true; this.g.setDrawRange(0, Math.max(0, i - 1) * 6);
  }
  frame(dt, at, night) { if (this.l) this.reach(at); const u = this.m.material.uniforms; u.t.value = (u.t.value + dt) % 700; u.at.value = at; u.k.value = 0.9 + night * 0.9; }
}

// ---------- the cars ----------
const OPT = [], fw = function () { return this.f; }; // the same for every car
const FLAT = { p: new V3(), U: UP, T: new V3(0, 0, 1), R: new V3(-1, 0, 0) };
export class Streets extends Traffic {
  hold = new Set();
  open(city, path, solid) { this.sit = -0.6; this.path = { samples: [FLAT], closed: false, W: 16, track: {} }; this.city = city; this.on = true; this.list.length = 0; this.near = []; this.blocks = []; this.dress = null; this.shut = closed(path, solid); city.driven = this; this.all = city.traffic.flat(); this.rows = this.all.slice(); for (const c of this.all) c.ci ??= paintOf(c.c); this.clock ||= 0; }
  reshut(path, solid) { this.shut = closed(path, solid); }
  get bar() { if (!this.hold.size) return this.shut; const m = new Map(this.shut); for (const k of this.hold) if (!m.has(k)) m.set(k, [0, B]); return m; } // for finding a way: closed stretches and those with a scene on them
  close() { if (this.city) { this.city.driven = null; for (const c of this.all) c.near = false; } U.fx.value[2] = U.fx.value[3] = 2; this.begun = false; this.city = null; this.stop(); }
  at() { return 0; }
  save() { return []; } load() { }
  toss(c, n, dv, end) { c.turn = null; this.body?.toss(c, n, dv, end); }
  // open to traffic; a scene of life.js can hold a stretch. all: ask only for the street itself
  free(ax, line, k, all = false) { if (!all && this.hold.size && this.hold.has(seg(ax ? 1 : 0, line, k))) return false; if (Math.abs(line) > 15 || k >= N || k < -N) return Land.street(ax ? 1 : 0, line, k) > 0; return Math.abs(line) <= 15 && k >= -N && k < N && !this.shut.has(seg(ax ? 1 : 0, line, k)); }
  lane(c) { return c.ln * B + (c.ax ? 1 : -1) * c.dir * c.off; }
  renew(c, P, far) { const [px, pz] = Land.toGrid(P.x, P.z), p = { x: px, z: pz }; // somewhere else around the player, out of sight; a place without a street stays empty, so the traffic is no denser at the edge of the city
    let ax, u, w, n = 0; do { ax = this.rnd() < 0.5; u = (this.rnd() - 0.5) * 1000; w = Math.round((this.rnd() - 0.5) * 10); } while (far && Math.hypot(u, w * B) < 260 && ++n < 20);
    const ln = Math.round((ax ? p.z : p.x) / B) + w, o = (ax ? p.x : p.z) + u; Object.assign(c, { ax, ln, o, dir: this.rnd() < 0.5 ? 1 : -1, off: this.rnd() < 0.55 || Land.street(ax ? 1 : 0, ln, Math.floor(o / B)) === 1 ? 1.9 : 5.4, turn: null, next: null, hit: 0, h: 0, rest: 0, v: c.v0, seen: false, z0: null, near: false, dent: null }); c.dead = !this.free(ax, ln, Math.floor(o / B)); this.spot(c);
  }
  // in the hills the streets bend and climb, see land.js
  // Working that out is slow, so along a street a car remembers the two points it is between, 2 m apart, and works out only the next one when it gets there
  spot(c) {
    this.flat(c); c.g = 0; c.up = 0; if (!Land.at(c.x, c.z)) { c.g = Land.curb(c.x, c.z); return; } if (c.turn) { this.hill(c); return; }
    const K = (c.way ||= { ln: NaN, ax: null, dir: 0, off: 0, i: NaN, a: [0, 0, 0, 0, 0], b: [0, 0, 0, 0, 0] }), o = c.o, i = Math.floor(o / 2), same = K.ln === c.ln && K.ax === c.ax && K.dir === c.dir && K.off === c.off;
    if (!same || K.i !== i) { const a = K.a, b = K.b; if (same && i === K.i + 1) { K.a = b; K.b = a; this.knot(c, i + 1, a); } else if (same && i === K.i - 1) { K.a = b; K.b = a; this.knot(c, i, b); } else { this.knot(c, i, a); this.knot(c, i + 1, b); } K.ln = c.ln; K.ax = c.ax; K.dir = c.dir; K.off = c.off; K.i = i; c.o = o; }
    const a = K.a, b = K.b, t = o / 2 - i; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 5) { this.flat(c); this.hill(c); return; } // the edge of a region
    c.x = a[0] + (b[0] - a[0]) * t; c.z = a[1] + (b[1] - a[1]) * t; c.g = a[2] + (b[2] - a[2]) * t; c.y = a[3] + wrap(b[3] - a[3]) * t; c.up = a[4] + (b[4] - a[4]) * t;
  }
  knot(c, i, a) { c.o = i * 2; this.flat(c); c.g = 0; c.up = 0; if (Land.at(c.x, c.z)) this.hill(c); else c.g = Land.curb(c.x, c.z); a[0] = c.x; a[1] = c.z; a[2] = c.g; a[3] = c.y; a[4] = c.up; }
  hill(c) { const [x, z] = Land.toLane(c.x, c.z), [x1, z1] = Land.toLane(c.x + Math.sin(c.y) * 2, c.z + Math.cos(c.y) * 2); c.x = x; c.z = z; c.g = Land.height(x, z); c.y = Math.atan2(x1 - x, z1 - z); c.up = Math.atan2(Land.height(x + Math.sin(c.y) * 1.4, z + Math.cos(c.y) * 1.4) - Land.height(x - Math.sin(c.y) * 1.4, z - Math.cos(c.y) * 1.4), 2.8); }
  flat(c) { // position and heading from the lane, or from the arc of a turn
    const t = c.turn; if (t) { const u = Math.min(1, t.s / t.l), w = 1 - u; c.x = w * w * t.p[0] + 2 * w * u * t.p[2] + u * u * t.p[4]; c.z = w * w * t.p[1] + 2 * w * u * t.p[3] + u * u * t.p[5]; const dx = w * (t.p[2] - t.p[0]) + u * (t.p[4] - t.p[2]), dz = w * (t.p[3] - t.p[1]) + u * (t.p[5] - t.p[3]); c.y = Math.atan2(dx, dz); return; }
    const l = this.lane(c); c.x = c.ax ? c.o : l; c.z = c.ax ? l : c.o; c.y = c.ax ? c.dir * Math.PI / 2 : c.dir > 0 ? 0 : Math.PI;
  }
  begin(p) { this.seed ||= 4711; for (const c of this.all) { c.v0 ||= 9 + this.rnd() * 6; c.pos ||= new V3(); c.vel ||= new V3(); c.f ||= new V3(); c.q ||= new THREE.Quaternion(); c.pos.set(0, 0, 0); c.vel.set(0, 0, 0); c.f.set(0, 0, 1); c.q.identity(); c.mass = 1500; c.fw = fw; c.arc ||= { p: [0, 0, 0, 0, 0, 0], s: 0, l: 1, ax: false, ln: 0, dir: 1, off: 0, o: 0 }; this.renew(c, p, false); } }
  update(dt, idx, cars, me, onHit) {
    this.near.length = 0; if (!this.on || !this.all) return; this.clock += dt; const L0 = light(this.clock, 0), L1 = light(this.clock, 1), P = (this.foot || me).pos, inWay = cars.length + (this.foot ? 1 : 0); /* foot: the player walking about, see stroll.js */ U.fx.value[2] = L1; U.fx.value[3] = L0; this.list.length = 0; if (!this.begun) { this.begun = true; this.begin(P); }
    // Who is in front: all cars in one list, lane by lane. It stays in order from picture to picture, so only the few that changed places are moved
    const W = this.rows; for (const c of W) { c.row = c.dead || c.hit || c.turn ? 1e9 : (c.ax ? 1e6 : 0) + (c.ln + 50) * 100 + (c.dir > 0 ? 50 : 0) + (c.off > 3 ? 1 : 0); c.on = c.o * c.dir; }
    for (let i = 1; i < W.length; i++) { const c = W[i]; let j = i - 1; while (j >= 0 && (W[j].row > c.row || W[j].row === c.row && W[j].on > c.on)) { W[j + 1] = W[j]; j--; } W[j + 1] = c; }
    for (let i = 0; i < W.length && W[i].row < 1e9; i++) W[i].front = W[i + 1]?.row === W[i].row ? W[i + 1] : null;
    for (const c of this.all) {
      const far = Math.max(Math.abs(c.x - P.x), Math.abs(c.z - P.z)); if (far > 560 || c.hit > 14 && far > 120) this.renew(c, P, true); if (c.dead) continue;
      const close = (c.near = far < 150);
      if (c.hit) { // knocked about: slides, spins, comes to rest and stays there for a while
        c.hit += dt; this.body?.roll(c, dt); c.x = c.pos.x; c.z = c.pos.z; c.g = Land.height(c.x, c.z); c.h = c.pos.y - 0.55 - (c.g || 0); c.y = Math.atan2(c.f.x, c.f.z); if (close) { this.list.push(c); } continue;
      }
      let vmax = c.v0;
      if (c.turn) { vmax = 6.5; c.turn.s += c.v * dt; const t = c.turn; if (t.s >= t.l) { c.ax = t.ax; c.ln = t.ln; c.dir = t.dir; c.off = t.off; c.next = null; c.o = t.o + c.dir * (t.s - t.l); c.turn = null; } }
      else {
        const J = (c.dir > 0 ? Math.ceil((c.o + 0.01) / B) : Math.floor((c.o - 0.01) / B)) * B, d = (J - c.o) * c.dir, stop = d - 20.4; // metres to the junction ahead, and to its stop line
        const li = Land.at(c.x, c.z) ? 2 : c.ax ? L1 : L0; if (stop > -1.5 && li < 2 && (li === 0 || stop > c.v * 1.1) && stop < c.v * c.v / 5 + 14) vmax = Math.min(vmax, Math.max(0, stop * 0.7));
        if (c.front) { const g = (c.front.o - c.o) * c.dir - 5.6; if (g < 26) vmax = Math.min(vmax, Math.max(0, c.front.v + (g - 2.5) * 0.7)); }
        if (d < 34 && c.next == null) { // decide where to go before the junction
          const at = Math.round(J / B), k = c.dir > 0 ? at : at - 1, opt = OPT, R = this.rnd(); opt.length = 0; if (this.free(c.ax, c.ln, k)) opt.push(0); for (let s = 1; s > -2; s -= 2) { const ax = !c.ax, dir = c.ax ? -s * c.dir : s * c.dir; if ((s < 0 ? c.off > 3 : c.off < 3) && this.free(ax, at, dir > 0 ? c.ln : c.ln - 1)) opt.push(s); }
          c.next = opt.length ? (opt[0] === 0 && R < 0.68 ? 0 : opt[Math.floor(this.rnd() * opt.length)]) : 9; } // 0 straight on, 1 left, -1 right, 9 no way on
        if (c.next && d < 30) vmax = Math.min(vmax, 6 + Math.max(0, d - 10) * 0.5);
        if (c.next && d <= 9.5) { const s = c.next; c.next = null; if (s === 9) { this.renew(c, P, true); continue; } // onto the arc
          const t = c.arc, p = t.p, l0 = this.lane(c); t.ax = !c.ax; t.ln = J / B; t.dir = c.ax ? -s * c.dir : s * c.dir; t.off = c.off; t.o = c.ln * B + t.dir * 9.5; t.s = 0; const l1 = this.lane(t); if (c.ax) { p[0] = c.o; p[1] = l0; p[2] = l1; p[3] = l0; p[4] = l1; p[5] = t.o; } else { p[0] = l0; p[1] = c.o; p[2] = l0; p[3] = l1; p[4] = t.o; p[5] = l1; }
          t.l = (Math.hypot(p[4] - p[0], p[5] - p[1]) + Math.hypot(p[2] - p[0], p[3] - p[1]) + Math.hypot(p[4] - p[2], p[5] - p[3])) / 2; c.turn = t; }
        else if (d < 1) c.next = null;
      }
      if (close) for (let i = 0; i < inWay; i++) { const o = cars[i] || this.foot; _a.subVectors(o.pos, c.pos); const z = _a.dot(c.f), x = Math.abs(_a.x * c.f.z - _a.z * c.f.x); if (z > 0 && z < 6 + c.v * 1.6 && x < 2.1 && Math.abs(_a.y) < 3) vmax = Math.min(vmax, Math.max(0, o.vel.dot(c.f) + (z - 7.5) * 0.7)); } // nobody drives into you
      c.brake = vmax < c.v - 0.8 || c.v < 0.4; c.v = Math.max(0, c.v + Math.max(-8 * dt, Math.min(2.6 * dt, vmax - c.v))); if (!c.turn) c.o += c.v * c.dir * dt; this.spot(c);
      if (close) { c.f.set(Math.sin(c.y), 0, Math.cos(c.y)); c.pos.set(c.x, 0.55 + c.g, c.z); c.vel.copy(c.f).multiplyScalar(c.v); c.q.setFromAxisAngle(UP, c.y); if (c.up) c.q.multiply(_q.setFromAxisAngle(_a.set(1, 0, 0), -c.up)); this.list.push(c); }
    }
    for (let i = 0; i < this.list.length; i++) { const c = this.list[i]; if (c.hit && c.vel.lengthSq() > 9) this.shunt(c); }
    for (const car of cars) if (car.pos.y < 6 || Land.at(car.pos.x, car.pos.z)) for (const c of this.list) {
      if (car.pos.distanceToSquared(c.pos) > 30 || !touch(car.pos, c.pos, car.fw(_b), c.f, T, car.spec)) continue; const rv = _a.subVectors(c.vel, car.vel).dot(T.n); T.n.y *= 0.2; T.n.normalize(); car.pos.addScaledVector(T.n, -T.depth * 0.6); car.p0.addScaledVector(T.n, -T.depth * 0.6); if (rv >= 0) continue; const J = -rv, k = c.mass / (c.mass + car.mass);
      recoil(car, T.n, J, k, T.i); if (J > 1.5) this.toss(c, T.n, J * (1 - k) * 1.35, T.j); c.at = T.j * 1.25; struck(c, T.n, J); onHit?.(car, c, J, T.n); if (car === me) c.seen = true;
    }
    for (const c of this.list) { _a.subVectors(me.pos, c.pos); const x = Math.abs(_a.x * c.f.z - _a.z * c.f.x), y = Math.abs(_a.y), zc = _a.dot(c.f), sg = Math.sign(me.vel.dot(c.f)) || 1, zz = zc * sg; if (c.z0 != null && !c.seen && c.z0 < 0 && zz >= 0 && y < 3) { c.seen = true; const v = Math.abs(me.vel.dot(c.f) - c.vel.dot(c.f)); if (x < 3.4 && v > 11 && !c.hit) this.near.push({ gap: x - 2, v, oncoming: sg < 0 }); } c.z0 = zz; if (zz < -40) c.seen = false; }
  }
}
