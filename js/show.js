// Race-night spectacle: crowds behind the barriers, light arches over the track, searchlights and fireworks.
import * as THREE from 'three';
import { Herd } from './cull.js';
import { U } from './env.js';
import { rng } from './citymats.js';
import { curb, KERB } from './land.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;
function crowdTex() { // four strips of nine people, rendered ahead of time (tools/crowd)
  const t = new THREE.TextureLoader().load('./textures/crowd.webp'); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function crowdMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: crowdTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.8 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uFogP; varying vec2 vCu; varying float vCs; varying float vCr;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o = instanceMatrix[3].xyz; float s = fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5); vCs = s; vCr = step(0.8, o.y) * uFogP.z; float t = uFogP.w; float hop = max(0.0, sin(t * (4.0 + s * 3.0) + s * 40.0 + position.x * 1.3)); transformed.y += hop * 0.07 * step(0.35, s) * position.y; transformed.x += sin(t * 2.1 + s * 30.0 + position.x) * 0.03 * position.y; vCu = uv; }`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n { float s = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5); vMapUv = vec2((s > 0.5 ? uv.x : 1.0 - uv.x) * 0.56 + 0.44 * fract(s * 91.7), (floor(fract(s * 7.31) * 4.0) + 1.0 - uv.y) / 4.0); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCu; varying float vCs; varying float vCr;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.55));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
       totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.70) * 0.55 * vCr * (0.35 + 0.65 * vCu.y); // under the roof lights
       { float k = floor(vCu.x * 5.0), h = fract(sin(k * 91.7 + vCs * 413.0) * 4375.5), tt = uFogP.w * 0.55 + h * 19.0, f = step(0.965, fract(sin(floor(tt * 7.0) * 12.9 + h * 311.0) * 4375.5)); // camera flashes
         float d = length((fract(vec2(vCu.x * 5.0, 0.0)) - vec2(0.5, 0.0)) * vec2(0.86, 0.0) + vec2(0.0, (vCu.y - 0.74) * 2.05)); totalEmissiveRadiance += vec3(0.85, 0.92, 1.0) * f * smoothstep(0.13, 0.0, d) * 22.0 * (0.15 + uFogP.z); }`);
  };
  return m;
}
// ---------- grandstands ----------
const SL = 26, SR = 7, SD = 0.85, SH = 0.48; // length, rows, depth and height of a row
export function planStands(path) { // picks flat, straight stretches at street level; the city clears the ground before it builds
  const S = path.samples, n = S.length, W2 = path.W / 2, out = [], c = new V3(); let last = -999, side = 1;
  const flat = (i) => { for (let k = -15; k <= 15; k += 3) { const q = S[i + k]; if (!q || q.pipe || q.brk || q.p.y > 1.2 || q.U.y < 0.995 || q.T.dot(S[i].T) < 0.9992) return false; } return true; };
  const room = (i, sd) => { c.copy(S[i].p).addScaledVector(S[i].R, sd * (W2 + 8)); for (let k = 0; k < n; k += 4) { const q = S[k]; if (Math.abs(k - i) < 26 || path.closed && Math.abs(k - i) > n - 26 || q.p.y > 14) continue; const x = q.p.x - c.x, z = q.p.z - c.z; if (x * x + z * z < (W2 + 17) ** 2) return false; } return true; };
  const put = (i, sd) => { if (out.length < 7 && flat(i) && room(i, sd)) { out.push({ i, sd, p: S[i].p.clone().addScaledVector(S[i].R, sd * (W2 + 3.6)), R: S[i].R.clone().multiplyScalar(sd), T: S[i].T.clone() }); return true; } return false; };
  for (const sd of [1, -1]) for (let i = 48; i < 110; i += 4) if (put(i, sd)) { last = i; break; }
  for (let i = 150; i < n - 30; i += 6) if (i - last > 230 && put(i, side)) { last = i; side = -side; }
  return out;
}
function standGeometry() { // x along the track, z away from it
  const col = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }, box = (w, h, d, x, y, z, c, rx = 0) => col(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c), P = [], D = SR * SD + 1;
  P.push(box(SL, 1.0, 0.16, 0, 0.5, 0.08, '#14161b')); for (let k = 0; k < SR; k++) { P.push(box(SL, 1.0 + k * SH, SD, 0, (1.0 + k * SH) / 2, 0.55 + (k + 0.5) * SD, k % 2 ? '#3a3f47' : '#333840')); for (let j = -1; j <= 1; j += 2) P.push(box(1.1, 1.02 + k * SH, SD, j * 6.5, (1.02 + k * SH) / 2, 0.55 + (k + 0.5) * SD - 0.01, '#c9a227')); }
  P.push(box(SL, 5.6, 0.14, 0, 2.8, D + 0.1, '#1a1d24')); for (const s of [-1, 1]) for (let k = 0; k < SR; k++) { const h = 1.25 + k * SH; P.push(box(0.12, h, SD, s * SL / 2, h / 2, 0.55 + (k + 0.5) * SD, '#1a1d24'), box(0.07, 0.06, SD * 1.14, s * SL / 2, h + 0.62, 0.55 + (k + 0.5) * SD, '#aeb4bd', -0.51), box(0.05, 0.62, 0.05, s * SL / 2, h + 0.3, 0.55 + (k + 0.5) * SD, '#aeb4bd')); } // the side steps up with the seats, so the crowd shows
  for (let j = -2; j <= 2; j++) { P.push(box(0.3, 8.2, 0.3, j * 6.2, 4.1, D + 0.35, '#20242c')); P.push(box(0.16, 0.16, 5.4, j * 6.2, 6.9, D - 2.3, '#20242c', 0.22)); }
  P.push(box(SL + 1.6, 0.2, D + 2.2, 0, 7.7, D / 2 - 0.4, '#23272f', -0.07)); return mergeGeometries(P);
}
const add = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });

