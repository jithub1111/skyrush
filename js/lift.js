// A ride in the lift: to the button, the doors part, in, turn round, the doors close, dark, and out again on another floor.
// One generator tells the whole story, a step a frame. The places are given as seen from the doorway: x to the right of someone who faces it, z out into the room.
import * as THREE from 'three';
const V3 = THREE.Vector3, PI = Math.PI, near = (a, b) => a - PI * 2 * Math.round((a - b) / (PI * 2)), ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, _a = new V3(), _b = new V3(), IN = -0.92, OUT = 2.6;
export class Ride {
  // ready: a promise for the other floor; swap(): changes floors; fade(on); sound(name); missed(): it could not load
  constructor(walk, { ready, swap, fade, sound, missed }) {
    Object.assign(this, { walk, house: walk.house, swap, fade, sound, missed, eyes: true, t: 0, dt: 0, there: false, ok: null, k: 'ride' }); ready.then(() => (this.ok = true), () => (this.ok = false)); walk.vx = walk.vz = 0; walk.seat = null; walk.near = 'busy'; walk.box.classList.remove('on'); if (walk.man) walk.man.ik = {};
    this.house.riding = true; this.fy = walk.yaw; this.it = this.story(); this.frame = (dt) => { this.dt = dt; this.t += dt; if (this.it.next().done) this.fin = true; };
  }
  at(x, z) { return this.house.byLift(x, z); } // a place at the lift in the coordinates of the house
  get out() { return this.house.stop.yaw; } // looking out of the lift
  * wait(s) { const t = this.t; do { this.stand(); yield; } while (this.t - t < s); }
  stand(yaw = null) { const w = this.walk; if (yaw != null) w.face += (near(yaw, w.face) - w.face) * (1 - Math.exp(-this.dt * 7)); w.man?.go(0, this.dt); }
  * go(x, z, v = 1.45) { // walks straight there
    const w = this.walk, g = this.at(x, z), t = this.t; for (;;) { const dx = g.x - w.x, dz = g.z - w.z, d = Math.hypot(dx, dz); if (d < 0.05 || this.t - t > 5) break; const s = Math.min(v, 0.3 + d * 3), f = Math.atan2(dx, dz); w.face += (near(f, w.face) - w.face) * (1 - Math.exp(-this.dt * 9)); const q = Math.min(1, s * this.dt / d); w.x += dx * q; w.z += dz * q; if (w.man) { w.man.v += (s - w.man.v) * (1 - Math.exp(-this.dt * 9)); w.man.go(s, this.dt); } yield; }
  }
  * turn(yaw) { const w = this.walk, t = this.t; while (Math.abs(near(yaw, w.face) - w.face) > 0.06 && this.t - t < 1.6) { const d = near(yaw, w.face) - w.face; w.face += Math.sign(d) * Math.min(Math.abs(d), this.dt * 4.2); w.man?.go(0.45, this.dt); yield; } }
  * doors(open, till = open ? 0.8 : 0.02) { const H = this.house; this.sound(open ? 'slide' : 'close'); H.lift = open; while (open ? H.liftK < till : H.liftK > till) { this.stand(); yield; } }
  * press() { // the right hand to the button beside the door
    const M = this.walk.man; if (!M) return; const p = this.at(1.02, 0.17), g = (M.ik.handR = { p: new V3(p.x, this.house.y0 + 1.19, p.z).add(this.house.pos), w: 0 }); const t = this.t; let rung = 0; for (;;) { const u = (this.t - t) / 0.95; g.w = ease(u / 0.42) * (1 - ease((u - 0.55) / 0.45)); M.lean = 0.05 * g.w; if (u > 0.45 && !rung) { rung = 1; this.sound('ding'); } this.stand(this.out + PI - 0.25); if (u >= 1) break; yield; } M.ik = {}; M.lean = 0;
  }
  * story() {
    yield* this.go(0.52, 0.74); yield* this.turn(this.out + PI - 0.25); yield* this.press(); if (!this.walk.man) this.sound('ding'); yield* this.doors(1, 0.72);
    yield* this.go(0.02, 0.42); yield* this.go(0, IN, 1.2); yield* this.turn(this.out); yield* this.wait(0.35); yield* this.doors(0); yield* this.wait(0.1);
    this.fade(true); yield* this.wait(0.42); while (this.ok === null) { this.stand(); yield; } if (this.ok) { this.swap(); const g = this.at(0, IN), w = this.walk; w.x = g.x; w.z = g.z; w.y = this.house.y0; w.face = this.out; this.sound('hum'); }
    this.there = true; this.fy = this.out; yield* this.wait(0.75); this.fade(false); yield* this.wait(0.35); this.sound('ding'); yield* this.doors(1, 0.55); yield* this.go(0, OUT); this.house.lift = 0; this.sound('close');
  }
  finish() { const w = this.walk; w.act = null; w.near = '-'; w.yaw = w.lookY = this.out; w.pitch = w.lookP = -0.06; w.face = this.out; if (w.man) { w.man.ik = {}; w.man.lean = 0; } w.dist = this.d ?? 2.5; this.house.riding = false; if (!this.ok) this.missed(); }
  view(C, dt) { // from the room while going in, over the shoulder while coming out; or through their own eyes
    const w = this.walk, M = w.man, P = this.house.pos, y = this.house.y0, tall = innerHeight > innerWidth; C.up.set(0, 1, 0); C.near = 0.08; if (C.view?.enabled) C.clearViewOffset(); C.fov = tall ? 72 : Math.max(52, Math.min(72, 72 - (C.aspect - 1.3) * 12));
    if (!w.third || !M) { if (M) M.hide = true; this.fy += (near(w.face, this.fy) - this.fy) * (1 - Math.exp(-dt * 6)); C.position.set(w.x, y + 1.66, w.z).add(P); C.lookAt(_a.set(Math.sin(this.fy), -0.04, Math.cos(this.fy)).add(C.position)); C.updateProjectionMatrix(); return; }
    M.hide = false; const o = this.out, fx = Math.sin(o), fz = Math.cos(o);
    if (!this.there) { // stands still in front of the doors
      const g = this.at(tall ? -0.75 : -1.15, tall ? 4.0 : 3.5), l = this.at(0.05, -0.2); if (!this.cp) { this.cp = C.position.clone(); this.cl = C.position.clone().add(C.getWorldDirection(new V3()).multiplyScalar(3)); } const e = 1 - Math.exp(-dt * 2.6); this.cp.lerp(_a.set(g.x, y + 1.55, g.z).add(P), e); this.cl.lerp(_b.set(l.x, y + 1.18, l.z).add(P), e); C.position.copy(this.cp); C.lookAt(this.cl);
    } else { // in the cabin behind the person, then after them
      const s = this.at(0, 0), z = (w.x - s.x) * fx + (w.z - s.z) * fz, side = tall ? 0.12 : 0.38, max = tall ? 3.0 : 2.55, d = Math.min(max, Math.max(0.62, z + 1.58)); this.d = d; _b.set(fx * Math.cos(-0.06), Math.sin(-0.06), fz * Math.cos(-0.06)); C.position.set(w.x - fz * side, y + 1.42 + 0.22 * ease(1.4 - z * 0.6), w.z + fx * side).addScaledVector(_b, -d).add(P); C.lookAt(_a.copy(C.position).add(_b));
    }
    C.updateProjectionMatrix();
  }
}
