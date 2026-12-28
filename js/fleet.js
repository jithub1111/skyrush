// The everyday cars of the city: seven real car shapes, each in a full and a light version, all with one shared picture (tools/fleet).
// Until they have loaded, the simple cars from roadcars.js stand in for them.
import * as THREE from 'three';
import { roadCar } from './roadcars.js';
import { carGeometry } from './props.js';
import { own } from './cull.js';
// id, simple stand-in, how common, half the length
export const KINDS = [['sedan', 0, 0.27, 2.42], ['suv', 1, 0.27, 2.37], ['van', 2, 0.09, 2.65], ['pickup', 1, 0.11, 2.5], ['taxi', 0, 0.09, 2.55], ['coupe', 0, 0.08, 2.25], ['wagon', 0, 0.09, 2.47]].map(([id, old, w, h]) => ({ id, old, w, h }));
export const kindOf = (r) => { for (let i = 0; i < KINDS.length; i++) if ((r -= KINDS[i].w) < 0) return i; return 0; }; // r: 0 to 1
const old = {}, stand = (k, how) => (old[how + KINDS[k].old] ||= how === 'lo' ? carGeometry(KINDS[k].old, true) : roadCar(KINDS[k].old, how === 'lite'));
export const standIn = (k, how = 'full') => stand(k, how);
const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function shape(car, q) {
  const p = raw(q.p, Uint16Array), n = p.length / 3, P = new Float32Array(p.length), g = new THREE.BufferGeometry(); for (let i = 0; i < p.length; i++) P[i] = car.lo[i % 3] + p[i] / 65535 * car.sz[i % 3];
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const N = raw(q.n, Int8Array), M = new Int8Array(n * 4); for (let i = 0; i < n; i++) M.set(N.subarray(i * 3, i * 3 + 3), i * 4); const b = new THREE.InterleavedBuffer(M, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(b, 3, 0, true));
  g.setAttribute('uv', new THREE.BufferAttribute(raw(q.u, Uint16Array), 2, true)); g.setIndex(new THREE.BufferAttribute(raw(q.i, Uint16Array), 1)); return g;
}
// a blow at d.xy (x, z on the car) pushes the sheet metal in by d.z metres and leaves it creased
const BEND = `vec3 bent(vec3 p, vec4 d) { if (d.z <= 0.0) return vec3(0.0); vec2 e = p.xz - d.xy; float k = smoothstep(1.35, 0.1, length(e)) * smoothstep(0.05, 0.4, p.y) * smoothstep(1.5, 0.75, p.y); vec2 n = normalize(vec2(-d.x * 1.4, -d.y * 0.6) + 1e-4);
  float w = sin(p.x * 11.0 + p.y * 7.0) * sin(p.z * 9.0 - p.y * 12.0); return vec3(n.x, 0.0, n.y) * d.z * k * (1.0 + 0.4 * w) + vec3(0.0, d.z * k * 0.3 * (w - 0.2), 0.0); }
  void bend(vec3 p, vec4 a, vec4 b, inout vec3 n) { if (a.z + b.z <= 0.0) return; float s = 0.06; vec3 t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), u = cross(n, t); vec3 o = bent(p, a) + bent(p, b), x = t * s + bent(p + t * s, a) + bent(p + t * s, b) - o, y = u * s + bent(p + u * s, a) + bent(p + u * s, b) - o; vec3 m = cross(x, y); n = normalize(m) * (dot(m, n) < 0.0 ? -1.0 : 1.0); }`;
function material(C, D) { // C: colour, lamps in alpha. D: paint, roughness, metal
  const m = new THREE.MeshStandardMaterial({ map: C, roughnessMap: D, metalnessMap: D, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNose; varying float vLamp; attribute vec4 aDent, aDent2;\n' + BEND).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nbend(position, aDent, aDent2, objectNormal);').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNose = position.z; vLamp = max(0.0, 1.0 + aDent.w); transformed += bent(position, aDent) + bent(position, aDent2);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNose; varying float vLamp; vec3 fD; float fLamp;')
      .replace('#include <map_fragment>', 'vec4 fC = texture2D(map, vMapUv); fD = texture2D(roughnessMap, vRoughnessMapUv).rgb; fLamp = clamp((1.0 - fC.a) * 1.342 - 0.03, 0.0, 1.0); diffuseColor.rgb *= fC.rgb;')
      .replace('#include <color_fragment>', '#ifdef USE_COLOR\ndiffuseColor.rgb *= mix(vec3(1.0), vColor, fD.r);\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(fD.g, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(fD.b, 0.28, fD.r);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += fLamp * vLamp * (vNose > 0.0 ? vec3(1.0, 0.94, 0.82) * (0.3 + uFogP.z * 5.0) : vec3(1.0, 0.03, 0.02) * (0.22 + uFogP.z * 2.4));');
  }; m.customProgramCacheKey = () => 'fleet2'; return m;
}
export const fleet = { near: null, far: null, mat: null, users: [] };
// a mesh asks for its real shape; it gets it now or as soon as the files are here
export function dress(mesh, k, far) { const go = () => { const g = (mesh.geometry = own((far ? fleet.far : fleet.near)[k])); for (const a of ['aDent', 'aDent2']) g.setAttribute(a, new THREE.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 4), 4)); mesh.material = fleet.mat; }; if (fleet.mat) go(); else fleet.users.push(go); }
let once = null;
export function loadFleet() {
  return (once ||= (async () => {
    const D = './models/fleet/', pic = (n) => new THREE.TextureLoader().loadAsync(D + n).then((t) => { t.flipY = false; t.anisotropy = 4; return t; }), [j, C, d] = await Promise.all([fetch(D + 'fleet.json').then((r) => { if (!r.ok) throw new Error('fleet'); return r.json(); }), pic('fleet_c.webp'), pic('fleet_d.webp')]);
    C.colorSpace = THREE.SRGBColorSpace; fleet.near = []; fleet.far = []; for (const { id } of KINDS) { fleet.near.push(shape(j[id], j[id].near)); fleet.far.push(shape(j[id], j[id].far)); await new Promise((r) => setTimeout(r)); } fleet.mat = material(C, d); for (const f of fleet.users.splice(0)) f(); return fleet;
  })().catch((e) => { once = null; throw e; }));
}
