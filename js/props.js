// Street furniture and life: trees with leaf cards, lamp posts, traffic lights and simple road cars.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './citymats.js';
import { U } from './env.js';

const V3 = THREE.Vector3;
function paint(g, color, em = 0) { // vertex colour + "tint by instance colour" flag + glow
  const n = g.attributes.position.count, c = new THREE.Color(color === 'body' ? '#fff' : color), a = new Float32Array(n * 3), e = new Float32Array(n * 2);
  const tint = color === 'body';
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; e[i * 2] = tint ? 1 : 0; e[i * 2 + 1] = em; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 2)); if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); return g;
}
const box = (w, h, l, x, y, z, c, em) => paint(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c, em);
const cyl = (r1, r2, h, n, x, y, z, c, em) => paint(new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z), c, em);

// material shared by lamps and cars: aE.x = takes the instance colour, aE.y = glows (1 lamp at night, 2 tail light, 3 head light)
export function propMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aE; varying float vGl; varying float vTi; varying float vAx;')
      .replace('#include <color_vertex>', '#include <color_vertex>\n vGl = aE.y; vTi = aE.x; vAx = 1.0;\n #ifdef USE_INSTANCING\n vAx = step(0.5, abs(instanceMatrix[0].x));\n #endif\n #ifdef USE_INSTANCING_COLOR\n vColor.rgb = mix(color.rgb, color.rgb * instanceColor.rgb, aE.x);\n #endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl; varying float vTi; varying float vAx;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.2, vTi); if (vGl > 3.5 && vGl < 4.5) roughnessFactor = 0.06;')
      .replace('#include <emissivemap_fragment>', `float nt = uFogP.z;
        if (vGl > 0.5 && vGl < 1.5) totalEmissiveRadiance += vec3(1.0, 0.7, 0.4) * nt * 9.0; else if (vGl > 1.5 && vGl < 2.5) totalEmissiveRadiance += vec3(1.0, 0.03, 0.02) * (0.25 + nt * 2.2); else if (vGl > 2.5 && vGl < 3.5) totalEmissiveRadiance += vec3(1.0, 0.94, 0.82) * (0.4 + nt * 5.0);
        if (vGl > 4.5) { float g = vAx > 0.5 ? uFx.z : uFx.w; if (vGl < 5.5) totalEmissiveRadiance += vec3(0.08, 1.0, 0.42) * step(1.5, g) * 3.2; else totalEmissiveRadiance += (g < 0.5 ? vec3(1.0, 0.06, 0.03) : vec3(1.0, 0.55, 0.05)) * step(g, 1.5) * 3.6; }`);
  };
  return m;
}

export function lampGeometry(lo = false) {
  if (lo) return mergeGeometries([cyl(0.08, 0.13, 8, 3, 0, 4, 0, '#3b4045'), box(0.12, 0.09, 2.8, 0, 7.95, 1.4, '#3b4045'), box(0.24, 0.04, 0.7, 0, 7.87, 2.5, '#d9dde0', 1)]);
  return mergeGeometries([cyl(0.07, 0.11, 8, 7, 0, 4, 0, '#3b4045'), cyl(0.16, 0.2, 0.8, 8, 0, 0.4, 0, '#33383c'), box(0.09, 0.09, 2.6, 0, 7.95, 1.2, '#3b4045'), box(0.26, 0.1, 0.75, 0, 7.93, 2.5, '#2c3033'), box(0.2, 0.03, 0.6, 0, 7.865, 2.5, '#d9dde0', 1)]);
}
export function signalGeometry() {
  const p = [cyl(0.08, 0.12, 6, 7, 0, 3, 0, '#2f3336'), box(0.1, 0.1, 5.4, 0, 5.9, 2.7, '#2f3336')];
  for (const z of [2.6, 5.1]) { p.push(box(0.3, 0.95, 0.32, 0, 5.4, z, '#15171a')); p.push(box(0.05, 0.2, 0.2, 0.17, 5.1, z, '#0f3a20', 5)); p.push(box(0.05, 0.2, 0.2, 0.17, 5.7, z, '#4a1512', 6)); }
  return mergeGeometries(p);
}

