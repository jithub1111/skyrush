// AI rivals: each bot drives its own physics car along the track's sample line.
// Steering: pure pursuit on a point ahead of the car. Speed: looks ahead for the tightest bend and brakes
// to the speed its banking and grip allow. In the air it levels the car like a player would.
import { flight } from './air.js'; import { unseat } from './bike.js';
import * as THREE from 'three';
import { Car, WET } from './physics.js';
import { racingLine, planSpeeds } from './raceline.js';
import { buildCarMesh, syncCarMesh, modelReady, loadCarModel, loadLite, liteReady } from './cars.js';

const NONE = [];
const _l = new THREE.Vector3(), _t = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _d = new THREE.Vector3();
const NAMES = ['Vex', 'Juno', 'Rook', 'Nova', 'Sable'];
// everyone drives a little differently. react: seconds asleep at the lights, push: how late they brake, defend: how readily they cover
// the inside, slip: how often they run wide, nitro: how full the tank must be before they use it
const WAYS = { Vex: { react: 0.14, push: 1.03, defend: 0.3, slip: 0.6, nitro: 0.35 }, Juno: { react: 0.22, push: 1, defend: 0.3, slip: 0.2, nitro: 0.6 }, Rook: { react: 0.3, push: 0.985, defend: 1, slip: 0.35, nitro: 0.6 }, Nova: { react: 0.07, push: 1.04, defend: 0.15, slip: 1, nitro: 0.45 }, Sable: { react: 0.38, push: 1.01, defend: 0.5, slip: 0.15, nitro: 0.3 } };
const CALM = { push: 1, nitro: 0.6 }; // the autopilot
const PAINT = ['#ffc400', '#0094e0', '#0fa958', '#e6247e', '#f2f2f0'];

export function nameTag(name, color) { // a driver's name, floating over the car; the same size on screen near and far
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.font = '700 34px "Chakra Petch", sans-serif'; const w = Math.min(236, g.measureText(name).width + 34); g.fillStyle = 'rgba(6,10,20,.62)'; g.beginPath(); g.roundRect?.(128 - w / 2, 8, w, 46, 12); g.fill(); g.fillStyle = color; g.fillRect(128 - w / 2 + 10, 50, w - 20, 4); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 128, 30, 210);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true, sizeAttenuation: false, fog: false, toneMapped: false })); s.scale.set(0.16, 0.04, 1); s.renderOrder = 20; s.visible = false; return s;
}

// the catch-up. near: metres behind the player before the strong pull starts (drivers who aim to be further back wait longer), close: how much faster than the player they may come
// (m/s) while it pulls, tank: how much sooner the boost of a rival fills (tanks a second),
// from, over, most: the player gets the same when the leader is away: extra engine pull from `from` metres behind, `most` once it is `over` metres more
const BAND = { near: 10, close: 15, tank: 0.2, from: 30, over: 150, most: 0.4 };
export function pull(car, at, bots, dt) { let d = 0; for (const b of bots) if (!b.gone && !b.done) d = Math.max(d, b.progress() - at); const want = 1 + BAND.most * Math.max(0, Math.min(1, (d - BAND.from) / BAND.over)); car.pull += (want - car.pull) * Math.min(1, dt * 1.8); }

