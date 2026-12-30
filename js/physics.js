// Rigid-body car with ray-cast suspension. Grip comes only from the suspension (normal) force,
// so banked corners grip harder, loops hold only when centripetal force keeps the tyres loaded,
// and a slow car really does fall off the top of a loop.
import * as THREE from 'three';
import { hurt, graze, nod, hardness, MASHED } from './crumple.js';
import { raycastTrack, trackContacts } from './track.js';
import { depth, corners } from './skyline.js';
import { VOICES } from './engines.js'; import { airControl } from './air.js'; import { lean, ride, RIDE, Fall } from './lean.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion;
const G = 9.81;

export class World {
  constructor() { this.path = null; this.land = null; /* the hills, see land.js */ this.bgrid = new Map(); this.wet = 0; /* 0 dry, 1 standing water */ this.ground = null; /* (x, y, z) => 0 to 3 where there is no race track, see GROUND */ }
  setBuildings(list) {
    this.bgrid = new Map();
    for (const b of list) {
      for (let x = Math.floor(b.x0 / 50); x <= Math.floor(b.x1 / 50); x++)
        for (let z = Math.floor(b.z0 / 50); z <= Math.floor(b.z1 / 50); z++) {
          const k = x * 10007 + z; let a = this.bgrid.get(k); if (!a) this.bgrid.set(k, a = []); a.push(b);
        }
    }
  }
  near(p) { return this.bgrid.get(Math.floor(p.x / 50) * 10007 + Math.floor(p.z / 50)) || []; }
  raycast(A, dir, maxT, out) {
    let best = maxT, found = false;
    if (this.path && raycastTrack(this.path, A, dir, best, out)) { best = out.t; found = true; }
    const hills = this.land?.at(A.x, A.z);
    if (hills) {
      const y = this.land.height(A.x, A.z, _g, A.y), d = dir.dot(_g), t = (y - A.y) * _g.y / d;
      if (d < -0.25 && t > -0.6 && t < best) { best = t; out.t = t; out.n.copy(_g); out.s = null; found = true; }
    } else if (dir.y < -0.25) {
      const t = (A.y - (this.land && A.y < 4 ? this.land.curb(A.x, A.z) : 0)) / -dir.y;
      if (t > -0.35 && t < best) { best = t; out.t = t; out.n.set(0, 1, 0); out.s = null; found = true; }
      for (const b of this.near(A)) {
        if (A.x < b.x0 || A.x > b.x1 || A.z < b.z0 || A.z > b.z1 || A.y < b.h - 0.5 || depth(b, A.x, b.h - 0.01, A.z, _n) < 0) continue;
        const tt = (A.y - b.h) / -dir.y;
        if (tt > -0.35 && tt < best) { best = tt; out.t = tt; out.n.set(0, 1, 0); out.s = null; found = true; }
      }
    }
    return found;
  }
  // upright corners of buildings that poke into a car between the points of its hull: x, z of the corner in the car's own frame, half width and length
  corners(pos, q, hw, hl, cb) {
    for (const b of this.near(pos)) { if (pos.y - 0.4 > b.h || pos.x < b.x0 - 4 || pos.x > b.x1 + 4 || pos.z < b.z0 - 4 || pos.z > b.z1 + 4) continue; for (const [x, z] of corners(b)) { const p = _c.set(x, pos.y, z).sub(pos).applyQuaternion(q); if (Math.abs(p.x) < hw && Math.abs(p.z) < hl) cb(p, Math.min(hw - Math.abs(p.x), hl - Math.abs(p.z))); } }
  }
  contacts(P, cb, C) {
    if (this.land?.at(P.x, P.z)) { const y = this.land.height(P.x, P.z, _g, P.y); if (P.y < y) cb(_g, (y - P.y) * _g.y, null); this.land.push(P, (x, y1, z) => _n.set(x, y1, z), cb); }
    else if (P.y < 0) { const y = this.land ? this.land.curb(P.x, P.z) : 0; if (P.y < y) cb(UPV, y - P.y, null); }
    for (const b of this.near(P)) {
      if (P.x < b.x0 || P.x > b.x1 || P.z < b.z0 || P.z > b.z1 || P.y > b.h) continue;
      const d = depth(b, P.x, P.y, P.z, _n), up = b.h - P.y; if (d < 0) continue;
      if (up < d) cb(UPV, up, null); else { _n.y = 0; cb(_n, d, null); }
    }
    if (this.path) trackContacts(this.path, P, cb, C);
  }
}
const UPV = new V3(0, 1, 0), _n = new V3(), _g = new V3(), _c = new V3();

const GEARS = [15, 25, 36, 48, 62, 78, 105]; // the speed at which each gear reaches the rev limiter, m/s
export const DEFAULT_TUNE = { power: 1, stiff: 1, damp: 1, height: 0, downforce: 1, steer: 1, grip: 1, arb: 1, reb: 1 };

// what is under a tyre. grip: share of dry asphalt, drag: braking by the soft ground (m/s²), rough: height of its bumps (m)
export const GROUND = [{ name: 'asphalt', grip: 1, drag: 0, rough: 0 }, { name: 'gravel', grip: 0.7, drag: 0.9, rough: 0.016 }, { name: 'grass', grip: 0.62, drag: 1.3, rough: 0.012 }, { name: 'ice', grip: 0.24, drag: 0, rough: 0 }];
export const WET = 0.07; // grip lost on a soaked road
// The player's tyres. front, rear: the slip angle (radians) at which they grip best; past it the grip falls away slowly (Pacejka's curve, see bite). load: how much
// of its grip a tyre loses at twice its weight. spin: wheelspin (m/s) that costs `lose` of the pull
export const TYRE = { front: 0.035, rear: 0.03, load: 0.06, spin: 9, lose: 0.12, lead: 12, back: 20, hang: 0.5, lock: 2, light: 0.03, step: 0.17 };
export const bite = (x) => Math.sin(1.5 * Math.atan(1.732 * x)); // x: slip as a share of the best slip. 1 at the peak, 0.71 far beyond
// The body on its springs. h: how far the weight sits above the tyres' pull (m), bar: anti-roll bars front and rear as a share of the springs, bump and reb: damping going in and coming out
export const BODY = { h: 0.15, bar: [0.45, 0.28], bump: 0.85, reb: 1.15 };
// Engines: pulling power over the revs (1 = the limiter), by how they breathe. Scaled so that every engine does the same work over one gear
const breathe = { ev: () => 1, turbo: (r) => r * (1 - 1.2 * Math.max(0, 0.45 - r) - 0.55 * Math.max(0, r - 0.6)), na: (r) => r * (1 - 1.1 * (r - 0.72) ** 2) };
const work = Object.fromEntries(Object.entries(breathe).map(([k, f]) => { let a = 0; for (let i = 0; i < 24; i++) a += f(0.66 + 0.31 * i / 23) / 24; return [k, 1 / a]; }));
export const power = (kind, r) => breathe[kind](r) * work[kind];