// ---------- road cars ----------
function loft(st, ring) { // st: stations, ring(s) -> [[x,y]..] right half from bottom to top centre; mirrored
  const pos = [], idx = []; const rows = st.map((s) => { const h = ring(s); return [...h, ...h.slice(0, -1).reverse().map(([x, y]) => [-x, y])]; }); const m = rows[0].length;
  rows.forEach((r, i) => r.forEach(([x, y]) => pos.push(x, y, st[i][0])));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
  for (const [i, f] of [[0, 0], [rows.length - 1, 1]]) { const c = pos.length / 3; let y = 0; rows[i].forEach((p) => (y += p[1])); pos.push(0, y / m, st[i][0]); for (let j = 0; j < m - 1; j++) { const a = i * m + j; f ? idx.push(c, a, a + 1) : idx.push(c, a + 1, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function carGeometry(kind = 0, lo = false) { // 0 saloon, 1 hatch/SUV, 2 van; lo = simple version for the distance
  const L = [4.6, 4.4, 5.2][kind], h = [1.43, 1.66, 2.1][kind], w = 0.9, z0 = -L / 2, belt = [0.92, 1.02, 1.1][kind];
  // z, half width, bottom, shoulder height, bonnet/boot height
  const S = [[z0, w * 0.86, 0.42, belt - 0.14, belt - 0.06], [z0 + 0.14, w * 0.96, 0.28, belt - 0.05, belt + 0.03], [z0 + 0.9, w, 0.22, belt, belt + 0.06], [0, w, 0.2, belt - 0.02, belt + 0.03], [L / 2 - 1.5, w, 0.22, belt - 0.06, belt], [L / 2 - 0.5, w * 0.95, 0.24, belt - 0.18, belt - 0.1], [L / 2 - 0.08, w * 0.85, 0.3, belt - 0.32, belt - 0.26], [L / 2, w * 0.76, 0.42, belt - 0.42, belt - 0.38]];
  const body = paint(loft(S, ([, hw, b, sh, tp]) => [[hw * 0.86, b], [hw, b + 0.16], [hw, (b + sh) * 0.55], [hw * 0.97, sh], [hw * 0.88, tp], [0, tp + 0.03]]), 'body');
  const cb = kind === 0 ? [z0 + 0.55, z0 + 1.35, 0.35, 1.05] : kind === 1 ? [z0 + 0.12, z0 + 0.5, 0.35, 1.05] : [z0 + 0.06, z0 + 0.12, 1.25, 2.0];
  const cab = (inset, top, col) => paint(loft([[cb[0], 0.80, belt - 0.05, belt + 0.02], [cb[1], 0.80, belt - 0.05, h - top], [cb[2], 0.80, belt - 0.05, h - top], [cb[3], 0.80, belt - 0.05, belt + 0.02]], ([, hw, b, t]) => [[hw - inset, b], [hw - inset - 0.02, b + 0.04], [Math.max(0.5, hw - inset - (t - b) * 0.24), t - 0.05], [Math.max(0.4, hw - inset - (t - b) * 0.24 - 0.08), t], [0, t + 0.015]]), col);
  const parts = [body, cab(0, 0.012, '#0b0f13')];
  parts.push(paint(loft([[cb[1] - 0.1, 0.66, 0, 0], [cb[1] + 0.05, 0.68, 0, 0], [cb[2] - 0.05, 0.68, 0, 0], [cb[2] + 0.08, 0.64, 0, 0]], ([z, hw], i) => [[hw * 0.98, h - 0.075], [hw * 0.9, h - 0.005], [0, h + 0.02]]), 'body')); // roof skin over the glass
  if (lo) for (const z of [z0 + 0.85, L / 2 - 0.88]) parts.push(paint(new THREE.CylinderGeometry(0.33, 0.33, 1.82, 7).rotateZ(Math.PI / 2).translate(0, 0.33, z), '#0c0c0d'));
  else for (const sx of [1, -1]) for (const z of [z0 + 0.85, L / 2 - 0.88]) { parts.push(paint(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 14).rotateZ(Math.PI / 2).translate(sx * 0.81, 0.33, z), '#0c0c0d')); parts.push(paint(new THREE.CylinderGeometry(0.2, 0.2, 0.215, 10).rotateZ(Math.PI / 2).translate(sx * 0.81, 0.33, z), '#8d9298')); parts.push(paint(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 16).rotateZ(Math.PI / 2).translate(sx * 0.899, 0.36, z), '#050506')); }
  for (const sx of [1, -1]) { parts.push(box(0.36, 0.12, 0.08, sx * 0.62, belt - 0.24, z0 + 0.0, '#5a0a0c', 2)); parts.push(box(0.34, 0.11, 0.14, sx * 0.55, belt - 0.4, L / 2 - 0.03, '#dfe5ea', 3)); if (!lo) parts.push(box(0.16, 0.1, 0.1, sx * 0.98, belt + 0.1, 0.72, 'body')); }
  if (!lo) parts.push(box(1.0, 0.16, 0.04, 0, 0.45, L / 2 + 0.0, '#101113'), box(0.5, 0.11, 0.03, 0, belt - 0.42, z0 - 0.02, '#c9ccc6'));
  return mergeGeometries(parts);
}
export const CAR_COLORS = ['#d9dbdc', '#eceeee', '#15171a', '#23262b', '#7c8288', '#9aa0a6', '#1d2f52', '#6e1518', '#3a4046', '#b9bcbd', '#24402f', '#8a7a5f', '#c98a12', '#2a5d8f'];

// ---------- trees ----------
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(5);
  g.translate(128, 128);
  const leaf = (x, y, rot, l) => { g.save(); g.translate(x, y); g.rotate(rot); const v = 0.5 + r() * 0.6; g.fillStyle = `rgb(${(84 + r() * 34) * v | 0},${(108 + r() * 20) * v | 0},${(46 + r() * 16) * v | 0})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.42, l, 0); g.quadraticCurveTo(l * 0.5, l * 0.42, 0, 0); g.fill(); g.strokeStyle = 'rgba(25,35,12,.4)'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); g.restore(); };
  for (let i = 0; i < 13; i++) { // twigs with leaves on both sides, uneven lengths so the outline is ragged
    const a = i * 0.483 + r() * 0.3, len = 62 + r() * 62, bend = (r() - 0.5) * 0.9; let px = 0, py = 0;
    for (let t = 0.12; t <= 1; t += 0.055) { const an = a + bend * t, x = Math.cos(an) * len * t, y = Math.sin(an) * len * t; g.strokeStyle = '#3a2f22'; g.lineWidth = 2.6 * (1.1 - t); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y; for (const s of [-1, 1]) if (r() < 0.9) leaf(x, y, an + s * (0.5 + r() * 0.7), 13 + r() * 11); }
    leaf(px, py, a + bend, 20);
  }
  // bleed leaf colour into the transparent area so edges do not go dark when minified
  const im = g.getImageData(0, 0, 256, 256), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 40) { d[i] = 50; d[i + 1] = 64; d[i + 2] = 28; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), 256, 256); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export function treeGeometry(seed, cards = 84, size = 1) { // returns [trunk, leaves], about 7.5 m tall
  const r = rng(seed), pos = [], nor = [], uv = [], idx = [], col = []; const c0 = new V3(0, 5.2, 0);
  const blobs = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4 + r(), h = 3.9 + (i / 8) * 3.3 + r() * 0.7; const q = (1.1 + r() * 0.9) * Math.sin(Math.PI * (0.3 + 0.6 * i / 8)); return new V3(Math.cos(a) * q, h, Math.sin(a) * q); });
  for (let i = 0; i < cards; i++) {
    const b = blobs[i % blobs.length], d = new V3(r() - 0.5, r() - 0.42, r() - 0.5).normalize(), p = b.clone().addScaledVector(d, 0.55 + r() * 0.85);
    const n = p.clone().sub(c0).normalize(), t = new V3(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize(), s = d.clone().lerp(n, 0.4).normalize(), e = new V3().crossVectors(s, t).normalize(); t.crossVectors(e, s); const z = (0.95 + r() * 0.55) * size, k = pos.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = p.clone().addScaledVector(t, x * z).addScaledVector(e, y * z); pos.push(v.x, v.y, v.z); const m = v.clone().sub(c0).normalize().lerp(n, 0.3).normalize(); m.y += 0.25; m.normalize(); nor.push(m.x, m.y, m.z); uv.push((x + 1) / 2, (y + 1) / 2);
      const ao = 0.42 + 0.58 * Math.min(1, v.distanceTo(c0) / 2.7) * (0.75 + 0.25 * Math.min(1, Math.max(0, (v.y - 3) / 4))); col.push(ao, ao, ao); }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const leaves = new THREE.BufferGeometry(); leaves.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaves.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); leaves.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaves.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); leaves.setIndex(idx);
  const tr = [new THREE.CylinderGeometry(0.1, 0.19, 4.4, 7).translate(0, 2.2, 0)];
  if (size === 1) for (let i = 0; i < 4; i++) { const b = blobs[i + 1], g = new THREE.CylinderGeometry(0.03, 0.08, 2.4, 5).translate(0, 1.2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(b.x, b.y - 3, b.z).normalize())); tr.push(g.translate(0, 3, 0)); }
  return [mergeGeometries(tr), leaves];
}
export function leafMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => { // keep the soft outward normals on both faces, let sun glow through, sway a little
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uFogP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n { float ph = instanceMatrix[3].x * 0.3 + instanceMatrix[3].z * 0.2 + position.x; float k = max(position.y - 3.0, 0.0) * 0.012; transformed.x += sin(uFogP.w * 1.3 + ph) * k; transformed.z += cos(uFogP.w * 1.1 + ph * 1.3) * k; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.directDiffuse += sunLit * diffuseColor.rgb * vec3(0.9, 1.0, 0.35) * 0.16 * pow(max(dot(normalize(vFogW), uSunDir), 0.0), 3.0);`);
  };
  return m;
}
export function haloMaterial() { // soft glow round each street lamp, seen through damp night air
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uFogP: U.fogP, uFx: U.fx, h: { value: 400 } },
    vertexShader: 'uniform float h; varying float vA; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float d = -p.z; vA = smoothstep(900.0, 200.0, d) * smoothstep(1.0, 9.0, d); gl_PointSize = d < 0.5 ? 0.0 : clamp(5.2 * h * projectionMatrix[1][1] / d, 2.0, 260.0); }',
    fragmentShader: 'uniform vec4 uFogP, uFx; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(1.0 - r, 0.0), 2.6) * 0.30 + pow(max(1.0 - r * 3.4, 0.0), 2.0) * 0.8; gl_FragColor = vec4(vec3(1.0, 0.70, 0.38) * (0.5 + 0.5 * uFx.x) * uFogP.z, a * vA); }' });
}
export function coneMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uFogP: U.fogP, uFx: U.fx },
    vertexShader: 'varying float h, d; varying vec3 n, v; void main(){ h = uv.y; vec4 p = viewMatrix * instanceMatrix * vec4(position, 1.0); n = mat3(viewMatrix) * mat3(instanceMatrix) * normal; v = -p.xyz; d = -p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec4 uFogP, uFx; varying float h, d; varying vec3 n, v; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 1.8); gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * 0.20 * uFogP.z * (0.35 + 0.65 * uFx.x), e * (0.12 + 0.88 * h * h) * smoothstep(0.0, 0.1, h) * smoothstep(125.0, 70.0, d) * smoothstep(2.0, 9.0, d)); }' });
}

