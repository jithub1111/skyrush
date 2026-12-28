// Getting into the car and out of it again. In: round to the door, a hand on the handle, the door swings, the right foot goes in over the sill, the body ducks under
// the roof and down onto the seat, the left leg follows, the door is pulled shut. Out: a look over the shoulder, the door is pushed open, left foot on the
// road, head and shoulders first and up, the right leg after it, a step back and the door falls shut.
// One set of poses serves both ways: seat(rl, hp, ll) says how far the right leg, the hips and the left leg are in. Hands and feet are led by inverse
// kinematics to where this car really has its handle, sill, pedals and wheel. All places are in metres of the car: x to its left, z forward, 0 on the ground.
import * as THREE from 'three'; import { cutDoor } from './doors.js';
const V3 = THREE.Vector3, sat = (t) => Math.max(0, Math.min(1, t)), ease = (t) => { t = sat(t); return t * t * (3 - 2 * t); }, near = (a, b) => a - Math.PI * 2 * Math.round((a - b) / (Math.PI * 2)), mix = (a, b, k) => a + (b - a) * k, _a = new V3(), _b = new V3(), _c = new V3(), _h = new V3(), _o = new V3();

class Seat {
  begin(walk, mesh, spec, done, sound) {
    const H = walk.house; mesh.userData.ground = H.ground ?? H.pos.y - mesh.position.y; const D = (this.d = cutDoor(mesh, spec.id)); this.ok = !!D; if (!D) return false; this.F = H.frame || new THREE.Matrix4().setPosition(H.pos); this.I = this.F.clone().invert();
    Object.assign(this, { walk, mesh, spec, done, sound, t: 0, frame: this.frame, eyes: true }); this.m = walk.man; this.hy = D.s[1]; this.S = new V3(0.36, this.hy, D.s[0]); this.back = D.s[2]; this.floor = D.y0 - 0.04;
    this.W0 = [D.sill + 0.50, D.h[0] - 0.10]; this.W1 = [D.sill + 0.66, D.h[0] - 0.34]; // at the handle; clear of the open door
    this.A = new V3(D.sill + 0.17, 0.94, Math.min(this.S.z + 0.34, D.z1 - 0.30)); this.fA = -0.5; this.fS = 0.3; this.duckIn = D.top > 8 ? 0.38 : D.top > 1.4 ? 0.5 : 0.85; // where one stands in the opening, how the body is turned there and on the seat, how deep it has to duck
    this.gr = new V3(this.A.x - 0.11, 0.105, this.A.z + 0.05); this.gl = new V3(this.A.x + 0.09, 0.105, this.A.z - 0.05); // the feet on the road
    walk.vx = walk.vz = 0; this.m.ik = {}; this.m.lean = 0; walk.box.classList.remove('on'); walk.near = 'busy'; return true;
  }
  to(k) { this.k = k; this.t = 0; }
  hand(n, p, w) { const g = (this.m.ik[n] ||= { p: new V3(), w: 0, pole: null }); g.p.copy(p); g.w = w; g.pole = null; return g; }
  world(x, y, z, o = new V3()) { return o.set(x, y, z).applyMatrix4(this.F); }
  local(b, o) { return this.m.at(b, o).applyMatrix4(this.I); }
  foot(k, p, px, py, pz) { const g = (this.m.ik[k] ||= { p: new V3(), w: 0, pole: null }); g.p.copy(p).applyMatrix4(this.F); g.w = 1; (g.pole ||= new V3()).set(px, py, pz).transformDirection(this.F); }
  hips(h, face) { // stands the body so that its hips are at h, whatever the recording does with them
    const w = this.walk, r = this.m.root, o = r.worldToLocal(this.m.at('Pelvis', _o)), s = Math.sin(face), c = Math.cos(face); w.face = face; w.x = h.x - (o.x * c + o.z * s); w.z = h.z - (o.z * c - o.x * s); w.lift = h.y - o.y; w.settle = 0;
  }
  over(a, b, u, o, high) { u = sat(u); o.copy(a).lerp(b, ease(u)); o.y += Math.sin(u * Math.PI) * high; return o; }
  seat(rl, hp, ll) {
    const M = this.m, S = this.S, D = this.d, A = this.A, r = ease(rl), e = ease(hp), l = ease(ll), sill = Math.max(0.10, D.y0 - 0.02), H = this.stand || 0.94; M.play(hp > 0.32 ? 'sit' : 'idle', 0.55, 3); M.v = 0;
    _h.set(mix(A.x - 0.08 * r, S.x, e), mix(H - 0.05 * r, this.hy + 0.10, ease(hp * 1.12 - 0.04)), mix(A.z, S.z, ease(hp * 1.08))); if (this.from) _h.lerp(this.from, 1 - ease(rl * 1.6)); this.hips(_h, mix(this.fA, mix(this.fS, 0, l), e));
    M.lean = 0.16 * r * (1 - e) + this.duckIn * Math.pow(Math.sin(sat(hp) * Math.PI), 0.8) * (1 - 0.25 * e) + this.back * ease((hp - 0.42) / 0.5) * mix(0.85, 1, l); { const p = this.local('Head', _c), under = ease((D.sill + 0.12 - p.x) / 0.2) * sat(hp * 4), k = sat((p.y + 0.17 - D.top) / 0.3) * under; this.low = (this.low || 0) + (k * 0.9 - (this.low || 0) * 0.12) * 0.35; M.lean += this.low * (hp > 0.6 ? -1 : 1) * ease(Math.abs(hp - 0.6) / 0.12); } // the head stays below the edge of the roof on its way
    const in1 = _a.set(D.sill - 0.30, this.floor + 0.12, S.z + 0.60), p = this.over(this.gr, in1, rl, _b, sill + 0.16); p.lerp(_a.set(S.x - 0.13, this.floor + 0.12, S.z + 0.86), ease((hp - 0.25) / 0.75)); this.foot('footR', p, Math.sin(this.walk.face) - 0.1, 0.15 + e, Math.cos(this.walk.face));
    this.over(this.gl, _a.set(S.x + 0.12, this.floor + 0.12, S.z + 0.80), ll, _b, sill + 0.10); this.foot('footL', _b, 0.55 * e * (1 - l) + Math.sin(this.walk.face), 0.15 + e, Math.cos(this.walk.face));
  }
  wheel(n, s, k) { const S = this.S; this.hand(n, this.world(S.x + s * 0.165, this.hy + 0.40, S.z + 0.46, _a), k); }
  rest(k) { const h = this.d.grip(_a); h.y += this.d.up ? 0 : 0.17; const d = this.m.at('L_UpperArm', _b).distanceTo(h); this.held = (this.held ?? 1) + ((this.d.up ? 0 : k * (1 - ease((d - 0.60) / 0.22))) - (this.held ?? 1)) * 0.16; this.hand('handL', h, this.held); } // the left hand lies on the open door as long as the arm is long enough
  duck(dt) { const h = this.local('Head', _c).y + 0.205 - this.d.top; if (h > 0.004 && this.back > -1.0) this.back -= Math.min(0.05, Math.min(0.02, h) * dt * 60); if (h > 0.05 && this.hy > this.d.s[1] - 0.06) this.hy -= dt * 0.12; } // tall drivers lie further back, so that the head stays under this roof
  inside() { this.seat(1, 1, 1); this.wheel('handR', -1, 1); }
  look(x, y, z) { this.m.look = x === undefined ? null : (this.eye ||= new V3()).set(x, y, z).applyMatrix4(this.F); }
  leave() { const w = this.walk; w.house.group.add(this.m.root); this.m.root.visible = false; this.m.ik = {}; this.m.lean = 0; this.look(); this.d.undo(); }
  camera(C, dt, k, going) { // stands behind the door side and closes in
    const D = this.d, tall = innerHeight > innerWidth, far = tall ? 1.55 : 1, w = this.walk, at = _a.set(D.sill + mix(1.05, 1.75, k) * far, mix(1.42, 1.22, k), mix(-3.3, -1.65, k) * far).applyMatrix4(this.F), look = _b.set(mix(going ? w.x * 0.6 + 0.4 : 1.0, 0.5, k), mix(0.90, 0.72, k), mix(going ? w.z * 0.6 : 0, 0.12, k)).applyMatrix4(this.F);
    if (!this.cp) { this.cp = C.position.clone(); this.cl = C.position.clone().add(C.getWorldDirection(new V3()).multiplyScalar(2.6)); } const e = 1 - Math.exp(-dt * (this.quick ? 3.4 : 2.3)); this.cp.lerp(at, e); this.cl.lerp(look, e); C.position.copy(this.cp); this.walk.house.clear?.(this.cl, C.position); C.up.set(0, 1, 0); C.lookAt(this.cl); C.near = 0.08; const f = tall ? 62 : 46; C.fov += (f - C.fov) * e; if (C.view?.enabled) C.clearViewOffset(); C.updateProjectionMatrix(); this.m.hide = false;
  }
}

