// The safe behind the desk upstairs: walk up to it, turn the wheel, and the door swings open. The same way back closes it.
// Both hands are led along the wheel by inverse kinematics; the door and the wheel are pieces of their own in the model of the house.
import * as THREE from 'three';
import { UP } from './house.js';
const V3 = THREE.Vector3, PI = Math.PI, OPEN = 1.95, SPIN = 4.4, clamp = (t) => Math.max(0, Math.min(1, t)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, near = (a, b) => a - PI * 2 * Math.round((a - b) / (PI * 2));
const _a = new V3(), _b = new V3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
export class Safe {
  constructor(walk, sound) { Object.assign(this, { walk, sound, door: 0, spin: 0, box: null }); }
  get mark() { return this.walk.house.plan?.suite?.marks.safe; } // the face of the door, height and middle of the wheel, the hinge, the wheel
  get open() { return this.door > 0.5; }
  offer() { const m = this.mark; return m && { x: m[0] + 0.75, z: m[2], r: 1.7, key: 'safe' + this.open, name: 'Safe', acts: [[this.open ? 'Close the safe' : 'Open the safe', () => { this.walk.act = new Turn(this, !this.open); }]] }; }
  set(door, spin) { // turns the door round its hinge and the wheel round its axle
    this.door = door; this.spin = spin; const H = this.walk.house, D = H.nodes.safe, W = H.nodes.safew, [, y, z, hx, hz, wx] = this.mark; if (!D || !W) return;
    const about = (m, x, py, pz, r) => m.makeTranslation(x, py, pz).multiply(r).multiply(M2.makeTranslation(-x, -py, -pz)), up = D.position.y; M1.identity(); const d = about(new THREE.Matrix4(), hx, 0, hz, new THREE.Matrix4().makeRotationY(-door * OPEN)), w = about(new THREE.Matrix4(), wx, y + UP, z, new THREE.Matrix4().makeRotationX(spin)).premultiply(d);
    for (const [n, m] of [[D, d], [W, w]]) { n.matrixAutoUpdate = false; n.matrix.makeTranslation(0, up, 0).multiply(m); n.matrixWorldNeedsUpdate = true; } H.stale = 1;
    const S = H.plan.suite.solids; if (door > 0.5 && !this.box) { const e = this.point(0.55, 0); S.push((this.box = [Math.min(hx, e.x), Math.max(hx, e.x), Math.min(hz, e.z) - 0.06, Math.max(hz, e.z) + 0.06, 2])); } else if (door <= 0.5 && this.box) { S.splice(S.indexOf(this.box), 1); this.box = null; }
  }
  point(r, turn, out = _a, off = 0.02) { // a place on the wheel: r from its middle, at this angle, `off` in front of it
    const [, y, z, hx, hz, wx] = this.mark, a = -this.door * OPEN, c = Math.cos(a), s = Math.sin(a), dx = wx + off - hx, dz = z + r * Math.cos(turn) - hz; return out.set(hx + dx * c + dz * s, y + r * Math.sin(turn), hz - dx * s + dz * c);
  }
}
class Turn {
  constructor(safe, open) {
    const w = safe.walk; Object.assign(this, { safe, walk: w, open, k: 'safe', t: 0, dt: 0, vx: 0 }); w.vx = w.vz = 0; w.box.classList.remove('on'); w.near = 'busy'; w.lift = w.settle = 0; this.run = open ? this.opening() : this.closing();
  }
  frame(dt) { this.dt = dt; this.walk.man?.go(this.vx, dt); this.vx = 0; if (this.run.next().done) this.fin = true; }
  *over(T, f) { let t = 0; do { t += this.dt; f(clamp(t / T), this.dt); yield; } while (t < T); }
  *go(x, z, yaw) { // walks there, then faces the safe
    const w = this.walk, x0 = w.x, z0 = w.z, d = Math.hypot(x - x0, z - z0), T = Math.max(0.35, d / 1.4), way = Math.atan2(x - x0, z - z0);
    yield* this.over(T, (u, dt) => { w.x = x0 + (x - x0) * u; w.z = z0 + (z - z0) * u; if (d > 0.1) this.vx = d / T; const goal = d > 0.45 && u < 0.7 ? way : yaw; w.face += (near(goal, w.face) - w.face) * (1 - Math.exp(-dt * 9)); }); yield* this.over(0.35, (u, dt) => { w.face += (near(yaw, w.face) - w.face) * (1 - Math.exp(-dt * 11)); });
  }
  hands(l, r, k) { // to two places on the wheel; k = how firmly
    const M = this.walk.man, P = this.walk.house.pos, y = this.walk.y; if (!M) return; for (const [n, p] of [['handL', l], ['handR', r]]) { const g = (M.ik[n] ||= { p: new V3(), w: 0, pole: null }); g.w = p ? k : 0; if (p) g.p.set(p.x, p.y + y, p.z).add(P); }
  }
  *wheel(way, k0, k1) { // two and a half turns, the hands change their grip on the way
    const S = this.safe, s0 = S.spin; let tick = 0; const l = new V3(), r = new V3();
    yield* this.over(2.1, (u) => { const e = ease(u), a = way * SPIN * e; S.set(S.door, s0 + a); const g = 0.75 * Math.sin(u * PI * 3) * way * 0.8; S.point(0.155, PI - g * 0.9, l); S.point(0.155, -g * 0.9, r); this.hands(r, l, Math.min(1, ease(u * 6) + k0) * (k1 ? 1 : 1 - ease((u - 0.88) / 0.12))); const n = Math.floor(e * 26); if (n !== tick) { tick = n; S.sound('tick'); } });
  }
  *opening() {
    const S = this.safe, w = this.walk, [x, , z] = S.mark, yaw = -PI / 2, X = x + 0.52, Z = z - 0.02; this.eye = 0; yield* this.go(X, Z, yaw); yield* this.wheel(1, 0, 1); S.sound('bolt'); const l = new V3(), r = new V3(); yield* this.over(0.25, () => { S.point(0.155, 0, r); this.hands(r, null, 1); });
    S.sound('door'); yield* this.over(2.0, (u) => { const e = ease(u); S.set(e, S.spin); w.x = X + 0.62 * ease(u * 1.5); w.z = Z - 0.40 * ease(u * 1.5); this.vx = u < 0.66 ? -0.45 : 0; S.point(0.155, PI, l); this.hands(null, l, 1 - ease((u - 0.38) / 0.2)); this.eye = ease((u - 0.3) / 0.7); }); S.sound('stop'); yield* this.over(0.9, () => (this.eye = 1));
  }
  *closing() {
    const S = this.safe, w = this.walk, [x, , z] = S.mark, yaw = -PI / 2, X = x + 1.14, Z = z - 0.42, l = new V3(); this.eye = 1; yield* this.go(X, Z, yaw); S.sound('door'); yield* this.over(1.8, (u) => { const e = ease(u); S.set(1 - e, S.spin); const q = ease((u - 0.45) / 0.55); w.x = X - 0.62 * q; w.z = Z + 0.40 * q; this.vx = u > 0.45 && u < 0.95 ? 0.5 : 0; S.point(0.155, PI, l); this.hands(null, l, ease((u - 0.42) / 0.2)); this.eye = 1 - e; }); S.sound('shut'); yield* this.wheel(-1, 1, 0);
  }
  finish() { const w = this.walk; w.act = null; w.near = '-'; w.yaw = w.lookY = w.face = near(-PI / 2, w.yaw); w.pitch = w.lookP = -0.12; if (w.man) { w.man.ik = {}; w.man.lean = 0; } }
  view(C, dt) { // from the side, where the person does not stand in the way: first the wheel, then what lies inside
    const w = this.walk, P = w.house.pos, y = w.house.y0, [x, , z] = this.safe.mark, tall = innerHeight > innerWidth, e = this.eye || 0; C.up.set(0, 1, 0); if (C.view?.enabled) C.clearViewOffset(); C.fov = tall ? 72 : Math.max(52, Math.min(72, 72 - (C.aspect - 1.3) * 12)); if (w.man) w.man.hide = false;
    if (!this.cp) { this.cp = C.position.clone(); this.cl = C.position.clone().add(C.getWorldDirection(new V3()).multiplyScalar(2)); } const q = 1 - Math.exp(-dt * 2.8); this.cp.lerp(_a.set(x + 1.15 + (tall ? 0.35 : 0) + 0.25 * e, y + 1.58, z - 1.8 + 0.1 * e).add(P), q); this.cl.lerp(_b.set(x + 0.25 - 0.45 * e, y + 1.12, z - 0.12 * (1 - e)).add(P), q); C.position.copy(this.cp); C.lookAt(this.cl); C.updateProjectionMatrix();
  }
}
