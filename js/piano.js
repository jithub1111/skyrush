// The grand piano upstairs: sit down and play. The piece is Erik Satie's Gymnopédie No. 1 (1888, long in the public domain), the notes are made here,
// and both hands are led to the keys that sound.
import * as THREE from 'three';
const V3 = THREE.Vector3, BEAT = 0.80;
// left hand: a low note on one, the chord on two; right hand: the tune. [beat, notes, how long, how loud]
const LEFT = [], RIGHT = []; for (let b = 0; b < 16; b++) { const G = b % 2 === 0; LEFT.push([b * 3, [G ? 43 : 38], 3, 0.30], [b * 3 + 1, G ? [59, 62, 66] : [57, 61, 66], 2.2, 0.15]); }
for (const [bar, notes] of [[4, [0, 78, 81]], [5, [79, 78, 73]], [6, [71, 73, 74]], [7, [69]], [8, [66]], [12, [0, 78, 81]], [13, [79, 78, 73]], [14, [71, 73, 74]], [15, [69]]]) notes.forEach((n, i) => n && RIGHT.push([bar * 3 + i, [n], notes.length === 1 ? (bar === 8 ? 9 : 3) : 1.25, 0.34]));
const LEN = 48, WHITE = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6], key = (n) => ((Math.floor(n / 12) - 1) * 7 + WHITE[n % 12] - 5 - 7 * 0) * 1.36 / 52 - 0.68 + 0.013; // where key n lies on the keyboard, from the middle
export class Piano {
  constructor(walk, sound) { Object.assign(this, { walk, sound, on: false, t: 0, i: 0, notes: [...LEFT.map((e) => [...e, 'L']), ...RIGHT.map((e) => [...e, 'R'])].sort((a, b) => a[0] - b[0]) }); this.h = { L: { x: -0.35, d: 0 }, R: { x: 0.25, d: 0 } }; }
  start(at) { this.at = at; this.on = true; this.t = -1.1; this.i = 0; this.k = 0; this.sound()?.hush(1); }
  stop() { if (!this.on) return; this.on = false; this.sound()?.hush(0); const M = this.walk.man; if (M) M.ik.handL = M.ik.handR = null; }
  here(s) { const m = this.walk.house.here.marks.piano; return m && s && Math.hypot(s[0] - m[0], s[2] - m[1]) < 0.4; } // is this the piano stool?
  update(dt) {
    const w = this.walk, M = w.man; if (!this.on) return; if (!M || !w.seat || w.act?.k !== 'sit') return this.stop(); this.t += dt; this.k = Math.min(1, this.k + dt * 1.6); const b = this.t / BEAT, N = this.notes;
    while (this.i < N.length && N[this.i][0] <= b) { const [, ns, len, vol, h] = N[this.i++]; ns.forEach((n, j) => this.sound()?.piano(n, len * BEAT, vol, j * 0.012)); this.h[h].d = 1; } if (b >= LEN) { this.t -= LEN * BEAT; this.i = 0; }
    const yaw = this.at[2], s = Math.sin(yaw), c = Math.cos(yaw), P = w.house.pos;
    for (const [h, ik] of [['L', 'handL'], ['R', 'handR']]) { // each hand moves on to the next notes and presses them
      const H = this.h[h], next = N.slice(this.i).find((e) => e[4] === h) || N.find((e) => e[4] === h), x = next[1].reduce((q, n) => q + key(n), 0) / next[1].length; H.x += (x - H.x) * (1 - Math.exp(-dt * 6)); H.d *= Math.exp(-dt * 5); const near = Math.max(0, 1 - Math.abs(next[0] - b) * 2.2), up = 0.035 * near;
      // the keyboard lies 52 cm in front of the stool; x runs to the player's right
      const f = 0.40, g = (M.ik[ik] ||= { p: new V3(), w: 0, pole: null }), hx = H.x + (h === 'L' ? -0.02 : 0.02); g.p.set(this.at[0] + s * f - c * hx, w.y + 0.855 + up - 0.018 * H.d, this.at[1] + c * f + s * hx).add(P); g.w = this.k * this.k * (3 - 2 * this.k);
    }
  }
}
