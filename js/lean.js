// How a motorcycle carries itself: it lies into bends, lifts its front wheel when it pulls hard and goes light at the back when it brakes. For rivals, friends
// and the replay all of that is worked out from the motion alone (lean). The player rides the bike (ride): the arrows lay it over and it turns because it
// lies over, the rider's weight goes forward or back for wheelies, stoppies and a tuck, and a hard crash throws the rider off (Fall).
import * as THREE from 'three';
const G = 9.81, V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (r, dt) => 1 - Math.exp(-dt * r);
// slow, fast: how quickly the bike follows the arrows, as a share of spec.bike.quick, from walking pace to 65 m/s. right: coming back up is quicker by this much. damp: below 1 it swings a touch past, as a real one does.
// more: how far past the limit of the tyres the bars may ask. gas, front, weight: the line under power, on the front brake and with the weight forward. up, nose: steering
// lost on the back wheel and on the front one. tuck, wheelie: share of the wind saved. crawl: walking the bike backwards (m/s)
export const RIDE = { slow: 2.4, fast: 2.2, right: 2, damp: 0.84, more: 2.6, gas: -0.05, front: 0.12, weight: 0.05, up: 0.62, nose: 0.35, tuck: 0.1, wheelie: 0.07, crawl: 2.6 };
export const THROW = 10; // m/s straight into something: from here on the rider flies
const fresh = (c) => ({ lean: 0, v: 0, whl: 0, wv: 0, tuck: 0, foot: 1, vf: c.vf || 0, a: 0, hang: 0, steer: 0, u: 0, uv: 0, fwd: 0, pop: 0, nose: 0, thr: 0, brk: 0, hbk: 0, on: false, fly: 0, sq: 0, at: 0, pad: 0, auth: 1, air: 1, thud: 0, in: 0 });

// the player's hands and weight, before the forces of a step. Gives the share of full lean the bike has now, which is also how hard it turns
export function ride(c, dt, inp) {
  const S = c.spec.bike, R = RIDE, b = (c.bk ||= fresh(c)), v = Math.abs(c.vf || 0), on = c.contacts > 0, to = inp.steer * (on ? 1 : 0.3), k = S.quick * (R.slow + (R.fast - R.slow) * Math.min(1, v / 65)) * (Math.abs(to) < Math.abs(b.u) || to * b.u < 0 ? R.right : 1);
  b.on = true; b.in = inp.steer; b.uv += ((to - b.u) * k * k - b.uv * 2 * R.damp * k) * dt; b.u = clamp(b.u + b.uv * dt, -1.06, 1.06); b.fwd += (clamp(inp.fwd || 0, -1, 1) - b.fwd) * ease(8, dt); b.thr = inp.throttle; b.brk = inp.brake; b.hbk = inp.handbrake ? 1 : 0;
  const up = clamp(b.whl / 0.5, 0, 1), nose = clamp(-b.whl / 0.4, 0, 1), f = Math.max(0, b.fwd); b.auth = (1 + R.gas * b.thr + R.front * b.brk + R.weight * f) * (1 - R.up * up) * (1 - R.nose * nose); b.air = 1 - R.tuck * f * clamp((v - 12) / 20, 0, 1) - R.wheelie * up;
  return b.u;
}

