// The small things that make a car look built and not drawn: lamps with light guides, bulbs and lenses behind their glass, window glass with a
// tint that can go all the way to black, brake discs, tyre walls and number plates. Everything here is laid over the models as they are.
import * as THREE from 'three';

// ---------- lamps ----------
// A picture of the lamps of one end of a car, unrolled round its corner: how far every point is from the edge of its lamp (red), how far the
// middle of that lamp is from its edge (green), where it lies between middle (0) and tip (1) (blue), and whether the lamp is round (alpha).
const FIELDS = new Map(), SPAN = 0.064, UP = new THREE.Vector3();
const WRAP = { comet: 0.7, lynx: 0.8, tormenta: 0.7, summit: 0.7, aurora: 0.7, toro: 0.7, outlaw: 0.7 };
function lampField(key, meshes, end, wrap) { // end: 1 front, -1 rear
  if (FIELDS.has(key)) return FIELDS.get(key); const T = []; let u0 = 9, u1 = -9, v0 = 9, v1 = -9, zr = -9;
  for (const o of meshes) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) if (P.getZ(i) * end > 0.6) zr = Math.max(zr, P.getZ(i) * end); }
  for (const o of meshes) { const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
    for (let t = 0; t < n; t += 3) { const q = []; let ok = true; for (let k = 0; k < 3; k++) { const i = I ? I.getX(t + k) : t + k; UP.fromBufferAttribute(P, i); if (UP.z * end < 0.6) { ok = false; break; } q.push(Math.abs(UP.x) + (zr - UP.z * end) * wrap, UP.y); }
      if (!ok) continue; T.push(q); for (let k = 0; k < 6; k += 2) { u0 = Math.min(u0, q[k]); u1 = Math.max(u1, q[k]); v0 = Math.min(v0, q[k + 1]); v1 = Math.max(v1, q[k + 1]); } } }
  if (!T.length) { FIELDS.set(key, null); return null; }
  const c = Math.max(0.00125, (u1 - u0) / 700, (v1 - v0) / 380), W = Math.ceil((u1 - u0) / c) + 6, H = Math.ceil((v1 - v0) / c) + 6, on = new Uint8Array(W * H); u0 -= 3 * c; v0 -= 3 * c;
  for (const q of T) { const ax = (q[0] - u0) / c, ay = (q[1] - v0) / c, bx = (q[2] - u0) / c, by = (q[3] - v0) / c, dx = (q[4] - u0) / c, dy = (q[5] - v0) / c, D = (bx - ax) * (dy - ay) - (dx - ax) * (by - ay); if (Math.abs(D) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, dx))), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, dx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, dy))), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, dy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5 - ax, py = y + 0.5 - ay, s = (px * (dy - ay) - (dx - ax) * py) / D, t = ((bx - ax) * py - px * (by - ay)) / D; if (s >= -0.02 && t >= -0.02 && s + t <= 1.02) on[y * W + x] = 1; } }
  // the nearest dark point of every lit one, in two passes over the grid
  const N = W * H, ox = new Int16Array(N), oy = new Int16Array(N), far = 9999; for (let i = 0; i < N; i++) if (on[i]) ox[i] = oy[i] = far; const len = (i) => ox[i] * ox[i] + oy[i] * oy[i];
  const look = (i, x, y, a, b) => { if (x + a < 0 || y + b < 0 || x + a >= W || y + b >= H) return; const j = i + b * W + a, X = ox[j] + a, Y = oy[j] + b; if (ox[j] !== far && X * X + Y * Y < len(i)) { ox[i] = X; oy[i] = Y; } };
  for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) { const i = y * W + x; if (on[i]) { look(i, x, y, -1, 0); look(i, x, y, 0, -1); look(i, x, y, -1, -1); look(i, x, y, 1, -1); } } for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (on[i]) look(i, x, y, 1, 0); } }
  for (let y = H - 1; y >= 0; y--) { for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (on[i]) { look(i, x, y, 1, 0); look(i, x, y, 0, 1); look(i, x, y, 1, 1); look(i, x, y, -1, 1); } } for (let x = 0; x < W; x++) { const i = y * W + x; if (on[i]) look(i, x, y, -1, 0); } }
  const out = new Uint8Array(N * 4), id = new Uint8Array(N), stack = [];
  for (let s = 0; s < N; s++) { if (!on[s] || id[s]) continue; const L = [s]; id[s] = 1; stack.push(s); let m = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    while (stack.length) { const i = stack.pop(), x = i % W, y = (i / W) | 0; m = Math.max(m, len(i)); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && on[j] && !id[j]) { id[j] = 1; stack.push(j); L.push(j); } }
    m = Math.sqrt(m); const w = x1 - x0 + 1, h = y1 - y0 + 1, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, round = Math.max(w, h) / Math.min(w, h) < 1.35 && Math.abs(L.length / (w * h) - 0.785) < 0.07 && m * 2.25 > Math.min(w, h);
    for (const i of L) { const k = i * 4; out[k] = Math.min(255, (Math.sqrt(len(i)) - 0.5) * c / SPAN * 255); out[k + 1] = Math.min(255, m * c / SPAN * 255); out[k + 2] = Math.min(255, 255 * Math.hypot((i % W - cx) / w * 2, (((i / W) | 0) - cy) / h * 2) / 1.415); out[k + 3] = round ? 255 : 0; } }
  // what belongs to the whole lamp reaches a little past its edge, so that the edge itself stays clean
  for (let r = 0; r < 2; r++) { const add = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (id[i]) continue; for (const j of [i - 1, i + 1, i - W, i + W]) if (id[j]) { add.push(i, j); break; } } for (let a = 0; a < add.length; a += 2) { const i = add[a], j = add[a + 1]; id[i] = 1; for (let k = 1; k < 4; k++) out[i * 4 + k] = out[j * 4 + k]; } }
  const t = new THREE.DataTexture(out, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; const f = { t, at: new THREE.Vector4(u0, v0, 1 / (W * c), 1 / (H * c)), zr, wrap }; FIELDS.set(key, f); return f;
}
const NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1); NONE.needsUpdate = true;
const OLD = { coaster: 1, hammer: 1, wasp: 1 }; // lamps with a bulb behind pressed glass
// red: a rear lamp. What you see of the parts inside shifts as you walk past, because they lie a finger deep behind the glass.
export function lampMat(m, red) {
  m.color.set(red ? '#1c0204' : '#131517'); m.roughness = 0.05; m.metalness = 0; m.emissive?.set(red ? '#ff1a2a' : '#fff6e8'); m.emissiveMap = null; m.map = null; if (red) m.emissiveIntensity = 1.8;
  const u = m.userData.lamp = { uLamp: { value: new THREE.Vector4(red ? 0.0125 : 0.015, red ? 0.011 : 0.015, red ? 0.02 : 0.026, red ? 1 : 0) }, uField: { value: NONE }, uAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uEnd: { value: new THREE.Vector4(0, 0, 0, 0) } }; // uEnd: which end of the car, its foremost point, how far the picture is unrolled, old kind of lamp
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u); sh.vertexShader = 'attribute float soft; varying float vSoft; varying vec3 vLv, vLn, vLp;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vSoft = soft; vLp = position; vLn = normal; vLv = (cameraPosition - (modelMatrix * vec4(position, 1.0)).xyz) * mat3(modelMatrix);');
    sh.fragmentShader = 'varying float vSoft; varying vec3 vLv, vLn, vLp; uniform vec4 uLamp, uAt, uEnd; uniform sampler2D uField;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `{
      vec3 V = normalize(vLv), N = dot(vLn, vLn) > 1e-6 ? normalize(vLn) : vec3(0.0, 0.0, 1.0); if (dot(N, V) < 0.0) N = -N; vec3 R = refract(-V, N, 0.67); bool side = abs(N.x) > abs(N.z) * 1.5, top = abs(N.y) > 0.86; float red = uLamp.w;
      vec2 p = top ? vLp.xz : side ? vLp.zy : vLp.xy, d = (top ? R.xz / max(abs(R.y), 0.3) : side ? R.zy / max(abs(R.x), 0.3) : R.xy / max(abs(R.z), 0.3)) * uLamp.z; p.x = side || top ? p.x : abs(p.x); d.x *= side || top ? 1.0 : sign(vLp.x);
      float ax = pow(clamp(abs(top ? V.y : side ? V.x : V.z), 0.0, 1.0), 2.0), power = max(emissive.r, 1e-3), brake = red * smoothstep(3.8, 6.4, power);
      vec2 uv = (vec2(abs(vLp.x) + (uEnd.y - vLp.z * uEnd.x) * uEnd.z, vLp.y) - uAt.xy) * uAt.zw; bool known = uEnd.x != 0.0 && vLp.z * uEnd.x > 0.6; vec4 F0 = known ? texture2D(uField, uv) : vec4(0.0);
      vec3 even, lit; float far;
      if (known && F0.g > 0.02) {
        vec4 F = texture2D(uField, uv + (side ? vec2(-d.x * uEnd.x * uEnd.z, d.y) : d) * uAt.zw * 0.4 * smoothstep(0.004, 0.016, F0.g * ${SPAN})); float e0 = F0.r * ${SPAN}, e = F.r * ${SPAN}, m = max(F0.g * ${SPAN}, 0.002), px = max(length(fwidth(vLp)) * 0.7, 1e-5);
        float lip = smoothstep(0.0002 - px, min(0.0016, m * 0.3) + px, e0); // the dark rim of the housing
        far = smoothstep(0.012, 0.004, px); vec2 q = vec2(uv.x / uAt.z, uv.y / uAt.w) + d * 0.3;
        if (red > 0.5 && uEnd.w > 0.5) { // a bulb behind ribbed, red glass
          float rib = 0.5 + 0.5 * cos(q.x * 1047.0), cross = 0.5 + 0.5 * cos(q.y * 1047.0), see = smoothstep(0.003, 0.0012, px), b = F.b * 1.415, glow = exp(-b * b * 2.4), hot = exp(-b * b * 22.0);
          float g = (0.10 + glow * 0.75) * mix(1.0, 0.45 + 1.0 * pow(rib, 1.5) * (0.6 + 0.4 * cross), see); lit = vec3(g * (0.8 + brake * 0.5) + hot * (0.5 + brake)) * vec3(1.0, 1.0 + 9.0 * hot * (1.0 + brake), 1.0 + 2.0 * hot); lit = lit * lip + 0.012; even = vec3(0.55 + 0.15 * brake);
        } else if (red > 0.5 || m < 0.0125 && F0.a < 0.5) { // a light guide: a clear rod that glows evenly along its whole length
          float thin = red > 0.5 ? smoothstep(0.0105, 0.0070, m) : 1.0, at = mix(0.0062, m * 0.92, thin), wide = mix(0.0024, m * 0.62, thin), w = sqrt(wide * wide + px * px), k = (e - at) / w, rod = exp(-k * k) * wide / w * mix(1.0, 1.15, thin), heart = exp(-k * k * 7.0) * smoothstep(1.4, 0.5, px / wide);
          float inner = smoothstep(at + wide, at + wide * 2.6, e) * (1.0 - thin); // what lies inside the rod: a field of diodes behind frosted, ribbed glass that only the brake lights up fully
          vec2 g = q / vec2(0.0165, 0.0145); g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = fract(g) * 2.0 - 1.0; float blob = exp(-dot(c, c) * 2.2), fine = mix(1.0, 0.72 + 0.28 * cos(q.x * 2100.0) * cos(q.y * 2100.0), smoothstep(0.0016, 0.0007, px));
          if (red > 0.5) { float f = inner * fine * (0.05 + 0.10 * blob + brake * (0.30 + 0.75 * blob * (0.6 + 0.5 * ax))), r = rod * (1.35 - 0.45 * brake * (1.0 - thin)); lit = vec3(f + r) + vec3(0.0, 13.0, 9.0) * (heart * 0.55 + brake * inner * blob * blob * 0.7); lit = lit * lip + 0.010; even = vec3(mix(0.42 + 0.35 * brake, 0.95, thin)); }
          else { lit = (vec3(rod * 1.55) + heart * vec3(0.7, 0.8, 1.0)) * (0.55 + 0.55 * ax) * lip + 0.02; even = vec3(0.95) * (0.45 + 0.7 * ax); }
        } else if (F0.a > 0.5 && vSoft <= 0.0) { // a projector: a thick glass ball in a dark tube, bright only when it looks at you
          float r = 1.0 - e / m, r0 = 1.0 - e0 / m, ball = smoothstep(0.80, 0.74, r0), ring = smoothstep(0.05, 0.0, abs(r0 - 0.86));
          float beam = exp(-r * r * 5.0) * (0.25 + 1.7 * ax); lit = ball * (beam * vec3(3.4, 3.6, 4.0) + exp(-pow((r - 0.62) / 0.13, 2.0)) * vec3(0.16, 0.30, 0.75) * (0.4 + 0.6 * ax) + 0.03) + ring * vec3(0.30) + 0.012; even = vec3(0.75) * (0.4 + 0.8 * ax);
        } else { far = -1.0; }
      } else far = -1.0;
      if (far < 0.0) { // rows of small mirror cups with a diode in each
        vec2 w = fwidth(p) / uLamp.xy; far = smoothstep(0.55, 0.16, max(w.x, w.y)); vec2 g = (p + d) / uLamp.xy; g.x += 0.5 * mod(floor(g.y), 2.0) * red; vec2 c = fract(g) * 2.0 - 1.0; float r = length(c), e = max(abs(c.x), abs(c.y));
        float cup = smoothstep(1.0, 0.86, e), core = exp(-r * r * mix(8.0, 6.5, red)); vec3 cn = normalize(vec3(c * 0.75, 1.0)); float glint = pow(clamp(dot(cn, normalize(vec3(V.x * sign(vLp.x), V.y, abs(V.z)) + vec3(0.25, 0.55, 0.6))), 0.0, 1.0), 26.0);
        float ribs = 0.86 + 0.14 * sin(p.x * 2100.0); lit = mix(vec3(0.05) + cup * smoothstep(0.35, 1.2, r) * vec3(0.20, 0.21, 0.23) + core * vec3(4.6, 4.8, 5.2) * (0.35 + 0.85 * ax) + glint * cup * 0.9, (vec3(0.20) * ribs + core * vec3(1.75, 1.75 + 2.4 * core, 1.75 + 1.7 * core) * (0.5 + 0.7 * ax) + glint * cup * 0.35), red);
        even = mix(vec3(0.95) * (0.45 + 0.7 * ax), vec3(0.72) * (0.6 + 0.5 * ax), red); if (vSoft > 0.0) { float o = 1.02 - vSoft; far = 1.0; lit = vec3(1.0, 0.90, 0.74) * ((0.10 + 0.85 * exp(-o * o * 3.2)) * (0.78 + 0.22 * sin(vLp.x * 820.0 + 2.0 * sin(vLp.y * 160.0))) * (0.5 + 0.6 * ax) + 3.4 * exp(-o * o * 34.0)); } // a round lamp with a bulb and pressed glass
      }
      if (red < 0.5 && vLp.z < -0.6) { lit *= 0.10; even *= 0.10; } // the reversing lamps are off
      totalEmissiveRadiance *= mix(even, lit, far); }`);
  };
  m.customProgramCacheKey = () => 'lamp2'; return m;
}
// once the car is put together: tells every lamp where its edges are
export function fitLamps(car, body, lite) {
  const by = { r: [[], new Set()], w: [[], new Set()] };
  body.traverse((o) => { if (!o.isMesh || Array.isArray(o.material) || !o.material.userData.lamp || o.geometry.userData.lod >= 2) return; const L = by[o.material.userData.lamp.uLamp.value.w ? 'r' : 'w']; L[0].push(o); L[1].add(o.material); });
  body.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.material.userData.lamp) by[o.material.userData.lamp.uLamp.value.w ? 'r' : 'w'][1].add(o.material); });
  for (const k of ['r', 'w']) { const [list, mats] = by[k], end = k === 'r' ? -1 : 1; if (!list.length) continue; const f = lampField(car.id + k + (lite ? 'l' : ''), list, end, WRAP[car.id] || 0); if (!f) continue; for (const m of mats) { const u = m.userData.lamp; u.uField.value = f.t; u.uAt.value.copy(f.at); u.uEnd.value.set(end, f.zr, f.wrap, OLD[car.id] ? 1 : 0); } }
}

// ---------- windows ----------
// Which glass is a window. Reflections on real glass are as strong on a clear pane as on a black one, so they are not thinned out with it.
export const PANES = /^Glass$|^EXT_Windows|^03_-_Default|clearglass2|^mafina2|^Tint$/, TINT = 0.38;
// The clear or red cover of a lamp: nothing to see but what it mirrors and, for a red one, its colour.
export function coverMat(c, red) { glassMat(c, red ? 0.4 : 0); c.color.set(red ? '#4a0207' : '#05070a'); c.userData.cover = true; c.depthWrite = false; if (red) c.emissive?.set('#000'); return c; }
const LAMPGLASS = { fiamma: [1.3, 0.8], tormenta: [1.5, 0.72], wasp: [1.4, 0.62], hammer: [1.9, 0.75] }; // car: [foremost point, lowest point] of its windows, where the same glass also covers its lamps
export function glassMat(c, tint = TINT, id) {
  c.transmission = 0; c.map = c.normalMap = c.roughnessMap = c.metalnessMap = null; c.transparent = true; c.premultipliedAlpha = true; c.color.set('#0b1016').multiplyScalar(0.5); c.roughness = 0.02; c.metalness = 0; c.envMapIntensity = 1; c.opacity = 1; c.alphaTest = 0; c.vertexColors = false;
  c.depthWrite = tint > 0.97; const w = LAMPGLASS[id] || [9, -9], u = { uTint: { value: new THREE.Vector3(amount(tint), w[0], w[1]) } };
  c.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vGp;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vGp = position;');
    sh.fragmentShader = 'uniform vec3 uTint; varying vec3 vGp;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 gn = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); if (dot(gn, vViewPosition) < 0.0) gn = -gn; if (dot(normal, gn) < 0.0) normal = -normal; if (!(dot(normal, gn) > 0.8)) normal = gn; }').replace('#include <opaque_fragment>', 'float ga = abs(vGp.z) > uTint.y || vGp.y < uTint.z ? min(uTint.x, 0.12) : uTint.x, gf = 0.04 + 0.96 * pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 5.0); ga = 1.0 - (1.0 - ga) * (1.0 - gf); outgoingLight = (totalDiffuse * ga + totalSpecular) / ga; diffuseColor.a = ga;\n#include <opaque_fragment>'); };
  c.userData.pane = u.uTint; c.customProgramCacheKey = () => 'pane'; return c;
}
const amount = (t) => 0.06 + 0.94 * Math.min(1, Math.max(0, t));
// This car is one closed shell with painted windows: here its panes are found by their place, and only darken.
export function shellPanes(c, tint = TINT) {
  const u = { uTint: { value: new THREE.Vector3(amount(tint), 0, 0) } }; c.userData.pane = u.uTint;
  c.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vGp, vGn;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vGp = position; vGn = normal;');
    sh.fragmentShader = 'uniform vec3 uTint; varying vec3 vGp, vGn;\n' + sh.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { vec3 p = vec3(abs(vGp.x), vGp.yz); float k = 0.0, s = 0.006;
        float front = smoothstep(-s, s, 1.045 - 0.47 * p.x * p.x - p.z) * smoothstep(-s, s, p.z - 0.40 + 0.38 * p.x * p.x) * smoothstep(-s, s, 0.555 + (p.z - 0.30) * 0.42 - p.x), rear = smoothstep(-s, s, -0.615 - p.z) * smoothstep(-s, s, p.z + 1.42 - 0.3 * p.x * p.x) * smoothstep(-s, s, 0.555 + p.z * 0.09 - p.x);
        float lo = p.z > -0.5 ? 0.955 - 0.05 * p.z : 0.98 - (p.z + 0.5) * 0.46, hi = 1.252 - 0.80 * pow(max(p.z - 0.02, 0.0), 1.85) * 1.15 - 1.05 * pow(max(-0.25 - p.z, 0.0), 2.0), side = smoothstep(-s, s, p.y - lo) * smoothstep(-s, s, hi - p.y) * step(-0.78, p.z) * step(p.z, 0.70) * step(0.45, p.x);
        k = p.y > 0.9 && p.x < 0.85 ? (abs(vGn.x) > 0.55 ? side : vGn.y > 0.15 ? max(front, rear) : 0.0) : 0.0; k *= smoothstep(0.40, 1.0, uTint.x); diffuseColor.rgb *= 1.0 - 0.97 * k; roughnessFactor = mix(roughnessFactor, 0.03, k); metalnessFactor *= 1.0 - k; }`); };
  c.customProgramCacheKey = () => 'shell'; return c;
}
// changes the windows of a finished car at once, while the slider moves
export function setTint(mesh, t) { mesh.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) if (m.userData.pane && !m.userData.cover) { m.userData.pane.value.x = amount(t); if (m.premultipliedAlpha) m.depthWrite = t > 0.97; } }); }

