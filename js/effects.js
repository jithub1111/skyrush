// Tyre smoke, dust, sparks, skid marks, exhaust flames, contact shadows and tail-light glow.
import * as THREE from 'three';
import { U } from './env.js';

const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _c = new V3(), _n = new V3(), _t = new THREE.Color();
export function softTex() { // lumpy smoke puff
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, d = Math.random() * 34, r = 12 + Math.random() * 20, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
  const N = 17, L = Array.from({ length: N * N }, () => Math.random()), at = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, q = (a, b) => L[(b % N) * N + (a % N)], u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  const I = g.getImageData(0, 0, 128, 128), D = I.data; for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const k = (y * 128 + x) * 4 + 3, n = at(x / 26, y / 26) * 0.55 + at(x / 11 + 3, y / 11 + 5) * 0.3 + at(x / 5 + 7, y / 5 + 1) * 0.15; D[k] *= Math.min(1, 0.42 + n * 1.05); } g.putImageData(I, 0, 0); // billows, so a cloud frays instead of fading as a ball
  return new THREE.CanvasTexture(c);
}
function radial(stops, n = 64) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); stops.forEach(([p, k]) => q.addColorStop(p, k)); g.fillStyle = q; g.fillRect(0, 0, n, n); return new THREE.CanvasTexture(c); }

// Smoke, dust, spray and stones. The way of each one is worked out on the graphics chip: the processor only writes it down once, when it starts.
// solid: stones and drops, small and hard; otherwise clouds, which catch the sun on one side and fray as they thin out.
export class Puffs {
  constructor(scene, n, map, solid) {
    this.n = n; this.i = 0; this.now = 0; this.until = 0; this.t0 = 0; const S = 18, g = this.g = new THREE.BufferGeometry(), b = this.b = new THREE.InterleavedBuffer(new Float32Array(n * S), S); b.setUsage(THREE.DynamicDrawUsage);
    for (const [k, l, o] of [['position', 3, 0], ['v', 3, 3], ['t', 4, 6], ['k', 4, 10], ['c', 4, 14]]) g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, l, o)); // t: start, length of life, first and last size. k: strength, turn, spin, weight. c: colour, how fast the air stops it
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, defines: solid ? { SOLID: 1 } : {}, uniforms: { map: { value: map }, h: { value: 500 }, now: { value: 0 }, light: { value: new V3(1, 1, 1) }, uSunDir: U.sunDir, uHazeSun: U.hazeSun, uFogP: U.fogP },
      vertexShader: `attribute vec3 v; attribute vec4 t, k, c; varying vec4 vC; varying vec4 vA; varying vec3 vS; uniform float h, now; uniform vec3 uSunDir, light, uHazeSun; uniform vec4 uFogP;
        void main(){ float age = now - t.x, q = age / max(t.y, 0.001); if (t.y <= 0.0 || q >= 1.0 || age < 0.0) { gl_Position = vec4(0.0, 0.0, 9.0, 1.0); gl_PointSize = 0.0; return; }
          float d = max(c.w, 0.02), e = (1.0 - exp(-d * age)) / d; vec3 w = position + v * e; w.y -= k.w * (age - e) / d; float s = mix(t.z, t.w, sqrt(q)); vec4 p = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * p; vec4 z = projectionMatrix * vec4(p.xy, min(p.z + s * 0.75, -0.35), 1.0); gl_Position.z = z.z / z.w * gl_Position.w;
          gl_PointSize = min(s * h * projectionMatrix[1][1] / max(-p.z, 0.3), 700.0);
          #ifdef SOLID
            vA = vec4(k.x * smoothstep(0.5, 1.3, -p.z) * min(1.0, (1.0 - q) * 5.0) * min(1.0, gl_PointSize / 1.2), k.y + k.z * age, q, 0.0); gl_PointSize = max(gl_PointSize, 1.2);
          #else
            vA = vec4(k.x * min(1.0, q * 9.0) * (1.0 - q) * (1.0 - q * 0.4) * smoothstep(0.4, 2.2, -p.z), k.y + k.z * q, q, 0.0);
          #endif
          vS = mat3(viewMatrix) * uSunDir; float day = 1.0 - smoothstep(0.35, 0.8, uFogP.z); vA.w = 0.34 * day; vC = vec4(c.rgb * light + uHazeSun * c.rgb * day * 0.55 * pow(max(dot(normalize(p.xyz), vS), 0.0), 7.0), 1.0); }`, // against a low sun the clouds light up
      fragmentShader: `uniform sampler2D map; varying vec4 vC; varying vec4 vA; varying vec3 vS; void main(){ vec2 g = gl_PointCoord - 0.5, u; float s = sin(vA.y), k = cos(vA.y); u = mat2(k, -s, s, k) * g + 0.5; float d = texture2D(map, u).a;
        #ifdef SOLID
          float a = d * min(vA.x, 1.0); if (a < 0.02) discard; gl_FragColor = vec4(vC.rgb, a);
        #else
          float a = mix(d, smoothstep(0.18, 0.92, d), vA.z) * vA.x; if (a < 0.004) discard; vec3 n = vec3(g.x * 2.0, -g.y * 2.0, 0.0); n.z = sqrt(max(0.0, 1.0 - dot(n, n))); gl_FragColor = vec4(vC.rgb * (1.0 + vA.w * (dot(n, vS) - 0.35 + 0.8 * (d - 0.6))), a);
        #endif
      }` });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 6; this.o.visible = false; scene.add(this.o);
  }
  emit(p, v, o) {
    const i = (this.i++ % this.n) * 18, a = this.b.array, c = o.c; a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = v.x; a[i + 4] = v.y; a[i + 5] = v.z; a[i + 6] = this.now; a[i + 7] = o.life; a[i + 8] = o.s0; a[i + 9] = o.s1;
    a[i + 10] = o.a; a[i + 11] = Math.random() * 6.28; a[i + 12] = (Math.random() - 0.5) * (o.w ?? 1.6); a[i + 13] = o.g || 0; a[i + 14] = c[0]; a[i + 15] = c[1]; a[i + 16] = c[2]; a[i + 17] = o.drag ?? 1.5; this.until = Math.max(this.until, this.now + o.life);
    if (this.b.updateRanges.length < 90) this.b.addUpdateRange(i, 18); else this.full = true; this.b.needsUpdate = true;
  }
  update(dt) {
    this.now += dt; this.m.uniforms.now.value = this.now; if (this.full) { this.b.clearUpdateRanges(); this.full = false; } this.o.visible = this.now < this.until;
    if (!this.o.visible && this.now > 600) { this.clear(); this.now = 0; } // the clock starts over now and then, so it stays exact
  }
  clear() { this.b.array.fill(0); this.b.clearUpdateRanges(); this.b.needsUpdate = true; this.until = 0; }
}
function chipTex() { // a few broken stones, seen from any side
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); for (const [x, y] of [[5, 12], [13, 4], [25, 7], [29, 18], [21, 28], [9, 25]]) g.lineTo(x, y); g.fill(); return new THREE.CanvasTexture(c);
}

