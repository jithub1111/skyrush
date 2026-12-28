// The ground of the mountains and the desert: scanned rock, scree, dirt, sand, dried mud and sandstone (made by tools/rock/tex.py), laid on every slope from
// the side it faces, and the loose rocks, ledges and plants that stand on it.
import * as THREE from 'three';
import { noiseTex } from './citymats.js';

// ---------- the six surfaces, as layers of two pictures: colour with height, and slope ----------
const N = 6; let TEX = null;
export function groundTex(phone) {
  if (TEX) return TEX; const make = (cs, fill) => { const d = new Uint8Array(4 * N); for (let i = 0; i < N; i++) d.set(fill[i] || fill[0], i * 4); const t = new THREE.DataArrayTexture(d, 1, 1, N); t.colorSpace = cs; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = phone ? 4 : 8; t.needsUpdate = true; return t; };
  TEX = { c: make(THREE.SRGBColorSpace, [[143, 142, 139, 160], [138, 137, 134, 80], [160, 142, 104, 130], [178, 140, 97, 115], [146, 113, 84, 170], [180, 113, 74, 155]]), n: make(THREE.NoColorSpace, [[128, 128, 128, 255]]) };
  const get = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; }), rest = () => new Promise((r) => setTimeout(r, 0));
  TEX.ready = (async () => { // cut into tiles bit by bit, so nothing stutters
    const [a, b] = await Promise.all(['./textures/ground.jpg', './textures/ground_n.jpg'].map(get)), s = phone ? 512 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d', { willReadFrequently: true }), A = new Uint8Array(s * s * 4 * N), B = new Uint8Array(s * s * 4 * N), w = a.width / 3;
    for (let i = 0; i < N; i++) { const cut = (m) => { g.drawImage(m, (i % 3) * w, Math.floor(i / 3) * w, w, w, 0, 0, s, s); return g.getImageData(0, 0, s, s).data; }, o = i * s * s * 4; const c = cut(a); await rest(); const n = cut(b); for (let k = 0; k < c.length; k += 4) { A[o + k] = c[k]; A[o + k + 1] = c[k + 1]; A[o + k + 2] = c[k + 2]; A[o + k + 3] = n[k + 2]; B[o + k] = n[k]; B[o + k + 1] = n[k + 1]; B[o + k + 3] = 255; } await rest(); }
    for (const [t, d] of [[TEX.c, A], [TEX.n, B]]) { t.dispose(); t.image = { data: d, width: s, height: s, depth: N }; t.needsUpdate = true; } })().catch(() => {});
  return TEX;
}
export const rockUniforms = (phone) => { const t = groundTex(phone); return { uGc: { value: t.c }, uGn: { value: t.n } }; };

