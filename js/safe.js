// The safe behind the desk upstairs: walk up to it, turn the wheel, and the door swings open. The same way back closes it.
// The hands are led by inverse kinematics: fingers find the dial, close round the rim of the wheel, pull it round hand over hand, and the weight of the
// body brings the heavy door along. The door and the wheel are pieces of their own in the model of the house.
import * as THREE from 'three';
import { UP } from './house.js';
const V3 = THREE.Vector3, PI = Math.PI, OPEN = 1.95, DIAL = 1.36, clamp = (t) => Math.max(0, Math.min(1, t)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, near = (a, b) => a - PI * 2 * Math.round((a - b) / (PI * 2));
const mix = (a, b, t) => a + (b - a) * t, _a = new V3(), _b = new V3(), _x = new V3(), _y = new V3(), _z = new V3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
export class Safe {
  constructor(walk, sound) { Object.assign(this, { walk, sound, door: 0, spin: 0, dial: 0, box: null }); }
  get mark() { return this.walk.house.plan?.suite?.marks.safe; } // the face of the door, height and middle of the wheel, the hinge, the wheel
  get open() { return this.door > 0.5; }
  offer() { const m = this.mark; return m && { x: m[0] + 0.75, z: m[2], r: 1.7, key: 'safe' + this.open, name: 'Safe', acts: [[this.open ? 'Close the safe' : 'Open the safe', () => { this.walk.act = new Turn(this, !this.open); }]] }; }
  set(door, spin) { // turns the door round its hinge and the wheel round its axle
    const rest = door !== this.door && (door <= 0 || door >= 1); this.door = door; this.spin = spin; const H = this.walk.house, D = H.nodes.safe, W = H.nodes.safew, [, y, z, hx, hz, wx] = this.mark; if (!D || !W) return;
    const about = (m, x, py, pz, r) => m.makeTranslation(x, py, pz).multiply(r).multiply(M2.makeTranslation(-x, -py, -pz)), up = D.position.y; M1.identity(); const d = about(new THREE.Matrix4(), hx, 0, hz, new THREE.Matrix4().makeRotationY(-door * OPEN)), w = about(new THREE.Matrix4(), wx, y + UP, z, new THREE.Matrix4().makeRotationX(spin)).premultiply(d);
    for (const [n, m] of [[D, d], [W, w]]) { n.matrixAutoUpdate = false; n.matrix.makeTranslation(0, up, 0).multiply(m); n.matrixWorldNeedsUpdate = true; } if (rest) H.stale = 1; // new reflections of the room only once the door stands still
   
    if (!this.knob) { const k = (this.knob = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.016, 0.0035), new THREE.MeshBasicMaterial({ color: '#d8d0bc', fog: false }))); k.matrixAutoUpdate = false; D.add(k); } this.knob.matrix.makeRotationX(this.dial).setPosition(wx - 0.029, DIAL + UP, z); this.knob.matrix.multiply(M2.makeTranslation(0, 0.026, 0)); this.knob.matrixWorldNeedsUpdate = true;
    const S = H.plan.suite.solids; if (door > 0.5 && !this.box) { const e = this.point(0.55, 0); S.push((this.box = [Math.min(hx, e.x), Math.max(hx, e.x), Math.min(hz, e.z) - 0.06, Math.max(hz, e.z) + 0.06, 2])); } else if (door <= 0.5 && this.box) { S.splice(S.indexOf(this.box), 1); this.box = null; }
  }
  point(r, turn, out = _a, off = 0.02) { // a place on the wheel: r from its middle, at this angle, `off` in front of it
    const [, y, z, hx, hz, wx] = this.mark, a = -this.door * OPEN, c = Math.cos(a), s = Math.sin(a), dx = wx + off - hx, dz = z + r * Math.cos(turn) - hz; return out.set(hx + dx * c + dz * s, y + r * Math.sin(turn), hz - dx * s + dz * c);
  }
}
class Turn {
  constructor(safe, open) {
    const w = safe.walk; Object.assign(this, { safe, walk: w, open, k: 'safe', t: 0, dt: 0, vx: 0, near: 1, eye: 0 }); w.vx = w.vz = 0; w.box.classList.remove('on'); w.near = 'busy'; w.lift = w.settle = 0; this.H = { L: this.hand(), R: this.hand() }; this.run = open ? this.opening() : this.closing();
  }
  hand() { return { p: new V3(), q: new THREE.Quaternion(), w: 0, k: 0, from: null, a: 0 }; }
  frame(dt) { this.dt = dt; const M = this.walk.man; M?.go(this.vx, dt); this.vx = 0; if (this.run.next().done) this.fin = true; if (!M) return;
    const P = this.walk.house.pos, y = this.walk.y, F = (M.fist ||= {}); for (const s of ['L', 'R']) { const h = this.H[s], g = (M.ik['hand' + s] ||= { p: new V3(), q: new THREE.Quaternion(), pole: new V3() }); g.w = h.w; g.p.set(h.p.x, h.p.y + y, h.p.z).add(P); g.q.copy(h.q); g.pole.set(0.35, -0.8, s === 'L' ? 0.75 : -0.75); const f = (F[s] ||= { k: [0, 0, 0], t: [0, 0, 0], w: 0 }), pin = h.pinch || 0, c = h.k; f.w = h.w; for (let j = 0; j < 3; j++) { f.k[j] = mix([0.12, 0.2, 0.12][j] + c * [0.72, 1.18, 0.75][j], [0.5, 0.4, 0.25][j], pin); f.t[j] = mix([-0.12, 0, 0][j] + c * [0.12, 0.45, 0.65][j], [0.1, 0.25, 0.3][j], pin); } }
    const L = this.gaze; if (L) M.look = (this.lk ||= new V3()).set(L[0], L[1] + y, L[2]).add(P); else if (M.look === this.lk) M.look = null;
  }
  *over(T, f) { let t = 0; do { t += this.dt; f(clamp(t / T), this.dt); yield; } while (t < T); }
  *go(x, z, yaw) { // walks there, then faces the safe
    const w = this.walk, x0 = w.x, z0 = w.z, d = Math.hypot(x - x0, z - z0), T = Math.max(0.35, d / 1.2), way = Math.atan2(x - x0, z - z0);
    yield* this.over(T, (u, dt) => { w.x = x0 + (x - x0) * u; w.z = z0 + (z - z0) * u; if (d > 0.1) this.vx = d / T; const goal = d > 0.45 && u < 0.7 ? way : yaw; w.face += (near(goal, w.face) - w.face) * (1 - Math.exp(-dt * 9)); }); yield* this.over(0.3, (u, dt) => { w.face += (near(yaw, w.face) - w.face) * (1 - Math.exp(-dt * 11)); });
  }
  // ---------- where a hand goes. x runs along the fingers, y out of the palm, z to the little finger (left) or the first finger (right); `at` is what lies in the hand ----------
  lay(h, at, x, y, in_) { const k = (this.walk.man?.rig.scale.x || 0.01) * (this.walk.man?.who.g === 'm' ? 1.06 : 1); x.normalize(); y.addScaledVector(x, -y.dot(x)).normalize(); const z = _z.crossVectors(x, y); h.q.setFromRotationMatrix(M1.makeBasis(x, y, z)); h.p.copy(at).addScaledVector(x, -in_[0] * k).addScaledVector(y, -in_[1] * k).addScaledVector(z, -in_[2] * k); }
  rim(h, a, off = 0, out = 0) { // round the rim of the wheel at angle a, `off` in front of it and `out` beside it
    const S = this.safe, t = -S.door * OPEN, c = Math.cos(t), s = Math.sin(t), turn = (v, x, y, z) => v.set(x * c + z * s, y, -x * s + z * c), R = 0.155 + out; S.point(R, a, _a, off); const ci = -Math.cos(a), si = -Math.sin(a); this.lay(h, _a, turn(_x, -0.95, -0.30 * si - 0.12, -0.30 * ci), turn(_y, -0.32, si, ci), [8.3, 2.3, 0]); h.a = a;
  }
  knob(h, roll) { const S = this.safe, [, , z] = S.mark; this.lay(h, _a.set(S.mark[5] - 0.026, DIAL, z), _x.set(-1, 0.16, 0.10), _y.set(0, Math.sin(roll) - 0.15, Math.cos(roll)), [14.4, 3.9, 1.0]); h.pinch = 1; }
  *dialling(turns) { // the right hand finds the dial and turns it to and fro
    const S = this.safe, h = this.H.R, z = S.mark[2]; this.gaze = [S.mark[0], DIAL, z]; let was = 0; yield* this.over(0.5, (u) => { this.knob(h, -0.5); h.w = ease(u); });
    let r0 = -0.5; for (const to of turns) { const d0 = S.dial; yield* this.over(0.16 + 0.24 * Math.abs(to - r0), (u) => { const e = ease(u), r = mix(r0, to, e); this.knob(h, r); S.dial = d0 - (to - r0) * e * 1.5; S.set(S.door, S.spin); const n = Math.round(S.dial * 9); if (n !== was) { was = n; S.sound('tick'); } }); r0 = to; yield* this.over(0.09, () => {}); }
  }
  *wheel(way) { // hand over hand: one hand pulls the rim round while the other lets go, comes back and takes hold again
    const S = this.safe, M = this.walk.man, s0 = S.spin, ST = 1.75, P = 1.45, N = 5, ALL = P * (N - 1) + ST, { L, R } = this.H, first = { L: way > 0 ? 1.1 : -0.65, R: way > 0 ? PI + 0.7 : PI - 1.05 }, z = S.mark[2]; let tick = 0; this.gaze = [S.mark[0], S.mark[1] + 0.05, z];
    const clear = (a, s) => { const g = 1.25664, d = a + way * s + s0 - 0.314, q = d - g * Math.round(d / g); return a + (Math.abs(q) < 0.3 ? (q < 0 ? -0.3 - q : 0.3 - q) : 0); }, hold = Array.from({ length: N }, (_, k) => clear(first[k % 2 ? 'R' : 'L'], k * P)); // not onto a spoke
    const place = (h, side, s) => { const odd = side === 'R' ? 1 : 0; let k = odd; while (k + 2 < N && s >= (k + 2) * P) k += 2; const u = s - k * P; if (u >= 0 && u <= ST) { this.rim(h, hold[k] - way * u); h.k = 1; h.on = 1; return; } const back = u < 0, a0 = back ? hold[odd] - way * 0.25 : hold[k] - way * ST, a1 = back ? hold[odd] : k + 2 < N ? hold[k + 2] : a0 - way * 0.1, v = back ? clamp(1 + u / P) : clamp((u - ST) / (2 * P - ST)), f = Math.sin(v * PI), e = ease(v); this.rim(h, mix(a0, a1, e), 0.055 * f, 0.03 * f); h.k = back ? 1 - 0.9 * f : 1 - 0.92 * Math.min(1, f * 1.5); h.on = 0; };
    const p0 = [L.p.clone(), R.p.clone()], q0 = [L.q.clone(), R.q.clone()], w0 = [L.w, R.w], pin = R.pinch || 0; yield* this.over(0.55, (u) => { const e = ease(u), e2 = ease(u * 1.25 - 0.25); place(L, 'L', 0); place(R, 'R', 0); [L, R].forEach((h, i) => { const q = i ? e2 : e; h.k = ease(u * 2.2 - 1.2); if (w0[i] > 0.5) { h.p.lerpVectors(p0[i], h.p, q); h.p.x += 0.05 * Math.sin(q * PI); h.q.copy(q0[i].clone().slerp(h.q, q)); } else h.w = q; }); R.pinch = pin * (1 - e2); if (M) M.lean = 0.15 * e; }); L.w = R.w = 1; R.pinch = 0;
    yield* this.over(0.22, (u) => { if (M) { M.lean = 0.15 + 0.05 * ease(u); M.twist = 0.05 * way * ease(u); } }); // it sits tight at first
    yield* this.over(3.5, (u) => { const run = 0.45 * u + 0.55 * ease(Math.min(1, u * 1.02)), s = Math.min(ALL, ALL * run - 0.16 * Math.sin(run * ALL / P * PI * 2) * Math.min(1, u * 5) * Math.min(1, (1 - u) * 5)); S.set(S.door, s0 + way * s); place(L, 'L', s); place(R, 'R', s); const n = Math.floor(s * 5); if (n !== tick) { tick = n; S.sound('tick'); } if (M) { const pull = Math.sin((s / P) * PI + 0.4); M.twist += (-way * 0.13 * pull - M.twist) * 0.2; M.lean = 0.17 + 0.03 * Math.sin((s / P) * PI * 2); } });
  }
  edge(h) { const S = this.safe, [, , z, hx, hz] = S.mark, t = -S.door * OPEN, c = Math.cos(t), s = Math.sin(t), T = (v, x, y, zz) => v.set(x * c + zz * s, y, -x * s + zz * c); T(_a, 0.02 - 0.035, 0, z - 0.605 - hz); _a.x += hx; _a.z += hz; _a.y = 1.16; this.lay(h, _a, T(_x, -0.25, -0.15, 1), T(_y, -0.95, 0, 0.2), [9.5, 1.6, 0]); } // the flat hand round the free edge of the door
  *opening() {
    const S = this.safe, w = this.walk, M = w.man, [x, , z] = S.mark, yaw = -PI / 2, X = x + 0.55, Z = z - 0.03, { L, R } = this.H; yield* this.go(X, Z, yaw); yield* this.dialling([0.7, -0.75, 0.45]); yield* this.wheel(1); S.sound('bolt');
    yield* this.over(0.32, (u) => { if (M) { M.lean = mix(0.18, 0.05, ease(u)); M.twist *= 0.85; } }); S.sound('door'); this.gaze = [x - 0.3, 1.1, z - 0.2]; const aL = L.a, aR = R.a;
    yield* this.over(2.7, (u) => { const e = u < 0.3 ? 0.9 * u * u : 0.081 + (1 - 0.081) * ease((u - 0.3) / 0.7), q = ease(u * 1.25); S.set(Math.min(1, e), S.spin); w.x = X + 0.66 * q; w.z = Z - 0.44 * q; this.vx = u > 0.03 && u < 0.72 ? -0.5 * Math.sin(Math.min(1, u / 0.72) * PI) - 0.12 : 0;
      this.rim(R, aR); const off = ease((u - 0.46) / 0.16); R.k = 1 - off; R.w = 1 - ease((u - 0.48) / 0.24); if (u < 0.2) { this.rim(L, aL); L.k = 1 - ease(u / 0.1); L.w = 1 - ease((u - 0.02) / 0.18); } else if (u > 0.34) { this.edge(L); L.k = 0.35 * ease((u - 0.42) / 0.1); L.w = ease((u - 0.36) / 0.14) * (1 - ease((u - 0.70) / 0.2)); }
      if (M) { M.lean = u < 0.45 ? mix(0.05, -0.10, ease(u / 0.12)) * (1 - ease((u - 0.28) / 0.17)) : 0; M.twist = 0.22 * ease(u / 0.2) * (1 - ease((u - 0.4) / 0.3)); } this.near = 1 - ease(u / 0.55); this.eye = ease((u - 0.3) / 0.7); });
    S.sound('stop'); this.gaze = [x - 0.35, 0.85, z + 0.05]; yield* this.over(1.0, (u) => { this.eye = 1; this.near = 0; if (M) { M.lean = 0.06 * ease(u); M.twist = 0; } });
  }
  *closing() {
    const S = this.safe, w = this.walk, M = w.man, [x, , z] = S.mark, yaw = -PI / 2, X = x + 1.20, Z = z - 0.46, { L, R } = this.H; this.eye = 1; this.near = 0; yield* this.go(X, Z, yaw); this.gaze = [x + 0.6, 1.1, z + 0.6]; yield* this.over(0.4, (u) => { this.edge(L); L.w = ease(u); L.k = 0.35 * ease(u * 2 - 1); if (M) M.twist = 0.2 * ease(u); }); S.sound('door'); const aR = PI - 0.35, aL = 0.35;
    yield* this.over(2.3, (u) => { const e = u < 0.86 ? 0.94 * ease(u / 0.86) : 0.94 + 0.06 * ((u - 0.86) / 0.14) ** 2; S.set(1 - e, S.spin); const q = ease((u - 0.42) / 0.5); w.x = X - 0.65 * q; w.z = Z + 0.43 * q; this.vx = u > 0.42 && u < 0.92 ? 0.6 : 0; if (u < 0.42) { this.edge(L); L.k = 0.35; L.w = 1 - ease((u - 0.24) / 0.16); } else { this.rim(L, aL, 0.05 * (1 - ease((u - 0.6) / 0.2))); L.w = ease((u - 0.55) / 0.22); L.k = ease((u - 0.74) / 0.12); } this.rim(R, aR, 0.05 * (1 - ease((u - 0.5) / 0.2))); R.w = ease((u - 0.44) / 0.22); R.k = ease((u - 0.62) / 0.12); if (u > 0.5) this.gaze = [x, 1.05, z]; if (M) { M.twist = 0.2 * (1 - ease(u / 0.4)); M.lean = 0.2 * ease((u - 0.55) / 0.35); } this.eye = 1 - ease(u / 0.8); this.near = ease((u - 0.4) / 0.6); });
    S.sound('shut'); yield* this.over(0.2, (u) => { if (M) M.lean = 0.2 + 0.05 * Math.sin(u * PI); }); yield* this.wheel(-1); S.sound('bolt'); yield* this.dialling([0.6, -0.3]); const l0 = M?.lean || 0, r0 = this.H.R; this.gaze = null; yield* this.over(0.5, (u) => { r0.w = 1 - ease(u); if (M) { M.lean = l0 * (1 - ease(u)); M.twist *= 0.85; } });
  }
  finish() { const w = this.walk, M = w.man; w.act = null; w.near = '-'; w.yaw = w.lookY = w.face = near(-PI / 2, w.yaw); w.pitch = w.lookP = -0.12; if (M) { M.ik = {}; M.fist = null; M.lean = M.twist = 0; if (M.look === this.lk) M.look = null; } }
  view(C, dt) { // from the side, where the person does not stand in the way: close to the hands, then back to see what lies inside
    const w = this.walk, P = w.house.pos, y = w.house.y0, [x, , z] = this.safe.mark, tall = innerHeight > innerWidth, e = this.eye, n = this.near; C.up.set(0, 1, 0); if (C.view?.enabled) C.clearViewOffset(); const fov = tall ? 72 : Math.max(52, Math.min(72, 72 - (C.aspect - 1.3) * 12)); if (w.man) w.man.hide = false;
    if (!this.cp) { this.cp = C.position.clone(); this.cl = C.position.clone().add(C.getWorldDirection(new V3()).multiplyScalar(2)); this.fv = fov; } const q = 1 - Math.exp(-dt * 2.8); this.fv += (fov * (1 - 0.16 * n) - this.fv) * q; C.fov = this.fv; this.cp.lerp(_a.set(x + 1.15 + (tall ? 0.35 : 0) + 0.25 * e - 0.30 * n, y + 1.58 - 0.02 * n, z - 1.8 + 0.1 * e + 0.62 * n).add(P), q); this.cl.lerp(_b.set(x + 0.25 - 0.45 * e - 0.05 * n, y + 1.12 + 0.03 * n, z - 0.12 * (1 - e) + 0.08 * n).add(P), q); C.position.copy(this.cp); C.lookAt(this.cl); C.updateProjectionMatrix();
  }
}
