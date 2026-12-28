// In the water. Down the steps or with a jump into the pool; a light push on the stick wades, a full one swims breaststroke, running swims the crawl.
// On your back you drift. In the hot tub you sit against the wall with your arms along the rim. The strokes are motion capture (tools/people/strokes.py).
import * as THREE from 'three';
import { POOL, TUB } from './pool.js';
import { Afloat, Lounger } from './float.js';
import { LAG, floor } from './shore.js';
import { castU } from './cast.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, near = (a, b) => a - Math.PI * 2 * Math.round((a - b) / (Math.PI * 2)), _a = new V3(), _b = new V3(), _q = new THREE.Quaternion();
const STROKE = ['breast', 'crawl', 'back'], OFF = { breast: 0.24, crawl: 0.16, back: 0.15 }, REST = 0.155, STEP = [-10.75, -8.25]; // OFF: how far under the surface the hips are; STEP: from where to where the steps go
const SEAT = 0.45, SEATS = [[-14.05, -7.08, Math.PI], [-12.55, -7.08, Math.PI], [-14.72, -8.75, Math.PI / 2], [-11.88, -8.75, -Math.PI / 2], [-13.3, -9.92, 0]].map(([x, z, yaw]) => [x, SEAT + 0.44, z, yaw]);
const WAY = [[-13.3, -5.45, 9.1], [-13.3, -6.12, 9.32], [-13.3, -6.46, 9.52], [-13.3, -6.78, 9.74], [-13.3, -7.2, 9.15], [-13.3, -8.1, 8.7]]; // over the wooden steps and the rim into the tub
export class Swim {
  constructor(walk, sound) { Object.assign(this, { walk, sound, in: null, w: 0, deep: 0, wet: 0, level: 0, sink: 0, float: false, pace: 0, lapT: 0, bed: false, stroke: false, calm: 0 }); this.pose = new Afloat(this); this.lounger = new Lounger(walk.house); }
  get S() { return this.in; }
  ground(x, z) { if (this.in === TUB) return TUB.fl; if (this.in === LAG) return LAG.wl - this.walk.house.shore.deepAt(x, z); if (this.in !== POOL) return this.walk.house.level || z > -26 ? this.walk.house.y0 : floor(x, z); if (x < -8 && z > -18.46) for (const b of POOL.boxes) if (z > b[4]) return b[3]; return POOL.fl; }
  // the edges: in and out only over the steps, everything else is a button
  get away() { return this.in === LAG; }
  free() { if (this.in !== LAG) return false; this.walk.house.shore.swim(this.walk); return true; } // out in the lagoon
  wall() {
    const w = this.walk, H = w.house; if (this.in === LAG && H.level === 0) return; if (H.level === 0) {
      if (this.in === TUB) this.in = null; if (!this.in) { if (w.z < POOL.z1 - 0.03 && w.x > POOL.x0 && w.x < POOL.x1 && w.z > POOL.z0) { this.in = POOL; this.enter(); } return; }
      const step = w.x > STEP[0] - 0.02 && w.x < STEP[1] + 0.02; w.x = clamp(w.x, POOL.x0 + 0.32, POOL.x1 - 0.32); w.z = Math.max(w.z, POOL.z0 + 0.36); if (!step) w.z = Math.min(w.z, POOL.z1 - 0.3); else if (w.z > POOL.z1 - 0.3) { w.x = clamp(w.x, STEP[0], STEP[1]); if (w.z > POOL.z1) { this.in = null; w.near = '-'; } }
    } else if (H.level === 2) { if (this.in === POOL) this.in = null; if (!this.in && w.x > TUB.x0 && w.x < TUB.x1 && w.z > TUB.z0 && w.z < TUB.z1) { this.in = TUB; this.enter(); } if (this.in) { w.x = clamp(w.x, TUB.x0 + 0.72, TUB.x1 - 0.72); w.z = clamp(w.z, TUB.z0 + 0.72, TUB.z1 - 0.72); } } else this.in = null;
  }
  skip(s) { const L = this.walk.house.level; return (L === 0 && s[0] < -11 && s[1] > 11 && s[2] < -25.9 && s[3] < -17 && s[3] > -17.3 && (this.in || (this.walk.x > STEP[0] && this.walk.x < STEP[1] && this.walk.z > -17.6))) || (L === 2 && this.in === TUB && s[0] < -15 && s[1] < -11 && s[2] < -10 && s[3] < -6); } // walls that do not count now
  enter() { const w = this.walk; if (this.in !== TUB && w.drink?.held) w.drink.gone(); // the glass stays on land
    w.near = '-'; w.man?.swims().catch(() => {}); }
  reset() { this.in = null; this.float = this.bed = false; this.pose.reset(); this.w = this.sink = this.deep = 0; const M = this.walk.man; if (M) M.scull = 0; }
  // the step of a frame while nothing else is going on. l: how far the stick is pushed. Returns the top speed here, or 0 for the usual one
  speed(l, run) {
    const w = this.walk; if (!this.in) return 0; const d = this.in.wl - this.ground(w.x, w.z); if (this.in === TUB) return 0.55; if (this.float) return this.bed ? 0.22 : l > 0.12 ? 0.30 + 0.38 * l : 0.05; this.swimming = d > (this.in === LAG ? 0.7 : 1.1) && l > 0.55; if (this.in === LAG && !this.swimming) return l < 0.1 ? 0.3 : 0.55; return d < 1.1 ? 1.05 - 0.35 * d : l < 0.1 ? 0.4 : l <= 0.55 ? 1.0 : run ? 1.45 : 0.50 + 0.62 * Math.min(1, this.pose.thrust / 1.1); } // a push of the legs, then a glide
  go(want, dt, l, run) { // which move the body makes
    const M = this.walk.man; if (this.float && this.in.wl - this.ground(this.walk.x, this.walk.z) < 0.75) this.rise(); // over the steps there is no depth to lie in
    if (this.float) { this.stroke = l > 0.12 && !this.bed; M.play('back', 1.1); const a = M.act.back; a.timeScale += ((this.stroke ? clamp(want / M.sp.back, 0.55, 1.1) : 0) - a.timeScale) * (1 - Math.exp(-dt * 3)); M.v = 0; return; }
    if (this.in !== TUB && this.swimming && M.act.breast) { const k = run ? 'crawl' : 'breast'; M.play(k, 0.55); M.act[k].timeScale = clamp(want / M.sp[k], 0.72, 1.2); M.v = 0; this.pace = want; return; }
    if (STROKE.includes(M.cur)) M.play('idle', 0.7); M.v = Math.min(want, 1.2); if (want > 0.12) { M.play('stroll', 0.4); M.act.stroll.timeScale = clamp(want / M.sp.stroll, 0.45, 1); } else M.play('idle', 0.5);
  }
  frame(dt) { // after the move: how deep the body is, what it stirs up, how wet it gets
    const w = this.walk, M = w.man, S = this.in, act = !!w.act?.mine, W = w.house.water; if (!act) w.y += (this.ground(w.x, w.z) - w.y) * (S || w.z < -25.5 ? 1 - Math.exp(-dt * (S ? 7 : 11)) : 1); 
    if (!M) return; let s = 0, off = 0, sum = 0; for (const k in M.w) sum += M.w[k]; for (const k of STROKE) { const q = (M.w[k] || 0) / (sum || 1); s += q; off += q * OFF[k]; } const P0 = this.pose, lie = ease(P0.w); off += (REST - OFF.back) * lie * s + (this.bed || P0.bed ? ease(P0.bed) * (S ? S.wl - REST - this.lounger.top - 0.115 : 0) : 0); this.w = s; const wl = S ? S.wl : -99, P = w.house.pos;
    if (S && s > 0.001 && !act) w.lift = s * (wl - w.y) - off + (Math.sin(W.t * 1.7) * 0.012 + Math.sin(W.t * 1.35) * 0.014 * lie * (1 - P0.bed)) * s; const deep = S ? wl - w.y : 0; this.deep = deep; M.scull = S && S !== TUB && deep > (S === LAG ? 0.6 : 0.9) ? 1 - s : 0; W.level = S ? S.wl : null; castU.uSea.value = S === LAG ? P.y + S.wl : -1e4; if (S === LAG && w.house.lagoon.U) { const B = w.house.lagoon.U.uBird.value, v = Math.hypot(w.vx, w.vz), q = Math.min(1.1, 0.25 + v * 0.8); B[3].set(w.x, w.z, q, 0); const f = M.at('L_Foot', _a).sub(P); B[4].set(f.x, f.z, q * 0.7 * s, 0); } else if (w.house.lagoon.U) for (const i of [3, 4]) w.house.lagoon.U.uBird.value[i].z *= Math.exp(-dt * 1.5);
    if (this.fedT > 0) { this.fedT -= dt; W.level = -0.72; if (Math.random() < dt * 16) { const r = Math.random() * 6.28, q = Math.random() * 0.5; W.splash(this.fedAt[0] + Math.cos(r) * q, this.fedAt[1] + Math.sin(r) * q, 2, 0.3, 0.6); } }
    this.sink += ((S && w.y < wl - 0.3 ? Math.max(0, wl + (w.seat ? 0.42 : 0.55) + 0.02 * Math.sin(W.t) - (w.y + (w.seat ? 1.02 : 1.42))) : 0) - this.sink) * (1 - Math.exp(-dt * 4)); // the camera stays above the water
    // wet skin: up to where the water stood, dry again after a minute
    const U = M.U.uWet.value; if (S) { const lv = s > 0.5 || w.seat ? (w.seat ? 128 : 150) : deep * 100 / (M.room?.tall || 1) + 4; U.x = U.y < 0.02 ? lv : Math.max(U.x, lv); U.y = Math.min(1, U.y + dt * 3); this.dry = 0; } else if (U.y > 0) { this.dry = (this.dry || 0) + dt; if (this.dry > 8) U.y = Math.max(0, U.y - dt / 55); }
    const b = W.here; if (!S || !b) return; b.wake = 12; this.beat = (this.beat || 0) + dt; const f = dt * 60; // hands, feet and chest push the surface
    for (const [n, r, k] of [['Spine2', 0.34, 0.010], ['L_Hand', 0.15, 0.012], ['R_Hand', 0.15, 0.012], ['L_Foot', 0.17, 0.011], ['R_Foot', 0.17, 0.011], ['Head', 0.16, 0.008], ['Pelvis', 0.3, 0.006]]) {
      const q = M.at(n, _a).sub(P), o = ((this.was ||= {})[n] ||= q.clone()), v = Math.min(3, q.distanceTo(o) / Math.max(dt, 1e-3)), h = q.y - wl; if (v > 0.12 && h < 0.13 && h > -0.45) b.drop(q.x, q.z, r, -k * v * Math.exp(-Math.abs(h) * 4.5) * Math.min(f, 2));
      if (/Hand|Foot/.test(n)) { if (o.y > wl + 0.03 && q.y <= wl + 0.03 && v > 0.9) { W.splash(q.x, q.z, Math.round(3 + v * 3), 0.55 + v * 0.18, 0.7 + v * 0.35); b.drop(q.x, q.z, 0.2, -0.012 * v); this.sound('stroke', v); } else if (/Foot/.test(n) && this.swimming && s > 0.6 && M.cur === 'crawl' && Math.abs(h) < 0.2 && Math.random() < dt * 9) W.splash(q.x, q.z, 3, 0.35, 0.9); } o.copy(q); }
    if (Math.random() < dt * 1.5) b.drop(b.S.x0 + Math.random() * (b.S.x1 - b.S.x0), b.S.z0 + Math.random() * (b.S.z1 - b.S.z0), 0.25, 0.0012);
  }
  rim(dt) { // seated in the tub: arms along the rim
    const w = this.walk, M = w.man; if (this.in !== TUB || !w.seat || !M) return; const k = (this.arms = clamp((this.arms || 0) + (w.act?.k === 'sit' ? dt : -dt * 2.2), 0, 1)), e = ease(k), s = Math.sin(w.face), c = Math.cos(w.face), P = w.house.pos; M.lean = -0.14 * e;
    for (const [n, q] of [['handL', 1], ['handR', -1]]) { const g = (M.ik[n] ||= { p: new V3(), w: 0, pole: new V3() }); if (w.drink?.held && n === 'handR') { g.w = 0; continue; } g.p.set(w.x + c * 0.50 * q - s * 0.76, TUB.wl + 0.15, w.z - s * 0.50 * q - c * 0.76).add(P); (g.pole ||= new V3()).set(c * q * 0.8 - s * 0.2, -0.8, -s * q * 0.8 - c * 0.2).normalize(); g.w = e * 0.96; }
  }
  offers(l) { // what can be done here, for the list of main.js. l: the list
    const w = this.walk, L = w.house.level; if (!w.man || !w.house.water.here) return; if (this.in === TUB) { l.push({ x: w.x + Math.sin(w.face), z: w.z + Math.cos(w.face), r: 3, key: 'tub', name: 'Hot tub', acts: [['Sit down', () => this.sit()], ['Get out', () => this.leave()]] }); return; }
    if (L === 2) { if (Math.hypot(w.x + 13.3, w.z + 5.9) < 2.0) l.push({ x: -13.3, z: -7, r: 3.2, key: 'tubin', name: 'Hot tub', acts: [['Get in', () => this.tub()]] }); return; }
    if (L || !this.in) { const sh = w.house.shore; if (!L && sh.out && !sh.atStep && w.z < -26.4 && sh.off(w.x + Math.sin(w.face) * 1.5, w.z + Math.cos(w.face) * 1.5) > 0.25) l.push({ x: w.x + Math.sin(w.face), z: w.z + Math.cos(w.face), r: 3, key: 'koi' + (this.fedT > 0), name: 'Koi', acts: [['Feed the fish', () => this.feed()]] }); if (!L && sh.atStep) l.push({ x: 1.2, z: w.z, r: 3.4, key: 'lagin', name: 'The lagoon', acts: [['Jump in', () => this.jump(w.house.shore.jump(w))]] }); return; } const at = { x: w.x + Math.sin(w.face), z: w.z + Math.cos(w.face), r: 3 }; if (this.float) { l.push({ ...at, key: 'afloat' + (this.bed ? 1 : 0), name: '', acts: [[this.bed ? 'Slide into the water' : 'Stand up', () => this.rise()]] }); return; } if (this.deep < (this.in === LAG ? 0.7 : 1.1)) return; const e = this.edge();
    l.push({ ...at, key: 'pool' + (e ? 1 : 0) + (this.byBed() ? 1 : 0), name: '', acts: [...(e ? [['Climb out', () => (w.act = new Out(this, e))]] : []), ...(this.byBed() ? [['Lie on the lounger', () => (w.act = new Mount(this))]] : []), ['Float on your back', () => { this.float = true; this.calm = 0; w.near = '-'; }]] });
  }
  feed() { // crumbs over the edge of the planks, towards where the person looks
    const w = this.walk, H = w.house, s = Math.sin(w.face), c = Math.cos(w.face); let k = 1.4; while (k < 4 && H.shore.off(w.x + s * k, w.z + c * k) < 0.7) k += 0.2; const x = w.x + s * k, z = w.z + c * k; H.lagoon.feed(x, z); this.fedT = 2.4; this.fedAt = [x, z]; w.near = '-'; }
  byBed() { const w = this.walk, q = this.lounger; return !!q.mesh?.visible && !w.act && Math.hypot(q.x - w.x, q.z - w.z) < 1.75; }
  rise() { const w = this.walk; if (this.bed) { this.bed = false; const s = Math.sin(w.face), c = Math.cos(w.face); this.sound('stroke', 2); w.house.water.splash(w.x, w.z, 30, 0.9, 1.4); w.house.water.here?.drop(w.x, w.z, 0.5, -0.06); w.vx = c * 1.1; w.vz = -s * 1.1; } this.float = false; w.near = '-'; }
  view(dt, untouched) { // lying in the water the eye comes round from above by itself and goes slowly about, until a finger takes over
    const w = this.walk; if (!this.float) { this.calm = 0; return; } if (!untouched || this.stroke) { this.calm = Math.max(this.calm, 3) + 0; this.held = 2.5; return; } this.held = Math.max(0, (this.held || 0) - dt); if (this.held > 0) return; this.calm += dt; if (w.third) { if (this.calm < 3) w.lookP += (-0.52 - w.lookP) * (1 - Math.exp(-dt * 1.8)); w.lookY += dt * 0.055 * ease((this.calm - 1.5) / 2); } else if (this.calm < 3) w.lookP += (0.75 - w.lookP) * (1 - Math.exp(-dt * 1.6)); }
  edge() { const w = this.walk; if (this.in === LAG) return w.house.shore.edge(w); if (w.z > POOL.z1 - 1.1 && w.x > -7.6) return { x: w.x, z: POOL.z1 - 0.34, yaw: 0 }; if (w.x > POOL.x1 - 1.1) return { x: POOL.x1 - 0.34, z: Math.max(w.z, -25.2), yaw: Math.PI / 2 }; if (w.x < POOL.x0 + 1.1 && w.z < -19) return { x: POOL.x0 + 0.34, z: Math.max(w.z, -25.2), yaw: -Math.PI / 2 }; return null; }
  jump(e) { const w = this.walk; w.man.swims().catch(() => {}); w.act = new Jump(this, e || { x: clamp(w.x, -7.2, 10.3), z: POOL.z1 + 0.22, yaw: Math.PI, y: 0, in: POOL }); }
  sit() { const w = this.walk; let b = SEATS[0], d = 1e9; for (const q of SEATS) { const e = Math.hypot(q[0] - w.x, q[2] - w.z) - (q[3] === Math.PI ? 1.2 : 0); if (e < d) { d = e; b = q; } } w.sit(b); }
  next() { const w = this.walk, i = SEATS.indexOf(w.seat); this.then = SEATS[(i + 1) % SEATS.length]; w.stand(); } // to the seat beside
  tub() { this.walk.act = new Path(this, WAY, () => { this.in = TUB; this.sit(); }); }
  leave() { const w = this.walk; this.walk.act = new Path(this, WAY.slice().reverse(), () => { this.in = null; w.y = w.house.y0; }); }
}
class Path { // walking along a line of places at different heights
  constructor(swim, way, then) { const w = swim.walk; Object.assign(this, { mine: 1, swim, then, frame: this.frame, i: 0, way: [[w.x, w.z, w.y], ...way], t: 0 }); w.vx = w.vz = 0; w.drink; w.box.classList.remove('on'); w.near = 'busy'; w.man.swims().catch(() => {}); }
  frame(dt) {
    const w = this.swim.walk, a = this.way[this.i], b = this.way[this.i + 1]; if (!b) { w.act = null; w.near = '-'; this.then(); return; } const d = Math.max(0.15, Math.hypot(b[0] - a[0], b[1] - a[1])), up = Math.abs(b[2] - a[2]), v = up > 0.05 ? 0.60 : 1.0; this.t += dt * v / d; const t = Math.min(1, this.t), S = this.swim; 
    w.x = a[0] + (b[0] - a[0]) * t; w.z = a[1] + (b[1] - a[1]) * t; w.y = a[2] + (b[2] - a[2]) * ease(t * 1.25 - 0.1); S.in = w.z < TUB.z1 + 0.04 ? TUB : null; const f = Math.atan2(b[0] - a[0], b[1] - a[1]); if (d > 0.2) w.face += (near(f, w.face) - w.face) * (1 - Math.exp(-dt * 7)); w.man.play('stroll', 0.3); w.man.v = v; w.man.act.stroll.timeScale = v / w.man.sp.stroll; if (t >= 1) { this.i++; this.t = 0; }
  }
}
class Mount { // up onto the lounger: a push from the side, a turn onto the back
  constructor(swim) { const w = swim.walk, q = swim.lounger; Object.assign(this, { mine: 0, swim, frame: this.frame, t: 0, x0: w.x, z0: w.z, f0: w.face, f1: near(q.yaw, w.face) }); w.vx = w.vz = 0; w.box.classList.remove('on'); w.near = 'busy'; swim.float = swim.bed = true; swim.stroke = false; swim.calm = 0; swim.pose.w = 0; w.man.play('back', 1.0); w.man.act.back.timeScale = 0; swim.sound('stroke', 2); w.house.water.splash(w.x, w.z, 24, 0.8, 1.3); q.vx = q.vz = q.vy = 0; this.x1 = q.x; this.z1 = q.z; this.yaw = q.yaw; }
  frame(dt) { const w = this.swim.walk, k = ease(((this.t += dt) - 0.35) / 1.3); w.x = this.x0 + (this.x1 - this.x0) * k; w.z = this.z0 + (this.z1 - this.z0) * k; w.face = this.f0 + (this.f1 - this.f0) * k; if (this.t > 1.75) { w.act = null; w.near = '-'; } }
}
const goal = (M, k) => (M.ik[k] ||= { p: new V3(), w: 0, pole: new V3() });
class Jump { // a run up to the edge and in, knees pulled up
  constructor(swim, e) { const w = swim.walk, x = e.x; Object.assign(this, { mine: 1, swim, e, frame: this.frame, pose: this.pose, k: 'go', t: 0, x0: w.x, z0: w.z, x, z: e.z, tuck: 0, vy: 0 }); this.d = Math.hypot(x - w.x, this.z - w.z); w.vx = w.vz = 0; w.box.classList.remove('on'); w.near = 'busy'; }
  frame(dt) {
    const w = this.swim.walk, M = w.man, S = this.swim, W = w.house.water; this.t += dt; const t = this.t, e = 1 - Math.exp(-dt * 9);
    if (this.k === 'go') { const T = Math.max(0.35, this.d / 2.3), u = Math.min(1, t / T); w.x = this.x0 + (this.x - this.x0) * u; w.z = this.z0 + (this.z - this.z0) * u; w.face += (near(u < 0.6 && this.d > 0.8 ? Math.atan2(this.x - this.x0, this.z - this.z0) : this.e.yaw, w.face) - w.face) * e; M.go(this.d > 0.3 ? this.d / T : 0, dt); if (u >= 1 && Math.abs(near(this.e.yaw, w.face) - w.face) < 0.25) { this.k = 'air'; this.t = 0; this.vy = 3.1; M.play('idle', 0.2); } }
    else if (this.k === 'air') { w.face += (near(this.e.yaw, w.face) - w.face) * e; w.x += Math.sin(this.e.yaw) * dt * 2.9; w.z += Math.cos(this.e.yaw) * dt * 2.9; w.y += this.vy * dt; this.vy -= 9.8 * dt; this.tuck = ease(t / 0.3); if (w.y + 0.55 < this.e.in.wl && this.vy < 0) { this.k = 'sink'; this.t = 0; S.in = this.e.in; S.enter(); w.near = 'busy'; W.level = S.in.wl; const b = W.here; W.burst(w.x, w.z); if (b) { b.drop(w.x, w.z, 0.55, -0.16); this.crown = 0.12; } S.sound('jump', 1); } }
    else { this.fl = S.ground(w.x, w.z); if (this.crown > 0 && (this.crown -= dt) <= 0) W.here?.drop(w.x, w.z, 0.4, 0.13); this.vy += (-this.vy * 6 - (w.y - this.fl) * 7) * dt; w.y = Math.max(this.fl, w.y + this.vy * dt); w.x += Math.sin(this.e.yaw) * dt * 2.0 * Math.exp(-t * 3); w.z += Math.cos(this.e.yaw) * dt * 2.0 * Math.exp(-t * 3); this.tuck = 1 - ease((t - 0.15) / 0.7); if (t > 0.95) { for (const k in M.ik) M.ik[k].w = 0; M.lean = 0; w.act = null; w.near = '-'; } }
  }
  pose() { const w = this.swim.walk, M = w.man, k = this.tuck; M.lean = 0.75 * k; if (k < 0.01) { for (const n in M.ik) M.ik[n].w = 0; return; } M.root.updateMatrixWorld(true); const h = M.at('Pelvis', _b), q = M.root.getWorldQuaternion(_q); for (const s of ['L', 'R']) { const x = s === 'L' ? 1 : -1, f = goal(M, 'foot' + s), g = goal(M, 'hand' + s); f.p.set(0.10 * x, -0.16, 0.34).applyQuaternion(q).add(h); (f.pole ||= new V3()).set(0.12 * x, 0.6, 1).normalize().applyQuaternion(q); f.w = k; g.p.set(0.13 * x, 0.12, 0.58).applyQuaternion(q).add(h); (g.pole ||= new V3()).set(x, -0.3, 0).normalize().applyQuaternion(q); g.w = k; } }
}
class Out { // hands on the edge, push up, one foot over it, stand
  constructor(swim, e) { const w = swim.walk; Object.assign(this, { mine: 1, swim, e, frame: this.frame, pose: this.pose, t: 0, x0: w.x, z0: w.z, y0: w.y }); w.vx = w.vz = 0; w.box.classList.remove('on'); w.near = 'busy'; swim.float = false; }
  frame(dt) {
    const w = this.swim.walk, M = w.man, e = this.e, s = Math.sin(e.yaw), c = Math.cos(e.yaw); this.t += dt; const t = this.t, a = ease(t / 0.8), up = ease((t - 0.95) / 0.75), over = ease((t - 1.55) / 0.95); M.play('idle', 0.4); M.v = 0; w.face += (near(e.yaw, w.face) - w.face) * (1 - Math.exp(-dt * 7)); this.up = up; this.over = over; this.a = a;
    w.x = this.x0 + (e.x - this.x0) * a + s * (0.16 * up + 0.86 * over); w.z = this.z0 + (e.z - this.z0) * a + c * (0.16 * up + 0.86 * over); const Y = e.y || 0; w.y = this.y0 + (Y - 0.72 - this.y0) * up + 0.72 * over; M.lean = 0.55 * up * (1 - ease((t - 2.1) / 0.7)) + 0.25 * a * (1 - up); if (over > 0.35 && this.swim.in) { this.swim.in = null; this.swim.walk.house.water.splash(this.e.x, this.e.z, 26, 0.7, 1.2); this.swim.sound('out', 1); } if (t > 2.85) { for (const k in M.ik) M.ik[k].w = 0; M.lean = 0; w.y = Y; w.act = null; w.near = '-'; }
  }
  pose() {
    const w = this.swim.walk, M = w.man, e = this.e, s = Math.sin(e.yaw), c = Math.cos(e.yaw), P = w.house.pos, t = this.t, hold = ease((t - 0.45) / 0.4) * (1 - ease((t - 2.0) / 0.45)); for (const [n, x] of [['L', 1], ['R', -1]]) { const g = goal(M, 'hand' + n); g.p.set(e.x + s * 0.44 + c * 0.27 * x, (e.y || 0) + 0.075, e.z + c * 0.44 - s * 0.27 * x).add(P); (g.pole ||= new V3()).set(c * x - s, 0.1, -s * x - c).normalize(); g.w = hold; }
    for (const [n, x, t0] of [['R', -1, 1.35], ['L', 1, 1.75]]) { const f = goal(M, 'foot' + n), k = ease((t - t0) / 0.5) * (1 - ease((t - 2.45) / 0.35)); const h = Math.sin(clamp((t - t0) / 0.5, 0, 1) * Math.PI) * 0.12; f.p.set(e.x + s * (0.78 + (n === 'R' ? 0.22 : 0)) + c * 0.12 * x, (e.y || 0) + 0.10 + h, e.z + c * (0.78 + (n === 'R' ? 0.22 : 0)) - s * 0.12 * x).add(P); (f.pole ||= new V3()).set(s + c * x * 0.35, 0.5, c - s * x * 0.35).normalize(); f.w = k; }
  }
}
