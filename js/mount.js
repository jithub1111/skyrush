// Getting on a motorcycle: to its left side, a hand on the bar and one on the seat, the bike comes up off its stand, the right leg goes over the tail,
// and down onto the seat with both hands on the bars. Getting off is the same way back (out = true). Hands and feet are led to where this bike really has them.
import * as THREE from 'three'; import { parkBike } from './bike.js';
const V3 = THREE.Vector3, ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, near = (a, b) => a - Math.PI * 2 * Math.round((a - b) / (Math.PI * 2)), mix = (a, b, k) => a + (b - a) * k, _a = new V3(), _b = new V3(), _c = new V3(), UP = new V3(0, 1, 0), _q = new THREE.Quaternion();
export class Mount {
  constructor(walk, mesh, spec, done, sound, out = false) {
    const B = (this.b = mesh.userData.bike); this.ok = !!B && !!walk.man; if (!this.ok) return; Object.assign(this, { walk, mesh, spec, done, sound, k: 'go', t: 0, frame: this.frame, eyes: true }); const M = (this.m = walk.man), S = (this.S = spec.bike.at); this.F = walk.house.frame || new THREE.Matrix4().setPosition(walk.house.pos); this.I = this.F.clone().invert(); this.dir = out ? -1 : 1; parkBike(mesh);
    this.f0 = -Math.PI / 2 + 0.55; this.W = [0.60, S.seat[2] + 0.30]; const hw = 0.95, hl = spec.look.l / 2 + 0.5, way = []; const { x, z } = walk; if (x < 0.5) { const e = z > 0 ? 1 : -1; if (Math.abs(z) < hl) way.push([-hw, e * hl]); way.push([hw, e * hl]); } if (z > 0.8 || z < -1) way.push([1.1, this.W[1] * 0.5]); way.push(this.W); this.way = way; walk.vx = walk.vz = 0; M.ik = {}; M.lean = 0; walk.box.classList.remove('on'); walk.near = 'busy';
    this.lay0 = B.lay.rotation.z; this.turn = 0.42;
    if (out) { // how this body stands beside the bike, so that the way back ends there
      walk.x = this.W[0]; walk.z = this.W[1]; walk.face = this.f0; M.play('idle', 0); for (const k in M.w) M.w[k] = k === 'idle' ? 1 : 0; M.root.position.set(walk.x, 0, walk.z); M.root.rotation.y = walk.face; M.update(1e-3); this.h0 = this.local('Pelvis', _a).y; this.r0 = this.local('R_Foot', new V3()); this.l0 = this.local('L_Foot', new V3()); this.low = S.seat[1] + 0.10 - this.h0; this.trail(); this.k = 'sit'; this.t = 0.75; }
  }
  to(k, t = 0) { this.k = k; this.t = t; }
  local(b, o) { return this.m.at(b, o).applyMatrix4(this.I); }
  trail() { const S = this.S, y = S.seat[1] + 0.30; return (this.path = new THREE.CatmullRomCurve3([this.r0, new V3(0.46, y * 0.72, S.seat[2] - 0.42), new V3(0.02, y + 0.06, S.seat[2] - 0.52), new V3(-0.40, y * 0.66, S.seat[2] - 0.30), new V3(-0.30, 0.12, S.peg[2] > 0 ? S.seat[2] + 0.22 : S.peg[2] + 0.08)], false, 'catmullrom', 0.5)); } // the way of the right foot over the tail
  bike(up) { const b = this.b; b.lay.rotation.z = this.lay0 * (1 - up); b.stand.visible = up < 0.6; b.fork.quaternion.copy(b.f0).multiply(_q.setFromAxisAngle(UP, this.turn * (1 - up))); this.up = up; b.inn.updateWorldMatrix(true, true); }
  spot(x, y, z, o) { return o.set(x, y, z).applyMatrix4(this.b.inn.matrixWorld); } // a place on the bike, in the world
  grip(s, o) { const S = this.b.S, g = S.at.grip, h = _c.fromArray(S.head); o.set(g[0] * s, g[1], g[2]).sub(h).applyQuaternion(_q.setFromAxisAngle(this.axis ||= new V3(0, Math.cos(S.rake), -Math.sin(S.rake)), this.turn * (1 - (this.up || 0)))).add(h); o.y += 0.03; o.z -= 0.07; return o.applyMatrix4(this.b.inn.matrixWorld); } // the wrist sits behind and above the grip
  put(n, p, w, pole) { const g = (this.m.ik[n] ||= { p: new V3(), w: 0, pole: null }); g.p.copy(p); g.w = w; g.pole = pole || null; }
  hip() { return this.local('Pelvis', _a).y - this.walk.lift; }
  dirW(x, y, z) { return new V3(x, y, z).transformDirection(this.F); }
  frame(dt) {
    const w = this.walk, M = this.m, S = this.S; const back = this.dir < 0; this.t += dt * this.dir; const t = this.t; w.settle = 0; w.lift = this.low || 0; if (this.b.rider) this.b.rider.root.visible = false;
    if (this.k === 'go') {
      const g = this.way[0], dx = g[0] - w.x, dz = g[1] - w.z, d = Math.hypot(dx, dz), last = this.way.length === 1, v = last ? Math.min(1.6, 0.35 + d * 2.2) : 1.7; if (d < (last ? 0.05 : 0.3) || t > 14) { this.way.shift(); if (!this.way.length) { M.go(0, dt); this.h0 = this.hip(); return this.to('grab'); } return; }
      const f = d < 0.5 && last ? this.f0 : Math.atan2(dx, dz); w.face += (near(f, w.face) - w.face) * (1 - Math.exp(-dt * 7)); w.x += dx / d * v * dt; w.z += dz / d * v * dt; M.v = v; M.go(v, dt);
    } else if (this.k === 'grab') { // left hand to the bar, right hand to the seat
      M.go(0, dt); w.face += (near(this.f0, w.face) - w.face) * (1 - Math.exp(-dt * 8)); this.bike(0); const e = ease(t / 0.6); this.put('handL', this.grip(1, _a), e); this.put('handR', this.spot(0.02, S.seat[1] + 0.08, S.seat[2] + 0.28, _b), ease((t - 0.15) / 0.6)); M.lean = 0.30 * e; if (t > 0.85) this.to('up'); if (back && t < 0) this.fin = true;
    } else if (this.k === 'up') { // up off the stand
      M.go(0, dt); const e = ease(t / 0.6); this.bike(e); this.hands(1, 0); M.lean = 0.30; if (e > 0.6 && !this.clack) { this.clack = 1; this.sound?.('latch'); } if (t > 0.7) { this.r0 = this.local('R_Foot', new V3()); this.trail(); this.to('over'); } if (back && t < 0) this.to('grab', 0.85);
    } else if (this.k === 'over') { // the right leg goes over behind, the body follows onto the seat
      const T = 1.25, u = Math.min(1, t / T), e = ease((t - 0.30) / 0.95); M.go(0, dt); w.face = mix(this.f0, 0, e); w.x = mix(this.W[0], S.seat[0], e); w.z = mix(this.W[1], S.seat[2] + 0.04, e); this.low = (S.seat[1] + 0.10 - this.h0) * ease((t - 0.55) / 0.7); w.lift = this.low; { const n = mix(0.30, 0.42, Math.sin(u * Math.PI)) * 0.8 + 0.06; if (back) M.lean += (n - M.lean) * (1 - Math.exp(-dt * 8)); else M.lean = n; }
      this.bike(1); this.path.getPoint(ease(u), _b).applyMatrix4(this.F); this.put('footR', _b, ease(t / 0.15), this.dirW(-0.7, -0.15 + u, u * 0.8));
      this.stand(ease((t - 0.35) / 0.8)); this.hands(1, ease((t - 0.55) / 0.45)); if (u >= 1 && !back) this.to('sit'); if (back && t < 0) { this.clack = 0; delete M.ik.footL; delete M.ik.footR; this.to('up', 0.7); }
    } else if (this.k === 'sit') { // both hands on the bars, one foot on the ground, the other up on its peg
      M.go(0, dt); this.bike(1); w.face = 0; w.x = S.seat[0]; w.z = S.seat[2] + 0.04; w.lift = this.low; const e = ease((t - 0.1) / 0.6), foot = this.path.getPoint(1, _b); foot.lerp(_c.set(-S.peg[0], S.peg[1] + 0.09, S.peg[2] - 0.08), e); foot.y += Math.sin(e * Math.PI) * 0.06; foot.applyMatrix4(this.F); this.put('footR', foot, 1, this.dirW(-0.35, 0.3, 1)); this.stand(1); this.hands(1, 1); M.lean += (this.b.S.sit * 0.95 + 0.12 - M.lean) * (1 - Math.exp(-dt * 7)); if (t > 1.0 && !back) this.fin = true; if (back && t < 0) this.to('over', 1.25); }
  }
  stand(k) { const f = (this.l0 ||= this.local('L_Foot', new V3())); _b.copy(f).lerp(_a.set(0.32, 0.105, this.S.seat[2] + 0.26), k); _b.y += Math.sin(k * Math.PI) * 0.04; this.put('footL', _b.applyMatrix4(this.F), 1, this.dirW(0.4, 0.2, 1)); }
  hands(l, r) { this.put('handL', this.grip(1, _a), l); this.spot(0.02, this.S.seat[1] + 0.08, this.S.seat[2] + 0.28, _b); this.grip(-1, _a); _b.lerp(_a, r); _b.y += Math.sin(r * Math.PI) * 0.12; this.put('handR', _b, 1); }
  finish() { const w = this.walk; w.act = null; if (this.dir < 0) { this.bike(0); this.m.ik = {}; this.m.lean = 0; this.done(); return; } w.stop(); this.m.root.visible = false; this.m.hide = false; this.done(); }
  leave() { this.m.root.visible = false; this.m.ik = {}; this.m.lean = 0; }
  view(C, dt) {
    const tall = innerHeight > innerWidth, k = ({ go: 0, grab: 0.12, up: 0.25, over: 0.6, sit: 1 })[this.k] ?? 1, far = tall ? 1.5 : 1, at = _a.set(mix(2.5, 2.15, k) * far, mix(1.5, 1.15, k), mix(-2.2, 1.7, k) * far).applyMatrix4(this.F), look = _b.set(mix(this.k === 'go' ? this.walk.x * 0.6 : 0.3, 0, k), mix(0.95, 0.86, k), mix(this.k === 'go' ? this.walk.z * 0.6 : 0, 0, k)).applyMatrix4(this.F);
    if (!this.cp) { this.cp = C.position.clone(); this.cl = C.position.clone().add(C.getWorldDirection(new V3()).multiplyScalar(2.6)); } const e = 1 - Math.exp(-dt * 1.9); this.cp.lerp(at, e); this.cl.lerp(look, e); C.position.copy(this.cp); this.walk.house.clear?.(this.cl, C.position); C.up.set(0, 1, 0); C.lookAt(this.cl); C.near = 0.08; const f = tall ? 60 : 44; C.fov += (f - C.fov) * e; if (C.view?.enabled) C.clearViewOffset(); C.updateProjectionMatrix(); this.m.hide = false;
  }
}