// ---------- rooftops and pavements (metres; most take the instance colour where marked 'body') ----------
function mirror(g) { for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } for (const k in g.attributes) { const s = g.attributes[k].itemSize, A = g.attributes[k].array; for (let i = 0; i < g.attributes[k].count; i += 3) for (let q = 0; q < s; q++) { const x = (i + 1) * s + q, y = (i + 2) * s + q, t = A[x]; A[x] = A[y]; A[y] = t; } } return g; } // left and right swapped, faces still outward
export function detailGeometries() {
  const m = (l) => mergeGeometries(l), o = {};
  o.hvac = m([box(3, 1.3, 2.2, 0, 0.95, 0, '#a9adb0'), box(3.1, 0.12, 2.3, 0, 0.24, 0, '#5d6165'), ...[-0.75, 0.75].map((x) => cyl(0.58, 0.58, 0.2, 12, x, 1.7, 0, '#6f7478')), ...[-0.75, 0.75].map((x) => cyl(0.46, 0.46, 0.05, 10, x, 1.81, 0, '#17191b')), box(0.5, 0.5, 5, 1.9, 0.6, 2.2, '#b9bdc0'), box(2.2, 0.9, 1.5, -0.4, 0.55, 4.4, '#979b9f'), box(0.05, 0.6, 1.9, 1.53, 0.95, 0, '#3a3d40')]);
  const legs = []; for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) legs.push(cyl(0.09, 0.09, 3.4, 5, x, 1.7, z, '#3f3a35')); o.tank = m([...legs, box(3.3, 0.18, 3.3, 0, 3.4, 0, '#4a4038'), cyl(1.75, 1.75, 3.3, 16, 0, 5.1, 0, '#6d4f38'), cyl(0.05, 2.0, 1.25, 16, 0, 7.35, 0, '#4b4640'), ...[4.1, 5.1, 6.1].map((y) => cyl(1.79, 1.79, 0.09, 16, 0, y, 0, '#2f2c29'))]);
  o.pad = m([cyl(9, 9.4, 0.7, 28, 0, 0.75, 0, '#4a4f55'), cyl(7.6, 7.6, 0.03, 28, 0, 1.115, 0, '#c9a227'), cyl(7.1, 7.1, 0.03, 28, 0, 1.13, 0, '#3d4247'), box(1, 0.03, 5.6, -1.7, 1.16, 0, '#e8eaec'), box(1, 0.03, 5.6, 1.7, 1.16, 0, '#e8eaec'), box(3, 0.03, 1, 0, 1.16, 0, '#e8eaec'), ...Array.from({ length: 10 }, (_, i) => box(0.3, 0.2, 0.3, Math.cos(i * 0.628) * 8.6, 1.2, Math.sin(i * 0.628) * 8.6, '#ffd890', 1))]);
  o.dish = m([cyl(0.1, 0.14, 1.6, 6, 0, 0.8, 0, '#7b8085'), paint(new THREE.SphereGeometry(1.5, 14, 6, 0, 6.283, 0, 0.9).scale(1, 0.55, 1).translate(0, -0.6, 0).rotateX(2.2).translate(0, 2, 0), '#d5d8da'), cyl(0.04, 0.04, 5.5, 5, 1.6, 2.75, 0.4, '#8d9296'), cyl(0.04, 0.04, 3.8, 5, 2.1, 1.9, -0.6, '#8d9296')]);
  o.solar = m([-1.7, 0, 1.7].map((z) => paint(new THREE.BoxGeometry(6, 0.07, 1.25).rotateX(0.42).translate(0, 0.75, z), '#101c36')).concat([box(5.6, 0.08, 4.6, 0, 0.3, 0, '#8d9296')]));
  o.shelter = m([box(4.2, 0.12, 1.7, 0, 2.55, 0, '#22262a'), box(4.0, 0.05, 1.5, 0, 2.47, 0, '#f4f7ff', 1), ...[-1.95, 1.95].map((x) => box(0.09, 2.5, 0.09, x, 1.25, -0.7, '#2b2f33')), box(3.9, 1.9, 0.04, 0, 1.4, -0.74, '#3c4b55'), box(2.4, 0.08, 0.42, -0.4, 0.5, -0.45, '#6d5236'), box(0.14, 1.8, 1.3, 2.02, 1.35, 0, '#1a1c1f'), box(0.05, 1.6, 1.1, 2.11, 1.35, 0, '#dff0ff', 1)]);
  o.bench = m([box(1.9, 0.07, 0.5, 0, 0.46, 0, '#7a5a38'), box(1.9, 0.42, 0.06, 0, 0.78, -0.25, '#7a5a38'), box(0.08, 0.46, 0.5, -0.8, 0.23, 0, '#25282b'), box(0.08, 0.46, 0.5, 0.8, 0.23, 0, '#25282b'), cyl(0.26, 0.22, 0.85, 9, 1.5, 0.43, 0, '#2f4438')]);
  const leafy = (n, w, h, d, y, C, seed) => { const r = rng(seed), P = [], N = [], K = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q, t = Math.sqrt(1 - q * q * 0.9) * (0.35 + 0.65 * r()), c = [x * w, y + t * h, z * d], u = new V3(x, t * 1.3, z).normalize(), e = new V3(r() - 0.5, r() - 0.2, r() - 0.5).cross(u).normalize().multiplyScalar(0.035 + 0.03 * r()), f = new V3().crossVectors(u, e).normalize().multiplyScalar(0.10 + 0.07 * r()).addScaledVector(u, 0.05), k = new THREE.Color(C[Math.floor(r() * C.length)]).multiplyScalar(0.45 + 0.75 * t * r() + 0.2); for (const v of [[-1, 0], [1, 0], [0, 1]]) { P.push(c[0] + e.x * v[0] + f.x * v[1], c[1] + e.y * v[0] + f.y * v[1], c[2] + e.z * v[0] + f.z * v[1]); N.push(u.x, u.y, u.z); K.push(k.r, k.g, k.b); } for (const v of [[1, 0], [-1, 0], [0, 1]]) { P.push(c[0] + e.x * v[0] + f.x * v[1], c[1] + e.y * v[0] + f.y * v[1], c[2] + e.z * v[0] + f.z * v[1]); N.push(u.x, u.y, u.z); K.push(k.r, k.g, k.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; };
  o.planter = m([box(2.6, 0.55, 0.9, 0, 0.28, 0, '#77726a'), box(2.72, 0.09, 1.02, 0, 0.55, 0, '#8b867d'), box(2.66, 0.08, 0.96, 0, 0.04, 0, '#5f5b54'), box(2.4, 0.03, 0.74, 0, 0.6, 0, '#2c2118'), leafy(560, 1.2, 0.5, 0.4, 0.55, ['#4f7a34', '#5f8c3c', '#3f6a2c', '#7a9a48'], 5), leafy(70, 1.15, 0.52, 0.38, 0.6, ['#d9506a', '#f0c04a', '#e8e2f0'], 9)]);
  // the square of earth round a street tree under an iron grate
  { const L = [box(1.3, 0.02, 1.3, 0, 0, 0, '#1b1512')]; for (const e of [-1, 1]) L.push(box(1.36, 0.035, 0.07, 0, 0.005, e * 0.65, '#3a3533'), box(0.07, 0.035, 1.36, e * 0.65, 0.005, 0, '#3a3533')); for (let i = -4; i <= 4; i++) for (const e of [-1, 1]) { const w = 0.62 - (Math.abs(i) < 2 ? 0.24 : 0); L.push(box(w, 0.025, 0.05, e * (0.65 - w / 2), 0.004, i * 0.13, '#46403c')); } o.pit = m(L); }
  // alleys
  const bag = (x, y, z, s) => { const g = new THREE.IcosahedronGeometry(0.34 * s, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + 0.10 * Math.sin(a * 21 + b * 9) * Math.sin(c * 17 + b * 13); p.setXYZ(i, a * k, Math.max(-0.2, b * k * 0.8 + (b > 0.27 * s ? 0.12 : 0)), c * k); } g.computeVertexNormals(); return paint(g.translate(x, y + 0.2, z), '#101113'); };
  o.dump = m([box(2.0, 1.0, 1.15, 0, 0.72, 0, 'body'), box(2.1, 0.08, 1.25, 0, 1.22, 0, '#1f2426'), paint(new THREE.BoxGeometry(1.0, 0.06, 1.2).rotateX(-0.12).translate(-0.5, 1.33, 0), '#202528'), paint(new THREE.BoxGeometry(1.0, 0.06, 1.2).rotateX(-0.42).translate(0.52, 1.5, -0.05), '#202528'), ...[-0.8, -0.27, 0.27, 0.8].map((x) => box(0.09, 0.96, 0.06, x, 0.72, 0.6, 'body')), box(0.12, 0.3, 0.7, 1.05, 0.9, 0, '#3a4043'), box(0.12, 0.3, 0.7, -1.05, 0.9, 0, '#3a4043'), ...[-0.8, 0.8].flatMap((x) => [-0.45, 0.45].map((z) => paint(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 10).rotateZ(Math.PI / 2).translate(x, 0.1, z), '#0d0e0f'))), bag(1.45, 0, 0.15, 1), bag(1.9, 0, -0.2, 0.85), bag(1.6, 0, -0.35, 0.95), bag(1.62, 0.42, -0.12, 0.8)]);
  const crate = (x, y, z, w, h, a, c = '#8a6a45') => { const L = []; for (let i = 0; i < 4; i++) { L.push(box(w, h / 4 * 0.8, 0.02, 0, h * (i + 0.5) / 4, w / 2, c), box(w, h / 4 * 0.8, 0.02, 0, h * (i + 0.5) / 4, -w / 2, c), box(0.02, h / 4 * 0.8, w, w / 2, h * (i + 0.5) / 4, 0, c), box(0.02, h / 4 * 0.8, w, -w / 2, h * (i + 0.5) / 4, 0, c)); } L.push(box(w * 0.96, 0.02, w * 0.96, 0, h * 0.9, 0, '#5d4630')); const g = m(L); g.rotateY(a); g.translate(x, y, z); return g; };
  o.crates = m([crate(0, 0, 0, 0.62, 0.5, 0.1), crate(0.75, 0, 0.05, 0.6, 0.46, -0.2, '#7a5a38'), crate(0.3, 0.5, 0.02, 0.58, 0.46, 0.35, '#967550'), box(0.6, 0.42, 0.45, -0.72, 0.21, 0, '#a98458'), box(0.5, 0.34, 0.4, -0.7, 0.59, 0.03, '#b59266'), box(0.08, 0.425, 0.455, -0.72, 0.213, 0, '#c9b48a'), cyl(0.28, 0.24, 0.74, 12, 1.5, 0.37, 0, '#6e7679'), cyl(0.3, 0.3, 0.05, 12, 1.5, 0.76, 0, '#858d90')]);
  // one floor of a fire escape (4 m wide, 3.5 m high): platform, rails, stairs to the next floor
  { const c = '#23272a', L = []; for (let i = 0; i < 9; i++) L.push(box(4.0, 0.03, 0.075, 0, 0, 0.12 + i * 0.125, c)); for (const x of [-1.95, -0.65, 0.65, 1.95]) L.push(box(0.05, 0.08, 1.15, x, -0.05, 0.6, c), paint(new THREE.BoxGeometry(0.04, 0.04, 1.35).rotateX(-0.72).translate(x, -0.45, 0.5), c)); for (const y of [0.5, 1.0]) L.push(box(4.0, 0.035, 0.035, 0, y, 1.16, c), box(0.035, 0.035, 1.12, -1.98, y, 0.6, c), box(0.035, 0.035, 1.12, 1.98, y, 0.6, c)); for (let i = 0; i <= 16; i++) L.push(box(0.018, 1.0, 0.018, -1.98 + i * 0.2475, 0.5, 1.16, c));
    const n = 13, H = 3.5; for (let i = 0; i < n; i++) L.push(box(0.27, 0.025, 0.58, -1.5 + i * 0.24, (i + 0.6) * H / n, 0.78, c)); const ln = Math.hypot(3.1, H), an = Math.atan2(H, 3.1); for (const z of [0.48, 1.08]) L.push(paint(new THREE.BoxGeometry(ln, 0.12, 0.03).rotateZ(an).translate(-0.02, H / 2, z), c), paint(new THREE.BoxGeometry(ln, 0.03, 0.03).rotateZ(an).translate(-0.02, H / 2 + 0.85, z), c)); o.esc = m(L); o.esb = mirror(o.esc.clone()); }
  // a line of bulbs from wall to wall, 8.4 m
  { const L = []; let q = null; for (let i = 0; i <= 14; i++) { const t = i / 14 * 2 - 1, y = -0.55 * (1 - t * t), x = t * 4.2; if (q) { const dx = x - q[0], dy = y - q[1]; L.push(paint(new THREE.BoxGeometry(Math.hypot(dx, dy) + 0.01, 0.018, 0.018).rotateZ(Math.atan2(dy, dx)).translate((x + q[0]) / 2, (y + q[1]) / 2, 0), '#15171a')); } q = [x, y]; if (i % 2) L.push(paint(new THREE.SphereGeometry(0.055, 6, 5).translate(x, y - 0.09, 0), '#ffe2b0', 1)); } o.bulbs = m(L); }
  o.kiosk = m([box(2.6, 2.3, 1.8, 0, 1.15, 0, 'body'), box(3.3, 0.14, 2.5, 0, 2.4, 0.1, '#24272b'), box(2.2, 1.0, 0.06, 0, 1.5, 0.92, '#ffe9c0', 1), box(2.4, 0.08, 0.5, 0, 0.98, 1.1, '#5c4632'), box(2.6, 0.42, 0.08, 0, 2.7, 1.2, '#ffffff', 1)]);
  const seat = (c, e, a) => { const at = (r, w, y, q) => { const g = box(...w, 0, 0, 0, q); g.rotateY(-a); g.translate(c * r, y, e * r); return g; }, leg = (r, t) => { const g = cyl(0.012, 0.012, 0.44, 5, 0, 0, 0, '#aeb4ba'); g.translate(c * r - e * t, 0.22, e * r + c * t); return g; }; // a cafe chair: seat, back of three slats, legs
    return [at(0.85, [0.42, 0.03, 0.42], 0.455, '#6b4a2c'), ...[0.62, 0.72, 0.82].map((y) => at(1.05, [0.025, 0.06, 0.4], y, '#6b4a2c')), ...[-0.18, 0.18].flatMap((t) => [leg(0.68, t), leg(1.04, t), (() => { const g = cyl(0.012, 0.012, 0.42, 5, 0, 0, 0, '#aeb4ba'); g.translate(c * 1.055 - e * t, 0.66, e * 1.055 + c * t); return g; })()])]; };
  o.cafe = m([cyl(0.03, 0.03, 2.4, 5, 0, 1.2, 0, '#c9ccd0'), cyl(0.06, 1.45, 0.5, 8, 0, 2.5, 0, 'body'), cyl(0.42, 0.42, 0.04, 12, 0, 0.74, 0, '#b08a5c'), cyl(0.24, 0.26, 0.03, 12, 0, 0.015, 0, '#3a3d42'), ...[0, 2.1, 4.2].flatMap((a) => seat(Math.cos(a), Math.sin(a), a))]);
  const wd = new THREE.BufferGeometry(); wd.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 1, 0, 0.5, 1, 0, -0.5, 0.42, 1, 0.5, 0.42, 1, -0.5, 0.42, 1, 0.5, 0.42, 1, -0.5, 0.1, 1, 0.5, 0.1, 1, -0.5, 1, 0, -0.5, 0.42, 1, -0.5, 0.42, 0, 0.5, 1, 0, 0.5, 0.42, 1, 0.5, 0.42, 0], 3)); wd.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(28), 2)); wd.setIndex([0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7, 8, 10, 9, 11, 12, 13]); wd.computeVertexNormals();
  o.awn = paint(wd, 'body');
  return o;
}