export class Enter extends Seat {
  constructor(walk, mesh, spec, done, sound) {
    super(); if (!this.begin(walk, mesh, spec, done, sound)) return; const D = this.d, hw = spec.look.w / 2 + 0.62, hl = spec.look.l / 2 + 0.55, way = []; this.k = 'go';
    let { x, z } = walk; if (x < D.sill + 0.3) { const e = z > 0 && x > -hw + 0.4 || z > 0.6 ? 1 : -1; if (x < hw - 0.3 && Math.abs(z) < hl) way.push([x < 0 ? -hw : hw, e * hl]); way.push([hw, e * hl]); } if (z > 0.4 || way.length && way.at(-1)[1] > 0) way.push([D.sill + 0.95, 0.3]); way.push(this.W0); this.way = way;
  }
  frame(dt) {
    const w = this.walk, M = this.m, D = this.d; this.t += dt; const t = this.t; w.settle = 0; w.lift = 0;
    if (this.k === 'go') { // walk round the car to the handle
      const g = this.way[0], dx = g[0] - w.x, dz = g[1] - w.z, d = Math.hypot(dx, dz), v = this.way.length === 1 ? Math.min(1.7, 0.45 + d * 2.4) : this.quick ? 2.4 : 1.75; if (d < (this.way.length > 1 ? 0.35 : 0.06) || t > 14) { this.way.shift(); if (!this.way.length) { M.go(0, dt); return this.to('reach'); } return; }
      const f = Math.atan2(dx, dz), turn = d < 0.6 && this.way.length === 1 ? -Math.PI / 2 + 0.30 : f; w.face += (near(turn, w.face) - w.face) * (1 - Math.exp(-dt * 7)); w.x += dx / d * Math.min(d, v * dt); w.z += dz / d * Math.min(d, v * dt); M.v = v; M.go(v, dt);
      if (this.way.length === 1 && d < 0.7) this.hand('handL', D.handle(_a), 0.75 * ease((0.7 - d) / 0.7)); // the arm goes out while still walking
    } else if (this.k === 'reach') { // the left hand closes round the handle
      M.go(0, dt); w.face += (near(-Math.PI / 2 + 0.30, w.face) - w.face) * (1 - Math.exp(-dt * 9)); const h = D.handle(_a); this.hand('handL', h, mix(0.75, 1, ease(t / 0.22))); M.lean = 0.16 * ease(t / 0.3) * (_b.copy(h).applyMatrix4(this.I).y < 0.75 ? 1.5 : 1); if (t > 0.32) { this.sound?.('latch'); this.to('open'); }
    } else if (this.k === 'open') { // a step back as the door swings past
      const T = D.up ? 1.1 : 0.85, u = ease(t / T); D.swing(u); const e = ease((t - 0.05) / T); w.x = mix(this.W0[0], this.W1[0], e); w.z = mix(this.W0[1], this.W1[1], e); M.v = 0.5 * Math.sin(Math.min(1, t / T) * Math.PI); M.go(M.v, dt); this.hand('handL', D.handle(_a), 1 - ease((t - T * (D.up ? 0.62 : 0.72)) / 0.3)); M.lean = 0.2 * (1 - e); this.look(this.S.x, this.hy + 0.3, this.S.z); if (t > T) { this.f0 = w.face; this.to('turn'); }
    } else if (this.k === 'turn') { // into the opening
      const T = 0.62, u = t / T, e = ease(u); w.x = mix(this.W1[0], this.A.x, e); w.z = mix(this.W1[1], this.A.z, e); w.face = mix(this.f0, this.fA, e); M.v = 1.0 * Math.sin(Math.min(1, u) * Math.PI) + 0.1; M.go(M.v, dt); this.held ??= 0; this.rest(ease((u - 0.4) / 0.6));
      if (u >= 1) { this.stand = this.local('Pelvis', _a).y; this.from = _a.clone(); this.local('R_Foot', this.gr); this.local('L_Foot', this.gl); this.gr.y = this.gl.y = 0.105; this.to('in'); }
    } else if (this.k === 'in') { // right foot, hips, left foot, each beginning before the other has ended
      const hp = (t - 0.38) / 0.98, ll = (t - 1.12) / 0.68; this.seat(t / 0.62, hp, ll); this.wheel('handR', -1, ease((hp - 0.22) / 0.4)); this.rest(1 - ease((hp - 0.72) / 0.25)); if (hp > 0.75) this.duck(dt); if (hp > 0.6) this.look(); if (ll >= 1) this.to('shut');
    } else if (this.k === 'shut') { const u = ease((t - 0.24) / 0.62); D.swing(1 - u); this.duck(dt); this.inside(); if (t < 0.88) this.hand('handL', D.grip(_a), ease(t / 0.26) * (1 - ease((t - 0.72) / 0.16))); else this.wheel('handL', 1, ease((t - 0.88) / 0.3)); if (u >= 1 && !this.bang) { this.bang = 1; this.sound?.('shut'); } if (t > 1.2) this.fin = true; }
  }
  finish() { const w = this.walk, r = this.m.root; w.act = null; w.stop(); this.mesh.updateMatrixWorld(true); this.mesh.attach(r); r.visible = true; this.m.hide = false; this.done(); } // from here on the driver moves with the car
  view(C, dt) { this.camera(C, dt, { go: 0, reach: 0.15, open: 0.3, turn: 0.5, in: 0.8, shut: 1 }[this.k] ?? 1, this.k === 'go'); }
}