// ---------- brake discs and tyres ----------
// Both are drawn from the wheel's own middle: the disc gets its machined face, cooling holes and a painted hat, the tyre its ribs, a name in
// raised letters and a tread. uW: kind (1 disc, 2 tyre), outer radius, inner radius, half the width.
const DISC = /^Disc$/, TYRE = /^Tyre$|^tyre$|^tire$|^M_Tires$/, WALLS = { regent: /^Material\.007/, summit: /^Material\.001/, wasp: /phong2$/ };
let _word; function word() { if (_word) return _word; const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = 'italic 900 54px Arial, sans-serif'; g.fillText('SKYRUSH', 40, 34); g.font = '700 34px Arial, sans-serif'; g.fillText('SR-1  255/35 ZR20', 420, 34); _word = new THREE.CanvasTexture(c); _word.wrapS = THREE.RepeatWrapping; _word.anisotropy = 4; return _word; }
export const wheelPart = (id, n) => (DISC.test(n) ? 1 : TYRE.test(n) || WALLS[id]?.test(n) ? 2 : 0);
export function wheelMat(m, kind, letters = true) {
  const u = (m.userData.wheel = { uW: { value: new THREE.Vector4(kind, 0, 0, 0) }, uWord: { value: word() }, uLet: { value: letters ? 1 : 0 } }); m.map = m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = null; m.vertexColors = false;
  if (kind === 1) { m.color.set('#83868b'); m.metalness = 0.9; m.roughness = 0.34; } else { m.color.setRGB(0.021, 0.021, 0.022); m.metalness = 0; m.roughness = 0.86; }
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = 'varying vec3 vWp, vWn;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vWp = position; vWn = normal;');
    sh.fragmentShader = 'uniform vec4 uW; uniform float uLet; uniform sampler2D uWord; varying vec3 vWp, vWn;\n' + sh.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { float r = length(vWp.yz), a = atan(vWp.z, vWp.y), wx = abs(vWn.x) / max(length(vWn), 1e-4), px = max(length(fwidth(vWp)) * 0.7, 1e-5);
        if (uW.y > 0.12 && r < uW.y * 1.02) {
          if (uW.x < 1.5) { if (wx > 0.7) { float s = r / uW.y, hat = smoothstep(0.545 + px / uW.y, 0.545, s), fine = smoothstep(0.0022, 0.0009, px);
            float row = floor((r - uW.y * 0.60) / (uW.y * 0.125)), rc = uW.y * (0.6625 + 0.125 * row), n = 26.0, t = a * n / 6.28318 + row * 0.36, ac = (floor(t) + 0.5 - row * 0.36) * 6.28318 / n; vec2 c = rc * vec2(cos(ac), sin(ac)) - vWp.yz; float hole = row >= 0.0 && row < 3.0 ? smoothstep(0.0036 + px, 0.0036 - px, length(c)) : 0.0;
            diffuseColor.rgb *= mix(mix(0.80, 0.86 + 0.14 * sin(r * 5200.0) * sin(r * 1730.0), fine), 1.0, hat); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05), hat); metalnessFactor = mix(metalnessFactor, 0.35, hat); roughnessFactor = mix(roughnessFactor + 0.05 * sin(r * 900.0), 0.45, hat);
            float groove = smoothstep(0.002 + px, 0.0, abs(s - 0.56) * uW.y); diffuseColor.rgb *= (1.0 - 0.93 * hole) * (1.0 - 0.7 * groove); roughnessFactor = mix(roughnessFactor, 0.9, hole); } else { float v = smoothstep(0.35, 0.65, abs(fract(a * 11.0) * 2.0 - 1.0)); diffuseColor.rgb *= 0.25 + 0.45 * v; } }
          else { float w = max(uW.y - uW.z, 0.02), s = (r - uW.z) / w;
            if (wx > 0.45 && s < 0.93) { float see = smoothstep(0.0030, 0.0012, px); float rib = smoothstep(0.0016, 0.0, abs(s - 0.10) * w) + smoothstep(0.0014, 0.0, abs(s - 0.17) * w) + smoothstep(0.0016, 0.0, abs(s - 0.80) * w) + 0.6 * (0.5 + 0.5 * sin(a * 420.0)) * step(0.82, s) * step(s, 0.92);
              float along = a / 3.14159 * (vWp.x > 0.0 ? 1.0 : -1.0), v = (s - 0.30) / 0.36; float ink = uLet > 0.5 && v > 0.0 && v < 1.0 ? texture2D(uWord, vec2(-along, v)).r : 0.0;
              diffuseColor.rgb *= 1.0 + see * 0.55 * rib + 2.6 * ink; roughnessFactor -= see * 0.10 * rib + 0.22 * ink; diffuseColor.rgb *= mix(0.8, 1.0, smoothstep(0.0, 0.06, s)); }
            else if (s > 0.80) { float x = vWp.x / max(uW.w, 0.05), see = smoothstep(0.006, 0.002, px); float g = smoothstep(0.06, 0.035, abs(abs(x) - 0.22)) + smoothstep(0.06, 0.035, abs(abs(x) - 0.60)); float sipe = smoothstep(0.72, 0.9, sin(a * 75.0 + abs(x) * 5.0 * sign(vWp.x))) * step(0.27, abs(x)); diffuseColor.rgb *= 1.0 - see * 0.8 * clamp(g + sipe, 0.0, 1.0); }
          } } }`); };
  m.customProgramCacheKey = () => 'wheel'; return m;
}
// measures the wheels once they stand on their own
export function fitWheels(root) {
  root.traverse((o) => { const u = o.isMesh && !Array.isArray(o.material) && o.material.userData.wheel; if (!u || u.uW.value.y || !/^Wheel/.test(o.parent?.name || '')) return; const P = o.geometry.attributes.position; let R = 0, w = 0; for (let i = 0; i < P.count; i++) { R = Math.max(R, Math.hypot(P.getY(i), P.getZ(i))); w = Math.max(w, Math.abs(P.getX(i))); }
    let r = R; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) > w * 0.72) r = Math.min(r, Math.hypot(P.getY(i), P.getZ(i))); u.uW.value.set(u.uW.value.x, R, r, w); });
}

// ---------- number plates ----------
// height of the middle, how far out, how far the top leans out, width, height (metres, laid on the bodywork by tools/check/plates.mjs); minus: at the back
const PLATES = {
  aurora: [[0.8, -1.884, -0.552, 0.305, 0.152]], bastion: [[0.49, -2.224, 0.071, 0.305, 0.152]], brio: [[0.645, -1.967, -0.152, 0.305, 0.152]], coaster: [[0.43, -2.386, 0.15, 0.305, 0.152], [0.305, 2.13, 0.12, 0.305, 0.152]],
  fiamma: [[0.605, -2.052, -0.366, 0.305, 0.152]], hammer: [[0.47, -2.735, 0, 0.305, 0.152]], lynx: [[0.45, -2.224, 0, 0.305, 0.152]], notte: [[0.564, -2.167, -0.376, 0.46, 0.112]], outlaw: [[0.605, -2.446, -0.305, 0.305, 0.152]], regent: [[0.59, -2.442, -0.256, 0.305, 0.152]],
  summit: [[1.037, -2.415, -0.110, 0.305, 0.152]], tormenta: [[0.4385, -2.304, -0.264, 0.44, 0.108]], monarch: [[0.59, -2.110, -0.006, 0.44, 0.112]], wasp: [[0.566, -1.878, -0.064, 0.255, 0.127]],
  argent: [[0.625, -2.007, -0.18, 0.44, 0.108]], kurier: [[0.775, -2.311, -0.27, 0.46, 0.112], [0.445, 2.197, -0.04, 0.35, 0.1]], baron: [[0.775, -2.483, -0.31, 0.46, 0.112]], kanzler: [[0.79, -2.595, -0.08, 0.46, 0.112]], falke: [[0.8, -2.312, -0.25, 0.46, 0.112]], hopper: [[0.905, -1.85, -0.24, 0.305, 0.152]], kitsune: [[0.6, -2.042, -0.21, 0.305, 0.152]],
};
const _plates = new Map();
function plate(id, long) {
  if (_plates.has(id)) return _plates.get(id); let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const L = 'ABCDEFGHJKLMNPRSTUVWXYZ', no = `${1 + h % 9}${L[(h >>> 4) % 23]}${L[(h >>> 9) % 23]}${L[(h >>> 14) % 23]}${100 + (h >>> 7) % 900}`, W = 512, H = long ? 128 : 256;
  const draw = (relief) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), rr = (x, y, w, q, r) => { g.beginPath(); g.roundRect(x, y, w, q, r); g.fill(); }; g.fillStyle = relief ? '#888' : '#0a0a0b'; g.fillRect(0, 0, W, H);
    if (relief) { g.fillStyle = '#555'; rr(9, 9, W - 18, H - 18, 16); g.strokeStyle = '#999'; g.lineWidth = 5; g.beginPath(); g.roundRect(19, 19, W - 38, H - 38, 12); g.stroke(); } else { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#dfe6ee'); q.addColorStop(0.5, '#eceae2'); q.addColorStop(1, '#ecd9bd'); g.fillStyle = q; rr(9, 9, W - 18, H - 18, 16); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = relief ? '#eee' : '#15264d'; const big = long ? 92 : 128; g.font = `700 ${big}px "Arial Narrow", "Roboto Condensed", Arial, sans-serif`; const w = g.measureText(no).width; g.save(); g.translate(W / 2, long ? H / 2 + 5 : H * 0.56); g.scale(Math.min(1, (W - 92) / w), long ? 1 : 1.12); g.fillText(no, 0, 0); g.restore();
    if (!long) { g.fillStyle = relief ? '#5a5a5a' : '#a3202a'; g.font = 'italic 700 34px Arial, sans-serif'; g.fillText('Skyrush', W / 2, 37); if (!relief) { g.fillStyle = '#15264d'; g.font = '600 19px Arial, sans-serif'; g.fillText('BORN TO RACE', W / 2, H - 28); } }
    for (const x of [36, W - 36]) for (const y of long ? [H / 2] : [34, H - 34]) { g.fillStyle = relief ? '#ddd' : '#8d8f93'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.fillStyle = relief ? '#777' : '#4a4b4e'; g.fillRect(x - 6, y - 1.5, 12, 3); }
    return c; };
  const map = new THREE.CanvasTexture(draw(false)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; const R = draw(true).getContext('2d').getImageData(0, 0, W, H).data, N = new Uint8Array(W * H * 4), at = (x, y) => R[(Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))) * 4] / 255;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (at(x + 2, y) - at(x - 2, y)) * 1.1, dy = (at(x, y + 2) - at(x, y - 2)) * 1.1, l = Math.hypot(dx, dy, 1), k = ((H - 1 - y) * W + x) * 4; N[k] = 127.5 - dx / l * 127; N[k + 1] = 127.5 + dy / l * 127; N[k + 2] = 127.5 + 127 / l; N[k + 3] = 255; }
  const nm = new THREE.DataTexture(N, W, H); nm.magFilter = THREE.LinearFilter; nm.minFilter = THREE.LinearMipmapLinearFilter; nm.generateMipmaps = true; nm.anisotropy = 8; nm.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ name: 'Plate', map, normalMap: nm, roughness: 0.38, metalness: 0.1, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.05 }); m.defines.LOCAL_PROBE = 1; _plates.set(id, m); return m;
}
export function addPlates(id, body) {
  for (const [y, z, lean, w, h] of PLATES[id] || []) { const g = new THREE.BoxGeometry(w, h, 0.006), u = g.attributes.uv; for (let i = 0; i < u.count; i++) if (i < 16 || i > 19) u.setXY(i, 0.004, 0.5); g.fine = [g, g];
    const o = new THREE.Mesh(g, plate(id, w / h > 3)); o.name = 'L0'; o.position.set(0, y, z); o.rotation.set(lean, z < 0 ? Math.PI : 0, 0, 'YXZ'); body.add(o); }
}

// ---------- paint ----------
// Real car paint in two layers: colour with metal flakes, which is lighter where it faces you and deeper where it turns away, under a sheet of clear lacquer.
// The body also darkens towards its underside, and mirrors its own shadow on the road along the sills.
export const FINISH = { metallic: [1, 0.74, 0.37], pearl: [1, 0.5, 0.36], gloss: [0.25, 0, 0.42], matte: [1, 0.62, 0.46], chrome: [0, 1, 0.04] };
export function coatMat(m, finish) {
  const F = FINISH[finish] || FINISH.metallic, u = (m.userData.paint = { uCoat: { value: new THREE.Vector3(F[0], finish === 'matte' ? 0 : 1, finish === 'metallic' || finish === 'pearl' || !FINISH[finish] ? 1 : 0) } });
  m.metalness = F[1]; m.roughness = F[2]; m.clearcoat = finish === 'chrome' ? 0.3 : 1; m.clearcoatRoughness = finish === 'matte' ? 0.34 : 0.012; /* matte paint is the same paint under a lacquer that scatters: broad soft lights that follow the shape, no mirror */ m.envMapIntensity = 1; m.defines.CAR_PAINT = 1;
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPp, vPn, vPv;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vPp = position; vPn = normal; vPv = transpose(mat3(modelMatrix)) * (mvPosition.xyz * mat3(viewMatrix));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vPp, vPn, vPv; uniform vec3 uCoat;
float wearK = 0.0; float cell(vec3 q) { return fract(sin(dot(q, vec3(41.3, 289.1, 97.7))) * 43758.5); }
float under(vec2 q, float s) { vec2 d = abs(q) - vec2(0.80, 2.05); return 1.0 - smoothstep(-s, s, max(d.x, d.y)); } // the car's own shadow on the road`)
      .replace('#include <lights_physical_fragment>', `if (uCoat.y < 0.5) { normal = normalize(mix(normal, nonPerturbedNormal, 0.75)); clearcoatNormal = normalize(mix(clearcoatNormal, nonPerturbedNormal, 0.75)); } // rain beads bend a dull shine far less than a mirror
 { float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0); vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)); // flop
   vec3 deep = max(mix(vec3(l), c, 1.22), 0.0) * 0.42; diffuseColor.rgb = mix(c, mix(deep, c * 1.12, smoothstep(0.05, 0.95, nv)), uCoat.x);
   if (uCoat.z > 0.5) { float px = max(length(dFdx(vPp)), length(dFdy(vPp))), k = smoothstep(0.0042, 0.0012, px); if (k > 0.01) { vec3 q = floor(vPp * 460.0), h = fract(sin(vec3(dot(q, vec3(12.7, 78.2, 37.7)), dot(q, vec3(39.3, 11.1, 83.2)), dot(q, vec3(73.2, 52.2, 9.2)))) * 43758.5); normal = normalize(normal + (h - 0.5) * 0.15 * k); } } }
 { float px = max(length(dFdx(vPp)), length(dFdy(vPp))); vec3 n = normalize(vPn), dx = dFdx(vPp), dy = dFdy(vPp), nx = dFdx(n), ny = dFdy(n); // a car that is driven: polished thin on its sharp edges, peppered by stones low at the front and behind the wheels, dusty along the sills
   float bend = max(dot(nx, dx) / max(dot(dx, dx), 1e-9), dot(ny, dy) / max(dot(dy, dy), 1e-9)), near = smoothstep(0.0060, 0.0016, px); float grit = cell(floor(vPp * 90.0)) * 0.6 + cell(floor(vPp * 240.0)) * 0.4;
   float edge = smoothstep(55.0, 190.0, bend) * step(length(nx) + length(ny), 0.9) * smoothstep(0.45, 0.75, grit) * near;
   float front = smoothstep(0.35, 0.8, n.z) * smoothstep(0.95, 0.35, vPp.y) * step(0.9, vPp.z) + smoothstep(0.5, 0.25, vPp.y) * 0.6; vec3 s = vPp * 170.0, i = floor(s), f = fract(s) - 0.5; float r = cell(i); f -= (vec3(cell(i + 3.1), cell(i + 7.7), cell(i + 13.3)) - 0.5) * 0.5; float chip = step(1.0 - 0.022 * min(front, 1.0), r) * smoothstep(0.34, 0.24, length(f)) * smoothstep(0.0040, 0.0014, px);
   float grime = smoothstep(0.52, 0.16, vPp.y) * (0.65 + 0.35 * cell(floor(vPp * 34.0))) * smoothstep(0.75, 0.1, n.y);
   wearK = clamp(max(edge * 0.55, chip * 0.8), 0.0, 1.0) * uCoat.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.225, 0.22), wearK * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.115, 0.095), grime * 0.16); metalnessFactor *= 1.0 - 0.7 * wearK; roughnessFactor = mix(roughnessFactor, 0.6, max(wearK, grime * 0.4)); }
 #include <lights_physical_fragment>
 #ifdef USE_CLEARCOAT
 material.clearcoat *= 1.0 - 0.85 * wearK; material.clearcoatRoughness += 0.05 * smoothstep(0.5, 0.18, vPp.y);
 material.clearcoatF0 = vec3(0.082);
 #endif`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
 { vec3 n = normalize(vPn), r = reflect(normalize(vPv), n); float h = max(vPp.y, 0.02), low = smoothstep(0.75, 0.12, h), dn = max(-n.y, 0.0), ao = (1.0 - 0.45 * low) * (1.0 - 0.7 * dn);
   float t = h / max(-r.y, 0.001), sh = r.y < 0.0 ? under(vPp.xz + r.xz * min(t, 6.0), 0.12 + 0.25 * min(t, 6.0)) : 0.0; float mir = 1.0 - 0.85 * sh;
   reflectedLight.indirectDiffuse *= ao * 0.85; reflectedLight.indirectSpecular *= mix(mir, ao, 0.4);
   #ifdef USE_CLEARCOAT
   { float e = dot(clearcoatSpecularIndirect, vec3(0.3, 0.6, 0.1)); e /= e + 0.030 + 0.05 * float(uFogP.z < 0.2); clearcoatSpecularIndirect *= mir * mix(0.55, 1.9, e) * (1.0 + 1.3 * uFogP.z); if (uCoat.y < 0.5) { clearcoatSpecularIndirect *= mix(1.9, 0.8, smoothstep(0.0, 0.16, dot(diffuse, vec3(0.3, 0.6, 0.1)))); float g = dot(reflectedLight.indirectSpecular, vec3(0.3, 0.6, 0.1)); reflectedLight.indirectSpecular *= mix(0.6, 2.1, g / (g + 0.12)); } } // lacquer mirrors with more contrast than a blurred photograph has
   #endif
 }`); };
  m.customProgramCacheKey = () => 'paint3';
}
