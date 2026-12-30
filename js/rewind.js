// Rewind: the last stretch of the race is kept in short steps, so a mistake can be wound back and driven again.
const RATE = 1 / 20, KEEP = 12 * 20;
const CAR = ['boost', 'nitro', 'bonus', 'hb', 'spun', 'spinLeft', 'spinD', 'spinT', 'gear', 'rpm', 'drift', 'steer', 'airTime', 'dd', 'driftT', 'push', 'kick', 'charge', 'aim', 'load', 'contacts', 'speed', 'vf', 'assist', 'draft', 'harm', 'loose', 'tail'], BOT = ['idx', 'lap', 'done', 'finishT', 'lastGood', 'line', 'stuckT', 'behind', 'out', 'stall', 'parked', 'retry', 'failAt', 'gone'];
const snapCar = (c) => ({ p: c.pos.toArray(), q: c.q.toArray(), v: c.vel.toArray(), w: c.w.toArray(), l: c.wheels.map((w) => w.len), s: c.lastSample, k: CAR.map((k) => c[k]), b: c.bk && !c.thrown ? { ...c.bk } : null });
function putCar(c, s) { c.pos.fromArray(s.p); c.q.fromArray(s.q); c.vel.fromArray(s.v); c.w.fromArray(s.w); c.p0.copy(c.pos); c.q0.copy(c.q); c.prevVel.copy(c.vel); c.wheels.forEach((w, i) => (w.len = s.l[i])); c.lastSample = s.s; CAR.forEach((k, i) => (c[k] = s.k[i])); c.hit = c.knock = c.thrown = null; if (c.bk && s.b) Object.assign(c.bk, s.b); c.justLanded = 0; c.shock = 0; c.shiftT = 0; c.land = null; c.flyT = 0; c.settle = 0; c.tricks.length = 0; c.turned.set(0, 0, 0); }
// one moment of a race: every car and the counters; also what is kept when the player leaves the app, see place.js
export const snap = (w) => ({ me: snapCar(w.car), bots: w.bots.map((b) => ({ c: snapCar(b.car), k: BOT.map((k) => b[k]) })), race: { t: w.race.t, lap: w.race.lap, next: w.race.next, lastCp: w.race.lastCp, lapStart: w.race.lapStart, rec: w.race.rec.length, splits: w.race.splits.length, lapTimes: w.race.lapTimes.length }, extra: w.extra() });
export function put(w, s) {
  putCar(w.car, s.me); w.bots.forEach((b, i) => { const o = s.bots[i]; if (!o) return; putCar(b.car, o.c); BOT.forEach((k, j) => (b[k] = o.k[j])); b.lostT = b.wrongT = 0; b.lost = b.wrong = false; }); const r = w.race; r.t = s.race.t; r.lap = s.race.lap; r.next = s.race.next; r.lastCp = s.race.lastCp; r.lapStart = s.race.lapStart; r.rec.length = Math.min(r.rec.length, s.race.rec); r.splits.length = Math.min(r.splits.length, s.race.splits); r.lapTimes.length = Math.min(r.lapTimes.length, s.race.lapTimes); r.prevAlong = null; r.offT = r.flipT = r.stuckT = 0; w.restore(s.extra);
}
export class Rewind {
  constructor() { this.buf = []; this.t = 0; this.on = false; }
  clear() { this.buf = []; this.t = 0; this.on = false; }
  get seconds() { return this.buf.length * RATE; }
  record(dt, w) { // w: { car, bots, race, extra } where extra() copies whatever the event needs
    this.t += dt; if (this.t < RATE) return; this.t %= RATE;
    this.buf.push(snap(w));
    if (this.buf.length > KEEP) w.done?.(this.buf.shift().extra);
  }
  // goes back by dt seconds of race time; false when there is nothing left
  back(dt, w) {
    this.t += dt; let s = null; while (this.t >= RATE && this.buf.length > 1) { if (s) w.done?.(s.extra); s = this.buf.pop(); this.t -= RATE; } if (!s) return this.buf.length > 1;
    put(w, s); w.done?.(s.extra);
    return this.buf.length > 1;
  }
}