// needs uNoise, uKind. p: metres of the region, P: of the world, W: the normal in the world. Everything comes back as colour (rgb) with height (a), and a change of the normal
export const rockGLSL = (phone) => (phone ? '\n#define LITE\n' : '') + `
  precision highp sampler2DArray;
#ifdef LITE
  const float EDGE = 0.16;
#else
  const float EDGE = 0.04;
#endif
  uniform sampler2DArray uGc, uGn; vec3 gX, gY;
  float desertAt(vec2 p) { if (uKind < 0.5) return smoothstep(620.0, 260.0, p.y + 110.0 * sin(p.x / 310.0) + 50.0 * sin(p.x / 127.0 + 1.0)) * smoothstep(5080.0, 5420.0, p.x); return uKind > 1.5 ? smoothstep(5750.0, 6250.0, p.x) : 0.0; }
  vec4 lay(vec2 u, vec2 a, vec2 b, float l, float k, float s, inout vec2 n) { vec4 t = textureGrad(uGc, vec3(u * k, l), a * k, b * k); n += (textureGrad(uGn, vec3(u * k, l), a * k, b * k).rg * 2.0 - 1.0) * s; return t; }
  vec4 flat2(vec3 P, float l, float m, vec3 mean, inout vec3 dn) { vec2 n = vec2(0.0); vec4 a = lay(P.xz, gX.xz, gY.xz, l, 1.0 / m, 1.0, n); vec2 q = mat2(0.83, 0.56, -0.56, 0.83) * P.xz, qx = mat2(0.83, 0.56, -0.56, 0.83) * gX.xz, qy = mat2(0.83, 0.56, -0.56, 0.83) * gY.xz; vec4 b = textureGrad(uGc, vec3(q / (m * 5.3), l), qx / (m * 5.3), qy / (m * 5.3)); dn = vec3(n.x, 0.0, n.y); return vec4(a.rgb * mix(vec3(1.0), b.rgb / mean, 0.65), a.a * 0.7 + b.a * 0.3); }
  vec4 face(vec2 u, vec2 a, vec2 b, float l, float m, vec3 mean, inout vec2 n) { vec4 t = lay(u, a, b, l, 1.0 / m, 1.05, n);
#ifdef LITE
    vec4 v = textureGrad(uGc, vec3((u + 0.37 * m) * 0.163 / m, l), a * 0.163 / m, b * 0.163 / m); n *= 1.35;
#else
    vec4 v = lay(u + 0.37 * m, a, b, l, 0.163 / m, 1.0, n);
#endif
    return vec4(t.rgb * mix(vec3(1.0), v.rgb / mean, 0.85), t.a * 0.6 + v.a * 0.4); }
  vec4 cliff(vec3 P, vec2 p, vec3 W, float ds, vec4 n1, out vec3 dn) { // rock seen from the side, its beds level in the desert and slanting in the mountains
    float v = P.y + (0.16 * p.x + 0.09 * p.y) * (1.0 - ds) + 3.0 * (n1.b - 0.5), sl = 1.0 - ds; vec2 ax = vec2(dot(gX.xz, vec2(1.0)), dot(gY.xz, vec2(1.0))); float l = ds > 0.5 ? 5.0 : 0.0, m = ds > 0.5 ? 11.0 : 7.5; vec3 mean = ds > 0.5 ? vec3(0.545, 0.188, 0.077) : vec3(0.279, 0.274, 0.264);
    float dx = dFdx(v), dy = dFdy(v); vec2 w = pow(abs(W.xz) + 0.001, vec2(5.0)); w /= w.x + w.y; vec4 c = vec4(0.0); dn = vec3(0.0);
    if (w.x > EDGE) { vec2 n = vec2(0.0); c += face(vec2(P.z, -v), vec2(gX.z, -dx), vec2(gY.z, -dy), l, m, mean, n) * w.x; dn += vec3(0.0, -n.y, n.x) * w.x; }
    if (w.y > EDGE) { vec2 n = vec2(0.0); c += face(vec2(P.x, -v), vec2(gX.x, -dx), vec2(gY.x, -dy), l, m, mean, n) * w.y; dn += vec3(n.x, -n.y, 0.0) * w.y; }
    c /= step(EDGE, w.x) * w.x + step(EDGE, w.y) * w.y; vec4 far = texture2D(uNoise, vec2(p.x + p.y, P.y * 0.6) / 150.0), run = texture2D(uNoise, vec2((p.x - p.y) / 23.0, P.y / 210.0));
    vec3 tint; if (ds > 0.5) { float b = texture2D(uNoise, vec2(0.31, v / 118.0)).g, b2 = texture2D(uNoise, vec2(0.71, v / 37.0)).g; tint = mix(vec3(0.62, 0.72, 0.80), vec3(0.88, 1.75, 2.75) * 0.72, smoothstep(0.56, 0.66, b)); tint = mix(tint, vec3(0.40, 0.42, 0.5), smoothstep(0.46, 0.34, b2) * 0.7); tint = mix(tint, tint * vec3(0.55, 0.6, 0.7), smoothstep(0.58, 0.72, run.g) * 0.6); }
    else tint = mix(vec3(0.94, 0.82, 0.66), vec3(0.62, 0.61, 0.62), smoothstep(0.38, 0.62, far.g)) * mix(1.0, 0.62, smoothstep(0.55, 0.7, run.g) * 0.8); // rust and grey, and dark streaks where water runs down
    c.rgb *= tint * (0.42 + 0.85 * smoothstep(0.1, 0.75, c.a)); return c; }
  vec3 moon(vec3 c, vec3 W, vec3 d, float k) { return c * vec3(0.055, 0.075, 0.125) * (0.25 + 0.75 * max(0.0, dot(normalize(W + d), vec3(0.42, 0.74, 0.52)))) * k; }
  float over(float m, float h) { return smoothstep(0.35, 0.65, m + (h - 0.5) * 0.7); } // one surface comes out from under the other first where it is high
  vec4 land(vec3 P, vec2 p, vec3 W, float ds, float px, vec4 n0, vec4 n1, vec4 n2, vec4 n3, vec3 grass, float dirt, out vec3 dn) { // all of it together; dirt: the bare strip beside a road
    float up = W.y + (n1.g - 0.5) * 0.10, k = clamp(1.0 - px * 0.12, 0.35, 1.0); vec3 dA = vec3(0.0), dB; vec4 a, b; dn = vec3(0.0);
    if (ds > 0.5) { a = flat2(P, 3.0, 6.0, vec3(0.467, 0.272, 0.123), dA); a.rgb *= vec3(0.74, 0.72, 0.78) * (0.78 + 0.5 * n1.g); float mud = smoothstep(0.52, 0.60, n2.g * 0.7 + n1.b * 0.35) * smoothstep(0.93, 0.98, up) * (1.0 - dirt); if (mud > 0.01) { b = flat2(P, 4.0, 5.0, vec3(0.293, 0.169, 0.09), dB); b.rgb *= vec3(1.2, 1.1, 1.05); float w = over(mud, 1.0 - a.a); a = mix(a, b, w); dA = mix(dA, dB, w); } }
    else { a = flat2(P, 2.0, 4.4, vec3(0.369, 0.289, 0.148), dA); float gr = smoothstep(0.32, 0.55, n1.g * 0.55 + n3.g * 0.5) * smoothstep(0.76, 0.90, up) * (1.0 - dirt); a.rgb *= vec3(0.56, 0.50, 0.55) * (0.7 + 0.6 * n1.g); a.rgb = mix(a.rgb, grass * (0.75 + 0.5 * a.a), gr * 0.88); }
    float sc = max(smoothstep(0.90, 0.78, up), max(dirt * 0.5, smoothstep(0.55, 0.68, n1.b * 0.5 + n2.g * 0.5) * 0.52)); if (sc > 0.02) { b = flat2(P, 1.0, 3.2, vec3(0.259, 0.253, 0.244), dB); b.rgb *= ds > 0.5 ? vec3(1.30, 0.72, 0.46) : vec3(0.86, 0.78, 0.68); b.rgb *= 0.35 + 1.1 * b.a; float w = over(sc, b.a); a = mix(a, b, w); dA = mix(dA, dB, w); }
    float r = smoothstep(0.80, 0.66, up); if (r > 0.01) { b = cliff(P, p, W, ds, n1, dB); float w = over(r, b.a * 0.6 + 0.2); a = mix(a, b, w); dA = mix(dA, dB * 1.25, w); }
    dn = dA * k; return a; }`;