// the same small things for the distance: their outline and colours, a tenth of the triangles
export function plainGeometries() {
  const m = (l) => mergeGeometries(l), o = {}, blades = (n, w, h, d, y, C, seed, size) => { const r = rng(seed), P = [], N = [], K = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()), x = Math.cos(a) * q, z = Math.sin(a) * q, t = Math.sqrt(1 - q * q * 0.9) * (0.45 + 0.55 * r()), b = r() * 6.283, c = Math.cos(b) * size, e = Math.sin(b) * size, k = new THREE.Color(C[i % C.length]).multiplyScalar(0.5 + 0.75 * t * r() + 0.15); for (const s of [1, -1]) for (const [u, v] of [[-s, 0], [s, 0], [0, 1.3]]) { P.push(x * w + c * u, y + t * h - size * 0.5 + v * size, z * d + e * u); N.push(x * 0.5, 0.8, z * 0.5); K.push(k.r, k.g, k.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; };
  o.planter = m([box(2.62, 0.6, 0.92, 0, 0.3, 0, '#77726a'), blades(44, 1.15, 0.5, 0.36, 0.62, ['#4f7a34', '#5f8c3c', '#3f6a2c', '#7a9a48', '#5f8c3c', '#d9506a', '#4f7a34', '#f0c04a'], 5, 0.17)]);
  o.cafe = m([cyl(0.04, 0.04, 2.4, 3, 0, 1.2, 0, '#c9ccd0'), cyl(0.06, 1.45, 0.5, 8, 0, 2.5, 0, 'body'), box(0.74, 0.05, 0.74, 0, 0.74, 0, '#b08a5c'), ...[0, 2.1, 4.2].map((a) => box(0.4, 0.05, 0.4, Math.cos(a) * 0.85, 0.455, Math.sin(a) * 0.85, '#6b4a2c')), ...[0, 2.1, 4.2].map((a) => paint(new THREE.BoxGeometry(0.03, 0.42, 0.4).rotateY(-a).translate(Math.cos(a) * 1.05, 0.66, Math.sin(a) * 1.05), '#6b4a2c'))]);
  o.hvac = m([box(3.05, 1.45, 2.25, 0, 0.9, 0, '#a5a9ac'), box(2.7, 0.18, 1.1, 0, 1.7, 0, '#3f4447'), box(0.5, 0.5, 5, 1.9, 0.6, 2.2, '#b9bdc0'), box(2.2, 0.9, 1.5, -0.4, 0.55, 4.4, '#979b9f')]);
  o.tank = m([...[-1.3, 1.3].flatMap((x) => [-1.3, 1.3].map((z) => box(0.18, 3.4, 0.18, x, 1.7, z, '#3f3a35'))), box(3.3, 0.18, 3.3, 0, 3.4, 0, '#4a4038'), cyl(1.75, 1.75, 3.3, 9, 0, 5.1, 0, '#664a35'), cyl(0.05, 2.0, 1.25, 9, 0, 7.35, 0, '#4b4640')]);
  { const c = '#23272a', H = 3.5, ln = Math.hypot(3.1, H), an = Math.atan2(H, 3.1), L = [box(4.0, 0.05, 1.06, 0, 0, 0.62, '#2b2f32'), ...[0.5, 1.0].map((y) => box(4.0, 0.045, 0.045, 0, y, 1.16, c)), ...[-1.98, -0.99, 0, 0.99, 1.98].map((x) => box(0.05, 1.0, 0.05, x, 0.5, 1.16, c)), paint(new THREE.BoxGeometry(ln, 0.1, 0.5).rotateZ(an).translate(-0.02, H / 2, 0.78), '#2b2f32'), paint(new THREE.BoxGeometry(ln, 0.045, 0.045).rotateZ(an).translate(-0.02, H / 2 + 0.85, 1.08), c)]; o.esc = m(L); o.esb = mirror(o.esc.clone()); }
  { const L = [], y = (x) => -0.55 * (1 - (x / 4.2) ** 2); for (let i = 0; i < 4; i++) { const a = -4.2 + i * 2.1, b = a + 2.1; L.push(paint(new THREE.BoxGeometry(Math.hypot(2.1, y(b) - y(a)), 0.02, 0.02).rotateZ(Math.atan2(y(b) - y(a), 2.1)).translate(a + 1.05, (y(a) + y(b)) / 2, 0), '#15171a')); } for (let i = 1; i <= 14; i += 2) { const x = (i / 14 * 2 - 1) * 4.2; L.push(paint(new THREE.OctahedronGeometry(0.07).translate(x, y(x) - 0.09, 0), '#ffe2b0', 1)); } o.bulbs = m(L); }
  o.dump = m([box(2.0, 1.1, 1.15, 0, 0.68, 0, 'body'), box(2.1, 0.08, 1.25, 0, 1.25, 0, '#1f2426'), paint(new THREE.BoxGeometry(1.0, 0.06, 1.2).rotateX(-0.42).translate(0.52, 1.5, -0.05), '#202528'), paint(new THREE.OctahedronGeometry(0.42).translate(1.6, 0.28, 0), '#101113')]);
  o.crates = m([box(0.62, 0.5, 0.62, 0, 0.25, 0, '#7d6040'), box(0.6, 0.46, 0.6, 0.75, 0.23, 0.05, '#6d5134'), box(0.58, 0.46, 0.58, 0.3, 0.73, 0.02, '#87694a'), box(0.6, 0.76, 0.45, -0.72, 0.38, 0, '#a98458'), cyl(0.28, 0.24, 0.78, 6, 1.5, 0.39, 0, '#6e7679')]);
  o.dish = m([box(0.2, 1.6, 0.2, 0, 0.8, 0, '#7b8085'), paint(new THREE.SphereGeometry(1.5, 8, 3, 0, 6.283, 0, 0.9).scale(1, 0.55, 1).translate(0, -0.6, 0).rotateX(2.2).translate(0, 2, 0), '#d5d8da'), box(0.08, 5.5, 0.08, 1.6, 2.75, 0.4, '#8d9296')]);
  return o;
}