const HOT = [9, 5, 1.8]; export const CHARGE = [null, [1.2, 6, 10], [11, 4.2, 0.6], [11, 1.4, 7]]; // the three stages of a drift
class Sparks { // streaks drawn as short lines in the direction of travel
  constructor(scene, n = 140) { this.n = n; this.i = 0; this.P = Array.from({ length: n }, () => ({ p: new V3(), v: new V3(), life: 0 })); this.pos = new Float32Array(n * 9); this.col = new Float32Array(n * 9); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.o.frustumCulled = false; scene.add(this.o); }
  emit(p, v, c = HOT) { const q = this.P[this.i++ % this.n]; q.p.copy(p); q.v.copy(v); q.c = c; q.life = 0.25 + Math.random() * 0.5; }
  update(dt) { let any = false; this.P.forEach((q, i) => { const o = i * 6; if (q.life <= 0) { this.col.fill(0, o, o + 6); return; } any = true; q.life -= dt; q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); const k = Math.min(1, q.life * 4); this.pos.set([q.p.x, q.p.y, q.p.z, q.p.x - q.v.x * 0.022, q.p.y - q.v.y * 0.022, q.p.z - q.v.z * 0.022], o); const c = q.c; this.col.set([c[0] * k, c[1] * k, c[2] * k, c[0] * k * 0.28, c[1] * k * 0.14, c[2] * k * 0.12], o); }); this.o.visible = any; if (any) { this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true; } }
}

class Skids { // rubber laid on the road: a ring buffer of quads
  constructor(scene, n = 1400) { this.n = n; this.i = 0; this.pos = new Float32Array(n * 12); this.al = new Float32Array(n * 4); const uv = new Float32Array(n * 8), idx = []; for (let k = 0; k < n; k++) { uv.set([0, 0, 1, 0, 0, 1, 1, 1], k * 8); const a = k * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('al', new THREE.BufferAttribute(this.al, 1)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: 'attribute float al; varying float a; varying vec2 u; void main(){ a = al; u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float a; varying vec2 u; void main(){ float e = smoothstep(0.0, 0.16, u.x) * smoothstep(1.0, 0.84, u.x); float t = 0.72 + 0.28 * step(0.2, abs(fract(u.x * 3.0) - 0.5)); gl_FragColor = vec4(vec3(0.008), a * e * t); }' });
    this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.renderOrder = 2; scene.add(this.o); this.last = {}; this.dirty = false; }
  lay(id, p, side, n, a, w = 0.13) { const L = this.last[id], P = new V3().copy(p).addScaledVector(n, 0.018), l = P.clone().addScaledVector(side, w), r = P.clone().addScaledVector(side, -w);
    if (L && L.p.distanceToSquared(P) < 0.09) return; if (L && L.p.distanceToSquared(P) < 9) { const k = this.i++ % this.n; this.pos.set([L.l.x, L.l.y, L.l.z, L.r.x, L.r.y, L.r.z, l.x, l.y, l.z, r.x, r.y, r.z], k * 12); this.al.set([L.a, L.a, a, a], k * 4); this.dirty = true; } this.last[id] = { p: P, l, r, a }; }
  lift(id) { this.last[id] = null; }
  flush() { if (this.dirty) { this.g.attributes.position.needsUpdate = this.g.attributes.al.needsUpdate = true; this.dirty = false; } }
  clear() { this.al.fill(0); this.last = {}; this.dirty = true; }
}

