// Driving skills: drifts, air, near misses, slipstream, passes and clean landings build a chain. Each new skill raises the
// multiplier; keep going and it is banked when you settle down, hit something hard and it is lost.
import * as THREE from 'three';
const _u = new THREE.Vector3(), _f = new THREE.Vector3(), _v = new THREE.Vector3();
const HOLD = 3.2, MAX = 6;

export class Skills {
  constructor({ car, on }) { this.car = car; this.on = on; this.reset(); } // on(kind, name, points): kind = add | bank | lost
  reset() { this.s = { total: 0, chain: 0, mult: 1, t: 0, best: 0, last: '', count: {} , drift: 0, driftT: 0, driftTotal: 0, air: 0, slip: 0, fast: 0, loop: 0, clean: 0 }; }
  add(name, pts, step = 0.5) {
    const s = this.s; pts = Math.round(pts); if (this.only && !name.toLowerCase().includes(this.only)) { this.on('add', name, 0); return; } s.chain += pts; s.mult = Math.min(MAX, s.mult + (s.last === name ? step * 0.5 : step)); s.last = name; s.t = HOLD; s.count[name] = (s.count[name] || 0) + 1;
    this.car.nitro = Math.min(1, this.car.nitro + Math.min(0.25, pts / 1600)); this.on('add', name, pts);
  }
  get live() { return this.s.chain + Math.round(this.s.drift); } // what the chain is worth before the multiplier
  bank() { const s = this.s, got = Math.round(s.chain * s.mult); if (got > 0) { s.total += got; s.best = Math.max(s.best, got); this.on('bank', '', got); } s.chain = 0; s.mult = 1; s.last = ''; s.t = 0; return got; }
  lose() { const s = this.s; if (s.chain > 60 || s.drift > 60) this.on('lost', '', Math.round(s.chain * s.mult)); s.chain = 0; s.mult = 1; s.drift = 0; s.last = ''; s.t = 0; }
  step(dt, { rivals = [], near = [], piece = null } = {}) {
    const s = this.s, c = this.car, a = Math.abs(c.driftA);
    if (c.hit && c.hit.v > 7) { this.lose(); s.clean = 0; }
    // drift: grows with angle and speed for as long as the slide is held
    if (c.contacts > 2 && a > 0.16 && c.speed > 11) { const g = dt * c.speed * a * 6; s.drift += g; s.driftTotal += g; s.driftT = 0.45; s.t = Math.max(s.t, 1.2); c.nitro = Math.min(1, c.nitro + dt * 0.3); }
    else if (s.drift > 0 && (s.driftT -= dt) <= 0) { const d = s.drift; s.drift = 0; if (d > 40) this.add(d > 320 ? 'Insane drift' : d > 200 ? 'Huge drift' : d > 100 ? 'Great drift' : 'Drift', d, d > 200 ? 1 : 0.5); }
    // air
    while (c.tricks.length) { const k = c.tricks.shift(); s.tricks = (s.tricks || 0) + 1; this.add(k.name, 180 * k.n, 1); }
    if (c.contacts === 0) s.air = c.airTime; else if (s.air > 0) { if (s.tricks && c.contacts > 2 && c.up(_u).dot(c.wheels[0].n) > 0.9) { this.add('Stuck the landing', 120 * s.tricks, 0.5); c.nitro = Math.min(1, c.nitro + 0.3); } if (c.contacts > 0 && s.tricks) { if (c.up(_u).dot(c.wheels.find((w) => w.contact)?.n || _v.set(0, 1, 0)) < 0.5) this.lose(); s.tricks = 0; } const t = s.air; if (t > 0.9 && c.contacts > 2) { const clean = c.up(_u).dot(c.wheels[0].n) > 0.97; s.air = 0; this.add(clean ? 'Clean landing' : 'Air time', t * (clean ? 160 : 100), t > 2 ? 1 : 0.5); if (clean) c.nitro = Math.min(1, c.nitro + 0.2); } else if (c.contacts > 2) s.air = 0; }
    // slipstream behind a rival
    let d = 0; c.fw(_f); for (const o of rivals) { _v.subVectors(o.pos, c.pos); const z = _v.dot(_f), x = _v.addScaledVector(_f, -z).length(); if (z > 3 && z < 32 && x < 2.6 && c.speed > 25) d = Math.max(d, 1 - z / 40); }
    c.draft += (d - c.draft) * Math.min(1, dt * 3); if (c.draft > 0.35) { s.slip += dt; if (s.slip > 2.4) { s.slip = 0; this.add('Slipstream', 60); } } else s.slip = Math.max(0, s.slip - dt);
    // flat out for a while
    if (c.speed > 72 && c.contacts > 2) { s.fast += dt; if (s.fast > 4) { s.fast = 0; this.add('Top speed', 90); } } else s.fast = 0;
    // all the way round a loop
    if (piece === 'loop' && c.contacts > 2) { if (c.up(_u).y < -0.6) s.loop = 1; } else if (s.loop) { s.loop = 0; if (piece !== 'loop' && c.contacts > 1) this.add('Loop', 150, 1); }
    for (const n of near) this.add(n.gap < 0.45 ? 'Paint swap' : 'Near miss', 70 + n.v * 1.6 + (n.oncoming ? 80 : 0), n.oncoming ? 1 : 0.5);
    if (s.t > 0 && (s.t -= dt) <= 0 && s.drift <= 0) this.bank();
  }
}
