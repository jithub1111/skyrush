// Gas stations: a forecourt with two rows of pumps under a lit roof, a shop behind it and a price pylon at the street. In the old city they take the corner lot of
// some blocks (city.js), in the districts they stand at the streets listed in STOPS (region.js levels the ground there). A car that drives in under the roof is repaired.
// In the metres of a station the street lies at z = 20, the shop at the back; in the city there is a second way in from the side street at x = 20.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noiseTex } from './citymats.js';
import { STOPS, BOXES, inBay } from './fuelstops.js';
import * as Land from './land.js';

const PHONE = matchMedia('(pointer:coarse)').matches, S = Math.sin, C = Math.cos;
export const BRANDS = [{ name: 'SUNDOWN', a: '#e8501c', b: '#ffc23a', ink: '#ffffff' }, { name: 'NITRA', a: '#0d6b52', b: '#b8f03c', ink: '#ffffff' }, { name: 'PALOMA', a: '#15398c', b: '#ff4f64', ink: '#ffffff' }];
export const HALF = 15.9, REACH = 20; // half of the lot, and how far the ways in reach to the kerb

// ---------- the pictures on it, all on one sheet of 1024 x 1024 ----------
const R = { name: (b) => [0, 32 + b * 72, 640, 64], shop: (b) => [644, 32 + b * 72, 376, 64], pole: (b) => [b * 184, 256, 176, 380], room: [0, 650, 700, 200], door: [710, 650, 130, 200], pump: (b) => [850, 644 + b * 122, 80, 116], ice: [560, 256, 200, 180], gas: [770, 256, 200, 180], ad: (i) => [560 + i * 130, 450, 120, 180] };
let sheet = null;
function atlas() {
  if (sheet) return sheet; const c = document.createElement('canvas'); c.width = c.height = PHONE ? 1024 : 2048; draw(c); sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = PHONE ? 4 : 8;
  document.fonts?.load('900 40px "Russo One"').then((l) => { if (l.length) { draw(c); sheet.needsUpdate = true; } }).catch(() => {}); return sheet; // the lettering may arrive after the game has started
}
function draw(c) {
  const k = c.width / 1024, g = c.getContext('2d'), r = rng(404), F = '"Russo One", Arial, sans-serif'; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
  const fill = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, text = (t, x, y, px, c, max) => { g.font = `900 ${px}px ${F}`; g.fillStyle = c; g.fillText(t, x, y, max); };
  const mark = (b, x, y, q) => { const B = BRANDS[b]; g.save(); g.translate(x, y); g.scale(q, q); g.fillStyle = B.b; g.beginPath(); if (b === 0) { g.arc(0, 4, 17, Math.PI, 0); g.fill(); for (const [i, w] of [[0, 34], [1, 26], [2, 16]]) g.fillRect(-w / 2, 7 + i * 6, w, 3.4); for (let i = 0; i < 5; i++) { g.save(); g.translate(0, 4); g.rotate((i - 2) * 0.62); g.fillRect(-1.6, -27, 3.2, 7); g.restore(); } } else if (b === 1) { g.moveTo(6, -24); g.lineTo(-15, 5); g.lineTo(-2, 5); g.lineTo(-7, 24); g.lineTo(15, -6); g.lineTo(2, -6); g.closePath(); g.fill(); } else { g.moveTo(-22, -12); g.quadraticCurveTo(-4, -12, 4, 2); g.quadraticCurveTo(8, -14, 22, -16); g.quadraticCurveTo(20, 12, -2, 18); g.quadraticCurveTo(-12, 20, -20, 14); g.quadraticCurveTo(-8, 10, -8, 4); g.quadraticCurveTo(-18, 0, -22, -12); g.fill(); } g.restore(); };
  BRANDS.forEach((B, b) => {
    let [x, y, w, h] = R.name(b); fill(B.a, 0, y - 3, 1024, h + 6); fill(B.b, x, y + h - 8, w, 11); mark(b, x + 150, y + 27, 0.85); text(B.name, x + 350, y + 30, 46, B.ink, 330);
    [x, y, w, h] = R.shop(b); text(['CORNER STORE', 'QUICK MARKET', 'MARKET & CAFE'][b], x + w / 2, y + 34, 38, B.ink, 340);
    [x, y, w, h] = R.pole(b); fill(B.a, x - 2, y - 2, w + 4, h + 4); mark(b, x + w / 2, y + 58, 1.75); text(B.name, x + w / 2, y + 128, 34, B.ink, 158); fill(B.b, x, y + 152, w, 5); ['REGULAR', 'PREMIUM', 'DIESEL'].forEach((t, i) => { const Y = y + 164 + i * 71; fill('#0a0c10', x + 8, Y, w - 16, 64); text(t, x + w / 2, Y + 14, 15, '#dfe5ea'); text((3.19 + i * 0.5 + b * 0.07 - (i > 1 ? 0.31 : 0)).toFixed(2) + '⁹', x + w / 2, Y + 42, 35, i === 2 ? '#5dff8a' : '#ffb52e'); });
    [x, y, w, h] = R.pump(b); fill('#e9ecee', x - 2, y - 2, w + 4, h + 4); fill(B.a, x, y, w, 16); text(B.name, x + w / 2, y + 9, 12, B.ink, 70); fill('#0c1216', x + 8, y + 22, 64, 34); text('48.20', x + 40, y + 32, 13, '#9fffc0'); text('13.77', x + 40, y + 47, 13, '#9fffc0'); ['#f4c430', '#e4572e', '#2e9e5b'].forEach((c, i) => { fill(c, x + 8 + i * 22, y + 62, 19, 14); fill('#30363b', x + 9 + i * 22, y + 80, 17, 26); }); });
  { const [x, y, w, h] = R.room; const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#fff6e2'); q.addColorStop(0.5, '#d8c9ae'); q.addColorStop(1, '#8a7a66'); g.fillStyle = q; g.fillRect(x, y - 3, w + 3, h + 6); for (let i = 0; i < 7; i++) fill('#ffffff', x + 20 + i * 100, y + 12, 62, 6); // the shop seen through its windows: shelves, a row of fridges, the counter
    const goods = (x0, y0, w0, n, hh) => { for (let s = 0; s < n; s++) { const Y = y0 + s * hh; fill('#4a4238', x0, Y + hh - 5, w0, 4); for (let u = 2; u < w0 - 6;) { const a = 4 + r() * 7, b = (hh - 8) * (0.55 + 0.45 * r()), hue = [8, 38, 48, 120, 205, 340, 0][Math.floor(r() * 7)]; g.fillStyle = `hsl(${hue} ${r() < 0.2 ? 5 : 72}% ${38 + r() * 34}%)`; g.fillRect(x0 + u, Y + hh - 5 - b, a, b); u += a + 1.2; } } };
    fill('#22313a', x + 250, y + 34, 210, 130); for (let i = 0; i < 5; i++) { fill('#dff4ff', x + 254 + i * 41, y + 40, 36, 118); goods(x + 255 + i * 41, y + 42, 34, 5, 23); } for (const u of [14, 480]) goods(x + u, y + 46, 200, 4, 30); fill('#5b3f2a', x + 40, y + 140, 170, 60); fill('#f0e6d2', x + 34, y + 134, 182, 8); fill('#1b2024', x + 80, y + 108, 34, 26); fill('#2f3b44', x + 520, y + 150, 150, 50); goods(x + 522, y + 122, 146, 1, 32); for (let i = 1; i < 5; i++) fill('#23282c', x + i * 140 - 3, y - 3, 6, h + 6); fill('#23282c', x, y + h - 12, w, 16);
    for (const [u, t, c] of [[62, 'HOT DOGS 2 FOR 3', '#d8262c'], [392, 'ICE COLD', '#1673c4'], [600, 'COFFEE', '#6b3f22']]) { const W = 70; fill(c, x + u, y + 66, W, 34); text(t, x + u + W / 2, y + 84, 13, '#fff', W - 6); } }
  { const [x, y, w, h] = R.door; fill('#23282c', x - 2, y - 2, w + 4, h + 4); for (const u of [6, 68]) { fill('#cdbf9f', x + u, y + 8, 56, h - 22); fill('#8c7a5e', x + u, y + 120, 56, 66); } fill('#d8dde0', x + 56, y + 90, 4, 50); fill('#d8dde0', x + 70, y + 90, 4, 50); fill('#c81f2b', x + 76, y + 50, 42, 20); text('OPEN', x + 97, y + 61, 14, '#fff'); fill('#ffffff', x + 14, y + 54, 38, 26); text('24H', x + 33, y + 68, 16, '#15181b'); }
  { const [x, y, w, h] = R.ice; fill('#e9f4fb', x - 2, y - 2, w + 4, h + 4); fill('#1b74c9', x, y, w, 70); text('ICE', x + w / 2, y + 38, 60, '#fff'); for (const u of [10, 104]) { fill('#9fb8c8', x + u, y + 80, 86, 92); fill('#d5e8f3', x + u + 5, y + 85, 76, 82); for (let i = 0; i < 24; i++) fill(r() < 0.5 ? '#f6fcff' : '#b4d3e6', x + u + 6 + r() * 60, y + 88 + r() * 64, 12, 12); } }
  { const [x, y, w, h] = R.gas; fill('#30363b', x - 2, y - 2, w + 4, h + 4); for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) { const q = g.createLinearGradient(x + i * 40, 0, x + i * 40 + 38, 0); q.addColorStop(0, '#8d9499'); q.addColorStop(0.35, '#f2f5f7'); q.addColorStop(1, '#7c8388'); g.fillStyle = q; g.fillRect(x + 4 + i * 40, y + 22 + j * 88, 32, 60); g.fillRect(x + 13 + i * 40, y + 12 + j * 88, 14, 10); } for (let i = 0; i < 21; i++) fill('#1a1e21', x + i * 10, y, 1.6, h); for (let i = 0; i < 19; i++) fill('#1a1e21', x, y + i * 10, w, 1.6); fill('#e9b91c', x + 50, y + 78, 100, 24); text('PROPANE', x + 100, y + 91, 17, '#15181b'); }
  [['NOVA', 'COLA', '#d30f3f'], ['CAR', 'WASH', '#1a7fc4'], ['FRESH', 'COFFEE', '#5b371f']].forEach(([a, t, c], i) => { const [x, y, w, h] = R.ad(i); fill(c, x - 2, y - 2, w + 4, h + 4); text(a, x + w / 2, y + 44, 34, '#fff', w - 14); text(t, x + w / 2, y + 82, 30, '#ffe9a8', w - 14); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 6; g.beginPath(); g.arc(x + w / 2, y + 134, 24, 0, 7); g.stroke(); });
}

