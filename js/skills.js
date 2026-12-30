// Driving skills: drifts, air, near misses, slipstream, passes and clean landings build a chain. Each new skill raises the
// multiplier; keep going and it is banked when you settle down, hit something hard and it is lost.
import * as THREE from 'three';
const _u = new THREE.Vector3(), _f = new THREE.Vector3(), _v = new THREE.Vector3();
const HOLD = 3.2, MAX = 6;

export class Skills {
  constructor({ car, on }) { this.car = car; this.on = on; this.reset(); } // on(kind, name, points): kind = add | bank | lost
  reset() { this.s = { total: 0, chain: 0, mult: 1, t: 0, best: 0, last: '', count: {} , drift: 0, driftT: 0, driftTotal: 0, len: 0, big: 0, close: 0, round: 0, side: 0, top: 0, longest: 0, slides: 0, air: 0, slip: 0, fast: 0, loop: 0, clean: 0, whl: 0, nose: 0 }; }
  add(name, pts, step = 0.5) {
    const s = this.s; pts = Math.round(pts); if (this.only && !name.toLowerCase().includes(this.only)) { this.on('add', name, 0); return; } s.chain += pts; s.mult = Math.min(MAX, s.mult + (s.last === name ? step * 0.5 : step)); s.last = name; s.t = HOLD; s.count[name] = (s.count[name] || 0) + 1;
    if (!/drift$/i.test(name)) this.car.earn(Math.min(900, pts)); this.on('add', name, pts); // a slide has filled the boost bars on the way
  }
  get live() { return this.s.chain + Math.round(this.s.drift); } // what the chain is worth before the multiplier
  extra(name, pts) { const s = this.s; this.car.earn(pts); s.drift += pts; s.driftTotal += pts; s.mult = Math.min(MAX, s.mult + 0.25); s.count[name] = (s.count[name] || 0) + 1; this.on('add', name, pts); }
  slideOver() { const s = this.s, d = s.drift; s.drift = s.len = s.big = s.close = s.round = s.side = 0; if (d > 40) { s.slides++; this.add(d > 1200 ? 'Insane drift' : d > 600 ? 'Huge drift' : d > 200 ? 'Great drift' : 'Drift', d, d > 600 ? 1 : 0.5); } }
  bank() { const s = this.s, got = Math.round(s.chain * s.mult); if (got > 0) { s.total += got; s.best = Math.max(s.best, got); this.on('bank', '', got); } s.chain = 0; s.mult = 1; s.last = ''; s.t = 0; return got; }
  lose() { const s = this.s; if (s.chain > 60 || s.drift > 60) this.on('lost', '', Math.round((s.chain + s.drift) * s.mult)); s.chain = 0; s.mult = 1; s.drift = s.len = s.big = s.close = s.round = s.side = 0; s.last = ''; s.t = 0; }
  step(dt, { rivals = [], near = [], piece = null, wall = 9 } = {}) {
    const s = this.s, c = this.car, a = Math.abs(c.driftA);
    if (c.hit && c.hit.v > 7 || c.spun) { this.lose(); s.clean = 0; }
    // drift: points for every metre, more for a bigger angle. Long slides, a big angle, a wall close by and swinging from side to side add to it
    if (c.contacts > 2 && a > 0.16 && c.speed > 7 && !c.spun) {
      const m = dt * c.speed, g = m * Math.min(1.15, a) * 6 * (wall < 1.6 ? 1.5 : 1); s.drift += g; s.driftTotal += g; s.driftT = 0.45; s.t = Math.max(s.t, 1.2); c.earn(g);
      const was = Math.floor(s.len / 80); s.len += m; s.top = Math.max(s.top, a); s.longest = Math.max(s.longest, s.len); const k = Math.floor(s.len / 80); if (k > was) { s.mult = Math.min(MAX, s.mult + 0.25); if (k > 1) this.extra(k > 4 ? 'Endless drift' : 'Long drift', 40 * k); }
      if (a > 0.87) { const b = s.big; s.big += dt; if (b < 0.35 && s.big >= 0.35) this.extra('Big angle', 120); } else if (a < 0.6) s.big = 0;
      if (wall < 1.1) { const b = s.close; s.close += dt; if (b < 0.18 && s.close >= 0.18) this.extra('Close call', 150); } else if (wall > 2.2) s.close = 0;
      const d = Math.sign(c.driftA); if (s.side && d !== s.side && a > 0.3) { this.extra('Switchback', 160); s.side = d; s.round = 0; } else if (!s.side && a > 0.3) s.side = d;
      s.round += (c.pathR || 0) * dt; if (Math.abs(s.round) > 2 * Math.PI) { s.round = 0; this.extra('Full circle', 200); }
    } else if (s.drift > 0 && (s.driftT -= dt) <= 0) this.slideOver();
    // air
    while (c.tricks.length) { const k = c.tricks.shift(); s.tricks = (s.tricks || 0) + 1; this.add(k.name, 180 * k.n, 1); }
    if (c.contacts === 0) s.air = c.airTime; else if (s.air > 0) { if (s.tricks && c.contacts > 2 && c.up(_u).dot(c.wheels[0].n) > 0.9) { this.add('Stuck the landing', 120 * s.tricks, 0.5); } if (c.contacts > 0 && s.tricks) { if (c.up(_u).dot(c.wheels.find((w) => w.contact)?.n || _v.set(0, 1, 0)) < 0.5) this.lose(); s.tricks = 0; } const t = s.air; if (t > 0.9 && c.contacts > 2) { const clean = c.up(_u).dot(c.wheels[0].n) > 0.97; s.air = 0; this.add(clean ? 'Clean landing' : 'Air time', t * (clean ? 160 : 100), t > 2 ? 1 : 0.5); } else if (c.contacts > 2) s.air = 0; }
    // a motorcycle on one wheel: points for every metre of a wheelie, and for a stoppie that is held
    if (c.bk && !c.thrown) { const b = c.bk, on = c.contacts > 0; if (on && b.whl > 0.3 && c.speed > 6) { s.whl = (s.whl || 0) + dt * c.speed; s.t = Math.max(s.t, 1.2); } else if (s.whl > 0 && b.whl < 0.15) { if (s.whl > 25) this.add(s.whl > 250 ? 'Endless wheelie' : s.whl > 100 ? 'Long wheelie' : 'Wheelie', Math.min(700, s.whl * 1.2), 0.5); s.whl = 0; }
      if (on && b.whl < -0.28 && c.speed > 2) s.nose = (s.nose || 0) + dt; else if (s.nose > 0 && b.whl > -0.12) { if (s.nose > 0.3) this.add('Stoppie', 90 + 160 * Math.min(1.5, s.nose), 0.5); s.nose = 0; } }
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