export function lean(c, dt, boost = c.nitroOn || c.boost > 0) {
  const S = c.spec.bike, b = (c.bk ||= fresh(c)); if (!(dt > 0)) return b; const down = c.wrecked || c.thrown, me = b.on && !down, far = c.far; // far: what a friend's device says about their bike
  const q = c.q, w = c.w, up = [2 * (q.x * q.y - q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z + q.w * q.x)], lf = [1 - 2 * (q.y * q.y + q.z * q.z), 2 * (q.x * q.y + q.w * q.z)], on = c.contacts > 0, vf = c.vf || 0, slow = clamp(1 - Math.abs(vf) / 7, 0, 1);
  const turn = w.x * up[0] + w.y * up[1] + w.z * up[2], rise = Math.max(G * 0.55, G * up[1] + (on ? Math.max(0, (c.load || G) - G) * 0.35 : 0)); // the sideways pull against the weight on the tyres
  const pull1 = Math.atan2(vf * turn + G * lf[1], rise) + (me ? b.u * 0.16 * (0.4 + 0.6 * slow) * Math.min(1, Math.abs(vf) / 2) : 0); // the bike falls into a bend a moment before it turns
  const want = down ? (b.side ||= Math.sign(b.lean) || 1) * 1.36 : on ? clamp(pull1, -S.max, S.max) : b.lean * 0.6 - turn * 0.15 + (me ? b.in * 0.16 : 0); if (!down) b.side = 0; const k = (me ? 15 : S.quick) * (on ? 1 : 0.4), h = Math.min(dt, 0.04); b.v += ((want - b.lean) * k * k - b.v * 1.9 * k) * h; b.lean = clamp(b.lean + b.v * h, -1.4, 1.4);
  const a = clamp((vf - b.vf) / dt, -30, 30); b.vf = vf; b.a += (a - b.a) * ease(9, dt); const pull = on ? Math.max(0, b.a - 8.5) * 0.038 + (boost && vf > 5 ? 0.14 : 0) : 0, dive = on && vf > 8 ? Math.max(0, -b.a - 9.5) * 0.02 : 0;
  const flat = 1 - Math.min(1, Math.abs(b.lean) * 1.3), back = Math.max(0, -b.fwd), front = Math.max(0, b.fwd); let lift = down ? 0 : on ? clamp(pull * clamp(1.35 - vf / 75, 0.25, 1) * flat, 0, S.whl) - Math.min(0.15, dive) : b.whl * 0.7, stiff = 30;
  if (far && !down) { b.fwd += (far[1] - b.fwd) * ease(8, dt); lift = far[0]; stiff = 90; }
  else if (me && on) { // weight back and gas: the front comes up and stays up, balanced on the throttle. Off the gas or on a brake it comes down. Weight forward and the front brake: the back wheel leaves the ground
    const hold = back > 0.25 && b.thr > 0.2 && b.brk < 0.1 && !b.hbk && vf > 1.8, stop = b.brk > 0.55 && !b.hbk && front > 0.3 && vf > 3.5 && !(b.whl > 0.05);
    b.pop += ((hold ? 1 : 0) - b.pop) * ease(hold ? 3.6 - 1.7 * Math.min(1, vf / 60) : 7, dt); b.nose += ((stop ? 1 : 0) - b.nose) * ease(stop ? 3.6 : 7, dt); b.t = (b.t || 0) + dt;
    lift = Math.max(lift * (1 - 0.95 * front) * (b.brk > 0.1 ? 0 : 1) - (lift < 0 ? 0 : 0), S.bal * b.pop * (0.5 + 0.5 * b.thr) * Math.min(1, back * 1.2) * (0.35 + 0.65 * flat) + Math.sin(b.t * 2.3) * 0.035 * b.pop); if (b.nose > 0.02) lift = -S.stop * b.nose * Math.min(1, front * 1.2) * (0.4 + 0.6 * flat); else if (b.brk > 0.1) lift = -Math.min(0.12, dive); if (lift < b.whl && b.whl > 0) stiff = 20;
  }
  b.wv += ((lift - b.whl) * stiff - b.wv * 1.74 * Math.sqrt(stiff)) * h; const was = b.whl; b.whl = clamp(b.whl + b.wv * h, -0.8, 1); b.thud = 0;
  if (me && on && was > 0 && b.whl <= 0 && lift >= 0) { b.thud = Math.max(0, -b.wv); b.whl = 0; b.wv *= -0.2; } /* the front wheel comes down on the road */ if (on && Math.abs(b.whl) < 0.002 && lift === 0) b.wv *= 0.5;
  // the rider. Tucked in at speed, feet on the ground when it stands, up on the pegs in the air, knees soft on the landing, and into the bend as soon as the hands ask for it
  b.at = on ? 0 : b.at + dt; if (on && b.fly > 0.4) b.sq = Math.max(b.sq, b.fly); b.fly += ((b.at > 0.12 ? 1 : 0) - b.fly) * ease(on ? 12 : 5, dt); b.sq *= Math.exp(-dt * 3.4);
  const fast = clamp((vf - 24) / 26, 0, 1), low = on && b.a > -3 && Math.abs(b.lean) < 0.5 ? (me ? Math.max(fast * 0.5, front) * (1 - back) : fast) : 0; b.tuck += (low - b.tuck) * ease(me ? 4.5 : 2.4, dt); b.foot += ((on && Math.abs(vf) < 1.3 ? 1 : 0) - b.foot) * ease(vf < 1.3 ? 4 : 9, dt); b.pad += ((on && vf < -0.25 ? 1 : 0) - b.pad) * ease(6, dt);
  const body = me ? (1 - slow) * (0.55 * b.in * Math.min(1, Math.abs(vf) / 14) + 0.6 * b.lean / 0.75) - 0.55 * slow * b.u * Math.min(1, Math.abs(vf)) : b.lean / 0.75; b.hang += (clamp(body, -1, 1) - b.hang) * ease(me ? 6.5 : 5, dt); b.steer += ((c.steer || 0) - b.steer) * ease(14, dt); b.brake = b.a < -4 ? 1 : 0;
  return b;
}
// what the replay keeps of a bike: how it sat, and where the rider lay after a crash
const KEEP = ['lean', 'whl', 'tuck', 'foot', 'hang', 'steer', 'fwd', 'fly', 'sq', 'pad', 'brake'], NK = KEEP.length;
export function keepBike(c) { const b = c.bk; if (!b) return null; const F = c.thrown, o = new Float32Array(NK + (F ? 48 : 0)); KEEP.forEach((k, i) => (o[i] = b[k] || 0)); if (F) F.p.forEach((p, i) => p.toArray(o, NK + i * 3)); return o; }
export function showBike(c, a, z, x) { const b = (c.bk ||= fresh(c)); if (!z || z.length !== a.length) z = a; KEEP.forEach((k, i) => (b[k] = a[i] + (z[i] - a[i]) * x)); b.on = false; if (a.length === NK) { c.thrown = null; return; } const F = c.thrown?.film ? c.thrown : (c.thrown = { film: true, p: BODY.map(() => new V3()), at: new V3() }); F.p.forEach((p, i) => { const j = NK + i * 3; p.set(a[j] + (z[j] - a[j]) * x, a[j + 1] + (z[j + 1] - a[j + 1]) * x, a[j + 2] + (z[j + 2] - a[j + 2]) * x); }); F.at.copy(F.p[0]); }