// ---------- loose rocks: a ball cut flat by many planes, so it has corners and sides like broken stone ----------
const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function rockGeometry(seed, detail, beds = 0) {
  const r = rnd(seed * 7919 + 13), P = Array.from({ length: 15 }, () => { const u = r() * 2 - 1, a = r() * 6.283, w = Math.sqrt(1 - u * u); return [w * Math.cos(a), u, w * Math.sin(a), 0.62 + 0.32 * r()]; }), g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, key = new Map(), idx = [], V = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 1e4) + '_' + Math.round(y * 1e4) + '_' + Math.round(z * 1e4); let n = key.get(k); if (n === undefined) { let m = 1.05; for (const q of P) { const d = x * q[0] + y * q[1] + z * q[2]; if (d > 0.05) m = Math.min(m, q[3] / d); } m *= 1 + 0.03 * Math.sin(x * 9 + seed) * Math.sin(z * 11 + y * 7); if (beds) { const t = y * m * beds, f = t - Math.floor(t), o = Math.abs(Math.sin(Math.floor(t) * 12.9 + seed)); const s = 1 - 0.2 * o - 0.14 * Math.exp(-((f - 0.04) ** 2) * 90); V.push(x * m * s, y * m, z * m * s); } else V.push(x * m, y * m, z * m); key.set(k, (n = V.length / 3 - 1)); } idx.push(n); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}