export class Show {
  constructor(scene) {
    this.scene = scene; this.g = new THREE.Group(); scene.add(this.g); this.t = 0;
    this.crowdM = crowdMaterial();
    this.standM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25 }); this.standL = new THREE.MeshBasicMaterial({ fog: false });
    this.archM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uFogP: U.fogP, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } }, // chasing lights run up both sides
      vertexShader: 'varying float u; varying float s; varying float k; void main(){ u = uv.x; k = uv.y; vec4 w = instanceMatrix * vec4(position, 1.0); s = fract(w.x * 0.013 + w.z * 0.017); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec4 uFogP; uniform vec3 uA, uB; varying float u; varying float s; varying float k; void main(){ float c = abs(u - 0.5) * 2.0; float run = pow(0.5 + 0.5 * sin(c * 26.0 + uFogP.w * 9.0), 3.0); vec3 col = mix(uA, uB, step(0.5, s)); vec3 e = mix(col, vec3(1.0), 0.25 * run) * (0.55 + 1.9 * run); gl_FragColor = vec4(mix(col * 0.55 + 0.05, e * 3.0, smoothstep(0.0, 0.6, uFogP.z)), 1.0); }' });
    this.frameM = new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.4, metalness: 0.8 });
    // searchlights
    const cone = new THREE.CylinderGeometry(26, 1.2, 760, 20, 1, true).translate(0, 380, 0);
    this.beamM = add({ uniforms: { uFogP: U.fogP }, vertexShader: 'varying float h; varying vec3 n, v; void main(){ h = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec4 uFogP; varying float h; varying vec3 n, v; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 2.2); gl_FragColor = vec4(vec3(0.55, 0.68, 1.0) * 0.32 * uFogP.z, e * pow(1.0 - h, 1.6)); }' });
    this.beams = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(cone, this.beamM), a = i * 1.047 + 0.4; m.position.set(Math.sin(a) * (420 + 90 * (i % 3)), 40, 300 + Math.cos(a) * (420 + 90 * (i % 3))); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; });
    // fireworks: each burst is one draw call, animated on the graphics chip
    const n = 190, P = new Float32Array(n * 3), K = new Float32Array(n), r = rng(12); for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - z * z), s = 0.75 + 0.25 * r(); P.set([Math.cos(a) * q * s, z * s, Math.sin(a) * q * s], i * 3); K[i] = r(); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(P, 3)); fg.setAttribute('k', new THREE.BufferAttribute(K, 1));
    this.fire = Array.from({ length: 5 }, () => { const m = add({ uniforms: { t: { value: 9 }, col: { value: new THREE.Color() }, R: { value: 60 }, h: { value: 500 } }, vertexShader: 'attribute float k; uniform float t, R, h; varying float a; void main(){ float d = 1.0 - exp(-t * 2.6); vec3 p = position * R * d; p.y -= t * t * 5.0; a = pow(max(0.0, 1.0 - t / (1.6 + k * 0.9)), 1.4) * (t > 1.0 ? 0.45 + 0.55 * step(0.5, fract(k * 17.0 + t * 9.0)) : 1.0); vec4 q = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = clamp(1.5 * h / -q.z, 1.5, 14.0); }', fragmentShader: 'uniform vec3 col; uniform float t; varying float a; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(mix(col, vec3(1.0), exp(-t * 5.0)) * 6.0, a * smoothstep(1.0, 0.2, r)); }' }); const o = new THREE.Points(fg, m); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; scene.add(o); return o; });
    this.next = 1; this.fi = 0;
  }
  build(path, world, theme) {
    for (const o of [...this.g.children]) { this.g.remove(o); o.geometry.dispose(); o.dispose?.(); } this.herds = []; if (!path) return;
    const S = path.samples, W2 = path.W / 2, r = rng(S.length), M = new THREE.Matrix4(), up = new V3(0, 1, 0), crowd = [], stands = [], p = new V3(), f = new V3(), s2 = new V3();
    this.archM.uniforms.uA.value.set(theme.a); this.archM.uniforms.uB.value.set(theme.b);
    const free = (q, m) => !world.near(q).some((b) => q.x > b.x0 - m && q.x < b.x1 + m && q.z > b.z0 - m && q.z < b.z1 + m && b.h > 0.5), gap = (q, i) => { for (let k = 0; k < S.length; k += 3) if (Math.abs(k - i) > 25 && Math.abs(S[k].p.y - q.y) < 7) { const dx = S[k].p.x - q.x, dz = S[k].p.z - q.z; if (dx * dx + dz * dz < (W2 + 2.5) ** 2) return false; } return true; };
    for (const sd of [1, -1]) { let on = 0; for (let i = 4; i < S.length - 4; i += 4) {
      const s = S[i]; if (s.pipe || s.p.y > 1.3 || s.U.y < 0.985) continue; const near0 = i < 150 || i > S.length - 120; if (on <= 0 && (near0 || r() < 0.10)) on = 6 + Math.floor(r() * 14); if (--on < 0) continue;
      for (const row of [0, 1]) { p.copy(s.p).addScaledVector(s.R, sd * (W2 + 1.5 + row * 0.95)); p.y = 0; if (!free(p, 0.9) || !gap(p, i)) break; f.copy(s.R).multiplyScalar(-sd); f.y = 0; f.normalize(); s2.crossVectors(up, f); p.addScaledVector(s2, (r() - 0.5) * 1.2); p.y = row * 0.32 - 0.05 + curb(p.x, p.z); M.makeBasis(s2, up, f).setPosition(p); crowd.push(M.clone()); } } }
    const put = (geo, mat, list, sh) => { if (!list.length) { geo.dispose(); return; } const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = sh; m.receiveShadow = true; m.computeBoundingSphere(); this.g.add(m); return m; };
    // grandstands: seats, roof lights and a running light strip along the front
    const D = SR * SD + 1, st = (path.stands || []).map((q) => { f.copy(q.R).setY(0).normalize(); s2.crossVectors(up, f); return new THREE.Matrix4().makeBasis(s2, up, f).setPosition(q.p.x, -KERB, q.p.z); });
    st.forEach((B) => { const seats = []; for (let k = 0; k < SR; k++) for (let j = 0; j < 6; j++) { if (r() < 0.1) continue; M.makeRotationY(Math.PI).setPosition((j - 2.5) * 4.25 + (r() - 0.5) * 0.4, 0.98 + k * SH, 0.55 + (k + 0.62) * SD); seats.push(new THREE.Matrix4().multiplyMatrices(B, M)); } put(new THREE.PlaneGeometry(4.3, 1.85, 9, 1).translate(0, 0.92, 0), this.crowdM, seats, false); });
    put(standGeometry(), this.standM, st, true); put(new THREE.BoxGeometry(SL, 0.34, 0.05).translate(0, 0.62, -0.03), this.archM, st, false);
    put(mergeGeometries([1.2, 4.4].map((z) => new THREE.BoxGeometry(SL - 1, 0.07, 0.22).translate(0, 7.62 + (z - D / 2) * 0.07 - 0.1, z))), this.standL, st, false);
    // crowds are split into stretches so that those out of view cost nothing
    for (let i = 0; i < crowd.length; i += 40) put(new THREE.PlaneGeometry(4.3, 2.0, 9, 1).translate(0, 1.0, 0), this.crowdM, crowd.slice(i, i + 40), false);
    const arch = [], bad = (i) => { for (let k = -34; k <= 34; k += 2) { const q = S[i + k]; if (!q || q.brk && k !== 0 || q.pipe) return true; const t = path.track.pieces[q.piece]?.type; if (t === 'loop' || t === 'gap') return true; } return [...path.cps, path.finish, 0].some((c) => Math.abs(c - i) < 22); };
    for (let i = 60, k = 0; i < S.length - 36; i += 10) { if (i - k < 105 || bad(i)) continue; k = i; const s = S[i]; arch.push(new THREE.Matrix4().makeBasis(s.R.clone().negate(), s.U, s.T).setPosition(s.p)); }
    const R0 = W2 + 1.5, half = (tube, seg, dz = 0, dr = 0, n = 48) => new THREE.TorusGeometry(R0 + dr, tube, seg, n, Math.PI).scale(1, 0.92, 1).translate(0, -0.2, dz);
    this.herds = arch.length ? [[0.09, -0.24, -0.16, this.archM], [0.09, 0.24, -0.16, this.archM], [0.24, 0, 0, this.frameM]].map(([t, dz, dr, m], i) => new Herd(this.g, half(t, 6, dz, dr), half(t, 3, dz, dr, 20), m, arch, { r: R0 + 1, cast: i === 2 })) : [];
  }
  burst(at, spread = 160) { const o = this.fire[this.fi++ % 5], u = o.material.uniforms; o.position.set(at.x + (Math.random() - 0.5) * spread, at.y + Math.random() * 60, at.z + (Math.random() - 0.5) * spread); u.t.value = 0; u.R.value = (spread < 60 ? 22 : 42) + Math.random() * (spread < 60 ? 20 : 45); u.col.value.set(['#ff3b6b', '#37d3ff', '#ffd23b', '#b46bff', '#48ffb0', '#ff8a2b'][Math.floor(Math.random() * 6)]); o.visible = true; }
  celebrate(p, dir, n = 5) { const at = p.clone().addScaledVector(dir, 250).setY(p.y + 62); for (let i = 0; i < n; i++) setTimeout(() => this.burst(at, 46), i * 260); }
  update(dt, cam, dir, h, E = null) { // E: what the camera sees, see cull.js
    for (const q of this.herds || []) q.update(cam, E);
    this.t += dt; const night = U.fogP.value[2]; this.standL.color.setRGB(1, 0.86, 0.68).multiplyScalar(0.6 + 4.5 * night); this.beams.forEach((b, i) => { b.visible = night > 0.6; b.rotation.set(0.42 * Math.sin(this.t * 0.23 + i * 1.7), 0, 0.42 * Math.cos(this.t * 0.19 + i * 2.3)); });
    for (const o of this.fire) if (o.visible) { const u = o.material.uniforms; u.t.value += dt; u.h.value = h; if (u.t.value > 2.6) o.visible = false; }
    if (night > 0.6 && dir && (this.next -= dt) < 0) { this.next = 3.5 + Math.random() * 5; const a = (Math.random() - 0.5) * 1.1, x = dir.x * Math.cos(a) - dir.z * Math.sin(a), z = dir.x * Math.sin(a) + dir.z * Math.cos(a), l = Math.hypot(x, z) || 1; _p.set(cam.x + x / l * 480, Math.max(cam.y, 20) + 130, cam.z + z / l * 480); const k = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < k; i++) this.burst(_p, 140); }
  }
}
const _p = new V3();
