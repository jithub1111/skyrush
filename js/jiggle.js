// Soft parts of a body follow its movement a moment later: belly, chest and seat hang on damped springs that are driven by how the trunk speeds up and
// slows down. Walking, running, landing and stopping all show, more with more weight, less with more muscle. The points that give are marked in shape.js.
import * as THREE from 'three';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, _a = new V3(), _b = new V3(), _q = new Q4(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Give {
  constructor(man) { // four places: belly, left chest, right chest, seat. bone they ride on, where they lie at rest (cm), beats a second, how fast it dies away, how much shows, furthest way (cm)
    this.man = man; const d = man.d, index = (n) => d.bones.findIndex((b) => b.n.slice(6) === n), M = man.mold.map, Y = man.mold.y;
    this.spots = [['Spine', [0, M.by, 12]], ['Spine2', [M.ax, M.ay, M.az]], ['Spine2', [-M.ax, M.ay, M.az]], ['Pelvis', [0, Y.hip - 3, -10]]].map(([n, p]) => { const i = index(n), inv = new THREE.Matrix4().fromArray(d.inv[i]), turn = new Q4(); inv.decompose(_a, turn, _b); return { bone: man.b[n], at: new V3(...p).applyMatrix4(inv), turn: turn.clone(), was: new V3(), v0: new V3(), x: new V3(), v: new V3(), hz: 3, die: 0.3, k: 0.3, most: 0.5 }; }); this.new = 2;
  }
  build(S) {
    const w = Math.min(2, S?.weight || 0), f = S?.fit || 0, c = S?.chest || 0, up = Math.max(0, w), hard = clamp(1 - 0.32 * f, 0.4, 1.35), her = this.man.who.g === 'f', [b, l, r, s] = this.spots, set = (o, hz, k, most) => { o.hz = hz; o.k = k * hard; o.most = most * hard; };
    set(b, 3.5 - 0.45 * up, clamp(0.25 + 0.05 * w + 0.32 * up + 0.10 * Math.max(0, S?.waist || 0), 0.05, 1), 0.5 + 1.15 * up); const q = her ? Math.max(0, 0.55 + 0.22 * c + 0.12 * w) : 0.05 + 0.24 * up; for (const o of [l, r]) set(o, her ? 3.7 - 0.35 * Math.max(0, c) - 0.15 * up : 3.6 - 0.2 * up, q, her ? 0.85 + 0.42 * Math.max(0, c) + 0.2 * up : 0.15 + 0.5 * up); set(s, 3.8 - 0.35 * up, 0.16 + 0.2 * up + 0.06 * Math.max(0, S?.hips || 0), 0.35 + 0.55 * up);
  }
  update(dt) {
    const U = this.man.U.uSoft.value; if (!(dt > 0)) return; for (let i = 0; i < 4; i++) {
      const o = this.spots[i], m = o.bone.matrixWorld, p = _a.copy(o.at).applyMatrix4(m), mv = _b.subVectors(p, o.was); o.was.copy(p);
      if (this.new || mv.lengthSq() > 0.25 || dt > 0.12) { o.v0.set(0, 0, 0); o.x.set(0, 0, 0); o.v.set(0, 0, 0); U[i].set(0, 0, 0); continue; } // set down somewhere else
      mv.divideScalar(dt); const jolt = o.a || (o.a = new V3()); jolt.subVectors(mv, o.v0).clampLength(0, 14 * dt); o.v0.lerp(mv, 1 - Math.exp(-dt * 60)); const N = Math.max(1, Math.ceil(dt / 0.012)), h = dt / N, w = 6.2832 * o.hz, c = Math.exp(-2 * o.die * w * h);
      for (let n = 0; n < N; n++) { o.v.addScaledVector(jolt, -1 / N).addScaledVector(o.x, -w * w * h).multiplyScalar(c); o.x.addScaledVector(o.v, h); }
      const l = o.x.length() * 100, s = l > 1e-4 ? o.most * Math.tanh(l * o.k / o.most) / l * 100 : 0; m.decompose(_b, _q, _r2); _q.multiply(o.turn).invert(); U[i].copy(o.x).multiplyScalar(s).applyQuaternion(_q); U[i].z *= 0.7;
    } if (this.new) this.new--;
  }
}
const _r2 = new V3();