// ---------- shapes. glow: 1 lit sign, 2 lamp, 3 shop window, 4 the ground, 5 polished metal ----------
function paint(g, color, glow = 0, rect = null) {
  g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3), e = new Float32Array(n).fill(glow), U = g.attributes.uv; for (let i = 0; i < n; i++) { a.set([c.r, c.g, c.b], i * 3); if (rect) U.setXY(i, (rect[0] + U.getX(i) * rect[2]) / 1024, 1 - (rect[1] + (1 - U.getY(i)) * rect[3]) / 1024); else U.setXY(i, 0.008, 0.992); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aGl', new THREE.BufferAttribute(e, 1)); return g;
}
const box = (w, h, l, x, y, z, c, gl) => paint(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c, gl), cyl = (a, b, h, n, x, y, z, c, gl) => paint(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c, gl);
const pic = (w, h, x, y, z, yaw, rect, gl = 0) => paint(new THREE.PlaneGeometry(w, h).rotateY(yaw).translate(x, y, z), '#ffffff', gl, rect);
export function stationGeometry(b, lo = false, side = false) { // side: with the way in from a side street
  const B = BRANDS[b], P = [], H = Math.PI / 2, Y = -0.015, flat = (x0, x1, z0, z1, y = Y) => { P.push(paint(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-H).translate((x0 + x1) / 2, y, (z0 + z1) / 2), '#ffffff', 4)); };
  flat(-HALF, HALF, -HALF, HALF); flat(-8, 8, HALF, REACH - 0.1); if (side) flat(HALF, REACH - 0.1, -3, 9);
  for (const [x, z, w, l] of [[-HALF, 0, 0.24, 2 * HALF], [0, -HALF, 2 * HALF, 0.24], [-12, HALF, 7.8, 0.24], [12, HALF, 7.8, 0.24], ...(side ? [[HALF, -9.4, 0.24, 12.9], [HALF, 12.4, 0.24, 6.9]] : [[HALF, 0, 0.24, 2 * HALF]])]) P.push(box(w, 0.16, l, x, 0.05, z, '#a9a59c')); // kerbs
  // the roof over the pumps
  P.push(box(19, 0.5, 12.2, 0, 5.32, 2, '#eef0f1'), box(18.6, 0.08, 11.8, 0, 5.62, 2, '#8f9499')); for (const s of [-1, 1]) { P.push(box(19.2, 0.95, 0.12, 0, 5.37, 2 + s * 6.14, B.a, 1), box(0.12, 0.95, 12.4, s * 9.6, 5.37, 2, B.a, 1), box(19.24, 0.13, 0.14, 0, 4.98, 2 + s * 6.15, B.b, 1), box(0.14, 0.13, 12.42, s * 9.61, 4.98, 2, B.b, 1), pic(9.5, 0.95, 0, 5.37, 2 + s * 6.215, s > 0 ? 0 : Math.PI, R.name(b), 1), pic(9.5, 0.95, s * 9.675, 5.37, 2, s * H, R.name(b), 1)); }
  for (const x of [-7.4, -2.5, 2.5, 7.4]) for (const z of [-1.6, 2, 5.6]) P.push(box(1.1, 0.05, 1.1, x, 5.05, z, '#fffaf0', 2));
  for (const x of [-5, 5]) { // an island: kerb, two pumps, the column between them
    P.push(box(1.1, 0.17, 6.4, x, 0.07, 2, '#c9c5bb'), box(0.42, 4.9, 0.42, x, 2.5, 2, '#dfe3e6', 5), box(0.46, 0.9, 0.46, x, 1.0, 2, B.a)); if (!lo) P.push(box(0.5, 0.42, 0.5, x, 2.62, 2, '#23282c')); for (const z of [-1.15, 5.15]) P.push(cyl(0.1, 0.1, 0.95, lo ? 5 : 12, x, 0.6, z, '#f0b81e')); if (!lo) for (const z of [-1.15, 5.15]) P.push(cyl(0.103, 0.103, 0.13, 12, x, 0.82, z, '#1b1e21'));
    for (const z of [0.3, 3.7]) { P.push(box(0.56, 1.75, 0.95, x, 1.03, z, '#dfe3e6'), box(0.62, 0.3, 1.02, x, 2.02, z, B.a, 1), box(0.6, 0.08, 1.0, x, 0.2, z, '#23282c')); for (const s of [-1, 1]) { P.push(pic(0.86, 1.34, x + s * 0.285, 1.16, z, s * H, R.pump(b), lo ? 0 : 1)); if (lo) continue; for (const e of [-0.56, 0.56]) { P.push(box(0.12, 0.3, 0.1, x + s * 0.2, 1.22, z + e, '#1c2023'), paint(new THREE.CylinderGeometry(0.022, 0.03, 0.26, 8).rotateX(0.9 * Math.sign(e)).translate(x + s * 0.2, 1.36, z + e * 1.12), '#c9ced2', 5), paint(new THREE.TorusGeometry(0.27, 0.021, 6, 14, Math.PI).rotateZ(Math.PI).scale(1, 1.9, 1).rotateY(H).translate(x + s * 0.24, 1.08, z + e * 0.72), '#15171a')); } } }
    if (!lo) { P.push(cyl(0.2, 0.17, 0.72, 12, x, 0.5, 1.35, '#3a4046'), box(0.3, 0.5, 0.24, x, 0.45, 2.75, '#2f6fa8')); } }
  // the shop
  P.push(box(21, 4.2, 6.9, 0, 2.08, -12, '#d9d4c8'), box(21.2, 0.5, 7.1, 0, 0.23, -12, '#6a665f'), box(21.5, 1.05, 7.4, 0, 3.98, -12, B.a), box(20.9, 0.1, 6.8, 0, 4.47, -12, '#777b7e'), box(21.6, 0.14, 7.5, 0, 3.44, -12, B.b, 1), pic(8.8, 1.0, 0, 3.98, -8.285, 0, R.shop(b), 1), box(20.4, 0.12, 1.7, 0, 3.32, -7.7, '#e6e8e9'));
  { const [x, y, w, h] = R.room; P.push(pic(8.6, 2.5, -5.7, 1.78, -8.535, 0, [x, y, w * 0.62, h], 3), pic(8.6, 2.5, 5.7, 1.78, -8.535, 0, [x + w * 0.38, y, w * 0.62, h], 3), pic(2.5, 2.8, 0, 1.45, -8.53, 0, R.door, 3), pic(4.6, 2.3, 10.53, 1.75, -11.4, H, [x + w * 0.55, y, w * 0.38, h], 3)); }
  P.push(box(2.6, 1.0, 1.9, -5.5, 5, -12.6, '#a9adb0'), box(1.7, 0.8, 1.7, 4.6, 4.9, -13, '#9a9ea2')); if (!lo) { P.push(cyl(0.5, 0.5, 0.06, 18, -5.5, 5.53, -12.6, '#23272a'), cyl(0.42, 0.42, 0.06, 16, 4.6, 5.33, -13, '#23272a')); for (const x of [-7.8, -3.4, 3.4, 7.8]) P.push(box(0.5, 0.04, 0.5, x, 3.24, -7.6, '#fff4de', 2)); for (const x of [-9.4, -7.2, -5, -2.8, 2.8, 5, 7.2, 9.4]) P.push(cyl(0.08, 0.08, 0.95, 10, x, 0.47, -6.7, '#f0b81e')); }
  P.push(box(1.9, 1.85, 0.8, 8.9, 0.95, -8.05, '#e9f4fb'), pic(1.86, 1.75, 8.9, 0.97, -7.64, 0, R.ice, 1), box(1.7, 1.75, 0.7, -9.2, 0.9, -8.1, '#30363b'), pic(1.66, 1.65, -9.2, 0.92, -7.74, 0, R.gas));
  // bins behind a fence, the air pump, the pylon
  P.push(box(3.2, 1.9, 0.12, 13.3, 0.95, -12.66, '#6d5a44'), box(0.12, 1.9, 2.2, 11.76, 0.95, -13.7, '#6d5a44'), box(0.12, 1.9, 2.2, 14.84, 0.95, -13.7, '#6d5a44'), box(0.7, 1.5, 0.7, -14.5, 0.75, -6, '#d8262c'), box(0.72, 0.3, 0.72, -14.5, 1.15, -6, '#f2f4f5'), pic(1.2, 1.8, -10.62, 1.9, -11.2, -H, R.ad(b)));
  P.push(box(1.7, 0.5, 1.7, 13.6, 0.23, 14.2, '#6a665f'), box(1.5, 2.1, 1.5, 13.6, 1.4, 14.2, '#e3e6e8'), box(1.92, 4.3, 1.92, 13.6, 4.6, 14.2, B.a), box(2.02, 0.16, 2.02, 13.6, 6.82, 14.2, B.b, 1)); for (let i = 0; i < 4; i++) P.push(pic(1.9, 4.2, 13.6 + S(i * H) * 0.975, 4.6, 14.2 + C(i * H) * 0.975, i * H, R.pole(b), 1));
  return mergeGeometries(P);
}
export function stationMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, roughness: 0.6, metalness: 0 });
  m.onBeforeCompile = (sh) => { sh.uniforms.uNoise = { value: noiseTex() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGl; varying float vGl; varying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGl = aGl; vLp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; varying float vGl; varying vec3 vLp; float fR, fWet;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 P = vFogW + cameraPosition; fR = 0.55; fWet = 0.0; vec4 n1 = texture2D(uNoise, (P.xz + P.yy * vec2(0.7, 1.3)) / 9.0);
        if (vGl > 3.5 && vGl < 4.5) { // concrete in slabs of 4 m, dark where tyres roll and oil drips, painted arrows
          vec2 p = vLp.xz; float px = max(length(fwidth(p)), 0.003); vec4 n0 = texture2D(uNoise, P.xz / 2.3), n2 = texture2D(uNoise, P.xz / 37.0); vec2 f = abs(fract(p / 4.0) - 0.5) * 4.0; float j = clamp((max(f.x, f.y) - 1.975) / px + 0.5, 0.0, 1.0) * clamp(0.05 / px, 0.0, 1.0);
          vec3 c = vec3(0.235, 0.232, 0.224) * (0.74 + 0.3 * n1.g) * (0.86 + 0.24 * n0.r) * (0.94 + 0.12 * fract(sin(dot(floor(p / 4.0), vec2(12.9, 78.2))) * 437.5)); c *= 1.0 - 0.5 * j; c *= 1.0 - 0.14 * (1.0 - n1.a) * step(0.5, n2.g);
          float lane = min(abs(abs(p.x) - 1.0), abs(abs(p.x) - 7.4)); c *= 1.0 - 0.26 * exp(-lane * lane * 2.2) * smoothstep(17.0, 6.0, abs(p.y - 4.0)) * (0.6 + 0.8 * n2.g);
          float oil = smoothstep(0.55, 0.75, n0.g * 0.6 + n1.b * 0.5) * exp(-pow(abs(abs(p.x) - 2.6), 2.0) * 0.5) * smoothstep(8.0, 5.0, abs(p.y - 2.0)); c = mix(c, vec3(0.045, 0.043, 0.042), oil * 0.75);
          vec2 a = vec2(abs(abs(p.x) - 4.5), p.y - 13.0); float ar = max(step(a.x, 0.13) * step(abs(a.y), 1.0), step(a.x, 0.45 - 0.45 * clamp((p.x > 0.0 ? 1.0 : -1.0) * (a.y - (p.x > 0.0 ? 0.6 : -0.6)) / 0.9, 0.0, 1.0)) * step(0.0, (p.x > 0.0 ? 1.0 : -1.0) * a.y - 0.6) * step((p.x > 0.0 ? 1.0 : -1.0) * a.y, 1.5)); c = mix(c, vec3(0.66), ar * 0.75 * smoothstep(0.25, 0.5, n0.g + 0.15));
          fWet = uFx.x * (max(abs(p.x) - 9.4, abs(p.y - 2.0) - 6.0) > 0.0 ? 1.0 : 0.12); fR = mix(0.82 - 0.35 * oil, 0.16, fWet * (0.4 + 0.6 * smoothstep(0.42, 0.62, n2.b * 0.6 + n1.g * 0.4))); diffuseColor.rgb = c * (1.0 - 0.42 * fWet); }
        else if (vGl < 0.5) diffuseColor.rgb *= 0.86 + 0.24 * n1.g; else if (vGl > 4.5) fR = 0.24; else fR = vGl > 2.5 ? 0.06 : 0.3; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fR;')
      .replace('#include <emissivemap_fragment>', `{ float nt = uFogP.z; if (vGl > 0.5 && vGl < 1.5) totalEmissiveRadiance += diffuseColor.rgb * (0.06 + 0.95 * nt); else if (vGl > 1.5 && vGl < 2.5) totalEmissiveRadiance += vec3(1.0, 0.95, 0.86) * (0.25 + 4.2 * nt); else if (vGl > 2.5 && vGl < 3.5) { totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 1.15 * nt); diffuseColor.rgb *= 0.25; }
        // the light of the lamps under the roof, and of the shop on the ground before it
        else if (vLp.y < 5.06) { vec2 q = max(abs(vLp.xz - vec2(0.0, 2.0)) - vec2(8.0, 4.6), 0.0); float k = exp(-dot(q, q) * 0.05), s = exp(-pow(max(0.0, abs(vLp.z + 7.0) - 1.0), 2.0) * 0.14) * smoothstep(13.0, 9.0, abs(vLp.x)); totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.95, 0.86) * nt * (0.85 * k + 0.35 * s); } }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = 1.0 - 0.7 * fWet;'); };
  return m;
}

// ---------- the old city: which corner lots ----------
// B: the houses, bl their block; P: street furniture; taken: blocks that belong to something else. A few blocks lie between two stations, never the same number
export function pickStations(B, P, taken) {
  const r = rng(51071), at = new Map(); for (const b of B) { if (b.bl == null || taken.has(b.bl)) continue; let l = at.get(b.bl); if (!l) at.set(b.bl, l = []); l.push(b); }
  const L = [...at.values()].filter((l) => l.length === 4).map((l) => [r(), l]).sort((a, b) => a[0] - b[0]), out = [];
  for (const [, l] of L) { const cx = Math.floor(l[0].x0 / 100) * 100 + 50, cz = Math.floor(l[0].z0 / 100) * 100 + 50, far = 190 + 130 * r(); if (Math.max(Math.abs(cx), Math.abs(cz)) > 1500 || out.some((o) => Math.hypot(o.cx - cx, o.cz - cz) < far)) continue;
    const b = l[Math.floor(r() * 4)], sx = b.x0 > cx ? 1 : -1, sz = b.z0 > cz ? 1 : -1, x = cx + sx * 20.1, z = cz + sz * 20.1, y = sx > 0 ? (sz > 0 ? 0 : Math.PI / 2) : sz > 0 ? -Math.PI / 2 : Math.PI; b.fuel = { x, z, y, cx, cz, b: Math.floor(r() * 3), sign: null }; out.push(b.fuel); }
  // nothing may stand on the lot or in the ways in
  const gone = (p) => out.some((o) => { if (Math.abs(p.x - o.x) > 24 || Math.abs(p.z - o.z) > 24) return false; const [u, v] = local(o, p.x, p.z); if (p.k === 'tree' && (v > 4 && u > -4 || u > 4 && v > -4)) return true; /* the pylon shows from both streets */ return Math.abs(u) < 16.6 && Math.abs(v) < 16.6 || Math.abs(u) < 11 && v > 0 && v < 25 || u > 0 && u < 25 && v > -6 && v < 12; });
  for (let i = P.length - 1; i >= 0; i--) if (gone(P[i])) P.splice(i, 1);
  for (const o of out) { const put = (k, u, v, q) => { const [x, z] = world(o, u, v); P.push({ k, x, z, y: o.y, s: 1, bl: null, ...q }); }; for (const u of [-13.6, -10.6, 10]) put('planter', u, 14.9); put('tree', -13.8, 10.5, { s: 0.7, v: Math.floor(r() * 3) }); put('tree', -14, 2, { s: 0.62, v: Math.floor(r() * 3) }); put('dump', 13.3, -13.8, { c: '#2f5a45' });
    if (r() < 0.6) { const s = r() < 0.5 ? 1 : -1, back = r() < 0.5 ? Math.PI : 0; put('car' + Math.floor(r() * 7), s * 7.1, 2 + r(), { h: -0.05, y: o.y + back, c: ['#d9dbdc', '#1d2f52', '#6e1518', '#7c8288', '#c98a12', '#15171a'][Math.floor(r() * 6)] }); } }
  return out;
}
export const world = (o, u, v) => [o.x + u * C(o.y) + v * S(o.y), o.z - u * S(o.y) + v * C(o.y)];
export const local = (o, x, z) => { const a = x - o.x, b = z - o.z; return [a * C(o.y) - b * S(o.y), a * S(o.y) + b * C(o.y)]; };
export const solids = (o) => BOXES.map(([x0, x1, z0, z1, h, y0]) => { const a = world(o, x0, z0), b = world(o, x1, z1), s = { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]), h }; if (y0) { s.y0 = y0; s.pts = []; } return s; }); // pts: a roof has no corners that reach the ground

// ---------- all of them, for the map and the repair ----------
const far = STOPS.flatMap((l, t) => l.map(([x, z, a, , , , b]) => { const L = Land.regions.find((r) => r.t === t), p = L.turn.back(x, z); return { x: p[0], z: p[1], y: a - L.turn.h, b }; }));
export class Fuel {
  constructor(city) { this.city = city; this.was = null; }
  all(hills) { return hills ? [...this.city.fuel, ...far] : this.city.fuel; }
  // the station under whose roof this place is
  under(P, hills) { for (const o of this.all(hills)) { if (Math.abs(P.x - o.x) > 14 || Math.abs(P.z - o.z) > 14) continue; const [u, v] = local(o, P.x, P.z); if (inBay(u, v) && P.y - (Land.at(o.x, o.z) ? Land.height(P.x, P.z) : 0) < 3) return o; } return null; }
  // true when a battered car rolls in under a roof. A dent it gets in there stays until it comes back
  visit(car, hills) { const o = this.under(car.pos, hills), fresh = o && o !== this.was; this.was = o; return !!fresh && !!car.harm; }
}
// a petrol pump, for the maps
export function pumpIcon(g, x, y, r) { g.fillStyle = '#05080f'; g.beginPath(); g.arc(x, y, r * 1.18, 0, 7); g.fill(); g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - r * 0.45, y - r * 0.55, r * 0.6, r * 1.1); g.fillStyle = '#ff8a1f'; g.fillRect(x - r * 0.33, y - r * 0.4, r * 0.36, r * 0.32); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * 0.13); g.beginPath(); g.moveTo(x + r * 0.15, y + r * 0.1); g.lineTo(x + r * 0.34, y + r * 0.1); g.lineTo(x + r * 0.34, y + r * 0.42); g.lineTo(x + r * 0.54, y + r * 0.42); g.lineTo(x + r * 0.54, y - r * 0.2); g.lineTo(x + r * 0.32, y - r * 0.45); g.stroke(); }