export class Exit extends Seat { // done() when standing beside the car with the door shut; this.x, this.z, face are then in walk
  constructor(walk, mesh, spec, done, sound) { super(); if (!this.begin(walk, mesh, spec, done, sound)) return; const M = this.m; this.k = 'open'; this.fA = 0.62; this.fS = 0.55; M.play('sit', 0, 3); for (const k in M.w) M.w[k] = k === 'sit' ? 1 : 0; walk.x = this.S.x; walk.z = this.S.z + 0.46; walk.face = 0; walk.lift = 0; }
  frame(dt) {
    const w = this.walk, M = this.m, D = this.d; this.t += dt; const t = this.t; w.settle = 0; w.lift = 0;
    if (this.k === 'open') { // a look back for traffic, then the door is pushed open
      const T = D.up ? 1.0 : 0.72, u = ease((t - 0.42) / T); this.look(D.sill + 1.2, 1.2, t < 0.45 ? -2.5 : 0.4); D.swing(u); if (t > 0.38 && !this.click) { this.click = 1; this.sound?.('latch'); } this.inside(); this.duck(dt); { const g = D.grip(_c), k = ease((t - 0.1) / 0.3), h = this.world(this.S.x + 0.165, this.hy + 0.40, this.S.z + 0.46, _a); this.hand('handL', h.lerp(g, k), mix(1, this.hold(), k)); } this.held = this.m.ik.handL.w; if (t > 0.42 + T * 0.72) { this.to('out'); this.u0 = t; this.T = T; }
    } else if (this.k === 'out') { D.swing(ease((t + this.u0 - 0.42) / this.T)); const ll = 1 - t / 0.66, hp = 1 - (t - 0.42) / 1.0, rl = 1 - (t - 1.10) / 0.62; this.seat(rl, hp, ll); this.wheel('handR', -1, ease((hp - 0.42) / 0.3)); this.rest(1); this.look(D.sill + 1.6, 1.3, 1.5); if (rl <= 0) { this.look(); this.fromF = w.face; this.p0 = [w.x, w.z]; this.to('clear'); }
    } else if (this.k === 'clear') { // back round the edge of the door
      const T = 0.85, u = Math.min(1, t / T), e = ease(u), k = 1 - ease(t / 0.22); if (k > 0) for (const f of ['footL', 'footR']) if (M.ik[f]) M.ik[f].w = k; w.x = mix(this.p0[0], this.W1[0], ease(u * 1.6)); w.z = mix(this.p0[1], this.W1[1], e); w.face = mix(this.fromF, near(-Math.PI / 2 + 0.35, this.fromF), ease(u * 1.1)); M.lean *= Math.exp(-dt * 8); M.v = Math.sin(u * Math.PI) * 1.15; M.go(M.v, dt); this.rest(1 - ease(u * 2.2)); if (u > 0.55) this.hand('handL', D.handle(_a), ease((u - 0.55) / 0.45)); if (u >= 1) this.to('shut');
    } else if (this.k === 'shut') { const T = D.up ? 0.8 : 0.52, u = t / T, e = ease(u); D.swing(1 - (D.up ? e : sat(u) ** 1.6)); w.x = mix(this.W1[0], this.W0[0] + 0.08, e); w.z = mix(this.W1[1], this.W0[1] - 0.05, e); M.v = 0.5 * Math.sin(sat(u) * Math.PI); M.go(M.v, dt); this.hand('handL', D.handle(_a), 1 - ease((t - T) / 0.25)); M.lean = 0.14 * Math.sin(sat(t / (T + 0.25)) * Math.PI); if (u >= 1 && !this.bang) { this.bang = 1; this.sound?.('shut'); } if (t > T + 0.26) this.fin = true; }
  }
  hold() { const d = this.m.at('L_UpperArm', _b).distanceTo(this.d.grip(_o)); return 1 - ease((d - 0.62) / 0.2); }
  finish() { const w = this.walk; w.act = null; this.m.ik = {}; this.m.lean = 0; this.look(); this.d.undo(); this.done(); }
  view(C, dt) { this.camera(C, dt, { open: 0.9, out: 0.6, clear: 0.2, shut: 0.1 }[this.k] ?? 0, false); }
}