// ---------- thrown off ----------
// Sixteen joints of a body, held together by its bones. They keep the speed the rider had, fall, slide and tumble over whatever is there.
// 0 hips, 1 chest, 2 neck, 3 head, then shoulder, elbow, hand (left, right) and hip, knee, foot (left, right). Metres, standing; the bones are those of models/rider
export const BODY = [[0, 0.895, 0], [0, 1.321, -0.02], [0, 1.521, -0.012], [0, 1.64, 0.01], [0.21, 1.428, -0.025], [0.416, 1.23, -0.019], [0.588, 1.046, 0.081], [-0.21, 1.428, -0.025], [-0.416, 1.23, -0.019], [-0.588, 1.046, 0.081], [0.088, 0.895, 0], [0.109, 0.497, 0.016], [0.117, 0.102, -0.014], [-0.088, 0.895, 0], [-0.109, 0.497, 0.016], [-0.117, 0.102, -0.014]];
const FIRM = [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3], [4, 7], [1, 4], [1, 7], [2, 4], [2, 7], [0, 4], [0, 7], [4, 5], [5, 6], [7, 8], [8, 9], [0, 10], [0, 13], [10, 13], [1, 10], [1, 13], [10, 11], [11, 12], [13, 14], [14, 15]].map(([i, j]) => [i, j, Math.hypot(...BODY[i].map((x, k) => x - BODY[j][k]))]);
const APART = [[3, 0, 0.55], [6, 9, 0.2], [11, 14, 0.18], [12, 15, 0.16], [12, 0, 0.42], [15, 0, 0.42], [11, 1, 0.36], [14, 1, 0.36], [6, 4, 0.22], [9, 7, 0.22], [6, 1, 0.24], [9, 1, 0.24], [5, 1, 0.24], [8, 1, 0.24]]; // joints do not fold flat
const RAD = [0.13, 0.13, 0.08, 0.13, 0.09, 0.06, 0.05, 0.09, 0.06, 0.05, 0.11, 0.07, 0.06, 0.11, 0.07, 0.06], H = 1 / 120, _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _n = new V3();
export class Fall {
  constructor(c, v, n = null) { // v: how fast the rider was going, n: away from what was hit
    const S = c.spec.bike, T = S.at, b = c.bk || fresh(c), g = c.spec.look?.g ?? -0.6, A = S.sit * 0.95 + 0.1, u = [0, Math.cos(A), Math.sin(A)], s = [0, T.seat[1] + 0.085, T.seat[2]], on = (l, x = 0) => [x, s[1] + u[1] * l, s[2] + u[2] * l], P = [s, on(0.43), on(0.63), on(0.74)];
    for (const m of [1, -1]) P.push(on(0.54, m * 0.21), [m * 0.36, (on(0.54)[1] + T.grip[1]) / 2 - 0.08, (on(0.54)[2] + T.grip[2]) / 2], [m * T.grip[0], T.grip[1] + 0.03, T.grip[2] - 0.07]); for (const m of [1, -1]) P.push([m * 0.088, s[1], s[2]], [m * 0.2, s[1] - 0.12, s[2] + 0.36], [m * T.peg[0], T.peg[1] + 0.09, T.peg[2] - 0.08]);
    const cw = Math.cos(b.whl), sw = Math.sin(b.whl), cl = Math.cos(b.lean), sl = Math.sin(b.lean), z0 = (b.whl >= 0 ? -0.5 : 0.5) * S.wb, y0 = S.rr; this.t = this.lag = 0; this.film = false; this.fast = 9;
    this.p = P.map(([x, y, z]) => { const Y = y0 + (y - y0) * cw + (z - z0) * sw, Z = z0 + (z - z0) * cw - (y - y0) * sw; return _a.set(x * cl + Y * sl, Y * cl - x * sl + g, Z).applyQuaternion(c.q).add(c.pos).clone(); });
    const up = c.up(new V3()), sp = v.length(), go = v.clone().multiplyScalar(n ? 0.72 : 0.85).addScaledVector(up, Math.min(4.2, 1 + sp * 0.1)); if (n) go.addScaledVector(n, Math.min(2, sp * 0.05)); const roll = _b.crossVectors(up, v).normalize().multiplyScalar(Math.min(4.5, sp * 0.16)), mid = this.p[0].clone();
    this.q = this.p.map((p) => p.clone().addScaledVector(_c.copy(go).add(_d.crossVectors(roll, _a.subVectors(p, mid))), -H)); this.at = mid; this.vel = go.clone(); this.n = up; this.hits = 0; this.hard = 0;
  }
  step(dt, world) {
    this.t += dt; for (this.lag += dt; this.lag >= H; this.lag -= H) this.tick(world);
  }
  tick(world) {
    const { p, q } = this; this.hard = 0; for (let i = 0; i < 16; i++) { _a.copy(p[i]); const d = _b.subVectors(p[i], q[i]); d.multiplyScalar(0.9985).clampLength(0, 0.75); p[i].add(d); p[i].y -= G * H * H; q[i].copy(_a); }
    for (let r = 0; r < 6; r++) {
      for (const [i, j, l] of FIRM) this.pair(i, j, l, 0.5); for (const [i, j, l] of APART) if (p[i].distanceToSquared(p[j]) < l * l) this.pair(i, j, l, 0.2);
      // knees bend forwards and elbows backwards, as seen from the chest
      _n.crossVectors(_a.subVectors(p[4], p[7]), _b.subVectors(p[2], p[0])).normalize(); for (const [a, m, z, s] of [[10, 11, 12, 1], [13, 14, 15, 1], [4, 5, 6, -1], [7, 8, 9, -1]]) { const k = _c.copy(p[a]).add(p[z]).multiplyScalar(0.5).sub(p[m]).negate().dot(_n) * s; if (k < 0.02) { p[m].addScaledVector(_n, (0.02 - k) * 0.3 * s); p[z].addScaledVector(_n, -(0.02 - k) * 0.15 * s); p[a].addScaledVector(_n, -(0.02 - k) * 0.15 * s); } }
    }
    for (let i = 0; i < 16; i++) { const P = p[i], Q = q[i], R = RAD[i]; _d.copy(P).addScaledVector(this.n, -R); world.contacts(_d, (n, depth) => {
      if (!(depth > 0)) return; if (n.y > 0.4) this.n.copy(n); P.addScaledVector(n, Math.min(depth, 0.5)); const d = _b.subVectors(P, Q), into = d.dot(n); d.addScaledVector(n, -into); const l = d.length(), hit = Math.max(0, Math.min(depth, 0.5) - into); if (l > 1e-6) d.multiplyScalar(Math.max(0, l - 0.45 * hit - 11 * H * H) / l); this.hard = Math.max(this.hard, hit / H); Q.copy(P).sub(d).addScaledVector(n, -hit * 0.12); }, _d); }
    this.vel.lerp(_a.subVectors(p[0], q[0]).divideScalar(H), 0.2); this.fast = this.vel.length(); this.at.copy(p[0]);
  }
  pair(i, j, l, k) { const { p } = this, d = _a.subVectors(p[j], p[i]), n = d.length() || 1e-6; d.multiplyScalar((n - l) / n * k); p[i].add(d); p[j].sub(d); }
}