const _bx = new THREE.Box3(), _mx = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3();
class Debris { // bent panels, trim and glass thrown off in a crash; they bounce on the road and lie there for a moment
  constructor(scene, n = 170) {
    this.n = n; this.i = 0; this.P = Array.from({ length: n }, () => ({ p: new V3(), v: new V3(), q: new THREE.Quaternion(), ax: new V3(0, 1, 0), w: 0, s: new V3(), life: 0, o: new V3(), u: new V3(0, 1, 0) }));
    const g = new THREE.BoxGeometry(1, 0.08, 0.6, 3, 1, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); a.setY(i, a.getY(i) + 0.3 * x * x - 0.16 * Math.abs(z) + 0.07 * Math.sin(x * 9 + z * 5)); a.setZ(i, z * (1 - 0.45 * Math.abs(x + 0.2))); } g.computeVertexNormals();
    const o = (this.o = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.35, side: THREE.DoubleSide }), n)); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) { o.setColorAt(i, _t.set('#fff')); o.setMatrixAt(i, _mx.makeScale(0, 0, 0)); } o.frustumCulled = false; o.visible = false; o.castShadow = false; scene.add(o);
  }
  burst(c, h, n, paint) { // c: the car, h: where and which way
    const s = c.lastSample; for (let k = 0; k < n; k++) { const i = this.i++ % this.n, q = this.P[i], r = Math.random(), big = r < 0.3; q.p.copy(h.p).add(_a.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5)); q.v.copy(c.vel).multiplyScalar(0.5 + Math.random() * 0.45).addScaledVector(h.n, 1 + Math.random() * 5).add(_a.set(Math.random() - 0.5, 0.25 + Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(5.5));
      q.ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); q.w = 6 + Math.random() * 16; q.q.setFromAxisAngle(q.ax, Math.random() * 6); const z = big ? 0.16 + Math.random() * Math.random() * 0.42 : 0.05 + Math.random() * 0.13; q.s.set(z, big ? z * 0.8 : z, z * (0.6 + Math.random() * 0.6)); q.life = 6 + Math.random() * 5; q.still = false; if (s) { q.o.copy(s.p); q.u.copy(s.U); } else { c.up(q.u); q.o.copy(c.pos).addScaledVector(q.u, -0.55); }
      this.o.setColorAt(i, big ? _t.set(paint || '#888').multiplyScalar(0.3 + Math.random() * 0.45) : r < 0.75 ? _t.setRGB(0.025, 0.027, 0.03) : _t.setRGB(0.75, 0.86, 0.95)); } this.o.instanceColor.needsUpdate = true; }
  // window and lamp glass: a handful of small bright crumbs that skip along the road
  glass(p, n, vel, count) { for (let k = 0; k < count; k++) { const i = this.i++ % this.n, q = this.P[i], z = 0.02 + Math.random() * 0.045; q.p.copy(p).add(_a.set(Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5)); q.v.copy(vel).multiplyScalar(0.35 + Math.random() * 0.6).addScaledVector(n, (Math.random() - 0.5) * 6).add(_a.set(Math.random() - 0.5, 0.2 + Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(6)); q.ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); q.w = 14 + Math.random() * 20; q.q.setFromAxisAngle(q.ax, Math.random() * 6); q.s.set(z, z * 2.5, z * 1.4); q.life = 5 + Math.random() * 4; q.still = false; this.floor(q, p); this.o.setColorAt(i, _t.setRGB(0.75, 0.9, 0.95)); } this.o.instanceColor.needsUpdate = true; }
  floor(q, p) { const s = this.on; if (s) { q.o.copy(s.p); q.u.copy(s.U); } else { q.u.set(0, 1, 0); q.o.copy(p); q.o.y -= 0.6; } }
  update(dt) {
    let any = false; this.P.forEach((q, i) => { if (q.life > 1 && q.still) { q.life -= dt; any = true; return; } if (q.life <= 0) { if (q.live) { q.live = false; this.o.setMatrixAt(i, _mx.makeScale(0, 0, 0)); any = true; } return; } any = q.live = true; q.life -= dt; q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt);
      const d = _a.subVectors(q.p, q.o).dot(q.u) - 0.05, side = _a.addScaledVector(q.u, -d).lengthSq(); if (d < 0 && d > -1.2 && side < 90000) { const vn = q.v.dot(q.u); q.p.addScaledVector(q.u, -d); if (vn < 0) { q.v.addScaledVector(q.u, -vn * 1.38); q.v.multiplyScalar(0.72); q.w *= 0.6; if (vn > -1) { q.w = 0; q.still = q.v.lengthSq() < 0.3; } } }
      q.q.premultiply(_q.setFromAxisAngle(q.ax, q.w * dt)); const k = Math.min(1, q.life * 2.5); this.o.setMatrixAt(i, _mx.compose(q.p, q.q, _s.copy(q.s).multiplyScalar(k))); }); this.o.visible = any; if (any) this.o.instanceMatrix.needsUpdate = true;
  }
  clear() { for (const q of this.P) q.life = 0; }
}
function spinTex() { // rings of smeared spokes round a hub
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [p, v, a] of [[0, 120, 1], [0.12, 105, 1], [0.17, 34, 0.96], [0.3, 78, 0.9], [0.5, 60, 0.86], [0.72, 52, 0.84], [0.8, 92, 0.94], [0.92, 120, 1], [0.985, 70, 1], [1, 20, 0]]) q.addColorStop(p, `rgba(${v},${v + 2},${v + 6},${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
class Trails { // light left hanging behind the tail lamps at speed, as in a night photograph
  constructor(scene, cars = 6, N = 8) { this.N = N; this.cars = cars; const n = cars * 2 * N; this.pos = new Float32Array(n * 9); this.col = new Float32Array(n * 9); const idx = []; for (let r = 0; r < cars * 2; r++) for (let i = 0; i < N - 1; i++) for (let e = 0; e < 2; e++) { const a = (r * N + i) * 3 + e; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setIndex(idx);
    this.o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.o.frustumCulled = false; this.o.renderOrder = 6; scene.add(this.o); this.slots = new Map(); }
  put(id, pts, up, k, boost, dt) { // pts: the two lamps in the world
    let s = this.slots.get(id); if (!s) { if (this.slots.size >= this.cars) return; s = { r: this.slots.size, h: [[], []], t: 0, k: 0 }; this.slots.set(id, s); } s.k += (k - s.k) * Math.min(1, dt * 5); s.t += dt; const add = s.t > 0.016; if (add) s.t = 0; s.on = s.k > 0.02;
    for (let e = 0; e < 2; e++) { const H = s.h[e]; if (H.length && H[0].distanceToSquared(pts[e]) > 100) H.length = 0; if (add || !H.length) { H.unshift(pts[e].clone()); if (H.length > this.N) H.pop(); } else H[0].copy(pts[e]);
      const b0 = (s.r * 2 + e) * this.N; for (let i = 0; i < this.N; i++) { const p = H[Math.min(i, H.length - 1)], j = (b0 + i) * 9, f = 1 - i / (this.N - 1), w = 0.13 - 0.05 * f; this.pos.set([p.x + up.x * w, p.y + up.y * w, p.z + up.z * w, p.x, p.y, p.z, p.x - up.x * w, p.y - up.y * w, p.z - up.z * w], j); const q = f * f * s.k * 0.5 * Math.max(0, 1 - p.distanceTo(pts[e]) / 2.6); this.col.set(boost ? [0, 0, 0, 0.22 * q, 0.6 * q, 1.7 * q, 0, 0, 0] : [0, 0, 0, 1.1 * q, 0.04 * q, 0.028 * q, 0, 0, 0], j); /* bright only along the middle, so the edges stay soft */ } } }
  flush() { let any = false; for (const s of this.slots.values()) any ||= s.on; this.o.visible = any; if (any) { this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true; } }
  clear() { this.slots.clear(); this.col.fill(0); this.g.attributes.color.needsUpdate = true; }
}

// where a model's own right-hand tail light sits, so the glow comes from the lamp itself
function tailSpot(mesh) {
  const mat = mesh.userData.brake; if (!mat) return null; mesh.updateMatrixWorld(true);
  const inv = mesh.matrixWorld.clone().invert(), v = new THREE.Vector3(); let n = 0, x = 0, y = 0, z = 1e9;
  mesh.traverse((o) => { if (!o.isMesh || !(o.material === mat || (Array.isArray(o.material) && o.material.includes(mat)))) return; const p = o.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 400));
    for (let i = 0; i < p.count; i += st) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.x < 0.15 || v.z > 0) continue; n++; x += v.x; y += v.y; z = Math.min(z, v.z); } });
  return n ? [x / n, y / n, z - 0.05] : null;
}

// Dust and drizzle caught by the lights: still in the air, so it streams past the camera at speed. One draw call, moved on the graphics chip.
export class Streaks {
  constructor(scene, n = 110) {
    const p = new Float32Array(n * 12), k = new Float32Array(n * 8), idx = []; for (let i = 0; i < n; i++) { const a = Math.random(), b = Math.random(), c = Math.random(), s = 0.5 + Math.random(); for (let j = 0; j < 4; j++) { p.set([a, b, c], (i * 4 + j) * 3); k.set([j & 1 ? 1 : -1, (j >> 1) * s], (i * 4 + j) * 2); } const q = i * 4; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2)); g.setIndex(idx);
    this.u = { v: { value: new V3() }, a: { value: 0 }, col: { value: new THREE.Color(0.75, 0.85, 1) } };
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: `attribute vec2 k; uniform vec3 v; varying float f; varying float e; void main(){ vec3 B = vec3(34.0, 16.0, 34.0), c = cameraPosition, q = (fract(position - c / B) - 0.5) * B; vec3 w = q + c + v * 0.03 * k.y; vec4 m = viewMatrix * vec4(w, 1.0), d = viewMatrix * vec4(v, 0.0); vec3 side = normalize(cross(m.xyz, d.xyz)); m.xyz += side * k.x * 0.0022 * (1.0 + length(m.xyz) * 0.25); e = k.x; f = smoothstep(17.0, 9.0, length(q)) * smoothstep(4.0, 8.0, length(q)) * (1.0 - 0.8 * step(0.01, k.y)); gl_Position = projectionMatrix * m; }`,
      fragmentShader: 'uniform float a; uniform vec3 col; varying float f; varying float e; void main(){ gl_FragColor = vec4(col, a * f * (1.0 - e * e)); }' })); this.o.frustumCulled = false; this.o.visible = false; this.o.renderOrder = 6; scene.add(this.o);
  }
  set(vel, a) { this.o.visible = a > 0.01; this.u.v.value.copy(vel); this.u.a.value = a; }
}

// The shade under a car: dark beneath the floor, and darkest in the narrow gap round each tyre where it touches. uW: a wheel's place, whether it stands on the road, its radius.
function contactMat(w, l) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { uB: { value: new THREE.Vector2(w, l) }, uW: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uUp: { value: 1 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 uB; uniform vec4 uW[4]; uniform float uUp; varying vec2 p; void main(){ vec2 q = abs(p) - uB + vec2(0.34, 0.42); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.30, s = 1.0 - smoothstep(-0.55, 0.30, d); float light = 1.0 - 0.80 * s * uUp;
      for (int i = 0; i < 4; i++) { vec2 o = p - uW[i].xy; o.x = max(abs(o.x) - 0.075, 0.0); float r = max(uW[i].w, 0.2); vec2 a = o / vec2(0.055, r * 0.34), b = o / vec2(0.17, r * 0.85); light *= 1.0 - uW[i].z * min(0.93, 0.80 * exp(-dot(a, a)) + 0.42 * exp(-dot(b, b))); }
      vec2 e = smoothstep(uB * vec2(1.42, 1.24), uB * vec2(1.2, 1.12), abs(p)); gl_FragColor = vec4(vec3(0.0), (1.0 - light) * e.x * e.y); }` });
}
const DUST = [null, [0.80, 0.58, 0.38], [0.44, 0.41, 0.27], [0.86, 0.90, 0.95]], CHIP = [[0.16, 0.16, 0.17], [0.42, 0.33, 0.24], [0.20, 0.22, 0.08], [0.85, 0.90, 0.95]];
const pair2 = [1, -1];
export class Effects {
  constructor(scene) {
    this.smoke = new Puffs(scene, 420, softTex()); this.chips = new Puffs(scene, 260, chipTex(), true); this.ground = null; // ground(x, z): what lies there, 0 asphalt, 1 gravel, 2 grass, 3 ice
    this.puddle = null; // puddle(x, z): how deep the water stands, 0 to 1
    this.sparks = new Sparks(scene); this.skids = new Skids(scene); this.trails = new Trails(scene); this.debris = new Debris(scene); this.t = 0; this.gear = {};
    this.glow = radial([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
    this.flameM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 p; uniform float t, k; void main(){ float z = clamp(-p.z / 1.5, 0.0, 1.0); float d = 0.62 + 0.38 * sin(p.z * 26.0 + t * 95.0); vec3 c = mix(vec3(0.55, 0.8, 2.6), vec3(2.4, 0.75, 0.12), smoothstep(0.1, 0.75, z)); float a = pow(1.0 - z, 1.5) * (0.35 + 0.65 * d); gl_FragColor = vec4(c * a * 1.5 * k, a); }' });
    this.flameG = new THREE.ConeGeometry(0.1, 1.5, 14, 6, true).rotateX(-Math.PI / 2).translate(0, 0, -0.75);
  }
  // parts that ride on a car: contact shadow, tail-light glow, exhaust flames
  dress(mesh, spec) {
    if (mesh.userData.fx) return mesh.userData.fx; const L = spec.look, f = (mesh.userData.fx = {});
    f.blob = new THREE.Mesh(new THREE.PlaneGeometry(L.w * 1.42, L.l * 1.24).rotateX(-Math.PI / 2), contactMat(L.w / 2, L.l / 2)); f.blob.position.y = L.g + 0.025; f.blob.renderOrder = 3; mesh.add(f.blob);
    const B = mesh.userData.bike?.S.at, host = mesh.userData.tilt || mesh, pair = B ? [0] : [1, -1]; // a motorcycle has one of everything, and it leans with the bike
    const at = B ? [0, B.tail[1], B.tail[2] - 0.03] : tailSpot(mesh) || [L.w * 0.31, L.deck - (mesh.userData.shared ? 0.27 : 0.08), -L.l / 2 - 0.06];
    f.tail = pair.map((s) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: new THREE.Color(1.6, 0.05, 0.03), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0 })); g.position.set(s * at[0], at[1], at[2]); g.scale.setScalar(0.5); host.add(g); return g; });
    const pipes = mesh.userData.pipes; f.flame = (pipes || pair).map((s) => { const m = new THREE.Mesh(this.flameG, this.flameM); pipes ? m.position.set(...s) : B ? m.position.set(...B.pipe) : m.position.set(s * L.w * 0.17, L.g + 0.32, -L.l / 2 + 0.02); m.visible = false; m.renderOrder = 7; host.add(m); return m; });
    // headlight beams in the damp air
    f.beam = pair.map((s) => { const m = new THREE.Mesh(this.beamG ||= new THREE.CylinderGeometry(1.7, 0.12, 13, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 6.5), this.beamM ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { fx: U.fx, fp: U.fogP }, vertexShader: 'varying float h; varying vec3 n, v; void main(){ h = position.z / 13.0; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec4 fx, fp; varying float h; varying vec3 n, v; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 1.6); gl_FragColor = vec4(vec3(1.0, 0.94, 0.82) * 0.20 * fp.z * (0.4 + 0.6 * fx.x), e * pow(1.0 - h, 2.0)); }' })); B ? m.position.set(...B.lamp) : m.position.set(s * L.w * 0.34, L.g + 0.5, L.l / 2 - 0.05); m.rotation.x = 0.035; m.renderOrder = 7; host.add(m); return m; });
    // neon light thrown on the road from under the car
    f.under = new THREE.Mesh(new THREE.PlaneGeometry(L.w * 2.1, L.l * 1.42).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.glow2 ||= radial([[0, 'rgba(255,255,255,.9)'], [0.45, 'rgba(255,255,255,.42)'], [0.7, 'rgba(255,255,255,.13)'], [0.88, 'rgba(255,255,255,.03)'], [1, 'rgba(255,255,255,0)']], 128), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 })); f.under.renderOrder = 4; mesh.add(f.under); f.under.visible = false; for (const b of f.beam) b.visible = false; // nothing glows until the car is driven
    // spokes smear into a disc when the wheels turn fast
    f.blur = (mesh.userData.wheels || []).filter(Boolean).flatMap((w) => { const b = new THREE.Box3(), inv = new THREE.Matrix4(); w.piv.updateWorldMatrix(true, true); inv.copy(w.piv.matrixWorld).invert(); w.piv.traverse((o) => { if (!o.isMesh) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); b.union(_bx.copy(o.geometry.boundingBox).applyMatrix4(_mx.multiplyMatrices(inv, o.matrixWorld))); }); if (b.isEmpty()) return [];
      return (B ? pair2 : [w.piv.position.x >= 0 ? 1 : -1]).map((s) => { const r = (b.max.y - b.min.y) * 0.345, x = s > 0 ? b.max.x : b.min.x, m = new THREE.Mesh(this.blurG ||= new THREE.CircleGeometry(1, 32).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.blurTex ||= spinTex(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -20 })); m.scale.setScalar(r); m.position.set(x - s * 0.02, (b.max.y + b.min.y) / 2, (b.max.z + b.min.z) / 2); m.visible = false; w.piv.add(m); return m; }); });
    return f;
  }
  car(c, mesh, inp, dt, id, near) {
    const f = this.dress(mesh, c.spec), night = U.fogP.value[2], bk = inp.brake > 0.1 && c.vf > 1;
    let gap = 0, n = 0; for (const w of c.wheels) if (w.contact) { gap += w.len; n++; }
    const ws = (c.fxw ||= c.spec.bike ? [c.wheels[0], c.wheels[2]] : c.wheels), at = (w) => { _a.copy(w.local); if (c.spec.bike) _a.x = 0; return _a.applyQuaternion(c.q).add(c.pos); };
    f.blob.visible = n > 0; { const W = f.blob.material.uniforms; c.wheels.forEach((w, i) => { if (i < 4) W.uW.value[i].set(c.spec.bike ? 0 : w.local.x, w.local.z, w.contact ? 1 : 0, w.r); }); W.uUp.value += ((n > 1 ? 1 : 0.35) - W.uUp.value) * Math.min(1, dt * 12); }
    if (c.bk) { const l = Math.sin(c.bk.lean); f.blob.position.x = l * 0.42; f.blob.scale.x = 1 + Math.abs(l) * 0.7; } if (n) f.blob.position.y = c.spec.anchorY - gap / n - c.spec.wheelR + 0.03;
    for (const t of f.tail) { t.material.opacity = Math.min(1, night * 0.8 + (bk ? 0.5 : 0)); t.scale.set(bk ? 1.35 : 0.72, bk ? 0.55 : 0.3, 1); t.visible = t.material.opacity > 0.02; }
    const lit = night > 0.6; for (const b of f.beam) b.visible = lit; f.under.visible = lit && n > 1 && !!mesh.userData.glowC; if (f.under.visible) { f.under.position.y = f.blob.position.y + 0.012; f.under.material.color.set(mesh.userData.glowC).multiplyScalar(0.42); }
    const on = c.boost > 0 || c.nitroOn || (c.pop > 0 && (c.pop -= dt, true)), short = !(c.boost > 0 || c.nitroOn); for (const m of f.flame) { m.visible = on; if (on) m.scale.set(short ? 1.3 : 1, short ? 1.3 : 1, (short ? 0.3 : 0.8) + Math.random() * 0.5); if (on && c.spec.bike) m.scale.multiplyScalar(0.55); if (on) { const k = c.spec.loud || 0, n = c.spec.nitroK || 1; if (short) m.scale.multiplyScalar(1 + 0.22 * k); else m.scale.z *= 0.7 + 0.3 * n; } }
    for (const m of [mesh.userData.brake, mesh.userData.brake2]) if (m) m.emissiveIntensity = bk ? 7 : 1.2 + night * 2;
    { const k = near && (!this.eye || this.eye.distanceToSquared(c.pos) < 900) ? Math.min(0.82, Math.max(0, (Math.abs(c.vf) - 14) / 26)) : 0; for (const m of f.blur) { m.visible = k > 0.02; m.material.opacity = k; } }
    if (c.harm) { const o = c.harm.out; f.tail.forEach((t, i) => { if (o[i]) t.visible = false; }); f.beam.forEach((b, i) => { if (o[2 + i]) b.visible = false; }); } // a broken lamp gives no light
    if (!near) return;
    if (c.harm && !c.wrecked && c.speed < 16 && c.harm.d.some((d) => d[6] < -0.6 && d[7] > 0.2) && Math.random() < dt * 9) { _a.copy(c.pos).addScaledVector(c.fw(_c), 1.35).addScaledVector(c.up(_b), 0.45); this.smoke.emit(_a, _b.copy(c.vel).multiplyScalar(0.5).add(_c.set(Math.random() - 0.5, 1.4 + Math.random() * 0.6, Math.random() - 0.5)), { life: 1 + Math.random() * 0.8, s0: 0.25, s1: 1.7, a: 0.2, c: [0.8, 0.82, 0.85] }); } // steam from the radiator
    if (c.wrecked && Math.random() < dt * 34) { _a.copy(c.pos).addScaledVector(c.fw(_c), 1.1).addScaledVector(c.up(_b), 0.35); const g = 0.1 + Math.random() * 0.14; this.smoke.emit(_a, _b.copy(c.vel).multiplyScalar(0.3).add(_c.set(Math.random() - 0.5, 1.6 + Math.random(), Math.random() - 0.5)), { life: 1.3 + Math.random(), s0: 0.7, s1: 3.6, a: 0.5, c: [g, g, g * 1.05] }); }
    { const k = Math.max(0, night - 0.2) * Math.min(1, Math.max(0, c.speed - 24) / 30) * (bk ? 1.4 : 1); mesh.updateMatrixWorld(); const P = (this.tp ||= [new V3(), new V3()]); f.tail.forEach((t, i) => P[i].copy(t.position).applyMatrix4(t.parent.matrixWorld)); if (!f.tail[1]) P[1].copy(P[0]); this.trails.put(id, P, c.up(_b), k, c.boost > 0 || c.nitroOn, dt); }
    { const st = c.dd ? Math.floor(c.charge) : 0; if (st) for (const w of ws) if (!w.front && w.contact && Math.random() < dt * (18 + st * 16)) { at(w).addScaledVector(c.up(_b), -(w.len + w.r) + 0.04); this.sparks.emit(_a, _c.copy(c.vel).multiplyScalar(0.72 + Math.random() * 0.2).addScaledVector(w.n, 0.6 + Math.random() * 2.2).add(_b.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(3)), CHARGE[st]); } }
    const wetness = U.fx.value[0], fast = Math.min(1, c.speed / 45); if (this.ground && c.contacts) { const j = (c.gk = ((c.gk || 0) + 1) % ws.length), w = ws[j]; if (w.contact) { at(w); w.gd = this.ground(_a.x, _a.z, c); } } // one wheel per picture asks what it stands on
    c.w && ws.forEach((w, i) => {
      const key = id + i, g = w.ground ?? w.gd ?? 0, soft = g === 1 || g === 2, whirl = Math.min(1, Math.max(0, w.whirl || 0) / 9), k = Math.max(w.slide, whirl); if (!w.contact || c.speed < 1.5 && whirl < 0.1 || k < 0.12 && !(soft && c.speed > 4)) { this.skids.lift(key); if (!w.contact) return; }
      at(w).addScaledVector(c.up(_b), -(w.len + w.r)); const slip = k >= 0.12; if (slip || soft && c.speed > 4) { c.fw(_c); if (c.speed > 1) _c.copy(c.vel).normalize(); _n.crossVectors(_c, w.n).normalize(); if (g !== 3) this.skids.lay(key, _a, _n, w.n, soft ? Math.min(0.5, 0.2 + k * 0.5) : Math.min(0.75, k * 1.3) * (1 - 0.55 * wetness)); }
      const sl = c.dd || c.drift > 0.4, gl = night > 0.5 && mesh.userData.glowC ? _t.set(mesh.userData.glowC) : null, back = whirl * 5; // spinning wheels throw everything backwards
      if (soft || g === 3) { // loose ground: a cloud behind every wheel, stones or tufts when it slips
        const p = Math.min(1, k * 1.2 + fast * (g === 1 ? 0.5 : 0.16)) * (g === 3 ? 0.5 : 1) * (1 - 0.8 * wetness), D = DUST[g]; if (p > 0.05 && Math.random() < dt * 46 * p) { _b.copy(c.vel).multiplyScalar(0.25).addScaledVector(c.fw(_c), -back).addScaledVector(w.n, 0.9 + k).add(_c.set(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).multiplyScalar(2)); this.smoke.emit(_a, _b, { life: 1.1 + Math.random() * 1.3, s0: 0.5, s1: 2.2 + 3 * p + Math.random() * 1.6, a: 0.66 * p, c: D }); }
        const q = Math.max(0, k - 0.1) + (g === 1 ? fast * 0.25 : 0); for (let m = dt * 110 * q; m > 0; m--) if (Math.random() < m) { const v = 0.55 + Math.random() * 0.5, C = CHIP[g]; _b.copy(c.vel).multiplyScalar(0.62 * v).addScaledVector(c.fw(_c), -back * 1.4 * v).addScaledVector(w.n, 1.4 + Math.random() * 3.6 * Math.min(1, 0.4 + k)).add(_c.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(3)); this.chips.emit(_a, _b, { life: 0.4 + Math.random() * 0.5, s0: 0.03 + Math.random() * Math.random() * 0.07, s1: 0.03 + Math.random() * 0.04, a: 1, c: C, g: 9.8, drag: 0.35, w: 30 }); }
        return; }
      // a held slide pours out smoke, lit by the car's own underglow at night; a wet road keeps the rubber cool
      if (k > 0.3 && Math.random() < dt * (sl && !w.front ? 85 : 45) * Math.min(1, k * 1.4) * (1 - 0.45 * wetness)) { _b.copy(c.vel).multiplyScalar(0.22).addScaledVector(c.fw(_c), -back * 0.5).addScaledVector(w.n, 0.7).add(_c.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(1.6)); this.smoke.emit(_a, _b, { life: (sl ? 1.3 : 0.9) + Math.random() * 1.1, s0: 0.5, s1: (sl ? 4.2 : 2.6) + Math.random() * 2.4, a: (sl ? 0.72 : 0.52) * Math.min(1, k * 1.5), c: gl ? [0.5 + gl.r * 1.1, 0.5 + gl.g * 1.1, 0.5 + gl.b * 1.1] : [0.82, 0.82, 0.84] }); }
      if (wetness > 0.5 && (c.speed > 9 || slip)) { // water: a plume behind the rear wheels, and drops flung off where the tyre slips or runs through a puddle
        const pd = this.puddle && c.pos.y < 3 ? this.puddle(_a.x, _a.z) : 0.4, W = wetness * (0.55 + 0.9 * pd), p = W * Math.min(1, fast * (w.front ? 0.35 : 1) + k * 0.7);
        if (Math.random() < dt * 30 * p) { _b.copy(c.vel).multiplyScalar(0.62).addScaledVector(c.fw(_c), -back).addScaledVector(w.n, 1.5 + Math.random() * 1.5 + k).add(_c.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(1.8 + k * 2)); _a.addScaledVector(w.n, 0.12); this.smoke.emit(_a, _b, { life: 0.5 + Math.random() * 0.4, s0: 0.35, s1: 1.7 + c.speed * 0.02 + k, a: 0.16 * p, c: [0.8, 0.86, 1.0], g: 1.5 }); }
        for (let m = dt * 60 * p * (0.35 + k + pd * 0.5); m > 0; m--) if (Math.random() < m) { const v = 0.5 + Math.random() * 0.5; _b.copy(c.vel).multiplyScalar(0.7 * v).addScaledVector(c.fw(_c), -back * v).addScaledVector(w.n, 1 + Math.random() * 2.6).add(_c.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(3.4)); this.chips.emit(_a, _b, { life: 0.35 + Math.random() * 0.35, s0: 0.03 + Math.random() * 0.03, s1: 0.02, a: 0.55, c: [0.9, 1.0, 1.15], g: 9.8, drag: 0.4 }); }
      }
    });
    if (c.bk && mesh.userData.tilt && c.contacts && c.speed > 14 && Math.abs(c.bk.lean) > c.spec.bike.max * 0.86 && Math.random() < dt * 40) { const s = Math.sign(c.bk.lean), P = c.spec.bike.at.peg; _a.set(s * (P[0] + 0.05), P[1] - 0.1, P[2]).applyMatrix4(mesh.userData.tilt.matrixWorld); this.sparks.emit(_a, _c.copy(c.vel).multiplyScalar(0.7 + Math.random() * 0.2).addScaledVector(c.up(_b), 0.5 + Math.random()).add(_b.set(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(2))); } // the peg touches down
    if (c.hit) { const h = c.hit; if (h.scrape > 5) { const k = Math.min(6, 1 + h.scrape * 0.1); for (let i = 0; i < k; i++) { _b.copy(c.vel).multiplyScalar(0.55 + Math.random() * 0.4).addScaledVector(h.n, 1 + Math.random() * 3.5).add(_c.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(4)); this.sparks.emit(h.p, _b); } }
      if (h.v > 10 && !(c.partsT > this.t)) { c.partsT = this.t + 0.8; const k = h.v > 16 ? 1 : 0.45; this.debris.on = c.lastSample; this.debris.burst(c, h, Math.round(26 * k), c.paint); this.debris.glass(h.p, h.n, c.vel, 22 * k); for (let i = 0; i < 46 * k; i++) this.sparks.emit(h.p, _b.copy(c.vel).multiplyScalar(0.4 + Math.random() * 0.55).addScaledVector(h.n, Math.random() * 5).add(_c.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(11))); }
      if (h.v > 6) for (let i = 0; i < 6; i++) this.smoke.emit(h.p, _b.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(4).addScaledVector(c.vel, 0.3), { life: 1.1, s0: 0.4, s1: 2.4, a: 0.3, c: [0.55, 0.52, 0.48] }); }
    if (c.justLanded > 0.25) for (const w of ws) { at(w).addScaledVector(c.up(_b), -0.6); if (c.justLanded > 0.6) for (let i = 0; i < 5; i++) this.sparks.emit(_a, _c.copy(c.vel).multiplyScalar(0.6 + Math.random() * 0.3).add(_b.set(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(6))); for (let i = 0; i < 4; i++) this.smoke.emit(_a, _c.copy(c.vel).multiplyScalar(0.45).add(_b.set(Math.random() - 0.5, 0.2, Math.random() - 0.5).multiplyScalar(5)), { life: 1, s0: 0.4, s1: 2.8, a: 0.34 * c.justLanded, c: [0.62, 0.6, 0.57] }); }
  }
  update(dt, h, sun) { this.t += dt; this.flameM.uniforms.t.value = this.t; this.flameM.uniforms.k.value = 1 + U.fogP.value[2]; this.smoke.m.uniforms.h.value = h / 2; this.smoke.m.uniforms.light.value.copy(sun); { const s = this.smoke.m.uniforms, k = this.chips.m.uniforms; k.h.value = s.h.value; k.light.value.copy(sun); } this.smoke.update(dt); this.chips.update(dt); this.sparks.update(dt); this.debris.update(dt); this.skids.flush(); this.trails.flush(); }
  glass(p, n, vel, count) { this.debris.glass(p, n, vel, Math.round(count)); }
  clear() { this.smoke.clear(); this.chips.clear(); this.skids.clear(); this.trails.clear(); this.debris.clear(); for (const q of this.sparks.P) q.life = 0; }
}