// how hard a slide turns, as a share of the tyres' grip: steering in on open ground (slow, fast), hands off, steering against it; in a bend, steering in turns
// `over` times what the bend needs, between `lo` and `in1`. pull and slow cap the sideways and braking force (m/s²); scrub is the speed lost steering in
export const DRIFT = { in0: 1.1, in1: 2.4, mid: 0.5, out: 0.05, lo: 0.75, over: 1.35, pull: 36, scrub: 8, slow: 12, wait: 0.12, fade: 2.5 };
// The player's brakes on top of what the tyres alone would give, in g. Handbrake: how fast the hold fills up while a slide is tightened with it (per second:
// always, more when steering in), and what a full hold does: more angle (radians), a tighter bend, more speed lost. At 1 the car spins. lock: how hard the
// locked rear wheels brake straight ahead and in a slide (m/s²)
export const BRAKE = 1.2, HAND = { fill: 0.42, into: 0.2, angle: 0.36, tight: 0.75, slow: 11, pull: 16, lock: 6.5 };
// getting out of a slide (`bend`: so much later while the road still turns that way. There, steering against it lets the slide run wide instead): how long the arrows may be let go, or steer against it, before the car straightens, and how fast it does then (per second)
export const EXIT = { idle: 0.06, idleK: 3.6, counter: 0.1, counterK: 4.2, bend: 0.28, off: 0.4, offK: 4, straight: 0.35, straightK: 1.8 };
export class Car {
  constructor(spec, tune = DEFAULT_TUNE) {
    this.pos = new V3(); this.p0 = new V3(); this.q0 = new Q(); this.pr = new V3(); this.qr = new Q(); this.vel = new V3(); this.q = new Q(); this.w = new V3();
    this.boost = 0; this.nitro = 1; this.bonus = 0; /* the two earned bars, 0 to 2 */ this.nitroOn = false; this.gf = new V3(); this.prevVel = new V3(); this.lastSample = null; this.contacts = 0;
    this.steer = 0; this.rpm = 0; this.gear = 1; this.shiftT = 0; this.drift = 0; this.driftA = 0; this.draft = 0; this.hit = null; this.justLanded = 0; this.lastAir = 0; this.slip = 0; this.airTime = 0; this.landing = 0; this.load = G; this.shock = 0; this.pitchR = 0; this.assist = 1; this.pull = 1; /* the player's own catch-up, only the engine */
    this.manual = false; this.caster = 0; this.tail = 0; this.loose = 0; this.looseT = 0; this.nose = 0; this.gripNow = 1; this.whirl = 0; this.cut = 0; this.tick = 0; this.pro = 0; this.slick = 1; /* below 1: oil or flat tyres */ this.dd = 0; this.driftT = 0; this.offT = 0; this.push = 0; this.kick = 0; this.charge = 0; this.burst = 0; this.hb = 0; this.spun = 0; this.brk = 0; this.idleT = 0; this.road = 0; this.roadK = 0; this.airG = 1; this.flyT = 0; this.land = null; this.landT = 0; this.held = {}; this.turned = new V3(); this.turns = {}; this.tricks = []; this.tricking = false; // pro: the player's handling (rivals keep the plain tyre model their line is planned for)
    this.configure(spec, tune);
  }
  configure(spec, tune) {
    this.spec = spec; this.tune = { ...DEFAULT_TUNE, ...tune };
    const t = this.tune, m = spec.mass, V = VOICES[spec.id]; this.lungs = V?.ev ? 'ev' : V?.turbo ? 'turbo' : 'na';
    this.mass = m; this.invM = 1 / m;
    const [w, h, l] = spec.dims, [iw, ih, il] = spec.bike ? [1.2, 1.1, 2.9] : spec.dims; // a motorcycle swings round as calmly as a small car
    this.I = new V3(m / 12 * (ih * ih + il * il), m / 12 * (iw * iw + il * il), m / 12 * (iw * iw + ih * ih)).multiplyScalar(1.15);
    this.Iinv = new V3(1 / this.I.x, 1 / this.I.y, 1 / this.I.z);
    const k = (m * G / 4) / (spec.sag * spec.rest) * t.stiff, bottom = spec.look ? spec.look.yb + 0.03 : spec.anchorY - 0.12, belly = spec.anchorY - bottom - spec.wheelR;
    const rest = Math.max(spec.rest + t.height, belly + m * G / 4 / k + 0.07); // however low and soft it is set up, the parked car stays 7 cm clear of the road
    const c = 2 * 0.72 * Math.sqrt(k * m / 4) * t.damp;
    this.wheels = [];
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const front = sz > 0;
      this.wheels.push({
        local: new V3(sx * spec.track / 2, spec.anchorY, sz * spec.wheelbase / 2 + (front ? 0 : 0)),
        slide: 0, whirl: 0, ground: undefined /* a number in GROUND once the car drives; see groundAt in main.js for cars that are only shown */, front, driven: spec.drive === 'awd' || (spec.drive === 'rwd' ? !front : front),
        r: spec.wheelR, rest, k, c, x: 0, contact: false, spin: 0, len: rest, n: new V3(0, 1, 0),
      });
    }
    // the body may sink this far before the bump stops catch it, always a few centimetres clear of the road
    this.sag0 = m * G / 4 / k; this.stopX = Math.max(this.sag0 * 1.08, Math.min(rest * 0.85, rest - belly - 0.085));
    this.fxw = null; if (!spec.bike) this.bk = null;
    this.driven = this.wheels.filter((x) => x.driven).length;
    this.hull = [];
    for (const x of [-w / 2, w / 2]) for (const y of [(spec.look ? spec.look.yb + 0.03 : spec.anchorY - 0.12), (spec.look ? spec.look.roof : h * 0.55)]) for (const z of [-l / 2, -l / 6, l / 6, l / 2]) this.hull.push(new V3(x * 0.95, y, z * 0.97));
  }
  reset(p, q, speed = 0) {
    this.pos.copy(p); this.q.copy(q); this.p0.copy(p); this.q0.copy(q); this.w.set(0, 0, 0);
    this.vel.set(0, 0, 1).applyQuaternion(q).multiplyScalar(speed); this.prevVel.copy(this.vel);
    for (const w of this.wheels) { w.x = 0; w.contact = false; w.len = w.rest; w.whirl = 0; w.ground = undefined; } this.tail = this.loose = this.looseT = this.nose = this.whirl = this.cut = this.caster = 0; this.gripNow = 1;
    this.boost = 0; this.airTime = 0; this.drift = 0; this.dd = 0; this.driftT = 0; this.push = 0; this.kick = 0; this.charge = 0; this.burst = 0; this.hb = 0; this.spun = 0; this.brk = 0; this.hit = null; this.load = G; this.shock = 0; this.pitchR = 0; this.gear = 1 + Math.max(0, GEARS.findIndex((g) => speed < g * 0.9)); this.nitro = Math.max(this.nitro, 0.5);
    this.thrown = null; if (this.spec.bike) { this.bk = null; lean(this, 0); }
  }
  applyImpulseAt(J, r) { // world impulse at offset r
    this.vel.addScaledVector(J, this.invM);
    this.w.add(this.iw(_t1.crossVectors(r, J)));
  }
  iw(v) { // world-space inverse inertia * v
    _qi.copy(this.q).invert(); const b = v.clone().applyQuaternion(_qi);
    b.x *= this.Iinv.x; b.y *= this.Iinv.y; b.z *= this.Iinv.z; return b.applyQuaternion(this.q);
  }
  step(dt, inp, world) {
    this.p0.copy(this.pos); this.q0.copy(this.q); if (this.spec.bike) inp = this.saddle(dt, inp, world);
    const spec = this.spec, t = this.tune, m = this.mass, help = this.assist; // assist: rivals get a little more or less pull to keep the race close
    const up = _up.set(0, 1, 0).applyQuaternion(this.q), fw = _fw.set(0, 0, 1).applyQuaternion(this.q), left = _lf.crossVectors(up, fw);
    const air = this.contacts === 0, F = _F.set(0, -G * m * (air ? this.airG : 1), 0), T = _T.set(0, 0, 0);
    const vf = this.vel.dot(fw), speed = this.vel.length();
    // steering, softened with speed
    this.braking = inp.brake > 0.1; const pro = this.pro, bendG = pro && this.road * this.steer > 0 ? 0.25 * this.roadK * Math.min(1, Math.abs(this.road) / 0.3) : 0, proG = (pro ? (spec.bike ? 1.18 : 1.28) * (1 + bendG) : 1) * this.slick * (1 - WET * world.wet), real = pro && !spec.bike, moto = pro && !!spec.bike && !this.thrown, FT = _FT.set(0, 0, 0); this.tick++; // the tyres bite harder in a bend that the player is steering into
    const maxSt = spec.steer * t.steer * (1 + 0.35 * Math.max(0, 1 - Math.abs(vf) / 15)) / (1 + Math.abs(vf) / 34); // more lock when slow
    // never turn the wheels further than the tyres can use at this speed: that only makes the car skip and shake
    const low = 1 + 1.1 * Math.max(0, 1 - speed / 28), muNow = proG * this.gripNow * spec.grip * t.grip * (0.6 + 0.4 * help) * (1 + 1.1 * Math.max(0, 1 - speed / 28)), latMax = muNow * Math.max(this.load, G * 0.6);
    const useful = Math.atan(spec.wheelbase * latMax * (real ? TYRE.lock : moto ? RIDE.more : 2.6) / Math.max(25, vf * vf)) + 0.012;
    const lock = this.drift > 0 || inp.handbrake ? maxSt : Math.min(maxSt, useful); this.lockNow = lock;
    if (moto) this.steer = ride(this, dt, inp) * lock; // the bike turns as far as it lies over
    else this.steer += (inp.steer * lock - this.steer) * Math.min(1, dt * (pro ? 17 : 10));
    // drifting: the handbrake kicks the tail out, throttle and steering hold the slide until the car straightens
    const vlat = this.vel.dot(left), beta = this.contacts > 1 && speed > 9 ? Math.atan2(vlat, Math.max(1, Math.abs(vf))) : 0; this.driftA = beta;
    if (this.spun) inp = this.spinning(dt, inp, speed); else if (pro) inp = this.slide(dt, inp, speed, beta);
    else if (inp.handbrake && speed > 11 && Math.abs(inp.steer) > 0.25 && this.contacts > 2) this.drift = 1;
    else if (this.drift > 0 && !inp.handbrake) { if (Math.abs(beta) < 0.09 || speed < 8 || inp.throttle < 0.1) this.drift = Math.max(0, this.drift - dt * 3.2); else if (Math.abs(beta) > 0.75) this.drift = Math.max(0.35, this.drift - dt * 1.5); }
    const reverse = inp.brake > 0.1 && vf < 1.5 && inp.throttle < 0.1; let drive = this.engine(dt, inp, vf) * (inp.throttle > 0 ? help * this.pull : 1);
    if (reverse) drive = -inp.brake * spec.maxForce * 0.45 * (moto ? Math.max(0, Math.min(0.4, RIDE.crawl + vf)) : 1); // a rider walks a bike backwards
    const aero = spec.downforce * t.downforce * vf * vf / 4; this.contacts = 0; let slip = 0, load = 0; let boostHit = false, loadF = 0, gripS = 0, whirl = 0;
    for (const [wi, w] of this.wheels.entries()) {
      const A = _A.copy(w.local).applyQuaternion(this.q).add(this.pos);
      const dir = _dir.copy(up).negate(), maxT = w.rest + w.r;
      if (world.raycast(A, dir, maxT, _hit)) {
        if (_hit.s) w.ground = 0; else if ((this.tick + wi) % 6 === 0) w.ground = world.ground?.(A.x, A.y, A.z) || 0;
        const soil = GROUND[w.ground || 0]; if (soil.rough) _hit.t += soil.rough * Math.min(1, speed / 8) * (Math.sin(A.x * 2.1 + A.z * 1.3) + Math.sin(A.x * 0.7 - A.z * 2.9)) * 0.5;
        const x = maxT - _hit.t;
        const n = _hit.n, r = _r.subVectors(A, this.pos), vC = _v.crossVectors(this.w, r).add(this.vel);
        const xdot = Math.max(-6, Math.min(6, -vC.dot(n))); // from the real closing speed, so joints between road pieces do not kick the damper
        let Fs = w.k * x + w.c * xdot * (xdot > 0 ? BODY.bump : BODY.reb * t.reb); if (!spec.bike) { const o = this.wheels[wi ^ 1]; if (o.contact) Fs += w.k * BODY.bar[w.front ? 0 : 1] * t.arb * (x - o.x); } // the anti-roll bar ties both wheels of an axle together
        Fs += aero * Math.min(1, Math.max(0, x / this.sag0)); // springs preloaded by the wing: downforce presses the tyres, not the floor, into the road
        if (x > this.stopX) Fs += w.k * 14 * (x - this.stopX); // bump stop: survives big landings
        Fs = Math.max(0, Math.min(Fs, m * G * 12));
        load += Fs; if (w.front) loadF += Fs; gripS += soil.grip * Fs; w.x = x; w.contact = true; w.len = Math.max(0, _hit.t - w.r); w.n.copy(_hit.n);
        this.contacts++;
        if (_hit.s) { this.lastSample = _hit.s; if (_hit.s.boost) boostHit = true; }
        const wf = _wf.copy(fw);
        if (w.front) wf.multiplyScalar(Math.cos(this.steer)).addScaledVector(left, Math.sin(this.steer));
        wf.addScaledVector(n, -wf.dot(n)).normalize();
        const ws = _ws.crossVectors(n, wf);
        const vl = vC.dot(wf), vs = vC.dot(ws);
        const hb = inp.handbrake && !w.front;
        const mu = proG * soil.grip * (real ? Math.max(0.9, Math.min(1.04, 1 - TYRE.load * (Fs * 4 / (m * G) - 1))) * (w.front ? 1 : 1 - 0.1 * this.loose) : 1) * spec.grip * t.grip * (0.6 + 0.4 * help) * (hb ? 0.55 : 1) * (this.spun || this.thrown ? 0.3 : 1) * (this.drift > 0 && !hb ? (w.front ? 1 + 0.06 * this.drift : 1 - 0.30 * this.drift) : 1) * low; // extra bite at low speed for tight turns
        const maxF = mu * Fs;
        // lateral: cancel sideways slip (static grip) up to the friction limit
        const rt = spec.bike ? _rt.copy(r).addScaledVector(up, -r.dot(up)) : r; // a bike balances: what its tyres pull sideways never tips it over, see lean.js
        const rs = _t3.crossVectors(rt, ws), kEff = this.invM + ws.dot(_t2.crossVectors(this.iw(rs), rt));
        const stop = -vs / (kEff * dt) * 0.3; let Flat = Math.max(-maxF, Math.min(maxF, stop));
        if (real && !hb && this.drift <= 0 && !this.spun) { // grip builds up with the slip angle, peaks and then falls away. At walking pace the angle means nothing
          const k = Math.max(0, Math.min(1, (Math.abs(vl) - 5) / 7)), f = maxF * bite(Math.abs(Math.atan2(vs, Math.max(3, Math.abs(vl)))) / (w.front ? TYRE.front : TYRE.rear)); Flat += (Math.max(-f, Math.min(f, stop)) - Flat) * k; }
        let Flong = -vl * 12 - Math.sign(vl) * Math.min(1, Math.abs(vl)) * soil.drag * m / 4; // rolling resistance
        if (w.driven && !hb) { // traction control: cornering grip comes first
          const room = Math.max(maxF * (pro && w.front ? 0.08 : pro ? 0.2 : 0.35), Math.sqrt(Math.max(0, maxF * maxF - Flat * Flat)) * 0.95);
          const d = drive / this.driven, hold = Math.sqrt(Math.max(0, (maxF / low) ** 2 - Flat * Flat)), over = drive > 0 && this.shiftT <= 0 ? Math.max(0, d - hold) / Math.max(1, maxF / low) : 0; // more pull than the tyre can take: it spins, and pulls a little less
          w.whirl += (Math.min(TYRE.spin * 0.9, over * (spec.bike ? 3 : 11) * (1 - 0.9 * Math.min(1, speed / 17) * soil.grip * soil.grip)) - w.whirl) * Math.min(1, dt * 9); whirl += w.whirl / this.driven;
          Flong += Math.max(-room, Math.min(room * (real ? 1 - TYRE.lose * Math.min(1, w.whirl / TYRE.spin) : 1), d));
        } else w.whirl = 0;
        // brakes (in g, 60/40 front bias) with ABS: never use the grip the tyre needs for cornering
        const brakeIn = reverse ? 0 : inp.brake;
        if (brakeIn > 0) {
          const bf = brakeIn * spec.brake * G * m * (w.front ? 0.3 : 0.2);
          const room = Math.max(maxF * 0.3, Math.sqrt(Math.max(0, maxF * maxF - Flat * Flat)) * 0.97);
          Flong += -Math.sign(vl) * Math.min(bf, room, Math.abs(vl) * m * 3);
        }
        if (hb) Flong += -Math.sign(vl) * Math.min((pro ? HAND.lock / 2 : spec.brake * 0.3) * m, Math.abs(vl) * m * 3);
        const mag = Math.hypot(Flong, Flat);
        const sat = maxF > 0 ? Math.max(0, mag / maxF - 0.93) : 0; if (mag > maxF && mag > 0) { const s = maxF / mag; slip = Math.max(slip, 1 - s); Flong *= s; Flat *= s; }
        const vsk = Math.abs(vs); w.slide = Math.min(1, (vsk > 1.4 ? (vsk - 1.4) / 7 : 0) + (hb && Math.abs(vl) > 4 ? 0.55 : 0) + (sat > 0 && brakeIn > 0.5 && speed > 12 ? 0.16 : 0) + (w.whirl > 1.5 ? (w.whirl - 1.5) / 9 : 0));
        _f.copy(n).multiplyScalar(Fs).addScaledVector(wf, Flong).addScaledVector(ws, Flat);
        F.add(_f); FT.add(_f).addScaledVector(n, -Fs); if (spec.bike) { T.add(_t2.crossVectors(r, _t3.copy(n).multiplyScalar(Fs))); T.add(_t2.crossVectors(rt, _f.addScaledVector(n, -Fs))); } else T.add(_t2.crossVectors(r, _f));
        w.spin += (vl + w.whirl) / w.r * dt;
      } else {
        w.slide = 0; w.whirl = 0; w.contact = false; w.x = 0; w.len += (w.rest - w.len) * Math.min(1, dt * 8);
        if (w.driven) w.spin += (inp.throttle * 40) * dt;
      }
    }
    if (this.contacts && this.airTime > 0.4) { // touching down: most of the fall goes into the suspension, so the car sits down instead of bouncing away
      let n = null; for (const w of this.wheels) if (w.contact) { n = w.n; break; } const vn = this.vel.dot(n); if (up.dot(n) > 0.55) { if (vn < -3) this.vel.addScaledVector(n, -vn - Math.max(3, -vn * 0.22)); this.w.multiplyScalar(0.35); this.settle = 0.55; this.fall = -vn; } }
    if (this.settle > 0) { this.settle -= dt; if (this.contacts) { const n = this.lastSample?.U || UPV, e = _t1.crossVectors(up, n); T.addScaledVector(e.addScaledVector(up, -e.dot(up)), this.I.x * 60); for (const a of [fw, left]) T.addScaledVector(a, -this.w.dot(a) * this.I.x * 9); F.addScaledVector(n, -m * 9); } }
    this.whirl = whirl; this.caster += ((this.drift > 0 && !spec.bike ? Math.max(-0.6, Math.min(0.6, beta * 0.95 - this.steer * 0.6)) * this.drift : 0) - this.caster) * Math.min(1, dt * 8); // in a slide the front wheels swing round to where the car is going (only for the eye)
    if (load > 0) { this.gripNow += (gripS / load - this.gripNow) * Math.min(1, dt * 10); this.nose += (loadF / load - 0.5 - this.nose) * Math.min(1, dt * 14); } if (real) this.breakaway(dt, inp, speed, beta, latMax);
    this.slip = slip; this.load += (load / m - this.load) * Math.min(1, dt * 12);
    // stability: hold back body rock, and turn at the rate the steering asks for instead of snaking
    this.shock = Math.max(0, this.shock - dt); this.mashT = Math.max(0, (this.mashT || 0) - dt);
    if (this.contacts > 2) {
      T.addScaledVector(fw, -this.w.dot(fw) * this.I.z * 5).addScaledVector(left, -(this.w.dot(left) - this.pitchR) * this.I.x * 2);
      this.pitchR += (this.w.dot(left) - this.pitchR) * Math.min(1, dt * 6); // slow pitching (loops, crests) stays free
      if (this.drift <= 0 && !inp.handbrake && !this.spun && !this.thrown && vf > 6) {
        const cap = latMax / Math.max(8, vf), want = Math.max(-cap, Math.min(cap, vf * Math.tan(this.steer) / spec.wheelbase)) * (real ? 1 + Math.max(-TYRE.light, Math.min(0.18, this.nose * 0.9)) : moto ? this.bk.auth : pro ? 1 + 0.14 * inp.brake : 1), // weight on the front wheels tucks the nose in, weight off them lets it run wide
          aim = real ? Math.max(-1, Math.min(1, want / cap)) * (TYRE.rear * Math.min(1, speed / 14) * TYRE.hang + TYRE.step * this.loose) : 0, tail = (this.tail += (aim - this.tail) * Math.min(1, dt * (Math.abs(aim) > Math.abs(this.tail) ? TYRE.lead : TYRE.back))); // the angle at which the rear tyres carry the car round, and more of it when they let go
        T.addScaledVector(up, Math.max(-9 - 5 * pro, Math.min(9 + 5 * pro, (want + (beta + tail) * (this.shock > 0 ? 5 : 3) - this.w.dot(up)) * (this.shock > 0 ? 12 : pro ? 11 : 8))) * this.I.y);
      }
    } else this.pitchR = this.w.dot(left);
    if (boostHit) this.boost = 1.6;
    if (this.boost > 0) { this.boost -= dt; F.addScaledVector(fw, m * 13); }
    // boost button: the first bar empties in 2.5 s of use and refills by itself in 10 s. After it come the two bars that are earned by driving with style
    this.nitroOn = !!inp.nitro && (this.nitro > 0.02 || this.bonus > 0.02);
    if (this.nitroOn) { const use = dt / (2.5 * (spec.nitroK || 1)); if (this.nitro > 0.02) this.nitro = Math.max(0, this.nitro - use); else this.bonus = Math.max(0, this.bonus - use); F.addScaledVector(fw, m * 11); } else this.nitro = Math.min(1, this.nitro + dt * (spec.nitroK || 1) / 10);
    // aero
    F.addScaledVector(this.vel, -spec.drag * speed * (moto ? this.bk.air : 1) * (1 - 0.5 * this.draft)); // slipstream behind another car
    if (this.kick > 0) { this.kick -= dt; if (this.contacts > 2) F.addScaledVector(fw, m * (this.kickA || 7)); } // the car digs in and shoots out of a slide
    if (pro) { // strong brakes that bite at once and work in a bend as well, without taking grip from the steering
      this.brk += ((reverse ? 0 : inp.brake) - this.brk) * Math.min(1, dt * 14); if (this.brk > 0.02 && this.contacts > 2 && vf > 0.3) { const f = -m * G * BRAKE * (moto ? 1 - 0.5 * this.bk.nose : 1) * this.brk * this.slick * this.gripNow * (1 - WET * world.wet) * Math.min(1.2, this.load / G) * Math.min(1, vf / 4); _t1.copy(this.vel).addScaledVector(up, -this.vel.dot(up)).normalize(); F.addScaledVector(_t1, f); FT.addScaledVector(_t1, f * 0.8); } }
    if (this.thrown && this.contacts > 0) { if (speed > 0.3) F.addScaledVector(_t1.copy(this.vel).divideScalar(speed), -m * 6.5 * Math.min(1, speed / 2)); T.addScaledVector(up, -this.w.dot(up) * this.I.y * 1.6); } // the bike slides along on its side
    if (this.spun && this.contacts > 1) this.spinForces(up, speed, F, T);
    if (pro && this.drift > 0 && this.contacts > 2) this.slideForces(dt, inp, speed, beta, up, F, T, muNow);
    else if (this.drift > 0 && this.contacts > 2) { // steering sets the slide angle (up to about 33 degrees); the car holds it instead of spinning
      const vd = _t1.copy(this.vel).addScaledVector(up, -this.vel.dot(up)).normalize(), sideV = _t2.crossVectors(up, vd);
      const path = (_t3.subVectors(this.vel, this.prevVel).dot(sideV)) / dt / Math.max(8, speed); this.pathR = (this.pathR || 0) + (path - (this.pathR || 0)) * Math.min(1, dt * 20);
      const yr = this.w.dot(up), want = Math.max(-2.4, Math.min(2.4, this.pathR + 3.2 * (beta + inp.steer * 0.58)));
      T.addScaledVector(up, (want - yr) * this.I.y * 9 * this.drift); if (inp.throttle > 0.1) F.addScaledVector(vd, m * (9 + 7 * Math.max(0, 1 - speed / 22)) * this.drift * inp.throttle * Math.min(0.62, Math.abs(beta))); }
    if (!spec.bike && this.contacts > 1) T.add(_t1.crossVectors(up, FT).multiplyScalar(-BODY.h)); // the tyres pull below the weight of the car: it leans out of a bend, dives under the brakes and squats under power
    if (this.contacts > 0) F.addScaledVector(up, -spec.downforce * t.downforce * vf * vf);
    // air control
    if (this.contacts === 0 && this.land) { // drift gently over to the middle of the landing
      const R = this.land.R, off = _t1.subVectors(this.pos, this.land.p).dot(R) + this.vel.dot(R) * this.landT; F.addScaledVector(R, m * Math.max(-7, Math.min(7, -off * 1.4 / Math.max(0.5, this.landT * this.landT) * 1.2))); }
    if (this.contacts === 0 && pro) { airControl(this, dt, inp, T); this.airTime += dt; }
    else if (this.contacts === 0) {
      this.airTime += dt;
      const tb = _t3.set((inp.brake - inp.throttle) * 2.2 * this.I.x, // gas lifts the nose, brake drops it
        inp.yaw * 1.8 * this.I.y, -inp.steer * 2.6 * this.I.z).applyQuaternion(this.q);
      T.add(tb);
      if (Math.abs(inp.brake - inp.throttle) < 0.1 && this.airTime > 0.25) { // hands off: the car slowly follows its flight path so it lands on its wheels
        _t1.crossVectors(fw, _t2.copy(this.vel).normalize()); T.addScaledVector(left, _t1.dot(left) * this.I.x * 2.4 - this.w.dot(left) * this.I.x * 1.2); }
      if (Math.abs(inp.steer) < 0.1 && this.airTime > 0.25) T.addScaledVector(fw, left.y * this.I.z * -3.0 * Math.sign(up.y + 0.3) - this.w.dot(fw) * this.I.z * 1.4);
    } else { if (this.airTime > 0.6) this.landing = Math.min(1, this.airTime / 2); if (this.airTime > 0.45) { this.justLanded = Math.min(1, this.airTime / 1.8); this.lastAir = this.airTime; } this.airTime = 0; this.tricking = false; this.turns = {}; }
    if (this.shock > 0 && this.contacts < 3 && this.lastSample && !this.tricking) { // tipped by a wall: roll back onto the wheels instead of over
      const n = this.lastSample.U, e = _t1.crossVectors(up, n); if (up.dot(n) > -0.2) { T.addScaledVector(fw, (e.dot(fw) * 55 - this.w.dot(fw) * 11) * this.I.z); F.addScaledVector(n, -m * 7); } }
    // integrate linear
    this.prevVel.copy(this.vel);
    this.vel.addScaledVector(F, dt / m);
    this.pos.addScaledVector(this.vel, dt);
    // integrate angular in body space
    _qi.copy(this.q).invert();
    const wb = _wb.copy(this.w).applyQuaternion(_qi), tb = T.applyQuaternion(_qi);
    const Iw = _t1.set(this.I.x * wb.x, this.I.y * wb.y, this.I.z * wb.z);
    const gyro = _t2.crossVectors(wb, Iw);
    wb.x += (tb.x - gyro.x) * this.Iinv.x * dt; wb.y += (tb.y - gyro.y) * this.Iinv.y * dt; wb.z += (tb.z - gyro.z) * this.Iinv.z * dt;
    wb.multiplyScalar(1 - (this.contacts ? 0.4 : 1.2) * dt);
    this.w.copy(wb).applyQuaternion(this.q);
    const wq = _q.set(this.w.x * dt * 0.5, this.w.y * dt * 0.5, this.w.z * dt * 0.5, 0).multiply(this.q);
    this.q.x += wq.x; this.q.y += wq.y; this.q.z += wq.z; this.q.w += wq.w; this.q.normalize();
    // hull collisions (impulses; the damage is only to the looks, see crumple.js)
    const P = _P, bump = (n, depth) => {
        if (depth <= 0) return;
        // side walls push mostly through the middle of the car: it glances off instead of being spun round
        const side = Math.abs(n.dot(up)) < 0.5, r = _r2.subVectors(P, this.pos).multiplyScalar(side ? 0.3 : 1); if (side) this.shock = 0.9;
        const vP = _v2.crossVectors(this.w, r).add(this.vel);
        const vn = vP.dot(n);
        this.pos.addScaledVector(n, Math.min(depth, 0.5) * (side ? 0.3 : 0.6));
        if (speed > 3) { const sc = Math.sqrt(Math.max(0, vP.lengthSq() - vn * vn)); if (!this.hit) this.hit = { p: new V3(), n: new V3(), v: 0, scrape: 0 }; const H = this.hit; if (-vn >= H.v) { H.v = -vn; H.p.copy(P); H.n.copy(n); } H.scrape = Math.max(H.scrape, sc); if (side && sc > 6) graze(this, n, sc, dt); }
        if (vn >= 0) return; const hard = side ? hardness(-vn) : 0;
        const rn = _t1.crossVectors(r, n);
        const k = this.invM + n.dot(_t2.crossVectors(this.iw(rn), r));
        const j = -(side ? 1.03 + 0.12 * hard : 1.05) * vn / k;
        this.applyImpulseAt(_t3.copy(n).multiplyScalar(j), r);
        const vt = _v2.crossVectors(this.w, r).add(this.vel); vt.addScaledVector(n, -vt.dot(n));
        const vtl = vt.length();
        if (vtl > 1e-3) { const jt = Math.min(vtl / k * 0.5, (side ? 0.19 + 0.16 * hard : 0.35) * j); this.applyImpulseAt(vt.multiplyScalar(-jt / vtl), r); }
        if (-vn > 3.5) { if (hard && !(this.mashT > 0)) { this.mashT = 0.35; this.vel.multiplyScalar(1 - MASHED * Math.sqrt(hard)); nod(this, -this.fw(_t1).dot(n), hard); } hurt(this, P, n, -vn); } // folding metal takes speed with it
      };
    for (const h of this.hull) { P.copy(h).applyQuaternion(this.q).add(this.pos); world.contacts(P, bump, this.pos); }
    { const hw = this.hull[0].x, w2 = Math.abs(hw), l2 = Math.abs(this.hull[0].z); world.corners(this.pos, _qi.copy(this.q).invert(), w2, l2, (p, d) => { const side = w2 - Math.abs(p.x) < l2 - Math.abs(p.z); P.copy(p).applyQuaternion(this.q).add(this.pos); bump(_cn.set(side ? -Math.sign(p.x) : 0, 0, side ? 0 : -Math.sign(p.z)).applyQuaternion(this.q), d); }); }
    // g-force felt in car frame
    const acc = _t1.subVectors(this.vel, this.prevVel).divideScalar(dt); acc.y += G;
    this.gf.lerp(_t2.set(acc.dot(left) / G, acc.dot(up) / G, acc.dot(fw) / G), Math.min(1, dt * 6));
    this.speed = speed; this.vf = vf; if (spec.bike) lean(this, dt);
    this.gearbox(dt, inp, Math.abs(vf));
  }
  // A rider who has been thrown off leaves the bike to slide along on its side. Whoever wrecks a rival sees its rider fly too
  saddle(dt, inp, world) {
    const k = this.knock; this.knock = null; if (this.thrown?.film) this.thrown = null; /* left over from the replay */ if (!this.thrown) { if (this.wrecked && !this.pro) this.thrown = new Fall(this, this.vel); else if (k && this.pro && this.canFall) this.throwOff(k.v, k.n); } else if (!this.pro && !this.wrecked) this.thrown = null;
    if (!this.thrown) return inp; this.thrown.step(dt, world); this.dd = this.drift = this.spun = 0; return { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false, yaw: 0, fwd: 0 };
  }
  throwOff(v, n) { this.thrown = new Fall(this, v, n); this.falls = (this.falls || 0) + 1; const s = Math.sign(this.bk.lean) || (Math.random() < 0.5 ? 1 : -1); this.bk.side = s; this.bk.on = false; this.boost = this.kick = this.charge = 0; this.w.addScaledVector(this.up(_t1), s * (1.5 + Math.random() * 2.5)); }
  // ---------- engine and gearbox ----------
  // the pull at the driven wheels in newtons. In first the clutch slips until the car is rolling, so the engine can rev; at the limiter the spark is cut
  engine(dt, inp, vf) {
    const { spec, tune: t } = this, top = GEARS[this.gear - 1], v = Math.abs(vf), r = Math.max((v + this.whirl * 0.6) / top, this.gear === 1 ? 0.42 * inp.throttle : 0.08);
    this.shiftT = Math.max(0, this.shiftT - dt); this.cut = Math.max(0, this.cut - dt); if (this.manual && r > 1.004) this.cut = 0.045;
    if (!(inp.throttle > 0)) return this.contacts && vf > 3 && inp.brake < 0.1 && !this.drift && !this.spun ? -this.mass * (this.lungs === 'ev' ? 1.5 : 0.4 + 1.1 * Math.min(1, r)) * (1.3 - 0.13 * this.gear) : 0; // foot off: the engine holds the car back, more in a low gear
    const f = inp.throttle * Math.min(spec.maxForce * Math.min(1.25, t.power), spec.power * 1000 * t.power * power(this.lungs, Math.min(1, r)) / Math.max(v, r * top, 1));
    return this.cut > 0 ? 0 : this.shiftT > 0 ? f * 0.35 : f; // the pull dips while the clutch is open
  }
  // by hand: up (1) or down (-1). A gear that would over-rev the engine is refused
  shift(n) { const g = this.gear + n; if (g < 1 || g > 7 || this.shiftT > 0.04 || n < 0 && Math.abs(this.vf || 0) > GEARS[g - 1] * 1.02) return false; this.gear = g; this.shiftT = 0.13; if (n > 0) this.shifted = true; return true; }
  // seven ratios spaced wider towards the top. The automatic changes up at the limiter and, with the foot down, drops a gear when the engine falls out of its power
  gearbox(dt, inp, av) {
    const top = GEARS[this.gear - 1], low = this.gear > 1 ? GEARS[this.gear - 2] : 0;
    if (this.manual) { if (av < 4 && this.gear > 1 && this.shiftT <= 0) this.gear = 1; } // standing still: back into first
    else { if (this.contacts && av > top * 0.97 && this.gear < 7) { this.gear++; this.shiftT = 0.11; this.shifted = true; } else if (this.gear > 1 && av < low * (inp.throttle > 0.7 ? 0.84 : 0.72)) this.gear--; }
    const slip = this.gear === 1 && this.contacts ? 0.42 * inp.throttle : 0, target = Math.min(this.cut > 0 ? 0.96 : 1, Math.max(0.16 + (this.contacts ? slip : 0.5 * inp.throttle), (av + this.whirl * 0.6) / GEARS[this.gear - 1])); this.rpm += (target - this.rpm) * Math.min(1, dt * (this.cut > 0 ? 40 : 14));
  }
  // Too much gas in a bend, or braking deep into one, and the rear tyres go past their best slip angle: the tail steps out a little and comes back when the
  // player lifts or steers against it. Held on the gas and into the bend it grows into a drift, the same one the handbrake starts
  breakaway(dt, inp, speed, beta, latMax) {
    const s = Math.sign(this.steer), turn = this.vf * this.w.dot(_up) * s / Math.max(1, latMax), on = this.contacts > 2 && speed > 9 && !this.dd && !this.spun && s * inp.steer > 0.3 && this.shock <= 0;
    let rear = 0; for (const w of this.wheels) if (!w.front && w.contact) rear = Math.max(rear, w.whirl); const gas = Math.max(0, (rear - 2.2) / 4), deep = inp.brake > 0.4 ? Math.max(0, this.nose - 0.06) * 3 : 0;
    const want = on ? Math.min(1, Math.max(gas, deep) * Math.max(0, Math.min(1, turn * 1.5 - 0.5))) : 0; this.loose += (want - this.loose) * Math.min(1, dt * (want > this.loose ? 3 : 6));
    this.looseT = on && this.loose > 0.7 && inp.throttle > 0.7 && inp.steer * s > 0.8 && -beta * s > 0.16 ? this.looseT + dt : 0;
  }
  // ---------- the player's drift ----------
  // The handbrake locks the rear wheels: straight ahead it slows the car, with the arrows it throws the tail out. A dab of brake while on the gas in a
  // bend starts a slide too. Once it is let go, gas and steering in keep the slide going. Letting go of the arrows or steering against it catches the car,
  // and it drives straight on. To swing over to the other side, steer that way and pull the handbrake again.
  slide(dt, inp, speed, beta) {
    const s = inp.steer, tap = inp.handbrake && !this.hbWas, road = this.contacts > 2 && !this.lastSample?.pipe, want = !(this.bk?.whl > 0.12) && (this.looseT > 0.45 || inp.handbrake && !this.hbOff || (!this.spec.bike && inp.brake > 0.5 && inp.throttle > 0.5 && speed > 17));
    this.hbWas = inp.handbrake; if (!inp.handbrake) this.hbOff = false; // after a spin the handbrake has to be let go first
    if (!this.dd) {
      this.drift = Math.max(0, this.drift - dt * 5); this.driftT = 0;
      this.hb = Math.max(0, this.hb - dt * 2.5); if (!(want && road && speed > 9.5 && Math.abs(s) > 0.3)) return inp;
      this.dd = Math.sign(s); this.offT = this.idleT = this.outT = 0; this.push = 0; this.charge = 0;
    }
    this.driftT += dt; this.charge = Math.min(3, (this.charge || 0) + dt * (0.3 + 0.9 * Math.min(1, Math.abs(beta) / 0.55)) * Math.min(1, speed / 24)); // three stages, faster with more angle
    this.drift = Math.min(1, this.drift + dt * 9); const into = s * this.dd, ang = -beta * this.dd;
    if (inp.handbrake || inp.throttle > 0.1) this.offT = 0; else this.offT += dt; // a moment to move the thumb from the handbrake back to GAS
    // holding the handbrake on: the car turns in more and more and slows down, which can save a corner that comes up too fast. Held too long, it goes round
    this.hb = inp.handbrake ? this.hb + dt * (HAND.fill + HAND.into * into) * Math.max(0.35, Math.min(1.25, speed / 26)) : Math.max(0, this.hb - dt * 2.2); if (this.hb >= 1) { if (this.spec.bike) this.hb = 0.99; else { this.spin(ang); return this.spinning(dt, inp, speed); } }
    this.idleT = Math.abs(s) < 0.15 && !inp.handbrake ? this.idleT + dt : 0; const E = EXIT;
    const bend = this.road * this.dd, on = this.roadK > 0 && bend > 0.1; this.outT = into < -0.3 && !inp.handbrake && !on ? this.outT + dt : 0; this.endT = this.roadK > 0 && bend < 0.03 && !inp.handbrake ? (this.endT || 0) + dt : 0; // endT: the corner has run out. on: it has not
    let A = 0.42 + (into > 0 ? 0.3 : 0.08) * into + (inp.handbrake ? 0.1 + 0.25 * Math.max(0, 1 - speed / 26) : 0) + HAND.angle * this.hb; if (this.spec.bike) A *= 0.72; const out = Math.max(0, 1 - Math.max(0, this.outT - E.counter) * E.counterK) * Math.max(0, 1 - Math.max(0, this.idleT - E.idle - (on ? E.bend : 0)) * E.idleK) * Math.max(0, 1 - Math.max(0, this.offT - E.off) * E.offK) * Math.max(0, 1 - Math.max(0, this.endT - E.straight) * E.straightK); A *= out; if (this.spec.bike) { this.letT = inp.handbrake ? 0 : (this.letT || 0) + dt; A *= Math.max(0, 1 - this.letT * this.spec.bike.grab); } // the back brake of a bike: let go of it and the tail comes back in line
    this.aim = (this.aim ?? 0) + (Math.max(0, A) - (this.aim ?? 0)) * Math.min(1, dt * (out < 1 ? 14 : 9)); if (this.driftT < 0.05) this.aim = Math.max(0.2, ang);
    if (into < -0.6 && this.driftT > 0.3 && tap) { this.dd = -this.dd; this.driftT = Math.max(0.31, this.driftT); this.aim = 0.05; this.outT = 0; } // swing across into the next bend
    else if (this.driftT > 0.4 && (ang < 0.09 && A < 0.12 || out < 0.05 && ang < 0.2) || speed < 6.5 || !road && this.airTime > 0.15 || this.shock > 0.89 && this.hit?.v > 7) {
      const st = Math.floor(this.charge + 0.02); if (st > 0 && speed > 12 && road && inp.throttle > 0.5 && !(this.shock > 0.89)) { this.kick = [0, 0.45, 0.8, 1.2][st]; this.kickA = [0, 7, 8.5, 10][st]; this.burst = st; } this.charge = 0; this.dd = 0; this.aim = 0; } // straightened up: the charge fires
    return { ...inp, handbrake: inp.handbrake && this.driftT < 0.18, brake: this.dd && inp.throttle > 0.5 ? 0 : inp.brake, scrub: inp.brake, throttle: inp.handbrake ? 0 : this.offT < E.off ? Math.max(inp.throttle, 0.9) : inp.throttle, held: inp.handbrake, quick: out < 1 ? 9 : inp.handbrake ? 6.5 : 4.4, into };
  }
  slideForces(dt, inp, speed, beta, up, F, T, mu) {
    const m = this.mass, vd = _t1.copy(this.vel).addScaledVector(up, -this.vel.dot(up)).normalize(), side = _t2.crossVectors(up, vd), k = Math.min(1, dt * 20), into = inp.steer * this.dd;
    _t3.subVectors(this.vel, this.prevVel).divideScalar(dt); const path = _t3.dot(side) / Math.max(8, speed); this.pathR = (this.pathR || 0) + (path - (this.pathR || 0)) * k; this.accV = (this.accV || 0) + (_t3.dot(vd) - (this.accV || 0)) * k;
    const yr = this.w.dot(up); if (!this.dd) { T.addScaledVector(up, (this.pathR + 5 * beta - yr) * this.I.y * 11 * this.drift); this.push = 0; return; }
    this.hold = this.aim > 0.15 && this.driftT > 0.9 ? Math.max(0, Math.min(0.35, (this.hold || 0) + (this.aim + beta * this.dd) * dt * 3)) : 0; // keeps the angle steady against the self-centring of the front tyres
    const want = Math.max(-2.8, Math.min(2.8, this.pathR + (inp.quick || 4.4) * (beta + this.dd * (this.aim + this.hold)))); T.addScaledVector(up, Math.max(-26, Math.min(26, (want - yr) * 13)) * this.I.y);
    // the bend the slide follows: tighter when steering into it, opening out when steering away. Only the arrows shape it: the road never pulls the car round.
    // Steering in, a slide turns harder than the tyres could alone, more so at speed, and scrubs speed off until the car fits the bend. BRAKE scrubs more
    const D = DRIFT, mid = D.mid * Math.max(0, 1 - Math.max(0, this.idleT - D.wait) * D.fade), fast = Math.max(0, Math.min(1, (speed - 22) / 20)), brk = this.driftT > 0.3 ? inp.scrub || 0 : 0, full = mu * Math.max(this.load, G * 0.6), bend = this.road * this.dd * speed / full, tight = (this.roadK > 0 ? Math.max(D.lo, Math.min(D.in1, bend * D.over)) : D.in0 + (D.in1 - D.in0) * fast) + 0.2 * brk + HAND.tight * this.hb;
    const rate = this.dd * full * Math.max(0, into > 0 ? mid + (tight - mid) * into : mid + (mid - Math.min(mid, D.out)) * into) / Math.max(9, speed), gas = inp.held ? 1 : inp.throttle;
    const pull = m * Math.max(-D.pull - HAND.pull * this.hb, Math.min(D.pull + HAND.pull * this.hb, (rate * speed - F.dot(side) / m) * this.drift)); F.addScaledVector(side, pull); _FT.addScaledVector(side, pull * 0.6); // makes up the difference between what the tyres give and what this slide needs
    const goal = (speed < 24 ? 2.6 : Math.max(-1.5, 2.6 - (speed - 24) * 0.25)) - (0.9 + D.scrub * Math.max(0, Math.min(1, (speed - 27) / 15))) * Math.max(0, into) - 13 * brk - (inp.held ? HAND.lock * 0.75 : 0) - HAND.slow * this.hb + (this.nitroOn ? 8 : 0) - G * 0.5 * vd.y; this.push = Math.max(-D.slow - 8 * this.hb, Math.min(17, this.push + (goal * gas - this.accV) * dt * 10)); F.addScaledVector(vd, m * this.push);
  }
  // ---------- spun out ----------
  // once all the way round, so the nose ends up where the car is going, at a fraction of the speed
  spin(ang) { this.spun = 1; this.spinT = 0; this.spinD = this.dd; this.spinLeft = 2 * Math.PI - Math.max(0, ang); this.dd = this.drift = this.aim = this.hb = this.charge = this.push = this.hold = 0; this.hbOff = true; this.spins = (this.spins || 0) + 1; }
  earn(pts) { this.bonus = Math.min(2, this.bonus + pts / 3000); } // points into boost: about 3,000 for a whole bar
  spinning(dt, inp, speed) {
    this.spinT += dt; this.driftT = 0; this.spinLeft -= this.w.dot(_t1.set(0, 1, 0).applyQuaternion(this.q)) * this.spinD * dt; if (this.spinLeft < 0.1 || this.spinT > 3.2 || this.contacts < 1 && this.airTime > 0.4 || this.shock > 0.89 && this.hit?.v > 7) this.spun = 0;
    this.hbWas = inp.handbrake; return { ...inp, throttle: 0, brake: 0, handbrake: false, steer: 0, nitro: false };
  }
  spinForces(up, speed, F, T) {
    const m = this.mass, want = this.spinD * Math.min(5.6, 0.7 + this.spinLeft * 3); T.addScaledVector(up, Math.max(-24, Math.min(24, (want - this.w.dot(up)) * 12)) * this.I.y);
    if (speed > 6) F.addScaledVector(_t1.copy(this.vel).addScaledVector(up, -this.vel.dot(up)).normalize(), -m * 7.5);
  }
  // for drawing: the pose part way between the last two physics steps, so motion is even whatever the frame rate
  showAt(a) { this.pr.copy(this.pos); this.qr.copy(this.q); this.pos.lerpVectors(this.p0, this.pr, a); this.q.slerpQuaternions(this.q0, this.qr, a); }
  showDone() { this.pos.copy(this.pr); this.q.copy(this.qr); }
  park() { if (this.contacts > 1) { this.fw(_t1); this.vel.addScaledVector(_t1, -this.vel.dot(_t1)); } } // hold still on a slope
  up(out = new V3()) { return out.set(0, 1, 0).applyQuaternion(this.q); }
  fw(out = new V3()) { return out.set(0, 0, 1).applyQuaternion(this.q); }
}
const _up = new V3(), _fw = new V3(), _lf = new V3(), _F = new V3(), _T = new V3(), _A = new V3(), _dir = new V3(), _r = new V3(), _v = new V3(), _wf = new V3(), _ws = new V3(), _f = new V3();
const _FT = new V3(), _cn = new V3(), _rt = new V3(), _t1 = new V3(), _t2 = new V3(), _t3 = new V3(), _wb = new V3(), _P = new V3(), _r2 = new V3(), _v2 = new V3(), _q = new Q(), _qi = new Q();
const _hit = { t: 0, n: new V3(), s: null };
