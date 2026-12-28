// Materials for the city: facades with real depth (window recesses, rooms behind the glass, shopfronts),
// streets with markings and wear, roofs, water and countryside. Everything is drawn from world position,
// so nothing repeats visibly and no large textures are needed.
import * as THREE from 'three';

export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// tiling value-noise texture: R fine grain, G medium blotches, B large clouds, A cracks
let NOISE = null;
export function noiseTex() {
  if (NOISE) return NOISE;
  const n = 256, d = new Uint8Array(n * n * 4), r = rng(77);
  const layer = (cells) => { const g = Array.from({ length: cells * cells }, r); return (x, y) => { x = x / n * cells; y = y / n * cells; const X = x | 0, Y = y | 0; let fx = x - X, fy = y - Y; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = (i, j) => g[((Y + j) % cells) * cells + (X + i) % cells]; return (a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy; }; };
  const L = [4, 8, 16, 32, 64, 128].map(layer);
  // cracks: distance to edges between random cells
  const pts = Array.from({ length: 40 }, () => [r() * n, r() * n]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = L.map((f) => f(x, y)), i = (y * n + x) * 4; let a = 1e9, b = 1e9; const wx = x + (v[3] - 0.5) * 14 + (v[4] - 0.5) * 7, wy = y + (v[2] - 0.5) * 18 + (v[5] - 0.5) * 5;
    for (const [px, py] of pts) { let dx = Math.abs(wx - px), dy = Math.abs(wy - py); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const q = Math.sqrt(dx * dx + dy * dy); if (q < a) { b = a; a = q; } else if (q < b) b = q; }
    d[i] = (r() * 0.6 + v[5] * 0.4) * 255; d[i + 1] = (v[2] * 0.4 + v[3] * 0.35 + v[4] * 0.25) * 255; d[i + 2] = (v[0] * 0.5 + v[1] * 0.3 + v[2] * 0.2) * 255; d[i + 3] = Math.min(1, (b - a) / 2.2) * 255;
  }
  const t = NOISE = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

function signTex() { // invented shop names
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
  const N = [['Corner Bakery', '#7a2f1d', '#ffe9c9'], ['LUMA OPTICS', '#f2f2ee', '#1b1c1e'], ['Harbour Books', '#173a2e', '#f1e3b8'], ['NOODLE BAR 88', '#b3201c', '#fff'], ['Field & Fern', '#e9e4d6', '#2d4a2c'], ['ATLAS GYM', '#111316', '#ffd23b'], ['THREAD & CO', '#22304f', '#e9edf5'], ['Pronto Pizza', '#0f5a35', '#fff4df'],
    ['VELO WORKS', '#ff6a1f', '#141414'], ['The Copper Pot', '#3a2418', '#f3b27a'], ['Mina Florist', '#f7d9df', '#7d2440'], ['BYTE REPAIR', '#0d2b52', '#7fe3ff'], ['Dry Cleaning', '#dfe8ee', '#1c5f9e'], ['Tandoor House', '#5a1030', '#ffd98a'], ['SUNDAY DINER', '#1d7f8c', '#fff'], ['Oak Pharmacy', '#ffffff', '#118a48']];
  N.forEach(([t, bg, fg], i) => { const x = (i % 2) * 512, y = (i >> 1) * 128; g.fillStyle = bg; g.fillRect(x, y, 512, 128); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + 118, 512, 10); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let s = 70; const f = i % 3 === 0 ? 'Georgia, serif' : i % 3 === 1 ? 'Arial, sans-serif' : 'Trebuchet MS, sans-serif'; do { g.font = `bold ${s}px ${f}`; s -= 4; } while (g.measureText(t).width > 460); g.fillText(t, x + 256, y + 64); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- the lawn on the ground. Two layers of the scan, one of them turned, take turns so nothing repeats; then paler, drier and darker places ----------
export const lawnGLSL = `
  vec3 lawn(sampler2D t, vec2 p, float px, vec4 n0, vec4 n1, vec4 n2, out float h) {
    vec3 a = texture2D(t, p / 2.1).rgb, b = texture2D(t, mat2(0.80, 0.60, -0.60, 0.80) * p / 2.7 + 0.31).rgb; vec3 c = mix(a, b, smoothstep(0.42, 0.58, n1.b * 0.7 + n0.g * 0.3)); float l = dot(c, vec3(0.3, 0.6, 0.1)); h = l * 0.07;
    c *= mix(0.55 + 3.2 * l, 1.0, clamp(px * 14.0, 0.0, 1.0)) * vec3(0.72, 0.84, 0.86); // the gaps between the blades are dark
    c = mix(c, c * vec3(1.55, 1.12, 1.0), smoothstep(0.50, 0.72, n1.g * 0.55 + n2.b * 0.5) * 0.75); c = mix(c, c * vec3(0.62, 0.80, 0.72), smoothstep(0.52, 0.70, n1.r * 0.6 + n0.b * 0.4) * 0.6);
    return c * (0.74 + 0.42 * n1.g + 0.14 * n0.r); }`;

export const COMMON = `
  uniform sampler2D uNoise;
  float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float bx(float x, float a, float b, float w) { return clamp((x - a) / w + 0.5, 0.0, 1.0) - clamp((x - b) / w + 0.5, 0.0, 1.0); }`;
// normal mapping from a height in metres worked out in the shader (mortar, joints, sills, grain): tilts the normal down its slope
export const BUMP = `
  vec3 bumpH(vec3 n, float h) { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, n), b = cross(n, sx); float d = dot(sx, a); vec3 g = sign(d) * (dFdx(h) * a + dFdy(h) * b); g *= min(1.0, 1.3 * abs(d) / max(length(g), 1e-9)); return abs(d) < 1e-12 ? n : normalize(abs(d) * n - g); }`;

export function facadeMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0 });
  const sign = signTex(), noise = noiseTex(), rooms = new THREE.TextureLoader().load('./textures/rooms.webp'); rooms.colorSpace = THREE.SRGBColorSpace; rooms.anisotropy = 4; const walls = new THREE.TextureLoader().load('./textures/walls.webp'); walls.colorSpace = THREE.SRGBColorSpace; walls.anisotropy = 8;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noise }; sh.uniforms.uSign = { value: sign }; sh.uniforms.uRoom = { value: rooms }; sh.uniforms.uWall = { value: walls };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aB; attribute vec2 aM; attribute vec4 aS; flat varying vec2 vS; varying float vSu; varying vec3 vLP; flat varying vec3 vDim; varying vec3 vON; flat varying vec4 vB; varying vec3 vWP0;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vDim = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vLP = (position + vec3(0.5, 0.0, 0.5)) * vDim; vLP.y += aB.z; vON = normal; vB = aB; vWP0 = (instanceMatrix * vec4(position, 1.0)).xyz;
      { float Ls = aM.x < 0.5 ? 0.0 : aM.x < 1.5 ? length((aS.zw - aS.xy) * vDim.xz) : aS.x * (vDim.x + vDim.z) * 0.5; vS = vec2(aM.x, Ls); vSu = aM.y * Ls; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      flat varying vec2 vS; varying float vSu; varying vec3 vLP; flat varying vec3 vDim; varying vec3 vON; flat varying vec4 vB; varying vec3 vWP0; uniform sampler2D uSign;
      float fGlass, fRough, fMetal, fH; vec4 fRefl; vec3 fEmis, fTilt;${COMMON}${BUMP}
      // photographed walls (tools/walls.py): 0 old brick, 1 cut stone, 2 concrete, 3 ashlar. p in metres, S size of the picture in metres. Colour against its average, height
      uniform sampler2D uWall; vec4 wall(float k, vec2 p, float S) { vec2 q = p / S, t = vec2(mod(k, 2.0), 1.0 - floor(k * 0.5)); vec4 c = textureGrad(uWall, (t + (8.0 + fract(q) * 1008.0) / 1024.0) * 0.5, dFdx(q) * 0.492, dFdy(q) * 0.492); c.rgb *= 2.0; return c; }
      // a room behind the window, photographed from outside (tools/rooms): q position on the glass (m), e direction, sz room size, k which room.
      // The camera stood as far out as the room is deep, so a point at depth z is drawn 1 / (1 + z / depth) as large.
      uniform sampler2D uRoom; const float SHOP[16] = float[16](0.0, 1.0, 2.0, 3.0, 4.0, 5.0, 7.0, 3.0, 6.0, 3.0, 4.0, 9.0, 7.0, 3.0, 0.0, 8.0);
      vec3 room(vec2 q, vec3 e, vec3 sz, float k, vec2 fw) {
        vec3 t = vec3((e.x > 0.0 ? sz.x - q.x : -q.x) / (abs(e.x) < 1e-3 ? 1e-3 * sign(e.x + 1e-6) : e.x), (e.y > 0.0 ? sz.y - q.y : -q.y) / (abs(e.y) < 1e-3 ? 1e-3 * sign(e.y + 1e-6) : e.y), sz.z / max(e.z, 1e-3));
        vec3 h = vec3(q, 0.0) + e * max(0.0, min(t.x, min(t.y, t.z))); vec2 c = clamp(0.5 + (h.xy / sz.xy - 0.5) / (1.0 + h.z / sz.z), 0.006, 0.994);
        return textureGrad(uRoom, (vec2(mod(k, 4.0), 3.0 - floor(k / 4.0)) + c) * 0.25, vec2(fw.x / sz.x, 0.0) * 0.2, vec2(0.0, fw.y / sz.y) * 0.2).rgb;
      }`)
      .replace('#include <color_fragment>', `
      { fRefl = vec4(0.0); fGlass = 0.0; fRough = 0.88; fMetal = 0.0; fEmis = vec3(0.0); fTilt = vec3(0.0); fH = 0.0;
        vec3 face = vColor; float st = vB.x, sd = vB.y, H = vB.w; vec3 vd = normalize(vFogW); float night = uFogP.z;
        vec4 nz = texture2D(uNoise, (abs(vON.x) > 0.5 ? vWP0.zy : abs(vON.y) > 0.5 ? vWP0.xz : vWP0.xy) / 23.0);
        vec4 nf = texture2D(uNoise, (abs(vON.x) > 0.5 ? vWP0.zy : abs(vON.y) > 0.5 ? vWP0.xz : vWP0.xy) / 3.1);
        if (vON.y > 0.5) { // roof: gravel and membrane, darker by the parapet
          vec2 e = min(vLP.xz, vDim.xz - vLP.xz); vec3 r = mix(vec3(0.30, 0.29, 0.27), vec3(0.42, 0.41, 0.39), h11(sd * 9.0)); r *= 0.72 + 0.5 * nz.g + 0.18 * (nf.r - 0.5); r *= 0.75 + 0.25 * smoothstep(0.2, 2.5, min(e.x, e.y));
          face = st > 8.5 ? vec3(0.4, 0.41, 0.42) * (0.8 + 0.3 * nz.g) : r;
        } else if (st > 8.5) { // plant rooms: louvred metal
          float l = fract(vLP.y / 0.22), w = fwidth(vLP.y / 0.22); face = vec3(0.46, 0.47, 0.48) * mix(0.62 + 0.38 * l, 0.8, clamp(w * 2.0, 0.0, 1.0)) * (0.85 + 0.3 * nz.g); fRough = 0.55; fMetal = 0.3;
        } else {
          bool xf = abs(vON.x) > 0.5; float u = xf ? vLP.z : vLP.x, L = xf ? vDim.z : vDim.x, y = vLP.y; vec3 tg = xf ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0); if (vS.x > 0.5) { u = vSu; L = vS.y; tg = normalize(vec3(vON.z, 0.0, -vON.x)); } float fs = sd + (vS.x > 1.5 ? 0.0 : (xf ? 13.0 : 0.0) + floor((vON.x + vON.z) * 30.0 + 0.5) * 0.1);
          vec3 e = vec3(dot(vd, tg), vd.y, max(-dot(vd, vON), 0.04)); vec2 fw = max(vec2(fwidth(u), fwidth(y)), 0.002);
          float g0 = 4.8, tower = step(st, 0.5);
          float base = 1.0 - smoothstep(0.0, 9.0, y), nearK = clamp(0.03 / max(fw.x, fw.y), 0.0, 1.0); // nearK: fine relief only where a pixel can show it
          if (y > g0) {
            float deco = step(4.5, st) * step(st, 5.5), rib = step(5.5, st) * step(st, 6.5); float cw = st < 0.5 ? 1.55 : st < 1.5 ? 3.1 : st < 2.5 ? 2.9 : st < 3.5 ? 4.2 : st < 4.5 ? 1.9 : st < 5.5 ? 2.4 : 5.6, fh0 = st < 0.5 ? 3.9 : st < 2.5 ? 3.5 : 3.2, mg = st < 0.5 || rib > 0.5 ? 0.15 : 0.7;
            float HH = max(H - g0 - (st < 0.5 ? 0.0 : 0.8), 3.0), fh = HH / max(1.0, floor(HH / fh0)), bw = (L - 2.0 * mg) / max(1.0, floor((L - 2.0 * mg) / cw));
            vec2 c = vec2((u - mg) / bw, (y - g0) / fh), id = floor(c), p = (c - id) * vec2(bw, fh); float inside = step(0.0, u - mg) * step(u, L - mg) * step(y, g0 + HH);
            vec4 o = st < 0.5 ? vec4(0.04, 0.0, bw - 0.04, fh - 0.06) : st < 1.5 ? vec4(0.12, 0.95, bw - 0.12, fh - 0.45) : st < 2.5 ? vec4(0.75, 0.85, bw - 0.75, fh - 0.55) : st < 3.5 ? vec4(0.5, 0.12, bw - 0.5, fh - 0.5) : st < 4.5 ? vec4(0.3, 0.5, bw - 0.3, fh - 0.3) : st < 5.5 ? vec4(0.52, 0.7, bw - 0.52, fh - 0.25) : vec4(0.03, 1.05, bw - 0.03, fh - 0.42);
            float rc = st < 0.5 ? 0.05 : st < 1.5 ? 0.22 : st < 2.5 ? 0.3 : 0.35; vec2 q = p + e.xy / e.z * rc;
            float far = smoothstep(0.35, 1.1, max(fw.x / bw, fw.y / fh)); vec2 cov = (o.zw - o.xy) / vec2(bw, fh);
            float win = mix(bx(p.x, o.x, o.z, fw.x) * bx(p.y, o.y, o.w, fw.y), cov.x * cov.y, far) * inside;
            float gl = mix(win * bx(q.x, o.x, o.z, fw.x) * bx(q.y, o.y, o.w, fw.y), win * 0.9, far);
            bool office = st < 1.5 || rib > 0.5; float nb = max(1.0, floor((office ? 5.6 : 4.4) / bw + 0.5)), gx = floor(id.x / nb), rh = h21(vec2(gx, id.y) + fs * 17.0), r2 = h21(id.yx + fs * 5.3); // nb windows look into one room
            // walls
            if (st < 0.5) { face = mix(vec3(0.33, 0.35, 0.37), face, 0.3); fRough = 0.35; fMetal = 0.7; }
            else if (st > 1.5 && st < 2.5) { vec4 W = wall(0.0, vec2(u + sd * 3.7, y), 1.9); face *= mix(vec3(1.0), W.rgb, 0.92); fH += 0.018 * W.a * nearK; fRough = 0.94 - 0.16 * W.a; }
            else { float jt = max(1.0 - bx(p.x, 0.02, bw - 0.02, fw.x), 1.0 - bx(p.y, 0.02, fh - 0.02, fw.y)) * (1.0 - far); face *= 1.0 - 0.3 * jt; fH -= 0.035 * jt * nearK; bool cut = st < 1.5 || deco > 0.5; vec4 W = cut ? wall(1.0, vec2(u, y - g0), 4.6) : wall(2.0, vec2(u + sd * 5.0, y + floor(id.x * 0.5) * 1.3), 3.4); face *= mix(vec3(1.0), W.rgb, cut ? 0.7 : 0.8); fH += (cut ? 0.012 : 0.006) * W.a * nearK; fRough = 0.72 + 0.2 * (1.0 - W.a); }
            if (deco > 0.5) { float sp = bx(p.x, o.x, o.z, fw.x) * (1.0 - bx(p.y, o.y, o.w, fw.y)); face = mix(face, face * (0.42 + 0.16 * step(0.5, fract(p.x / 0.28)) * (1.0 - far)), sp * inside * mix(1.0, 0.6, far)); float fl = abs(fract(p.x / 0.52) - 0.5); face *= 1.0 - 0.22 * step(0.36, fl) * (1.0 - sp) * (1.0 - far); }
            if (rib > 0.5) { float cb = bx(p.y, 0.92, 1.05, fw.y) + bx(p.y, fh - 0.42, fh - 0.3, fw.y); face *= 1.0 - 0.45 * clamp(cb, 0.0, 1.0) * (1.0 - far); fRough = 0.5; }
            face *= (0.80 + 0.36 * nz.g) * (0.95 + 0.1 * nf.r); // weathering
            float streak = texture2D(uNoise, vec2(u / 5.0, y / 90.0)).g; face *= 1.0 - 0.28 * smoothstep(0.5, 0.8, streak) * step(0.5, st);
            float sill = bx(p.x, o.x - 0.1, o.z + 0.1, fw.x) * bx(p.y, o.y - 0.16, o.y, fw.y) * (1.0 - far) * step(0.5, st) * inside; face = mix(face, vec3(0.62, 0.6, 0.56), sill * 0.8);
            float lint = bx(p.x, o.x - 0.1, o.z + 0.1, fw.x) * bx(p.y, o.w, o.w + 0.22, fw.y) * (1.0 - far) * step(1.5, st) * step(st, 2.5) * inside; face = mix(face, vec3(0.6, 0.57, 0.52), lint * 0.8);
            fH += (0.14 * sill + 0.10 * lint - 0.22 * win * step(0.5, st)) * (1.0 - far) * nearK + 0.009 * (nf.r + nf.g - 1.0) * nearK; // sills and lintels stand proud, windows sit back
            // reveals (shaded sides of the opening)
            face = mix(face, face * 0.45, clamp(win - gl, 0.0, 1.0));
            if (st > 0.5) face *= 1.0 - 0.34 * bx(p.x, o.x - 0.1, o.z + 0.1, 0.12) * smoothstep(o.y - 0.62, o.y - 0.18, p.y) * step(p.y, o.y - 0.16) * (1.0 - far) * inside; // shade under the sill
            // window frames and glazing bars, in the plane of the glass
            float bar = 0.0; if (st > 0.5 && far < 0.99) { vec2 a = q - o.xy, sz = o.zw - o.xy; float fr = 0.055, tb = 0.026; bar = 1.0 - bx(a.x, fr, sz.x - fr, fw.x) * bx(a.y, fr, sz.y - fr, fw.y);
              if (st < 1.5) bar = max(bar, max(bx(a.x, sz.x * 0.5 - tb, sz.x * 0.5 + tb, fw.x), bx(a.y, sz.y * 0.72 - tb, sz.y * 0.72 + tb, fw.y))); else if (st < 2.5) { bar = max(bar, bx(a.y, sz.y * 0.5 - 0.035, sz.y * 0.5 + 0.035, fw.y)); if (h11(sd * 4.7) < 0.55) bar = max(bar, bx(abs(a.x - sz.x * 0.5), -0.016, 0.016, fw.x) * step(h11(sd * 6.1), 0.5) + bx(abs(fract(a.x / sz.x * 3.0 + 0.5) - 0.5), -0.03, 0.03, fw.x * 1.5) * step(0.5, h11(sd * 6.1))); }
              else if (st < 3.5) bar = max(bar, bx(a.x, sz.x * 0.5 - 0.04, sz.x * 0.5 + 0.04, fw.x)); else if (st < 4.5) bar = max(bar, bx(a.y, sz.y * 0.3 - tb, sz.y * 0.3 + tb, fw.y)); else if (st < 5.5) bar = max(bar, max(bx(a.x, sz.x * 0.5 - tb, sz.x * 0.5 + tb, fw.x), bx(abs(fract(a.y / sz.y * 3.0 + 0.5) - 0.5), -0.02, 0.02, fw.y * 1.2)));
              else { float cx = fract(p.x / 1.4 + 0.5) - 0.5; bar = max(bar, bx(cx * 1.4, -0.035, 0.035, fw.x)); } bar *= gl * (1.0 - far); vec3 fc = h11(sd * 8.7) < 0.45 ? vec3(0.62, 0.61, 0.58) : h11(sd * 8.7) < 0.8 ? vec3(0.05, 0.055, 0.06) : vec3(0.10, 0.16, 0.13); face = mix(face, fc, bar); fRough = mix(fRough, 0.45, bar); gl *= 1.0 - bar; }
            // rooms behind the glass
            vec3 rm = vec3(0.32, 0.3, 0.28); if (far < 0.98) { float rk = h11(rh * 61.0 + 1.0); rk = office ? (rk < 0.45 ? 11.0 : rk < 0.75 ? 13.0 : 12.0) : (rk < 0.5 ? 14.0 : rk < 0.85 ? 15.0 : 13.0); rm = mix(room(vec2(clamp(q.x, 0.0, bw) + bw * (id.x - gx * nb), clamp(q.y, 0.0, fh)), e, vec3(bw * nb, fh, office ? 6.5 : 5.0), rk, fw), rm, far); }
            float spand = st < 0.5 ? mix(bx(p.y, fh - 0.95, fh, fw.y), 0.24, far) : 0.0; // opaque band at each floor of a glass tower
            float bl = step(mix(0.55, 0.8, night), rh) * (st < 0.5 ? 0.6 : 1.0), drop = o.w - (o.w - o.y) * (0.15 + 0.75 * r2); float blind = mix(bl * step(drop, q.y), bl * 0.45, far); // blinds pulled part-way
            vec3 inn = mix(rm * 0.30, vec3(0.5, 0.48, 0.44) * 0.42 * (0.8 + 0.2 * step(0.5, fract(q.y / 0.09)) * (1.0 - far)), blind);
            float lit = step(1.0 - mix(0.05, st < 0.5 ? 0.34 : 0.42, night), mix(rh, h21(vec2(id.y, fs)), st < 0.5 ? 0.55 : 0.0)); vec3 lc = mix(vec3(1.0, 0.72, 0.42), vec3(0.85, 0.93, 1.0), st < 1.5 ? step(0.35, r2) : step(0.85, r2));
            float day = 1.0 - smoothstep(0.3, 1.0, night);
            vec3 em = inn * day * 0.8 * (night > 0.1 ? 0.45 : 1.0) + lit * lc * mix(rm, vec3(0.42) * (0.85 + 0.15 * step(0.5, fract(q.y / 0.09))), blind * 0.8) * mix(0.35, 0.25 + 1.5 * h11(rh * 57.0 + r2) * h11(r2 * 91.0), smoothstep(0.0, 1.0, night));
            fEmis += em * gl * (1.0 - spand) ;
            vec3 tint = st < 0.5 ? mix(mix(vec3(0.34, 0.42, 0.48), vec3(0.36, 0.44, 0.42), step(0.4, h11(sd * 3.3))), vec3(0.46, 0.40, 0.34), step(0.8, h11(sd * 3.3))) : vec3(0.26, 0.28, 0.30);
            face = mix(face, tint * (1.0 - 0.3 * spand), gl); fGlass = gl; fRough = mix(fRough, 0.03 + 0.03 * r2 + spand * 0.1, gl); fMetal = mix(fMetal, 1.0, gl);
            fTilt = gl * (1.0 - far * 0.6) * (tg * (rh - 0.5) + vec3(0.0, r2 - 0.5, 0.0)) * (st < 0.5 ? 0.022 : 0.035);
          } else { // street level: shopfronts between stone piers, lit inside
            float ns = max(1.0, floor(L / 6.2)), sw = L / ns; float id = floor(u / sw), px = u - id * sw, s1 = h11(id * 3.17 + fs * 2.3); vec2 q = vec2(px, y) + e.xy / e.z * 0.35;
            vec2 mid = fract(vWP0.xz / 100.0) * 100.0 - 50.0; float back = step(dot(mid, vON.xz), 0.0) * step(max(abs(mid.x), abs(mid.y)), 38.0), solid = max(step(0.86, s1), back * step(0.1, s1)); // back: a wall on an alley, hardly any shops // some bays are plain wall with a service door
            float o = bx(px, 0.45, sw - 0.45, fw.x) * bx(y, 0.35, 3.45, fw.y) * (1.0 - solid); float gl = o * bx(q.x, 0.45, sw - 0.45, fw.x) * bx(q.y, 0.35, 3.45, fw.y);
            float mull = 1.0 - bx(fract(q.x / 1.6) * 1.6, 0.05, 1.55, fw.x); mull = max(mull, bx(q.y, 2.55, 2.65, fw.y)); gl *= 1.0 - mull * 0.95;
            vec3 stone = mix(vec3(0.42, 0.40, 0.37), vec3(0.16, 0.165, 0.17), step(0.6, h11(sd * 5.1))) * (0.8 + 0.4 * nz.g) * (0.9 + 0.2 * nf.r); stone *= 1.0 - 0.35 * smoothstep(0.7, 0.0, y);
            if (back > 0.5 && st > 1.5 && st < 2.5) { vec4 W = wall(0.0, vec2(u + sd * 3.7, y), 1.9); stone = face * W.rgb * (0.72 + 0.36 * nz.g) * (1.0 - 0.4 * smoothstep(1.2, 0.0, y + nf.r * 0.5)); fH += 0.018 * W.a * nearK; fRough = 0.94 - 0.16 * W.a; } // alleys: the bare brick
            else { float ash = step(0.62, h11(sd * 6.9)); vec4 W = wall(1.0 + 2.0 * ash, vec2(u, y), ash > 0.5 ? 2.4 : 4.4); stone *= mix(vec3(1.0), W.rgb, 0.85) * (1.0 - 0.3 * back); fH += (ash > 0.5 ? 0.025 : 0.016) * W.a * nearK; fRough = 0.72 + 0.22 * (1.0 - W.a); } fH *= 1.0 - o; fH -= 0.2 * o * nearK;
            face = stone; face = mix(face, vec3(0.045), clamp(o - gl, 0.0, 1.0)); fRough = mix(fRough, 0.4, o);
            if (solid > 0.5) { float dr = bx(px, sw * 0.35, sw * 0.65, fw.x) * bx(y, 0.0, 2.6, fw.y); face = mix(face, vec3(0.12, 0.13, 0.14), dr); fH *= 1.0 - dr; }
            float k = floor(h11(id * 7.7 + fs) * 16.0), sg = bx(px, 0.35, sw - 0.35, fw.x) * bx(y, 3.55, 4.45, fw.y) * (1.0 - solid);
            if (sg > 0.01) { vec2 su = vec2((px - 0.35) / (sw - 0.7), (y - 3.55) / 0.9); if (vS.x < 0.5 && (vON.z < -0.5 || vON.x > 0.5)) su.x = 1.0 - su.x; su = clamp(su, 0.01, 0.99);
              vec3 sc = texture2D(uSign, vec2((mod(k, 2.0) + su.x) * 0.5, 1.0 - (floor(k / 2.0) + 1.0 - su.y) / 8.0)).rgb; face = mix(face, sc, sg); fEmis += sc * sg * mix(0.02, 0.95, night); }
            vec3 rm = room(clamp(q, vec2(0.0), vec2(sw, 4.0)), e, vec3(sw, 4.0, 6.5), SHOP[int(k)], fw);
            float open = step(0.14, h11(s1 * 41.0)); fEmis += rm * gl * mix(0.42, 1.25 * open + 0.05, night);
            face = mix(face, vec3(0.2, 0.21, 0.22), gl); fGlass = gl; fRough = mix(fRough, 0.04, gl); fMetal = mix(fMetal, 1.0, gl); fTilt = gl * vec3(0.0, 0.012, 0.0) * (s1 - 0.5);
          }
          face *= 1.0 - 0.18 * base * (1.0 - fGlass);
          if (uFx.x > 0.01) { float run = smoothstep(0.35, 0.75, texture2D(uNoise, vec2(u / 3.3, y / 60.0)).g); fRough = mix(fRough, fRough * mix(0.72, 0.42, run), uFx.x * (1.0 - fGlass)); face *= 1.0 - 0.16 * uFx.x * run * (1.0 - fGlass); } // rain running down the walls
          if (night > 0.05 && st > 0.5 && st < 5.5 && H > 46.0 && h11(sd * 41.3) < 0.62) { float z0 = H - 24.0; vec3 wc = h11(sd * 13.9) < 0.82 ? vec3(1.0, 0.66, 0.34) : neonHue(h11(sd * 77.0)); float wash = step(z0, y) * exp(-(y - z0) / 10.0) + step(6.0, y) * exp(-(y - 6.0) / 9.0) * 0.55; float ln = 0.55 + 0.45 * cos(u / 4.8 * 6.283); fEmis += diffuseColor.rgb * face * wc * wash * ln * (1.0 - fGlass) * 1.9 * night; } // floodlit stone
          // what the glass sees across the street: the opposite buildings with their lights, moving with the viewer
          if (fGlass > 0.02) { vec3 N = normalize(vON), rf = reflect(vd, N); float hd = max(dot(rf, N), 0.05); vec3 Q = vWP0 + rf * (30.0 / hd); float a1 = dot(Q, tg), cel = floor(a1 / 31.0), bh = 14.0 + 110.0 * pow(h21(vec2(cel, floor(dot(vWP0, N) / 50.0) + sd)), 1.6); float in1 = smoothstep(bh + 1.5, bh - 1.5, Q.y) * step(-0.95, rf.y); vec2 wq = vec2(a1 / 2.3, Q.y / 3.5) + (nz.rg - 0.5) * 0.35, wf = fract(wq); float px2 = max(fw.x, fw.y) * 1.4 + 0.02; float ww = mix(bx(wf.x, 0.22, 0.78, px2 + 0.12) * bx(wf.y, 0.18, 0.86, px2 + 0.10), 0.34, clamp(px2 * 1.6 - 0.2, 0.0, 1.0)); float wl = h21(floor(wq) + cel * 7.0);
            vec3 bc = mix(vec3(0.33, 0.30, 0.26), vec3(0.22, 0.25, 0.28), h11(cel * 3.7)); vec3 dayc = bc * mix(1.0, 0.66, ww) * (0.55 + 0.45 * smoothstep(0.0, 40.0, Q.y)) * (uHaze * 0.9 + 0.25), nic = bc * 0.03 + ww * step(0.66, wl) * mix(vec3(1.0, 0.7, 0.4), vec3(0.7, 0.85, 1.0), step(0.9, wl)) * (0.08 + 0.34 * h11(wl * 77.0)); if (Q.y < 0.5) { dayc = vec3(0.09); nic = vec3(0.10, 0.07, 0.05); in1 = 1.0; }
            fRefl = vec4(mix(dayc, nic, smoothstep(0.25, 1.0, night)), in1 * fGlass * 0.9); }
          float nk = h11(sd * 23.7); if (night > 0.05 && H > 34.0 && nk < 0.36) { vec3 nc = neonHue(fract(nk * 7.31)); float w1 = max(fw.x, 0.16), w2 = max(fw.y, 0.2); // light strips up the corners and round the crown
            float ed = (1.0 - bx(u, 0.42, L - 0.42, w1)) * step(5.0, y) * step(nk, 0.2) * clamp(0.35 / fw.x, 0.0, 1.0) + bx(y, H - 1.5, H - 0.8, w2) + bx(y, H - 4.2, H - 3.9, w2) * 0.6; fEmis += nc * clamp(ed, 0.0, 1.0) * 5.0 * night * night; }
        }
        diffuseColor.rgb *= face; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(fTilt, 0.0)).xyz); normal = normalize(mix(bumpH(normal, fH), normal, fGlass));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += fEmis;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n { float fr = 0.35 + 0.65 * pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.0); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, fRefl.rgb * mix(diffuseColor.rgb * 1.6, vec3(1.0), fr), fRefl.a); }');
  };
  return m;
}

