// The racing line: the smoothest path through the bends, the speed each part of it allows, and the coloured guide on the road.
import * as THREE from 'three';
import { landing } from './air.js';
const V3 = THREE.Vector3, _t = new V3(), _a = new V3(), _b = new V3();

// sideways offset from the centre line for every sample (metres to the right)
export function racingLine(path) { let r; const it = lineSteps(path); while (!(r = it.next()).done); return r.value; }
export function * lineSteps(path) { // the same in small steps
  if (path.line) return path.line;
  const S = path.samples, n = S.length, C = 4, m = Math.floor(n / C), lim = path.W / 2 - 2.6, closed = path.closed, x = new Float32Array(m), free = new Float32Array(m), out = new Float32Array(n);
  const type = (i) => path.track.pieces[S[i].piece]?.type;
  for (let j = 0; j < m; j++) free[j] = S[j * C].pipe || type(j * C) === 'loop' ? 0 : lim;
  for (let i = 0; i < n; i++) if (S[i].brk && i > 0) for (let k = -14; k <= 12; k++) { const j = Math.floor(i / C) + k; if (j >= 0 && j < m) free[j] = Math.min(free[j], k > -7 ? 0 : 1.2); } // straight at jumps
  if (!closed) for (let k = 0; k < 6; k++) free[k] = 0;
  const P = (j) => { j = closed ? (j + m) % m : Math.max(0, Math.min(m - 1, j)); const s = S[j * C]; return [s.p.x + s.R.x * x[j], s.p.y + s.R.y * x[j], s.p.z + s.R.z * x[j]]; };
  for (const [k, rounds] of [[8, 70], [4, 70], [2, 60], [1, 30]]) for (let r = 0; r < rounds; r++) { if (r % 6 === 0) yield; for (let j = 0; j < m; j++) {
    if (!free[j]) { x[j] = 0; continue; } if (!closed && (j < 2 * k || j >= m - 2 * k)) continue;
    const a = P(j - k), b = P(j + k), c = P(j - 2 * k), d = P(j + 2 * k), s = S[j * C]; let q = 0;
    for (let e = 0; e < 3; e++) q += ((4 * (a[e] + b[e]) - c[e] - d[e]) / 6 - s.p.getComponent(e)) * s.R.getComponent(e);
    x[j] = Math.max(-free[j], Math.min(free[j], x[j] + (q - x[j]) * 0.6));
  } }
  for (let r = 0; r < 3; r++) { const y = x.slice(); for (let j = 0; j < m; j++) { const a = closed ? (j - 1 + m) % m : Math.max(0, j - 1), b = closed ? (j + 1) % m : Math.min(m - 1, j + 1); x[j] = (y[a] + 2 * y[j] + y[b]) / 4; } }
  for (let i = 0; i < n; i++) { const f = i / C, j = Math.min(m - 1, Math.floor(f)), k = closed ? (j + 1) % m : Math.min(m - 1, j + 1); out[i] = x[j] + (x[k] - x[j]) * Math.min(1, f - j); }
  return (path.line = out);
}

// top speed the tyres allow along a line, worked out once: v^2 = radius * sideways grip (banking and downforce help).
// Returns { max, need }: need = the least speed that still clears the jump ahead.
export function planSpeeds(path, spec, grip, lat = null) {
  const S = path.samples, n = S.length, mu = spec.grip * grip, df = spec.downforce / spec.mass, V = new Float32Array(n), crest = new Float32Array(n).fill(999), need = new Float32Array(n), closed = path.closed;
  const at = (i) => (closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))), pt = (i, o) => o.copy(S[i].p).addScaledVector(S[i].R, lat ? lat[i] : 0);
  for (let i = 0; i < n; i++) {
    const a = S[i], b = S[at(i + 6)]; let brk = false; for (let k = 0; k <= 6; k++) if (S[at(i + k)].brk) brk = true;
    if (brk || a.pipe) { V[i] = 999; continue; }
    const kv = -_t.copy(b.T).sub(a.T).dot(a.U) / 6; if (kv > 4e-4 && a.U.y > 0.35) crest[i] = Math.sqrt(9.8 * a.U.y / Math.max(1e-4, kv - df * 0.5)); // over a brow: stay on the road
    let kl = Math.abs(_t.copy(b.T).sub(a.T).dot(a.R)) / 6;
    if (lat) { const i0 = at(i - 9), i2 = at(i + 9); if (!S[at(i - 3)].brk && Math.abs(i2 - i0) < 40) { pt(i, _t); pt(i0, _a).subVectors(_t, _a); pt(i2, _b).sub(_t); const l = (_a.length() + _b.length()) / 2; if (l > 1) kl = Math.max(kl * 0.45, Math.abs(_b.normalize().sub(_a.normalize()).dot(a.R)) / l); } }
    if (kl < 5e-4) { V[i] = 999; continue; }
    const bk = Math.asin(Math.min(0.99, Math.abs(a.R.y))), c = Math.cos(bk), s = Math.sin(bk), g = 9.8 * (s + mu * c) / Math.max(0.12, c - mu * s);
    V[i] = Math.min(999, Math.sqrt(g / Math.max(1e-4, kl - mu * df))); // downforce grows with v^2, so it comes off the curvature
  }
  const tmp = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 999; for (let k = -4; k <= 4; k++) m = Math.min(m, V[(i + k + n) % n]); tmp[i] = Math.min(m, crest[i]); } V.set(tmp);
  // jumps: the speed at the lip that lands a little way down the far side
  for (let i = 5; i < n - 30; i++) { if (!S[i].brk && !S[i + 1].brk) continue; const j = S[i].brk ? i : i + 1, lip = S[j - 1], fly = (k) => { const p = S[Math.min(n - 1, j + k)].p, d = Math.hypot(p.x - lip.p.x, p.z - lip.p.z), h = Math.hypot(lip.T.x, lip.T.z), dy = p.y - lip.p.y, q = d * lip.T.y / h - dy; return q > 0.2 ? Math.sqrt(9.8 * d * d / (2 * h * h * q)) : 999; };
    const L = landing(path, Math.max(0, j - 1), lip.p, lip.T.x / Math.hypot(lip.T.x, lip.T.z), lip.T.z / Math.hypot(lip.T.x, lip.T.z)), room = L ? Math.max(22, (L.b - L.a) * 0.62) : 22; const lo = fly(4), hi = Math.min(fly(22) * 1.75, fly(Math.round(room))); for (let k = 1; k < 200 && j - k >= 0; k++) { if (k < 40 && k > 1 && S[j - k].brk) break; if (k < 25) V[j - k] = hi < 990 ? Math.max(hi, lo + 3) * 1.03 : 999; if (lo < 990) need[j - k] = Math.max(need[j - k], lo * 1.07); } i = j + 20; }
  return { max: V, need, crest };
}

