// Rings of light that hang in the flight path of every big jump. Flying through one fills some boost.
import * as THREE from 'three';
import { U } from './env.js';
import { arc } from './air.js';
const V3 = THREE.Vector3, _a = new V3(), SLOW = 40, FAST = 66;
export const RING = 8.6; // metres from the middle to the light

// where rings hang on a track: the middle of what a slowish and a fast car would fly
export function planRings(path) {
  const S = path.samples, out = [];
  for (let j = 2; j < S.length - 5; j++) {
    if (!S[j].brk || S[j - 1].T.y < 0.1 || S[j - 1].pipe) continue; // only jumps with a kicker
    const lo = arc(path, j, SLOW), hi = arc(path, j, FAST); if (!lo || !hi) continue; const lip = S[j - 1].p;
    for (const f of hi.a > 110 ? [0.24, 0.5] : [0.6]) { const d = hi.a * f, k = (lo.slope(d) + hi.slope(d)) / 2, n = new V3(hi.dx, k, hi.dz).normalize(); if (Math.abs(lo.y(d) - hi.y(d)) < 11) out.push({ p: new V3(lip.x + hi.dx * d, (lo.y(d) + hi.y(d)) / 2, lip.z + hi.dz * d), n, i: j, gap: Math.abs(lo.y(d) - hi.y(d)) }); }
  }
  return out;
}

const VERT = 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; }';
export class Rings {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); this.list = [];
    this.tube = new THREE.TorusGeometry(RING, 0.17, 8, 80); this.shell = new THREE.TorusGeometry(RING + 0.42, 0.3, 8, 64); this.film = new THREE.CircleGeometry(RING, 48);
    this.shellM = new THREE.MeshStandardMaterial({ color: '#14161a', roughness: 0.35, metalness: 0.85 });
    const uni = () => ({ uFogP: U.fogP, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, hit: { value: 0 } });
    this.lightM = new THREE.ShaderMaterial({ uniforms: uni(), vertexShader: VERT, fragmentShader: `uniform vec4 uFogP; uniform vec3 uA, uB; uniform float hit; varying vec2 vUv;
      void main(){ float run = pow(0.5 + 0.5 * sin(vUv.x * 6.2832 * 6.0 - uFogP.w * 7.0), 4.0); vec3 c = mix(uB, uA, 0.5 + 0.5 * sin(vUv.x * 6.2832 * 3.0 + uFogP.w * 1.3)); gl_FragColor = vec4((c * (0.9 + 1.0 * run) + hit * vec3(5.0)) * mix(0.85, 1.7, uFogP.z), 1.0); }` });
    this.filmM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: uni(), vertexShader: VERT, fragmentShader: `uniform vec4 uFogP; uniform vec3 uA, uB; uniform float hit; varying vec3 vP;
      void main(){ float r = length(vP.xy) / ${RING.toFixed(1)}, a = atan(vP.y, vP.x), t = uFogP.w; float w = 0.5 + 0.5 * sin(r * 26.0 - t * 5.0 + sin(a * 3.0 + t) * 1.4); float e = pow(r, 7.0) * 0.26 + pow(r, 2.0) * w * 0.035; gl_FragColor = vec4(mix(uB, uA, w * 0.4) * (e * mix(0.45, 1.0, uFogP.z) + hit * (0.25 + 0.9 * r)), 1.0); }` });
  }
  build(path, theme) {
    for (const q of this.list) { this.g.remove(q.o); q.lm.dispose(); q.fm.dispose(); } this.list = []; if (!path) return;
    for (const q of planRings(path)) {
      const own = (m) => { const c = m.clone(); c.uniforms.uFogP = U.fogP; c.uniforms.uA.value.set(theme.a); c.uniforms.uB.value.set(theme.b); return c; }; // each ring flashes by itself
      const o = new THREE.Group(), lm = own(this.lightM), fm = own(this.filmM), film = new THREE.Mesh(this.film, fm); film.renderOrder = 5; o.add(new THREE.Mesh(this.shell, this.shellM), new THREE.Mesh(this.tube, lm), film); o.position.copy(q.p); o.lookAt(_a.copy(q.p).add(q.n)); this.g.add(o); this.list.push({ ...q, o, lm, fm, t: 0, z: null });
    }
  }
  reset() { for (const q of this.list) { q.z = null; q.t = 0; } }
  // true when the car has just flown through a ring
  update(dt, car, cam) {
    let got = false;
    for (const q of this.list) {
      q.o.visible = cam.distanceToSquared(q.p) < 810000; q.t = Math.max(0, q.t - dt * 1.6); q.lm.uniforms.hit.value = q.fm.uniforms.hit.value = q.t * q.t; q.o.scale.setScalar(1 + (q.t > 0 ? (1 - q.t) * q.t * 0.5 : 0));
      if (!car) { q.z = null; continue; } _a.subVectors(car.pos, q.p); const z = _a.dot(q.n);
      if (q.z != null && q.z < 0 && z >= 0 && z < 12) { const r = _a.addScaledVector(q.n, -z).length(); if (r < RING + 0.4) { q.t = 1; got = true; } } q.z = z;
    }
    return got;
  }
}