export function groundMaterial(half, asph, lots) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
  const noise = noiseTex(); const grass = new THREE.TextureLoader().load('./textures/grass.jpg'); grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.colorSpace = THREE.SRGBColorSpace; grass.anisotropy = 8;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = { value: noise }; sh.uniforms.uGrass = { value: grass }; sh.uniforms.uAsph = { value: asph }; sh.uniforms.uLots = { value: lots };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${COMMON}${BUMP}
      uniform sampler2D uGrass, uAsph, uLots; float gR, gW, gH; vec2 gN;${lawnGLSL}
      // painted line at distance d (half width hw), softened by the pixel size
      float ln(float d, float hw, float w) { return clamp((hw - abs(d)) / w + 0.5, 0.0, 1.0) * clamp(2.0 * hw / w, 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `
      { vec3 P = vFogW + cameraPosition; vec2 p = P.xz; float px = max(length(fwidth(p)) * 0.7, 0.004); gN = vec2(0.0); gH = 0.0; float nk = clamp(0.02 / px, 0.0, 1.0);
        vec4 n0 = texture2D(uNoise, p / 2.7), n1 = texture2D(uNoise, p / 31.0 + 0.37), n2 = texture2D(uNoise, p / 410.0); vec3 c; gW = 0.0; float E = ${half.toFixed(1)};
        float city = step(max(abs(p.x), abs(p.y)), 3000.0) * step(-1700.0, p.x);
        if (city > 0.5) {
          vec2 s = abs(fract(p / 100.0 + 0.5) - 0.5) * 100.0; vec2 bid = floor(p / 100.0); float hb = h21(bid + 3.0), lt = texture2D(uLots, (bid + 0.5) / (E / 50.0) + 0.5).r;
          float d = min(s.x, s.y), al = max(s.x, s.y); vec2 along = s.x < s.y ? p.yx : p; // d: distance to the street centre line, al: along it from the crossing
          if (d < 10.0) {
            float ag = texture2D(uAsph, p / 1.3).g; c = vec3(0.112, 0.112, 0.114) * mix(ag * ag * 10.5 + 0.12, 1.0, clamp(px * 6.0, 0.0, 0.8)) * (0.72 + 0.55 * n1.g);
            c = mix(c, vec3(0.055), smoothstep(0.62, 0.72, texture2D(uNoise, floor(p / vec2(7.0, 11.0)) * 0.37).g) * 0.55 * step(12.0, al)); // repair patches
            c *= 1.0 - 0.5 * (1.0 - n1.a) * clamp(0.35 / px, 0.0, 1.0) * step(0.45, n2.g); // cracks
            float lane = abs(d - 3.6); c *= 1.0 - 0.16 * exp(-lane * lane * 2.0 * (0.6 + n1.b)); // tyre-darkened lane
            float cross = step(al, 10.0);
            float w = 0.0, yl = 0.0, wear = 0.45 + 0.55 * smoothstep(0.25, 0.6, n1.g * 0.6 + n0.g * 0.5);
            if (cross < 0.5) { float a = along.x; float da = bx(fract(a / 9.0) * 9.0, 0.0, 3.0, px);
              if (al > 16.0) { yl = ln(d - 0.16, 0.055, px); w = ln(d - 3.7, 0.06, px) * da + ln(d - 7.3, 0.05, px); w += bx(d, 7.3, 9.6, px) * ln(fract(a / 6.0) * 6.0 - 3.0, 0.05, px); }
              w += bx(al, 11.2, 14.2, px) * bx(fract(d / 1.1) * 1.1, 0.25, 0.85, px) * step(d, 9.4); if (al > 14.9) w += bx(al, 15.2, 15.65, px) * step(d, 7.2); }
            c = mix(c, vec3(0.62), clamp(w, 0.0, 1.0) * wear * 0.85); c = mix(c, vec3(0.62, 0.40, 0.06), yl * wear);
            vec2 mh = fract(p / vec2(37.0, 41.0)) * vec2(37.0, 41.0) - 18.0; float md = length(mh); c = mix(c, vec3(0.05), bx(md, 0.33, 0.42, px) * 0.9); c = mix(c, vec3(0.13, 0.125, 0.12), bx(md, -1.0, 0.33, px)); // manholes
            c *= 1.0 - 0.45 * smoothstep(9.3, 9.95, d) * (1.0 - cross); // gutter dirt
            c *= 1.0 - 0.35 * smoothstep(0.62, 0.85, n1.b * 0.6 + n0.b * 0.5) ; gR = 0.82 - 0.22 * smoothstep(0.5, 0.75, n2.r); gN = (n0.rg - 0.5) * 0.16; gH = (ag * 0.022 - 0.02 * bx(md, 0.33, 0.42, px) - 0.008 * (1.0 - n1.a) * step(0.45, n2.g)) * nk; gR += 0.10 * (ag - 0.32) - 0.25 * bx(md, -1.0, 0.33, px);
          } else if (d < 13.4) {
            vec2 t = p / 1.5; vec2 f = abs(fract(t) - 0.5); float j = clamp((max(f.x, f.y) - 0.488) * 1.5 / px + 0.5, 0.0, 1.0) * clamp(0.05 / px, 0.0, 1.0); c = vec3(0.34, 0.33, 0.31) * (0.86 + 0.2 * h21(floor(t))) * (0.72 + 0.5 * n1.g) * (0.9 + 0.2 * n0.r); c = mix(c, c * 0.45, j);
            float k = bx(d, 10.0, 10.32, px); c = mix(c, vec3(0.46, 0.45, 0.43) * (0.8 + 0.3 * n0.g), k); c *= 1.0 - 0.6 * bx(d, 9.9, 10.05, px); c *= 1.0 - 0.3 * smoothstep(0.7, 0.9, n0.g * n1.b * 2.0); gR = 0.80 + 0.16 * h21(floor(t) + 5.0); gN = (n0.rg - 0.5) * 0.10; gH = (-0.022 * j + 0.09 * k + 0.006 * n0.r) * nk; // slabs with open joints, raised kerbstone

          } else if (lt < 0.5 && hb < 0.8) { vec2 t = p / vec2(1.2, 0.6); t.x += 0.5 * mod(floor(t.y), 2.0); vec2 f = abs(fract(t) - 0.5); float j = step(0.47, max(f.x, f.y)) * clamp(0.06 / px, 0.0, 1.0); c = mix(vec3(0.33, 0.29, 0.25), vec3(0.3, 0.31, 0.32), h11(hb * 91.0)) * (0.82 + 0.3 * h21(floor(t))) * (0.7 + 0.5 * n1.g); c *= 1.0 - 0.4 * j; gR = 0.72 + 0.22 * h21(floor(t) + 9.0); gH = (-0.010 * j + 0.004 * h21(floor(t) + 2.0)) * nk; }
          else if (lt < 0.5) { c = vec3(0.14, 0.122, 0.125) * (0.7 + 0.6 * n1.g) * (0.8 + 0.4 * n0.r); gR = 0.9; }
          else { float lh; c = lawn(uGrass, p, px, n0, n1, n2, lh); c = mix(c, vec3(0.11, 0.085, 0.055) * (0.6 + 0.8 * n0.r), (1.0 - smoothstep(0.0, 0.22, d - 13.4 + (n0.g - 0.5) * 0.3)) * 0.8); gH = lh * nk; gR = 1.0; }
        } else { // outside the city: fields, woodland and, to the west, the sea
          float shore = p.x + 1900.0 + (n2.b - 0.5) * 380.0; vec4 n3 = texture2D(uNoise, p / 5200.0 + 0.11);
          vec2 fc = p / vec2(330.0, 260.0); fc.x += 0.4 * floor(fc.y); vec2 fi = floor(fc); float fhh = h21(fi); vec2 fe = min(fract(fc), 1.0 - fract(fc)) * vec2(330.0, 260.0);
          c = fhh < 0.4 ? vec3(0.10, 0.145, 0.045) : fhh < 0.6 ? vec3(0.28, 0.24, 0.12) : fhh < 0.8 ? vec3(0.075, 0.115, 0.04) : vec3(0.19, 0.17, 0.09); c *= 0.9 + 0.25 * sin(dot(p, vec2(fhh, 1.0 - fhh)) * 0.9) * clamp(1.5 / px, 0.0, 1.0) * 0.5; c *= 0.65 + 0.6 * n1.g;
          c = mix(vec3(0.03, 0.055, 0.02), c, smoothstep(2.0, 6.0, min(fe.x, fe.y))); float wood = smoothstep(0.52, 0.56, n3.g * 0.6 + n2.b * 0.4); c = mix(c, vec3(0.032, 0.058, 0.02) * (0.4 + 1.2 * n1.r), wood); gR = 1.0;
          vec3 sand = vec3(0.42, 0.36, 0.26) * (0.85 + 0.3 * n1.g); c = mix(sand, c, smoothstep(10.0, 60.0, shore));
          if (shore < 0.0) { float T = uFogP.w; vec2 w1 = texture2D(uNoise, p / 61.0 + vec2(T * 0.012, T * 0.007)).gb - 0.5, w2 = texture2D(uNoise, p / 17.0 - vec2(T * 0.02, -T * 0.013)).gb - 0.5, w3 = texture2D(uNoise, p / 430.0 + T * 0.002).gb - 0.5;
            float k = clamp(30.0 / px, 0.0, 1.0); gN = (w1 * 0.16 + w2 * 0.12 * clamp(6.0 / px, 0.0, 1.0)) * k + w3 * 0.1; c = mix(vec3(0.10, 0.17, 0.16), vec3(0.008, 0.028, 0.045), smoothstep(0.0, -160.0, shore)); gR = 0.12 + 0.12 * (1.0 - k); }
        }
        if (city > 0.5 && uFx.x > 0.01 && gR < 0.95) { float pud = smoothstep(0.47, 0.60, n1.b * 0.6 + n2.b * 0.4); c *= 1.0 - uFx.x * (0.38 + 0.25 * pud); gR = mix(gR, mix(0.34, 0.05, pud), uFx.x); gN *= 1.0 - 0.9 * pud * uFx.x; gW = uFx.x * mix(0.35, 1.0, pud); }
        diffuseColor.rgb *= c; }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 1.0 - 0.95 * gW;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gN.x, 0.0, gN.y, 0.0)).xyz); normal = bumpH(normal, gH * (1.0 - 0.8 * gW));');
  };
  return m;
}

// plain stone / metal / paint for small building parts, with a little grain so it does not look like plastic
export function partMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, ...o }); const noise = noiseTex();
  m.onBeforeCompile = (sh) => { sh.uniforms.uNoise = { value: noise };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>${COMMON}${BUMP} float pH, pR;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * pR, 0.05, 1.0);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpH(normal, pH);').replace('#include <color_fragment>', '#include <color_fragment>\n { vec3 P = vFogW + cameraPosition; float g = texture2D(uNoise, (P.xz + P.yy * vec2(0.7, 1.3)) / 9.0).g; diffuseColor.rgb *= 0.74 + 0.5 * g; vec4 f = texture2D(uNoise, (P.xz + P.yy * vec2(0.7, 1.3)) / 2.1); pR = 0.82 + 0.4 * g; pH = 0.004 * (f.r + f.g) * clamp(0.02 / max(length(fwidth(P)), 0.001), 0.0, 1.0); }'); };
  return m;
}

// illuminated advertising: big LED screens and tall neon signs for invented brands
function adTex() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'), r = rng(31); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
  const wide = [['SKYRUSH', 'RACE THE CITY', '#ff4d00', '#1a0030', '#ffffff'], ['HELIX', 'MOTOR OIL', '#0050ff', '#000a2a', '#7fe3ff'], ['NOVA COLA', 'ICE COLD', '#ff0a50', '#3a0010', '#ffffff'], ['VOLTA', 'ENERGY', '#c8ff00', '#0a1400', '#0b0f00'], ['LUMEN', 'SEE MORE', '#8a2bff', '#10002a', '#ffffff'], ['ORBIT 98.6', 'ALL NIGHT RADIO', '#00d0c0', '#00201e', '#ffffff'], ['KAIRO', 'WATCHES', '#f2c46a', '#0c0a06', '#f7e3b4'], ['ZERO-G', 'SNEAKERS', '#ff2fb0', '#0a0018', '#ffffff']];
  wide.forEach(([t, sub, a, b, fg], i) => { const x = (i % 4) * 512, y = (i >> 2) * 256; g.save(); g.beginPath(); g.rect(x + 4, y + 4, 504, 248); g.clip(); const q = g.createLinearGradient(x, y, x + 512, y + 256); q.addColorStop(0, b); q.addColorStop(0.55, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, 512, 256);
    g.globalAlpha = 0.35; for (let k = 0; k < 9; k++) { g.strokeStyle = k % 2 ? '#fff' : a; g.lineWidth = 3 + r() * 14; g.beginPath(); if (i % 2) { g.arc(x + 400, y + 128, 20 + k * 26, 0, 7); } else { g.moveTo(x + k * 70 - 90, y + 256); g.lineTo(x + k * 70 + 60, y); } g.stroke(); } g.globalAlpha = 1;
    let s = 104; do { g.font = `italic 900 ${s}px "Russo One", Arial, sans-serif`; s -= 4; } while (g.measureText(t).width > 440); g.shadowColor = a; g.shadowBlur = 24; g.fillStyle = fg; g.fillText(t, x + 256, y + 112); g.shadowBlur = 0; g.font = '700 30px Arial, sans-serif'; g.fillText(sub, x + 256, y + 196); g.restore(); });
  ['HOTEL', 'RAMEN', 'ARCADE', 'CLUB', 'CINEMA', 'BAR 21', 'DINER', 'KARAOKE', 'TATTOO', 'GARAGE', 'JAZZ', 'NOODLE', 'BILLIARD', 'VINYL', 'TUNING', 'MOTEL'].forEach((t, i) => { const x = i * 128, y = 512, col = ['#ff2060', '#19c8ff', '#b14bff', '#ffb020', '#20ffb0', '#ff5a1f'][i % 6]; g.fillStyle = '#08080c'; g.fillRect(x + 3, y + 3, 122, 506); g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 18; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, 104, 488); const n = t.length, h = 460 / n; g.font = `900 ${Math.min(76, h * 0.95)}px Arial, sans-serif`; g.fillStyle = i % 3 ? '#fff' : col; for (let k = 0; k < n; k++) for (let z = 0; z < 2; z++) g.fillText(t[k], x + 64, y + 28 + h * (k + 0.5)); g.shadowBlur = 0; });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function adMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.3, metalness: 0 }); const tex = adTex();
  m.onBeforeCompile = (sh) => { sh.uniforms.uAd = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vAu; flat varying vec3 vAk;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float sx = length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz), sz = length(instanceMatrix[2].xyz); float k = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5); vAu = uv; vAk = vec3(k, step(max(sx, sz) * 1.4, sy), abs(normal.y) > 0.5 || (abs(normal.x) > 0.5 ? sz : sx) < 0.6 ? 0.0 : 1.0); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n varying vec2 vAu; flat varying vec3 vAk; uniform sampler2D uAd;').replace('#include <emissivemap_fragment>', `
      { vec2 u = clamp(vAu, 0.01, 0.99); vec2 a = vAk.y > 0.5 ? vec2((floor(vAk.x * 16.0) + u.x) / 16.0, u.y * 0.5) : vec2((mod(floor(vAk.x * 8.0), 4.0) + u.x) / 4.0, 1.0 - (floor(vAk.x * 2.0) + 1.0 - u.y) / 4.0);
        vec3 ad = texture2D(uAd, a).rgb * vAk.z; float fl = vAk.y > 0.5 ? 1.0 - 0.55 * step(0.93, vAk.x) * step(0.5, fract(sin(floor(uFogP.w * 11.0)) * 91.7)) : 0.88 + 0.12 * sin(vAu.x * 5.0 - uFogP.w * 2.2 + vAk.x * 40.0); totalEmissiveRadiance += ad * fl * mix(0.45, 2.7, smoothstep(0.0, 0.9, uFogP.z)); }`); };
  return m;
}