// the fastest speed at sample i that still leaves room to brake for everything ahead
export function allowedSpeed(path, max, i, v, grip = 1) {
  const S = path.samples, n = S.length, dec = Math.max(2.5, 8.5 + 9 * S[i].T.y), look = Math.min(300, Math.max(40, v * v / (1.7 * dec))); let allow = 999;
  for (let k = 0; k < look; k += 3) { const j = path.closed ? (i + k) % n : Math.min(n - 1, i + k); if (S[j].brk) break; const m = max[j]; if (m < 900) allow = Math.min(allow, Math.sqrt(m * m * grip * grip + 2 * dec * Math.max(0, k - v * 0.08))); }
  return allow;
}

// ---------- the guide drawn on the road ----------
const N = 74, STEP = 2;
export class LineGuide {
  constructor(scene) {
    const g = (this.g = new THREE.BufferGeometry()), idx = []; this.pos = new Float32Array(N * 6); this.d = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) { this.d.set([-1, 0, 0, 1, 0, 0], i * 6); if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('d', new THREE.BufferAttribute(this.d, 3)); g.setIndex(idx); // d: side, metres along the track, how much too fast
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { near: { value: 0 }, gain: { value: 1 } },
      vertexShader: 'attribute vec3 d; varying vec3 v; varying float z; void main(){ v = d; vec4 p = modelViewMatrix * vec4(position, 1.0); z = -p.z; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float near, gain; varying vec3 v; varying float z; void main(){ float f = fract((v.y + abs(v.x) * 1.1) / 4.0), w = fwidth(v.y) / 4.0; float a = smoothstep(0.0, 0.06 + w, f) * smoothstep(0.56 + w, 0.5, f); a *= smoothstep(1.0, 0.86, abs(v.x));
        vec3 c = mix(vec3(0.10, 0.85, 1.0), vec3(1.0, 0.72, 0.05), smoothstep(0.0, 0.45, v.z)); c = mix(c, vec3(1.0, 0.07, 0.05), smoothstep(0.45, 1.0, v.z));
        a *= smoothstep(near + 3.0, near + 12.0, z) * smoothstep(148.0, 90.0, z) * 0.62; if (a < 0.01) discard; gl_FragColor = vec4(c * gain, a); }` });
    this.o = new THREE.Mesh(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 3; this.o.visible = false; scene.add(this.o); this.tooFast = 0;
  }
  // mode: 0 off, 1 only where you need to brake, 2 the whole line
  update(path, plan, i, v, mode, night, near) {
    this.o.visible = mode > 0 && i >= 0; if (!path || i < 0) return; const S = path.samples, n = S.length, L = racingLine(path), start = Math.floor(i / STEP) * STEP; let worst = 0;
    let run = false; for (let k = 0; k < N; k++) {
      let j = start + k * STEP; const end = !path.closed && j >= n; j = path.closed ? j % n : Math.min(n - 1, j); const s = S[j], o = k * 6, w = 0.55, lat = L[j]; if (s.brk && k > 0) run = true;
      const dist = Math.max(0, k * STEP), can = plan.max[j], dec = Math.max(2.5, 8 + 9 * s.T.y), reach = Math.sqrt(Math.max(0, v * v - 2 * dec * Math.max(0, dist - v * 0.25))), red = can > 900 || run ? 0 : Math.max(0, Math.min(1, (reach - can) / 9 + 0.12)); if (k < N) worst = Math.max(worst, red);
      for (const [q, sd] of [[0, -1], [3, 1]]) { const l = lat + sd * w; this.pos[o + q] = s.p.x + s.R.x * l + s.U.x * 0.045; this.pos[o + q + 1] = s.p.y + s.R.y * l + s.U.y * 0.045; this.pos[o + q + 2] = s.p.z + s.R.z * l + s.U.z * 0.045; this.d[o + q] = run || end ? 9 : sd; this.d[o + q + 1] = (j % 4000) + 0.001; this.d[o + q + 2] = red; }
    }
    if (mode === 1) for (let k = 0; k < N; k++) if (this.d[k * 6 + 2] < 0.14) this.d[k * 6] = this.d[k * 6 + 3] = 9;
    this.tooFast = worst; this.m.uniforms.near.value = near; this.m.uniforms.gain.value = 0.5 + night * 1.1; this.g.attributes.position.needsUpdate = this.g.attributes.d.needsUpdate = true;
  }
}