export function rockMaterial(phone, kind) { // kind: the uniform that says which region
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 }), noise = noiseTex();
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uNoise: { value: noise } }, rockUniforms(phone), kind);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBed;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBed = 0.0;\n #ifdef USE_INSTANCING\n vBed = fract(instanceMatrix[3].x * 0.173 + instanceMatrix[3].z * 0.311);\n #endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uNoise; uniform float uKind; uniform vec4 uTurn; varying float vBed; vec3 gD, gE;${rockGLSL(phone)}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n { vec3 P = vFogW + cameraPosition, W = normalize(vNormal * mat3(viewMatrix)); vec2 p = vec2(dot(uTurn.xy, P.xz), dot(uTurn.zw, P.xz)); gX = dFdx(P); gY = dFdy(P); vec4 n1 = texture2D(uNoise, p / 31.0 + 0.37); float ds = desertAt(p); vec3 dB, dA = vec3(0.0); vec4 a = cliff(P + vec3(0.0, vBed * 7.0, 0.0), p, W, ds, n1, dB); float t = smoothstep(0.72, 0.93, W.y); if (t > 0.01) { vec4 b = ds > 0.5 ? flat2(P, 3.0, 6.0, vec3(0.467, 0.272, 0.123), dA) * vec4(0.72, 0.62, 0.58, 1.0) : flat2(P, 0.0, 6.0, vec3(0.279, 0.274, 0.264), dA) * vec4(0.95, 0.9, 0.8, 1.0); a = mix(a, b, t * 0.75); dB = mix(dB, dA, t); } diffuseColor.rgb *= a.rgb * (0.85 + 0.3 * vBed); gD = dB; gE = moon(diffuseColor.rgb, W, dB, uFogP.z); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gE;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + mat3(viewMatrix) * (gD * 1.1 + vec3(0.0, 0.7, 0.0)));'); };
  return m;
}
// the painted mountains on the horizon: too far for stones, but with gullies, bare rock, scree and, towards the desert, red beds
export function hillMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.7 }), noise = noiseTex();
  m.onBeforeCompile = (sh) => { sh.uniforms.uNoise = { value: noise }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; vec3 hN;')
    .replace('#include <color_fragment>', `#include <color_fragment>\n { vec3 P = vFogW + cameraPosition, W = normalize(vNormal * mat3(viewMatrix)); vec2 q = P.xz + 260.0 * (texture2D(uNoise, P.zx / 5200.0).gb - 0.5); vec4 a = texture2D(uNoise, q / 2300.0), b = texture2D(uNoise, q.yx / 610.0), d = texture2D(uNoise, vec2((P.x + P.z) / 380.0, P.y / 260.0)); vec2 e = vec2(9.0 / 2300.0, 0.0); float h = abs(a.g - 0.5), hx = abs(texture2D(uNoise, q / 2300.0 + e.xy).g - 0.5), hz = abs(texture2D(uNoise, q / 2300.0 + e.yx).g - 0.5); hN = (vec3(h - hx, 0.0, h - hz) * 9.0 + vec3(b.g - 0.5, 0.0, b.b - 0.5) * 0.9) * smoothstep(15.0, 170.0, P.y);
      float up = normalize(W + hN * 0.5).y, ds = max(smoothstep(-2600.0, -4200.0, P.z) * smoothstep(-1500.0, 1000.0, P.x), smoothstep(5200.0, 6200.0, P.x) * smoothstep(900.0, 200.0, P.z)), r = smoothstep(0.93, 0.74, up + 0.16 * (b.g - 0.5)) * smoothstep(20.0, 120.0, P.y); vec3 rock = mix(vec3(0.20, 0.18, 0.155), vec3(0.115, 0.11, 0.105), smoothstep(0.35, 0.65, d.g)) * (0.7 + 0.6 * b.g), red = mix(vec3(0.36, 0.17, 0.085), vec3(0.42, 0.27, 0.17), smoothstep(0.45, 0.6, texture2D(uNoise, vec2(0.3, P.y / 210.0)).g)) * (0.65 + 0.7 * b.g), g = mix(diffuseColor.rgb * vec3(1.25, 1.0, 0.9), vec3(0.17, 0.145, 0.085), smoothstep(0.4, 0.62, b.b)); diffuseColor.rgb = mix(mix(g, vec3(0.33, 0.21, 0.115), ds), mix(rock, red, ds), max(r, ds * 0.35)); }`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + mat3(viewMatrix) * hN * 0.8);'); }; return m;
}
