// The steering wheel behind the arrow buttons. The arrows are on or off, so this decides how fast the wheels turn while one is held
// and how fast they come back when it is let go. Nothing here looks at the road: the car only turns when the player turns it.
const TAP = 0.16, BUILD = 1.7;
export const BARS = [0.17, 1.8]; // tap and build on a motorcycle: the hands are quick, it is the bike that takes its time to lie over (ride in lean.js)
export class Wheel {
  constructor() { this.s = 0; }
  // want: -1, 0 or 1; v: speed in m/s; slide: the car is drifting
  turn(want, v, slide, dt, tap = TAP, build = BUILD) {
    const s = this.s, back = want === 0 || Math.sign(want) !== Math.sign(s) && Math.abs(s) > 0.02, soft = slide ? 0 : Math.min(1, v / 60);
    // a small part of the turn comes at once, so a tap nudges the car; holding on adds the rest, more slowly at speed
    const rate = back ? (slide ? 7 : 11) : Math.abs(s) < (slide ? 0.45 : tap) ? 9 : (slide ? 3.4 : build * (1.5 - 0.75 * soft));
    this.s += Math.max(-rate * dt, Math.min(rate * dt, want - s)); return this.s;
  }
  set(s) { return (this.s = s); }
}
// How sharply the road under the car bends (left is positive, in radians per second at this speed). It never steers: the tyres use it for
// grip in a bend, and a drift uses it to know when the corner is over.
export function readRoad(car, path, idx, _v) {
  const S = path.samples, n = S.length, v = car.speed || 0, at = (k) => S[path.closed ? (idx + k + n) % n : Math.min(n - 1, idx + k)]; car.road = 0; car.roadK = 0;
  const m = Math.round(10 + v * 0.34), a = at(Math.round(2 + v * 0.06)), b = at(m); if (car.contacts < 3 || v < 9 || a.pipe || b.pipe || a.T.y > 0.6) return;
  for (let k = 0; k < m; k += 2) if (at(k).brk || at(k + 1).brk) return;
  if ((car.dd ? _v.copy(car.vel).normalize() : car.fw(_v)).dot(at(0).T) < 0.7) return; // a sliding car points away from where it goes
  const d = Math.max(4, b.dist - a.dist);
  car.road = -_v.copy(b.T).sub(a.T).dot(a.R) / d * v; car.roadK = 0.7;
}
