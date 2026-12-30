// What stands behind buildings and hills. Round the camera lies a ring of narrow sectors; each knows, for growing distances, up to which slope the view is
// blocked by the houses and hills in it. A thing is hidden when all sectors it spans are blocked higher than its top reaches.
// The walls count as thinner (MOVE) and the roofs as lower (DROP) than they are. So the answer holds as long as the camera stays that close to the place it
// was worked out for, and nothing that can be seen is ever taken away.
const BINS = 720, SL = 36, STEP = 25, MOVE = 7, DROP = 2.5, A = Math.PI * 2 / BINS, CELL = 200;
const RX = new Float32Array(BINS + 1), RZ = new Float32Array(BINS + 1); for (let i = 0; i <= BINS; i++) { RX[i] = Math.sin(i * A - Math.PI); RZ[i] = Math.cos(i * A - Math.PI); }
const INNER = [1, 0.76, 0.7, 0.84, 0.62, 0.6, 1, 0.7, 0.65, 0.41, 0.35, 0.7, 0.56]; // the share of its plan that a tower of each shape (skyline.js) fills for certain, over its whole height

export class Horizon {
  constructor(far = 900) { this.far = far; this.tab = new Float32Array(BINS * SL); this.cells = new Map(); this.more = []; this.hills = null; this.x = this.y = this.z = 1e9; this.lx = this.lz = 0; this.on = false; this.skip = false; }
  // the houses of the city: { x0, x1, z0, z1, h, shp }
  set(list) {
    this.cells = new Map(); this.x = 1e9; for (const b of list) { if (b.st > 8 || b.h < 8) continue; const k = INNER[b.shp || 0], w = (b.x1 - b.x0) / 2 * k - MOVE, l = (b.z1 - b.z0) / 2 * k - MOVE; if (w < 1.5 || l < 1.5) continue; const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2, id = Math.floor(x / CELL) * 10007 + Math.floor(z / CELL); let a = this.cells.get(id); if (!a) this.cells.set(id, a = []); a.push([x, z, w, l, (b.shp === 6 ? b.h - (b.h - (b.y0 || 0)) * 0.17 : b.h) - DROP, 1, 0]); }
  }
  // houses that come and go, turned by an angle: more is a list of what box() makes
  box(x, z, w, l, top, a) { return w / 2 - MOVE < 1.5 || l / 2 - MOVE < 1.5 ? null : [x, z, w / 2 - MOVE, l / 2 - MOVE, top - DROP, Math.cos(a), Math.sin(a)]; }
  // has the camera left the place the answers hold for?
  left(p) { return this.on && (Math.abs(p.y - this.y) > DROP * 0.98 || (p.x - this.x) ** 2 + (p.z - this.z) ** 2 > MOVE * MOVE * 0.97); }
  look(p) { // worked out for a place a little ahead, in the direction the camera moves
    const T = this.tab; let dx = p.x - this.lx, dz = p.z - this.lz; const d = Math.hypot(dx, dz), k = d > 0.01 && d < 40 ? MOVE * 0.85 / Math.max(d, MOVE) : 0; this.lx = p.x; this.lz = p.z; this.x = p.x + dx * k; this.y = p.y; this.z = p.z + dz * k; T.fill(-1e9); this.on = !this.skip; if (!this.on) return;
    const n = Math.ceil(this.far / CELL), ci = Math.floor(this.x / CELL), cj = Math.floor(this.z / CELL); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const a = this.cells.get((ci + i) * 10007 + cj + j); if (a) for (const b of a) this.block(b); } for (const b of this.more) this.block(b);
    this.hills?.(this); for (let i = 0; i < BINS * SL; i += SL) for (let s = 1; s < SL; s++) if (T[i + s - 1] > T[i + s]) T[i + s] = T[i + s - 1];
  }
  block(b) {
    const dx = b[0] - this.x, dz = b[1] - this.z, D = Math.hypot(dx, dz); if (D > this.far) return; const C = b[5], S = b[6], w = b[2], l = b[3], u = dx * C - dz * S, v = dx * S + dz * C, up = b[4] - this.y; if (Math.abs(u) < w + 0.5 && Math.abs(v) < l + 0.5) return; // u, v: the middle of the house along its own sides
    const a0 = Math.atan2(dx, dz); let lo = 9, hi = -9; for (let q = 0; q < 4; q++) { const x = q & 1 ? w : -w, z = q & 2 ? l : -l; let a = Math.atan2(dx + x * C + z * S, dz - x * S + z * C) - a0; if (a > Math.PI) a -= Math.PI * 2; else if (a < -Math.PI) a += Math.PI * 2; if (a < lo) lo = a; if (a > hi) hi = a; }
    const i0 = Math.ceil((a0 + lo + Math.PI) / A), i1 = Math.floor((a0 + hi + Math.PI) / A); let last = -1; for (let i = i0; i <= i1; i++) { const e = ((i % BINS) + BINS) % BINS, rx = RX[e] * C - RZ[e] * S, rz = RX[e] * S + RZ[e] * C; // where the ray at the edge of a sector meets the wall
      const p = rx ? (u - Math.sign(rx) * w) / rx : -1e9, q = rz ? (v - Math.sign(rz) * l) / rz : -1e9, t = Math.max(p, q); if (last > 0 && t > 0) this.put((e + BINS - 1) % BINS, Math.max(last, t), up); last = t; }
  }
  put(bin, near, up) { const s = Math.ceil(near / STEP); if (s >= SL) return; const o = bin * SL + s, k = up / near; if (k > this.tab[o]) this.tab[o] = k; }
  // is a thing within r metres of x, z, reaching up to `top`, behind something?
  hides(x, top, z, r) {
    if (!this.on) return false; const dx = x - this.x, dz = z - this.z, D = Math.sqrt(dx * dx + dz * dz), n = D - r; if (n < STEP) return false; const s = Math.min(SL - 1, Math.floor(n / STEP)), up = top - this.y, k = up / (up > 0 ? n : D + r), a = Math.atan2(dx, dz) + Math.PI, w = Math.asin(r / D), T = this.tab;
    for (let i = Math.floor((a - w) / A), e = Math.floor((a + w) / A); i <= e; i++) if (T[((i + BINS) % BINS) * SL + s] < k) return false; return true;
  }
}
export { BINS, A as SECTOR, STEP as RING, SL as RINGS };
