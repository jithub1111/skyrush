// Getting into the car: round to the door, a hand on the handle, the door swings, sit down sideways, legs over the sill, pull the door shut, hands on the wheel.
// The big movements are the recorded ones; hands and feet are led by inverse kinematics to where this car really has its handle, sill, pedals and wheel.
import * as THREE from 'three'; import { cutDoor } from './doors.js';
const V3 = THREE.Vector3, ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, near = (a, b) => a - Math.PI * 2 * Math.round((a - b) / (Math.PI * 2)), mix = (a, b, k) => a + (b - a) * k, _a = new V3(), _b = new V3(), _c = new V3();
export class Enter {
  constructor(walk, mesh, spec, done, sound) {
    mesh.userData.ground = walk.house.pos.y - mesh.position.y; const D = (this.d = cutDoor(mesh, spec.id)); this.ok = !!D; if (!D) return; Object.assign(this, { walk, mesh, spec, done, sound, k: 'go', t: 0, frame: this.frame, eyes: true }); const M = (this.m = walk.man); this.P = walk.house.pos;
    this.hy = D.s[1]; this.S = new V3(0.36, this.hy, D.s[0]); this.back = D.s[2]; this.floor = D.y0 - 0.04; this.X1 = D.sill - 0.20;
    this.W0 = [D.sill + 0.50, D.h[0] - 0.10]; this.W1 = [D.sill + 0.66, D.h[0] - 0.34]; this.W2 = [this.X1 + 0.46, this.S.z + 0.16]; // at the handle, clear of the door, with the back to the seat
    const hw = spec.look.w / 2 + 0.62, hl = spec.look.l / 2 + 0.55, way = []; let { x, z } = walk; if (x < D.sill + 0.3) { const e = z > 0 && x > -hw + 0.4 || z > 0.6 ? 1 : -1; if (x < hw - 0.3 && Math.abs(z) < hl) way.push([x < 0 ? -hw : hw, e * hl]); way.push([hw, e * hl]); } if (z > 0.4 || way.length && way.at(-1)[1] > 0) way.push([D.sill + 0.95, 0.3]); way.push(this.W0); this.way = way; walk.vx = walk.vz = 0; M.ik = {}; M.lean = 0; this.seen = 0; walk.box.classList.remove('on'); walk.near = 'busy';
  }
  to(k) { this.k = k; this.t = 0; }
  hand(n, p, w) { const g = (this.m.ik[n] ||= { p: new V3(), w: 0, pole: null }); g.p.copy(p); g.w = w; return g; }
  world(x, y, z, o = new V3()) { return o.set(x, y, z).add(this.P); }
  frame(dt) {
    const w = this.walk, M = this.m, D = this.d; this.t += dt; const t = this.t; w.settle = 0; w.lift = 0;
    if (this.k === 'go') { // walk round the car to the handle
      const g = this.way[0], dx = g[0] - w.x, dz = g[1] - w.z, d = Math.hypot(dx, dz), v = this.way.length === 1 ? Math.min(1.6, 0.35 + d * 2.2) : 1.75; if (d < (this.way.length > 1 ? 0.35 : 0.05) || t > 14) { this.way.shift(); if (!this.way.length) { M.go(0, dt); this.f0 = w.face; this.x0 = w.x; this.z0 = w.z; return this.to('reach'); } return; }
      const f = Math.atan2(dx, dz), turn = d < 0.5 && this.way.length === 1 ? -Math.PI / 2 + 0.30 : f; w.face += (near(turn, w.face) - w.face) * (1 - Math.exp(-dt * 7)); w.x += dx / d * v * dt; w.z += dz / d * v * dt; M.v = v; M.go(v, dt);
    } else if (this.k === 'reach') { // the left hand finds the handle
      M.go(0, dt); w.face += (near(-Math.PI / 2 + 0.30, w.face) - w.face) * (1 - Math.exp(-dt * 8)); const h = D.handle(_a); this.hand('handL', h, ease(t / 0.5)); M.lean = 0.16 * ease(t / 0.5) * (h.y - this.P.y < 0.75 ? 1.5 : 1); if (t > 0.6) { this.sound?.('latch'); this.to('open'); }
    } else if (this.k === 'open') { const T = D.up ? 1.25 : 1.05, u = ease(t / T); D.swing(u); const e = ease((t - 0.1) / T); w.x = mix(this.W0[0], this.W1[0], e); w.z = mix(this.W0[1], this.W1[1], e); M.v = 0.5 * Math.sin(Math.min(1, t / T) * Math.PI); M.go(M.v, dt); this.hand('handL', D.handle(_a), 1 - ease((t - T * (D.up ? 0.62 : 0.72)) / 0.4)); M.lean = 0.2 * (1 - e); if (t > T + 0.12) this.to('turn'); }
    else if (this.k === 'turn') { // into the opening, back to the seat
      const T = 0.95, u = t / T, e = ease(u); w.x = mix(this.W1[0], this.W2[0], e); w.z = mix(this.W1[1], this.W2[1], e); w.face = mix(-Math.PI / 2 + 0.30, Math.PI / 2, ease(u)); M.v = 0.75 * Math.sin(Math.min(1, u) * Math.PI) + 0.13; M.go(M.v, dt); if (u >= 1) { const a = M.play('down', 0.25); a.timeScale = a.getClip().duration / 1.75; a.time = a.getClip().duration * 0.12; this.to('down'); }
    } else if (this.k === 'down') { // the recorded sitting down, on a seat as low or as high as this one
      const T = 1.5, u = Math.min(1, t / T); w.face = Math.PI / 2; const s = ease((t - 0.35) / 0.95); w.lift = (this.hy + 0.10 - this.high()) * s; w.settle = s; M.lean = 0.30 * ease((t - 0.3) / 0.6); this.feet(0); if (u >= 1) { M.play('sit', 0.5, 3); this.sit0 = true; for (const f of ['footL', 'footR']) this[f] = M.ik[f].p.clone(); this.to('legs'); }
    } else if (this.k === 'legs') { // both legs over the sill, one after the other, while the body turns to the front
      const T = 1.35, u = Math.min(1, t / T), e = ease((t - 0.1) / 1.1), S = this.S; w.face = mix(Math.PI / 2, 0, e); const hx = mix(this.X1, S.x, e), hz = mix(this.W2[1], S.z, e), b = 0.46; w.x = hx + Math.sin(w.face) * b; w.z = hz + Math.cos(w.face) * b; w.lift = this.hy + 0.10 - this.high(); w.settle = 1; M.lean = mix(0.34, this.back, ease((t - 0.45) / 0.9));
      this.over('footR', t / 0.85, S.x - 0.13, S.z + 0.86); this.over('footL', (t - 0.42) / 0.85, S.x + 0.12, S.z + 0.80); this.wheel('handR', -1, ease((t - 0.75) / 0.5)); if (u > 0.45) this.duck(dt); if (u >= 1) this.to('shut');
    } else if (this.k === 'shut') { const u = ease((t - 0.35) / 0.75), S = this.S; D.swing(1 - u); this.duck(dt); M.lean += (this.back - M.lean) * Math.min(1, dt * 9); this.inn(); this.wheel('handR', -1, 1); if (t < 1.05) this.hand('handL', D.grip(_a), ease(t / 0.35) * (1 - ease((t - 0.85) / 0.2))); else this.wheel('handL', 1, ease((t - 1.05) / 0.35)); if (u >= 1 && !this.bang) { this.bang = 1; this.sound?.('shut'); } if (t > 1.45) this.fin = true; }
  }
  finish() { const w = this.walk, r = this.m.root; w.act = null; w.stop(); this.mesh.updateMatrixWorld(true); this.mesh.attach(r); r.visible = true; this.m.hide = false; this.done(); } // from here on the driver moves with the car
  leave() { const w = this.walk; w.house.group.add(this.m.root); this.m.root.visible = false; this.m.ik = {}; this.m.lean = 0; this.d.undo(); }
  inn() { const w = this.walk, S = this.S; w.face = 0; w.x = S.x; w.z = S.z + 0.46; w.lift = this.hy + 0.10 - this.high(); w.settle = 1; const M = this.m; for (const [k, x, z] of [['footR', -0.13, 0.86], ['footL', 0.12, 0.80]]) this.foot(k, this.world(S.x + x, this.floor + 0.12, S.z + z, _b)); }
  duck(dt) { const h = this.m.at('Head', _c).y - this.P.y + 0.205 - this.d.top; if (h > 0.004 && this.back > -1.0) this.back -= Math.min(0.05, Math.min(0.02, h) * dt * 60); if (h > 0.05 && this.hy > this.d.s[1] - 0.06) this.hy -= dt * 0.12; } // tall drivers lie further back, so that the head stays under this roof
  foot(k, p) { const g = (this.m.ik[k] ||= { p: new V3(), w: 0 }); g.p.copy(p); g.w = 1; g.pole = (this.kneeUp ||= new V3(0, 1, 0.45).normalize()); }
  over(k, u, x, z) { const e = ease(u), a = this[k], g = this.world(x, this.floor + 0.12, z, _b); _c.copy(a).lerp(g, e); _c.y += Math.sin(Math.max(0, Math.min(1, u)) * Math.PI) * (0.20 + Math.max(0, this.d.y0 - 0.2)); this.foot(k, _c); }
  feet() { } // on the ground outside while sitting down: the walker keeps them there
  wheel(n, s, k) { const S = this.S; this.hand(n, this.world(S.x + s * 0.165, this.hy + 0.40, S.z + 0.46, _a), k); }
  high() { return this.walk.seatY(); } // hips in the recording
  view(C, dt) { // the camera stands behind the door side and closes in
    const D = this.d, P = this.P, tall = innerHeight > innerWidth, k = { go: 0, reach: 0.15, open: 0.3, turn: 0.45, down: 0.65, legs: 0.85, shut: 1 }[this.k] ?? 1, far = tall ? 1.55 : 1, at = _a.set(D.sill + mix(1.05, 1.75, k) * far, mix(1.42, 1.22, k), mix(-3.3, -1.65, k) * far).add(P), look = _b.set(mix(this.k === 'go' ? this.walk.x * 0.6 + 0.4 : 1.0, 0.5, k), mix(0.90, 0.72, k), mix(this.k === 'go' ? this.walk.z * 0.6 : 0, 0.12, k)).add(P);
    if (!this.cp) { this.cp = C.position.clone(); this.cl = C.position.clone().add(C.getWorldDirection(new V3()).multiplyScalar(2.6)); } const e = 1 - Math.exp(-dt * 2.3); this.cp.lerp(at, e); this.cl.lerp(look, e); C.position.copy(this.cp); C.up.set(0, 1, 0); C.lookAt(this.cl); C.near = 0.08; const f = tall ? 62 : 46; C.fov += (f - C.fov) * e; if (C.view?.enabled) C.clearViewOffset(); C.updateProjectionMatrix(); this.m.hide = false;
  }
}
