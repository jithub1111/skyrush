// Takedowns: one hard hit, a run of smaller ones, or a shove into a barrier or over the edge puts a rival out for a few seconds.
// Everything a rewind has to bring back lives on the rival itself (out, stall) or in race.s.
import * as THREE from 'three';
const V3 = THREE.Vector3, _f = new V3(), _d = new V3(), _u = new V3();
const ONE = 9.5, SUM = 15, WALL = 5, TOUCH = 1.5; // closing speeds in m/s: one hit, hits added up, against a wall; seconds a shove counts for
export const OUT = 3.2;

export class Takedowns {
  constructor(on) { this.on = on; this.bots = []; } // on(rival, how)
  start(bots, me, back = null) { this.bots = bots; this.me = me; this.back = back; for (const b of bots) { b.hurt = b.touchT = 0; b.out = 0; b.stall = false; } }
  hit(a, b, v, n) { // called for every contact between two cars; n points from a to b
    const me = this.me; if (a !== me && b !== me) return; const o = a === me ? b : a, r = this.bots.find((x) => x.car === o); if (!r || r.out || r.gone || r.done) return;
    if (me.speed < 22 || _d.subVectors(o.pos, me.pos).dot(me.fw(_f)) < -1.7) return; // they ran into the back of us
    r.touchT = TOUCH; r.hurt += v; (r.push ||= new V3()).copy(n).multiplyScalar(a === me ? 1 : -1);
    if (v > ONE || r.hurt > SUM) this.wreck(r, v > ONE ? 'One clean hit' : 'Beaten down');
  }
  step(dt, S) {
    for (const r of this.bots) {
      if (r.out > 0) { if ((r.out -= dt) <= 0) { r.out = 0; r.stall = false; r.hurt = r.touchT = 0; r.angry = 25; if (!r.gone) this.back ? this.back(r) : r.place(Math.max(2, r.lastGood - 4), 0, 26); } continue; }
      r.hurt = Math.max(0, r.hurt - dt * 1.5); if (r.angry > 0) r.angry -= dt; if (!(r.touchT > 0) || r.gone || r.done) continue;
      const c = r.car, off = c.contacts === 0 && !c.land && c.pos.y < S[r.idx].p.y - 2.5; if (!off) r.touchT -= dt;
      if (off) this.wreck(r, 'Over the edge'); else if (c.hit && c.hit.v > WALL) this.wreck(r, 'Into the wall');
    }
  }
  wreck(r, how) { // spin, roll and hop, away from the car that did it
    const c = r.car, p = r.push || _d.set(0, 0, 0), s = Math.random() < 0.5 ? -1 : 1; r.out = OUT; r.stall = true; c.boost = 0; c.up(_u); c.fw(_f);
    if (how !== 'Over the edge') { const side = Math.sign(_d.crossVectors(_u, _f).dot(p)) || s; c.vel.addScaledVector(p, 3.5).addScaledVector(_u, 4.6).multiplyScalar(0.9); c.w.addScaledVector(_u, s * (3.5 + Math.random() * 3)).addScaledVector(_f, -side * (3 + Math.random() * 2.5)); }
    c.hit = { p: c.pos.clone().addScaledVector(p, -0.9), n: p.clone().addScaledVector(_u, 0.6).normalize(), v: 18, scrape: 40 }; this.on?.(r, how);
  }
}