export class Bot {
  constructor(spec, i, path, world, scene, skill, paint = null) {
    this.spec = spec; this.name = NAMES[i % NAMES.length]; this.path = path; this.world = world; this.scene = scene;
    this.skill = skill; this.goal = [18, 2, -14][i % 3]; /* metres ahead of (or behind) the player it aims to run */ this.car = new Car(spec); this.idx = 0; this.lap = 1; this.done = false; this.finishT = 0;
    this.way = WAYS[this.name]; this.errT = 9 + Math.random() * 20; this.err = 0; this.guardT = 0; this.inp = { throttle: 0, brake: 0, steer: 0, handbrake: false, yaw: 0 }; this.thinkT = 0; this.stuckT = 0; this.lastGood = 0;
    this.custom = { color: PAINT[i % PAINT.length], accent: '#16171a', rims: '#c9ced6', finish: 'metallic', neon: '#ff3df0', neonOn: false, spoiler: true, tint: [0.38, 0.75, 0.3, 1, 0.55][i % 5], ...paint };
    this.mesh = buildCarMesh(spec, this.custom); scene.add(this.mesh); this.car.paint = this.custom.color;
    if (spec.model && !modelReady(spec) && !liteReady(spec)) loadLite(spec).then(() => this.mesh.userData.shared || this.remesh()).catch(() => {});
    if (spec.model && !modelReady(spec)) loadCarModel(spec).then(() => this.remesh()).catch(() => {});
  }
  async remesh() { // the detailed car is made ready off-screen first, so swapping it in mid-race does not hold up a frame
    if (Bot.wait && this.mesh.userData.shared) await Bot.wait();
    if (!this.mesh.parent) return;
    const next = buildCarMesh(this.spec, this.custom); await Bot.prepare?.(next); if (!this.mesh.parent) return;
    unseat(this.mesh); this.scene.remove(this.mesh); this.mesh = next; this.scene.add(this.mesh); this.onMesh?.(this.mesh); syncCarMesh(this.mesh, this.car);
  }
  dispose() { unseat(this.mesh); this.scene.remove(this.mesh); if (this.tag) { this.scene.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); } }
  addTag() { this.tag = nameTag(this.name, this.custom.color); this.scene.add(this.tag); }
  place(idx, lat, speed = 0) {
    const S = this.path.samples, s = S[Math.max(0, Math.min(S.length - 1, idx))];
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(s.R.clone().negate(), s.U, s.T));
    this.car.reset(s.p.clone().addScaledVector(s.U, 1.1).addScaledVector(s.R, lat), q, speed);
    this.idx = idx; this.lastGood = idx; this.line = lat; this.wrongT = 0; this.nitroOn = false;
  }
  // progress along the race in metres (for positions)
  progress() { const S = this.path.samples; return (this.lap - 1) * this.path.length + S[this.idx].dist; }
  setRivals(cars) { this.rivals = cars.filter((c) => c !== this.car); }
  // on the grid: hold still with the handbrake (the foot brake would select reverse)
  hold(steps, DT) { const i = this.inp; i.throttle = i.brake = i.steer = 0; i.nitro = false; i.handbrake = true; for (let k = 0; k < steps; k++) { this.car.step(DT, i, this.world); this.car.park(); } syncCarMesh(this.mesh, this.car); }
  // keep the race close: whoever has dropped back gets faster, the more the further back. In a race (levels.reach) nobody in front is ever slowed down:
  // a gentle pull towards the place this rival aims for, and a strong one for every metre behind the player. Only the police, canyon duels and
  // the games with their own levels still ease off in front (min below 1)
  catchUp(player, dt = 1 / 60) {
    const at = this.progress(), gap = player + this.goal - at, L = this.levels || {}; let far = L.reach ? Math.max(0, player - at - Math.max(BAND.near, -0.8 * this.goal)) : 0; if (far > 0 && this.foe) far *= Math.max(0, Math.min(1, 1 - ((this.car.speed || 0) - (this.foe.speed || 0) - Math.min(BAND.close, 5 + far * 0.12)) / 8)); /* closing in fast enough already: arrive beside the player instead of shooting past */ this.behind = gap; this.playerAt = player;
    const a = Math.max(L.min ?? 0.86, Math.min(L.max ?? 1.5, 1 + Math.min(L.reach ? 0.5 : 9, gap / (gap > 0 ? 130 : 500)) + far / (L.reach || 1))); this.car.assist += (a - this.car.assist) * Math.min(1, dt * (a < this.car.assist && L.reach ? 4 : 1.8));
    if (far > 0 && !this.done) this.car.nitro = Math.min(1, this.car.nitro + dt * BAND.tank * Math.min(1, far / 60)); // and its boost fills up sooner
  }
  plan() { const L = racingLine(this.path), S = this.path.samples; this.lat = L.map((x, i) => x * (S[i].walls ? 0.74 : 0.45)); /* margin: aiming ahead already cuts the corner a little */ const p = planSpeeds(this.path, this.spec, 0.86 * this.skill * (1 - WET * (this.world?.wet || 0)), this.lat); this.vmax = p.max; this.need = p.need; this.crest = p.crest; }
  think() {
    const S = this.path.samples, car = this.car, n = S.length; if (!this.vmax) this.plan();
    let best = this.idx, bd = 1e9;
    for (let k = -30; k < 60; k++) {
      let i = this.idx + k; if (this.path.closed) i = (i + n) % n; else if (i < 0 || i >= n) continue;
      const d = S[i].p.distanceToSquared(car.pos); if (d < bd) { bd = d; best = i; }
    }
    this.lost = Math.sqrt(bd) > 22 && !(car.contacts === 0 && car.land); // off the track (missed a jump onto the streets, etc.)
    if (Math.sqrt(bd) < 25 || (car.contacts === 0 && car.land)) {
      if (this.path.closed && best < n * 0.2 && this.idx > n * 0.8) this.lap++;
      if (this.path.closed && best > n * 0.8 && this.idx < n * 0.2) this.lap--;
      this.idx = best; if (car.contacts > 0) this.lastGood = best;
    }
    const wrap = (k) => (this.path.closed ? (this.idx + k) % n : Math.min(n - 1, this.idx + k)), at = (k) => S[wrap(k)];
    const v = car.vel.length(), here = S[this.idx];
    car.up(_u); car.fw(_f); _l.crossVectors(_u, _f);
    this.wrong = car.contacts > 0 && (_f.dot(here.T) < -0.2 || _u.dot(here.pipe ? _u : here.U) < 0.1);
    const inp = this.inp; inp.handbrake = false; inp.yaw = 0; this.stay = false;
    if (car.contacts === 0) { // level out in the air
      inp.brake = Math.max(0, Math.min(1, _f.y * 3)); inp.throttle = Math.max(0, Math.min(1, -_f.y * 3)); inp.steer = Math.max(-1, Math.min(1, _l.y * 3));
      inp.nitro = false; return;
    }
    // brake just early enough for every bend ahead
    let allow = 999; const W = this.way || CALM, grip = Math.sqrt(0.6 + 0.4 * car.assist) * (this.hunt ? 1 : W.push), dec = Math.max(2.5, 8.5 + 9 * here.T.y), look = Math.min(300, Math.max(40, v * v / (1.7 * dec))); let jump = false;
    for (let k = 0; k < look; k += 3) { if (at(k).brk || at(k + 1).brk || at(k + 2).brk) { jump = k < 90; const m = this.vmax[wrap(Math.max(0, k - 1))]; if (m < 900) allow = Math.min(allow, Math.sqrt(m * m + 2 * dec * k)); break; } const w = wrap(k), m = Math.min(this.vmax[w] * grip, this.crest[w] * 1.12); /* help lets a car corner faster, but not cross a brow faster: it would fly off */ if (m < 900) allow = Math.min(allow, Math.sqrt(m * m + 2 * dec * Math.max(0, k - v * 0.08))); }
    if ((this.levels?.min ?? 0.86) < 1 && this.behind < -12 && !(this.need[this.idx] > v * 0.8)) allow = Math.min(allow, 85) * Math.max(0.62, 1 + (this.behind + 12) / 220); // well in front: lift a little and let the player back into it
    // pick a lane: start from the car's own line, and pull out to pass anyone slower in front
    const half = this.path.W / 2 - 2.3, me = _t.subVectors(car.pos, here.p).dot(here.R); const half0 = this.path.W / 2 - 2.3; let want = Math.max(-half0, Math.min(half0, this.lat[wrap(Math.round(12 + v * 0.35))] + (this.lane || 0) * 0.5)), block = false; const onLine = want;
    if (this.rivals && !here.pipe) for (let q = 0, A = this.rivals, L = this.traffic?.on ? this.traffic.list : NONE, n = A.length; q < n + L.length; q++) { const o = q < n ? A[q] : L[q - n]; _d.subVectors(o.pos, car.pos); const z = _d.dot(here.T), x = _d.dot(here.R), y = Math.abs(_d.dot(here.U)); if (y > 3) continue;
      const closing = v - o.vel.dot(here.T);
      if (z > 1 && z < 8 + Math.max(0, closing) * 1.6 && Math.abs(x) < 2.5) { const ox = me + x, side = ox > 0.6 ? -1 : ox < -0.6 ? 1 : (me >= ox ? 1 : -1); want = Math.max(-half, Math.min(half, ox + side * 3.1)); if (z < 6.5 && closing > 0 && Math.abs(x) < 1.6) block = true; }
      else if (Math.abs(z) <= 5 && Math.abs(x) < 3.2) want = Math.max(-half, Math.min(half, me - Math.sign(x || 1) * 1.2)); } // side by side: leave room
    if (this.way && !this.hunt && !jump && !here.pipe && v > 20) { // character: covering the inside from the driver behind, and the odd small mistake
      const o = this.foe; this.guardT -= 1 / 30; if (o && this.guardT < -4 && allow > v + 6) { _d.subVectors(o.pos, car.pos); const z = _d.dot(here.T), x = _d.dot(here.R); if (z < -4 && z > -17 && Math.abs(x) > 0.7 && o.speed > v + 0.5) { this.guardT = this.angry > 0 || Math.random() < W.defend ? 1.3 : 0; /* a rival who was just wrecked covers every time */ this.guard = Math.sign(x) * Math.min(1.7, Math.abs(x)); } }
      if (this.guardT > 0) want = Math.max(-half, Math.min(half, me + this.guard));
      this.errT -= 1 / 30; if (this.errT < 0) { this.errT = (12 + Math.random() * 22) / W.slip; if (this.vmax[wrap(Math.round(v * 1.2))] < 900) { this.err = 0.8; this.errS = this.lat[wrap(Math.round(v))] > 0 ? -1 : 1; } } if (this.err > 0) { this.err -= 1 / 30; allow *= 1.05; want = Math.max(-half, Math.min(half, want + this.errS * 1.8)); }
    }
    if (this.hunt) { // police: get level with the driver being chased, lean on them, then slow down in front
      const o = this.hunt; _d.subVectors(o.pos, car.pos); const z = _d.dot(here.T), x = _d.dot(here.R); if (Math.abs(z) < 45) want = Math.max(-half, Math.min(half, me + x * (Math.abs(z) < 5 ? 1.5 : 1))); if (z > 0 && z < 6 && Math.abs(x) < 1.4) want = Math.max(-half, Math.min(half, want + (me > 0 ? -2.4 : 2.4))); if (z < -4 && z > -40) allow = Math.min(allow, Math.max(6, o.speed * 0.82));
      if (o.speed < 9 && z > -40 && z < 150) { allow = Math.min(allow, z > 7 ? Math.sqrt(o.speed * o.speed + 12 * (z - 7)) : 0); this.stay = z < 12 && v < 6; } } // the driver has stopped: pull up beside them and stay there
    if (jump || at(20).pipe || at(40).pipe) want *= 0.4;
    this.line = (this.line ?? me) + Math.max(this.hunt ? -0.32 : -0.2, Math.min(this.hunt ? 0.32 : 0.2, want - (this.line ?? me)));
    const Ld = Math.max(10, v * 0.5), tg = at(Math.round(Ld));
    _t.copy(tg.p).addScaledVector(tg.R, tg.pipe ? 0 : this.line).sub(car.pos);
    const alpha = Math.atan2(_t.dot(_l), _t.dot(_f)), delta = Math.atan(2 * this.spec.wheelbase * Math.sin(alpha) / Ld);
    const lock = Math.max(0.012, car.lockNow || 0.3), over = v - allow;
    inp.steer = Math.max(-1, Math.min(1, delta / lock));
    inp.throttle = over > 0.5 ? 0 : over > -1.5 ? 0.45 : block ? 0.6 : 1; inp.brake = over > 1.5 ? Math.min(1, 0.35 + over * 0.12) : 0;
    if (this.stay && v < 2) { inp.throttle = 0; inp.brake = 0; inp.handbrake = true; }
    const short = !this.stay && this.need[this.idx] > v + 1; if (short) inp.throttle = 1; // must be faster for the jump ahead
    // boost on clear road; more freely when behind
    inp.nitro = short && car.nitro > 0.03 || over < -9 && Math.abs(alpha) < 0.12 && !block && car.nitro > (this.nitroOn ? 0.03 : this.behind > 15 ? 0.2 : W.nitro) && (this.behind ?? 1) > (this.levels?.hold ?? -25); this.nitroOn = inp.nitro;
  }
  step(dt, steps, DT) {
    if (this.gone) { this.mesh.visible = false; return; } // knocked out of the race
    if (this.stall) { const i = this.inp; i.throttle = 0; i.steer = 0.6; i.brake = 0; i.nitro = false; i.handbrake = true; for (let k = 0; k < steps; k++) this.car.step(DT, i, this.world); syncCarMesh(this.mesh, this.car); return; }
    if (!this.parked) this.mesh.visible = true; if (this.wait > 0) { this.wait -= dt; this.hold(steps, DT); return; } // still reacting to the lights
    if (this.done) { this.inp.throttle = 0; this.inp.brake = 1; }
    this.thinkT -= dt; if (this.thinkT <= 0 && !this.done) { this.think(); this.thinkT = 1 / 30; }
    const S = this.path.samples, s = S[this.idx];
    if (this.done && (this.parked || this.car.pos.y < s.p.y - 15)) { this.parked = true; this.mesh.visible = false; return; } // finished and rolled off the end
    flight(this.car, this.path, this.idx, dt); for (let i = 0; i < steps; i++) this.car.step(DT, this.inp, this.world);
    // recover from a fall, getting stuck or leaving the track
    this.stuckT = this.car.speed < 1.5 && !this.done && !this.stay ? this.stuckT + dt : 0;
    this.wrongT = this.wrong && !this.done ? (this.wrongT || 0) + dt : 0;
    this.lostT = this.lost && !this.done && !(this.car.contacts === 0 && this.car.land) ? (this.lostT || 0) + dt : 0;
    if ((this.car.pos.y < s.p.y - 15 && !(this.car.contacts === 0 && this.car.land && this.car.vel.y > -70)) || this.stuckT > 1.8 || this.wrongT > 1.4 || this.lostT > 1.5 || !isFinite(this.car.pos.x)) {
      this.lostT = 0;
      // failing at the same spot again (a jump it was too slow for): back up further and come in faster
      this.retry = Math.abs(this.lastGood - (this.failAt ?? -999)) < 80 ? Math.min(3, (this.retry || 0) + 1) : 0; this.failAt = this.lastGood;
      let at = Math.max(2, this.lastGood - 10 - 50 * this.retry - (this.path.track.float ? 130 : 0)), v = 18 + 12 * this.retry; // giant jumps need a longer run-up
      if (this.retry >= 3) { // still can't make it: put it down on the far side of the jump, like a respawn
        let k = this.lastGood + 1; while (k < S.length - 1 && !S[k].brk && k < this.lastGood + 250) k++;
        if (S[k]?.brk) { at = Math.min(S.length - 2, k + 6); v = 30; this.retry = 0; this.failAt = -999; }
      }
      this.place(at, 0, v); this.stuckT = 0; this.resets = (this.resets || 0) + 1;
    }
    syncCarMesh(this.mesh, this.car);
  }
}

export { collideCars } from './collide.js';
