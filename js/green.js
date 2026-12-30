// The green of the city: the lawn (a scanned one on the ground, and real blades round the camera) and the palms of Goldcoast.
import * as THREE from 'three';
import { noiseTex } from './citymats.js';
import { HOMES } from './estate.js';
import * as Land from './land.js';

// ---------- blades of grass round the camera ----------
const M = 64;
export class Lawn {
  constructor(scene, city, phone) { Object.assign(this, { scene, city, phone, cell: phone ? 0.9 : 1.25, on: false }); this.plots = HOMES.map((h) => [h.at[0] * 100 + 50, h.at[1] * 100 + 50]); }
  make() {
    const { phone } = this, r = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(5), F = THREE.DataUtils.toHalfFloat, I = []; this.F = F; this.data = new Uint16Array(M * M * 4); const t = (this.tex = new THREE.DataTexture(this.data, M, M, THREE.RGBAFormat, THREE.HalfFloatType)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; this.key = new Int32Array(M * M).fill(-1e9); this.good = new Uint8Array(M * M); this.sum = 0;
    // two rings: close by densely, further out in a wider mesh, moved forward to where the camera looks
    for (const [n, st] of phone ? [[46, 0.2], [80, 0.5]] : [[100, 0.17], [150, 0.42]]) { const C = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i - n / 2, z = j - n / 2, d = Math.hypot(x, z); if (d < n / 2) C.push([d, x, z]); } C.sort((a, b) => a[0] - b[0]); for (const [, x, z] of C) I.push(x, z, st, n * st / 2); }
    const g = new THREE.InstancedBufferGeometry(), p = [], b = []; for (let i = 0; i < (phone ? 5 : 6); i++) { const a = r() * 6.283, h = 0.07 + 0.07 * r(), ox = r(), oz = r(), q = 0.0055 + 0.004 * r(), lean = 0.2 + 0.8 * r(); for (const [s, t] of [[-1, 0], [1, 0], [0, 1]]) { p.push(ox, oz, a); b.push(s * q * (phone ? 1.4 : 1.1), t, h, lean); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('bl', new THREE.Float32BufferAttribute(b, 4)); g.setAttribute('ij', new THREE.InstancedBufferAttribute(new Float32Array(I), 4)); g.instanceCount = I.length / 4;
    const U = (this.U = { uMap: { value: t }, uW: { value: noiseTex() }, uAt: { value: new THREE.Vector4() }, uFw: { value: new THREE.Vector3() } }), m = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.8 }), S = (M * this.cell).toFixed(2), far = phone ? 20 : 31;
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uFogP, uAt; uniform vec3 uFw; uniform sampler2D uMap, uW; attribute vec4 bl, ij; varying vec4 vC; float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal; { vec2 c = floor(uAt.xz / ij.z) + ij.xy; objectNormal = normalize(vec3((h1(mod(c, 517.0) + position.xy) - 0.5) * 0.7, 1.0, (h1(mod(c.yx, 511.0) + position.xy) - 0.5) * 0.7)); }')
        .replace('#include <begin_vertex>', `vec3 transformed; { bool wide = ij.z > 0.3; vec2 o0 = uAt.xz + (wide ? uFw.xz * ij.w * 0.62 : vec2(0.0)), c = floor(o0 / ij.z) + ij.xy, k = mod(c, 517.0), w = (c + position.xy + 0.7 * (vec2(h1(k), h1(k + 7.7)) - 0.5)) * ij.z; vec4 q = textureLod(uMap, w / ${S}, 0.0); float d = distance(w, uAt.xz), r1 = h1(k + position.xy), r2 = h1(k.yx + position.xy * 3.1), n1 = textureLod(uW, w * 0.11, 0.0).g, n2 = textureLod(uW, w * 0.013 + 0.3, 0.0).b;
          float R = wide ? ${(far * 1.45).toFixed(1)} : ij.w, up = smoothstep(0.0, 0.16, q.g + (r1 - 0.5) * 0.14) * (1.0 - smoothstep(0.6, 1.0, max(distance(w, o0) / ij.w, d / R) + 0.2 * (r2 - 0.5))) * (1.0 - smoothstep(9.0, 26.0, uAt.y - q.r - uAt.w)), wild = q.b * step(0.55, r1 * 0.6 + n1 * 0.7);
          float hh = bl.z * (0.6 + 0.9 * n1) * (0.75 + 0.5 * r1) * up * (1.0 + 2.6 * wild), a = position.z + r1 * 6.283; vec2 e = vec2(cos(a), sin(a)), gust = vec2(0.7, 0.3) * (sin(uFogP.w * 1.4 + w.x * 0.5 + w.y * 0.35) * 0.16 + sin(uFogP.w * 3.7 + w.x * 2.3) * 0.05);
          vec2 o = vec2(-e.y, e.x) * bl.x * (1.0 + 0.10 * d) * step(0.001, up) + (e * bl.w * 0.75 + gust) * hh * bl.y; transformed = vec3(w.x + o.x, q.r + uAt.w + hh * bl.y - 0.012, w.y + o.y);
          vec3 lo = vec3(0.030, 0.056, 0.010), hi = mix(vec3(0.120, 0.215, 0.036), vec3(0.200, 0.255, 0.052), r2 * r2); vC.rgb = mix(lo, hi, bl.y) * (0.8 + 0.4 * r1); vC.rgb = mix(vC.rgb, vec3(0.34, 0.29, 0.13) * (0.35 + 0.65 * bl.y), max(wild * 0.6, step(0.90, r1) * 0.5) ); vC.rgb = mix(vC.rgb, vC.rgb * vec3(1.25, 1.08, 1.0), smoothstep(0.4, 0.7, n2)); vC.a = q.a; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC.rgb;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal; float faceDirection = 1.0;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vC.rgb * vec3(1.0, 0.72, 0.46) * vC.a * uFogP.z;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse += sunLit * diffuseColor.rgb * vec3(1.1, 1.15, 0.4) * 0.20 * pow(max(dot(normalize(vFogW), uSunDir), 0.0), 2.0);'); };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.name = 'lawn'; this.scene.add(this.mesh);
  }
  // one spot of the map: height, metres into the grass (under 0: none), how wild it grows, light of the street lamps
  spot(X, Z) {
    const o = SPOT; o[0] = o[2] = o[3] = 0; o[1] = -2; const L = Land.at(X, Z);
    if (!L) { const c = this.city, i = Math.floor(X / 100), j = Math.floor(Z / 100), n = c.lotN; if (i < -n || j < -n || i >= n || j >= n || X < -1690 || !c.lots[((j + n) * 2 * n + i + n) * 4] || this.plots.some(([x, z]) => Math.abs(x - X) < 45 && Math.abs(z - Z) < 45)) return o; o[1] = Math.min(X - i * 100, 100 - X + i * 100, Z - j * 100, 100 - Z + j * 100) - 13.5; return o; }
    if (L.id === 'bay') return o; const [x, z] = L.turn.out(X, Z), F = L.cfg; if (x > F.high || F.free?.(x, z) || L.paved(x, z)) return o; const [gx, gz] = L.toGrid(x, z), b = 100, s = L.nearStreet(gx, gz), D = L.DIST, home = gx > D.i0 * b && gx < D.i1 * b && gz > D.j0 * b && gz < D.j1 * b || x < 2150; let e = s.kind ? s.e : 90, g = e - (s.kind === 3 ? 2.3 : 2.6); o[0] = L.height(x, z); if (g < -2) return o;
    if (home) { if (L.t === 2 || L.t === 1 && gx < 3300 && gz < -100) return o; if ((!L.t || gx > 3300 && gz > -100) && e < 9.5 && s.kind < 3) { const i = Math.abs(gx - Math.round(gx / b) * b), j = Math.abs(gz - Math.round(gz / b) * b), al = i < j ? gz : gx; g = Math.min(g, Math.abs(Math.abs(al / b - Math.floor(al / b) - 0.5) * 100 - 24) - 1.8); } } // no lawn on the drives
    else o[2] = Math.min(1, Math.max(0, (e - 16) / 54));
    const lk = L.LAKE, q = Math.hypot((gx / b - lk.i) / lk.a, (gz / b - lk.j) / lk.b); g = Math.min(g, (q - 1.12) * 100 * Math.min(lk.a, lk.b)); const c = L.nearCanyon(x, z, 30); if (c) g = Math.min(g, c.d - 13); if (L.desert(x, z) > 0.4) g = -2; o[1] = g;
    if (s.kind) { const sp = s.kind === 1 ? 50 : 25; o[3] = 85 / (e * e + sp * sp * 0.09 + 58) * Math.exp(-e * e * 0.007); } return o;
  }
  // what a tyre at a spot of the map stands on, as in GROUND (physics.js): 2 the lawn, 1 the bare ground of the mountains and the desert, 0 streets and pavements
  under(x, y, z) {
    const g = this.spot(x, z)[1], L = Land.at(x, z); if (!L) return g > 0 && y < 3 ? 2 : 0; if (L.id === 'bay') return 0; if (g > 0) return 2;
    const [a, b] = L.turn.out(x, z), s = L.nearStreet(...L.toGrid(a, b)), c = Land.nearCanyon(x, z, 40); if (c && c.d < 9 || L.paved(a, b) || L.cfg.free?.(a, b) || Land.onCanyon(x, z, 9)) return 0; return a > L.cfg.high || !s.kind || s.e > 14 && L.desert(a, b) > 0.4 ? 1 : 0;
  }
  frame(cam, fw, on) {
    if (!on) { if (this.mesh) this.mesh.visible = false; return; } if (!this.mesh) this.make(); const { cell, key, data, good, F } = this, n = M / 2 - 1, ci = Math.round(cam.x / cell + fw.x * n * 0.5), cj = Math.round(cam.z / cell + fw.z * n * 0.5), first = key[0] === -1e9; let left = first ? 1e9 : this.phone ? 90 : 180, ch = false;
    if (this.base === undefined || Math.abs(cam.y - this.base) > 60) { this.base = Math.round(cam.y); key.fill(-1e9); left = 1e9; }
    if (ci !== this.ci || cj !== this.cj || this.more) { this.ci = ci; this.cj = cj; this.more = false; for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { const o = ((j % M) + M) % M * M + ((i % M) + M) % M, k = i * 65536 + j; if (key[o] === k) continue; ch = true; if (left-- < 0) { this.more = true; key[o] = -1e9; data[o * 4 + 1] = NONE; this.sum -= good[o]; good[o] = 0; continue; } key[o] = k; const s = this.spot((i + 0.5) * cell, (j + 0.5) * cell), g = Math.max(-2, Math.min(3, s[1])); data[o * 4] = F(s[0] - this.base); data[o * 4 + 1] = F(g); data[o * 4 + 2] = F(s[2]); data[o * 4 + 3] = F(s[3]); const y = g > 0 ? 1 : 0; this.sum += y - good[o]; good[o] = y; } }
    if (ch) this.tex.needsUpdate = true; this.mesh.visible = this.sum > 0; this.U.uAt.value.set(cam.x, cam.y, cam.z, this.base); const l = Math.hypot(fw.x, fw.z) || 1; this.U.uFw.value.set(fw.x / l, 0, fw.z / l);
  }
}
const SPOT = [0, 0, 0, 0], NONE = THREE.DataUtils.toHalfFloat(-2);

// ---------- palms ----------
// one mesh with everything: the picture textures/palm.webp holds the leaves and the bark (tools/green/palm.py)
export function palmMaterial() {
  const map = new THREE.TextureLoader().load('./textures/palm.webp'); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.62, envMapIntensity: 0.7 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uFogP;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23, T = uFogP.w, k = uv.x < 0.62 || uv.y > 0.52 ? length(position.xz) : 0.0, y = position.y / 12.0, s = sin(T * 0.8 + ph); transformed.xz += vec2(0.16, 0.08) * s * y * y; transformed.y += k * (0.030 * sin(T * 1.7 + ph + position.x * 1.3 + position.z) + 0.012 * sin(T * 4.3 + position.x * 3.0)); transformed.xz += vec2(0.05, 0.03) * k * sin(T * 1.3 + ph + position.z); }
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n bool leaf = vMapUv.x < 0.62 || vMapUv.y > 0.52; if (leaf) { vec2 tx = dFdx(vMapUv * 1024.0), ty = dFdy(vMapUv * 1024.0); diffuseColor.a *= 1.0 + 0.30 * max(0.0, 0.5 * log2(max(dot(tx, tx), dot(ty, ty)))); if (!gl_FrontFacing) diffuseColor.rgb *= vec3(0.78, 0.84, 0.55); }') // far away the thin leaflets keep their weight
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if (leaf) { normal = normalize(vNormal); nonPerturbedNormal = normal; }')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n if (leaf) reflectedLight.directDiffuse += sunLit * diffuseColor.rgb * vec3(1.1, 1.1, 0.35) * 0.30 * pow(max(dot(normalize(vFogW), uSunDir), 0.0), 2.0);'); };
  return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// kind 0: a feather palm, 9 m, leaning; 1: a fan palm, 13 m, with a skirt of dead leaves
export function palmGeometry(kind, lo) {
  const r = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(kind ? 91 : 37), P = [], N = [], T = [], K = [], H = kind ? 13 : 9, bend = (y) => (kind ? 0.35 : 1.15) * (y / H) ** 2.2, top = V(bend(H), H, 0);
  const tri = (a, b, c) => { for (const [p, n, u, k] of [a, b, c]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push(u[0], u[1]); K.push(k[0], k[1], k[2]); } }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  { const n = lo ? 5 : 9, m = lo ? 3 : kind ? 9 : 8, R = (y) => kind ? 0.17 + 0.05 * (1 - y / H) + 0.20 * Math.exp(-y / 0.55) : 0.115 + 0.05 * (1 - y / H) + 0.15 * Math.exp(-y / 0.45) + 0.05 * Math.exp(-((y - H) ** 2) / 0.2), u0 = kind ? 0.8155 : 0.628, du = 0.183, at = (i, j) => { const y = lo ? H * i / m : i < 2 ? i * 0.5 : 0.5 + (H - 0.5) * (i - 1) / (m - 1), a = j / n * 6.2832, q = R(y), t = Math.max(0.55, Math.min(1, 0.55 + y * 0.5)); return [V(bend(y) + Math.cos(a) * q, y, Math.sin(a) * q), V(Math.cos(a), 0.05, Math.sin(a)), [u0 + du * (j / n), 0], [t, t, t]]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); a[2][1] = b[2][1] = 0.002; c[2][1] = d[2][1] = 0.498; quad(a, d, c, b); } }
  // a leaf: a strip folded along its middle, sinking under its own weight. e: how steeply it starts, dr: how much it sinks, uv: its place in the picture
  const leaf = (az, e, L, w, dr, fold, [u, hu, v0, v1], m, tone, twist, from, soft = 0.55) => {
    const p = from.clone(), S = []; for (let i = 0; i <= m; i++) { const t = i / m, a = e - dr * t ** 1.35, d = V(Math.cos(az) * Math.cos(a), Math.sin(a), Math.sin(az) * Math.cos(a)), s = V(-Math.sin(az), 0, Math.cos(az)), n = s.clone().cross(d).normalize(); if (n.y < 0 && a < 1.5) n.negate(); s.applyAxisAngle(d, twist * t); n.applyAxisAngle(d, twist * t); S.push({ p: p.clone(), s, n, t }); p.addScaledVector(d, L / m); }
    const out = (q, n) => q.clone().sub(top).setY((q.y - top.y) * 0.5 + 0.9).normalize().lerp(n, 1 - soft).normalize(), shade = (t) => { const k = 0.42 + 0.62 * Math.min(1, t * 1.8); return [tone[0] * k, tone[1] * k, tone[2] * k]; };
    for (let i = 0; i < m; i++) { const A = S[i], B = S[i + 1]; for (const s of [-1, 1]) { const pt = (Q, x) => { const f = fold * (0.7 + 0.5 * Q.t), q = Q.p.clone().addScaledVector(Q.s, x * s * w * Math.cos(f)).addScaledVector(Q.n, -x * w * Math.sin(f)), n = Q.n.clone().addScaledVector(Q.s, x * s * 0.35).normalize(); return [q, out(q, n), [u + x * s * hu, v0 + (v1 - v0) * Q.t], shade(Q.t)]; }, a = pt(A, 0), b = pt(A, 1), c = pt(B, 1), d = pt(B, 0), up = V(0, 0, 0).subVectors(b[0], a[0]).cross(V(0, 0, 0).subVectors(d[0], a[0])).dot(A.n) > 0; if (up) quad(a, b, c, d); else quad(a, d, c, b); } } };
  if (!kind) { const n = lo ? 13 : 27; for (let q = 0; q < n; q++) { const t = (q + 0.5) / n, g = 0.86 + 0.26 * r(), old = t > 0.8 ? (t - 0.8) * 3 : 0; leaf(q * 2.39996 + 0.25 * r(), 1.38 - 1.75 * t ** 1.15 + 0.12 * (r() - 0.5), (3.2 + 1.1 * Math.sin(Math.min(1, t * 1.5) * 1.57)) * (0.93 + 0.14 * r()), lo ? 0.92 : 0.80, 1.05 + 0.55 * r(), lo ? 0.35 : 0.30 + 0.35 * t, [0.1875, 0.1855, 0.004, 0.972], lo ? 3 : 7, [g * (1 + old), g * (1 + old * 0.35), g * (1 - old * 0.3)], (r() - 0.5) * 0.9, top); }
    if (!lo) { for (let q = 0; q < 5; q++) leaf(q * 1.257 + 0.5, -0.75 - 0.3 * r(), 2.7, 0.62, 0.7, 0.8, [0.5, 0.12, 0.004, 0.985], 4, [0.95, 0.9, 0.85], 0.4, top.clone().add(V(0, -0.12, 0)), 0.3);
      for (let q = 0; q < 7; q++) { const g = new THREE.IcosahedronGeometry(0.13, 1), a = q * 0.95 + r(), c = V(top.x + Math.cos(a) * 0.27, H - 0.22 - 0.2 * r(), Math.sin(a) * 0.27), p = g.attributes.position; for (let i = 0; i < p.count; i += 3) tri(...[0, 1, 2].map((k) => { const v = V(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); return [v.clone().add(c), v.clone().normalize(), [0.72, 0.25], q % 3 ? [0.55, 0.62, 0.22] : [0.75, 0.5, 0.25]]; })); } } }
  else { const n = lo ? 16 : 36; for (let q = 0; q < n; q++) { const t = (q + 0.5) / n, g = 0.88 + 0.26 * r(), old = t > 0.78 ? (t - 0.78) * 3.4 : 0; leaf(q * 2.39996 + 0.3 * r(), 1.40 - 2.25 * t + 0.15 * (r() - 0.5), (2.15 + 0.35 * r()) * (0.82 + 0.18 * Math.min(1, t * 3)), lo ? 1.12 : 0.98, 0.45 + 0.5 * r(), 0.25 + 0.25 * r(), [0.8125, 0.186, 0.565, 0.998], lo ? 2 : 4, [g * (1 + old * 0.9), g * (1 + old * 0.25), g * (1 - old * 0.3)], (r() - 0.5) * 1.0, top); }
    const k = lo ? 6 : 20; for (let q = 0; q < k; q++) { const y = H - 0.25 - 1.9 * (q / k); leaf(q * 2.39996, -1.05 - 0.25 * r(), 1.5 + 0.3 * r(), lo ? 0.9 : 0.66, 0.35, 0.5, [0.8125, 0.186, 0.565, 0.998], lo ? 1 : 2, [1.45 + 0.35 * r(), 0.72 + 0.1 * r(), 0.85], (r() - 0.5) * 0.5, V(bend(y), y, 0), 0.25); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return g;
}
