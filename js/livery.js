// Police cars: any car of the catalogue in the colours of the Skyrush City Police (an invented force), with a light bar, strobes and, on the big ones, a push bar.
// The livery is one drawn sheet, laid onto the paint from the left, the right, above and behind, in metres of the car itself.
import * as THREE from 'three';
export const PX = 2048 / 5.4, ROW = [0, 448, 896, 1696]; // pixels per metre; where the left side, the right side, the top and the back start on the sheet

// where things sit on each car: door from/to (z), height and size of the big word, bonnet and roof lettering (z), light bar [y, z, width], push bar [z, y, width]
export const COPS = {
  tormenta: { door: [0.95, -0.36], word: [0.36, 0.6, 0.165], hood: [1.62, 0.2], roof: -0.35, bar: [1.15, -0.02, 0.98], nose: [2.5, 0.36, 0.62], no: '01', style: 0 },
  outlaw: { door: [0.72, -0.72], word: [0.0, 0.72, 0.25], hood: [1.5, 0.21], roof: -0.55, bar: [1.375, -0.3, 1.08], push: [2.36, 0.52, 0.9], nose: [2.3, 0.62, 0.45], no: '07', style: 1 },
  summit: { door: [0.98, -1.12], word: [-0.05, 0.92, 0.28], hood: [1.55, 0.22], roof: -0.75, bar: [1.74, -0.12, 1.2], push: [2.36, 0.62, 1.0], nose: [2.25, 0.86, 0.45], no: '22', style: 0 },
  hammer: { door: [0.82, -0.62], word: [0.1, 0.7, 0.25], hood: null, roof: -0.55, bar: [1.35, -0.35, 1.1], push: [2.5, 0.5, 1.0], nose: [2.4, 0.6, 0.5], no: '70', style: 1 },
};
const LOOK = [{ body: '#0b0d12', panel: '#eef1f5', ink: '#0b0d12', stripe: '#1766ff', thin: '#c9a227' }, { body: '#e9edf2', panel: '#10204a', ink: '#ffffff', stripe: '#1f5bff', thin: '#e0b43a' }];
const sheets = new Map(), HALF = matchMedia('(pointer:coarse)').matches ? 0.5 : 1; // a phone gets a sheet of 1024 dots: 4 MB instead of 16
function shield(g, x, y, s, L) { // a star on a shield, our own
  g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(0.35, -0.78, 0.7, -0.78, 0.86, -0.82); g.bezierCurveTo(0.95, 0.1, 0.6, 0.72, 0, 1.05); g.bezierCurveTo(-0.6, 0.72, -0.95, 0.1, -0.86, -0.82); g.bezierCurveTo(-0.7, -0.78, -0.35, -0.78, 0, -1); g.closePath();
  g.fillStyle = L.thin; g.fill(); g.scale(0.84, 0.84); g.fillStyle = '#0d1d4d'; g.fill(); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.24 : 0.58; g.lineTo(Math.cos(a) * r, Math.sin(a) * r - 0.02); } g.closePath(); g.fillStyle = '#ffffff'; g.fill(); g.restore();
}
function sheet(id) {
  if (sheets.has(id)) return sheets.get(id); const K = COPS[id], L = LOOK[K.style], c = document.createElement('canvas'); c.width = c.height = 2048 * HALF; const g = c.getContext('2d'); g.scale(HALF, HALF); g.fillStyle = L.body; g.fillRect(0, 0, 2048, 2048); g.textAlign = 'center'; g.textBaseline = 'middle';
  const font = (h, w = '') => (g.font = `${w}${Math.round(h * PX)}px "Russo One", "Arial Black", sans-serif`), Y = (y) => (1.38 - y) * PX; // side views: 2.7 m either way of the middle, 0.2 m to 1.38 m above the road
  for (const right of [0, 1]) { g.save(); g.beginPath(); g.rect(0, ROW[right], 2048, 448); g.clip(); g.translate(0, ROW[right]); const X = (z) => (right ? 2.7 + z : 2.7 - z) * PX, f = right ? 1 : -1, [z0, z1] = K.door; // f: which way the nose is on the sheet
    const slant = 0.2, poly = (pts, col) => { g.beginPath(); pts.forEach(([z, y]) => g.lineTo(X(z), Y(y))); g.closePath(); g.fillStyle = col; g.fill(); };
    poly([[z0 + slant, 1.5], [z0 - slant * 0.6, 0], [z1 - slant * 1.2, 0], [z1 - slant * 0.2, 1.5]], L.panel);
    for (const [o, w, col] of [[0.05, 0.13, L.stripe], [0.22, 0.045, L.thin]]) poly([[z1 - slant * 0.2 - o, 1.5], [z1 - slant * 1.2 - o, 0], [z1 - slant * 1.2 - o - w, 0], [z1 - slant * 0.2 - o - w, 1.5]], col); // two slashes behind the door
    poly([[z0 + slant + 0.05, 1.5], [z0 - slant * 0.6 + 0.05, 0], [z0 - slant * 0.6 + 0.1, 0], [z0 + slant + 0.1, 1.5]], L.stripe);
    const [wz, wy, wh] = K.word; g.fillStyle = L.ink; font(wh); g.save(); g.translate(X(wz - 0.1), Y(wy)); const m = g.measureText('POLICE').width, room = (z0 - z1 - 0.52) * PX; g.scale(Math.min(1.12, room / m), 1); g.fillText('POLICE', 0, 0); g.restore();
    shield(g, X(z0 - 0.2), Y(wy + 0.01), wh * PX * 0.62, L); g.fillStyle = L.ink; font(0.055); g.fillText('SKYRUSH CITY', X(wz - 0.1), Y(wy - wh * 0.72));
    g.fillStyle = K.style ? '#10204a' : '#e8ecf2'; font(0.2); g.fillText(K.no, X(z1 - 0.72), Y(wy + 0.12)); g.restore(); }
  g.save(); g.beginPath(); g.rect(0, ROW[2], 2048, 800); g.clip(); g.translate(0, ROW[2]); const X = (z) => (2.7 - z) * PX; // from above: nose to the left, the car's left side down
  g.fillStyle = K.style ? L.body : L.panel; g.fillRect(X(0.55), 0, 1.75 * PX, 800); if (K.style) { g.fillStyle = L.panel; g.fillRect(X(2.8), (1.05 - 0.36) * PX, 5.6 * PX, 0.72 * PX); g.fillStyle = L.thin; for (const s of [-1, 1]) g.fillRect(X(2.8), (1.05 + s * 0.41) * PX - 4, 5.6 * PX, 9); }
  if (K.hood) { g.save(); g.translate(X(K.hood[0]), 400); g.rotate(Math.PI / 2); g.fillStyle = K.style ? '#ffffff' : '#e8ecf2'; font(K.style ? 0.15 : K.hood[1]); g.fillText('POLICE', 0, 0); g.restore(); }
  g.save(); g.translate(X(K.roof), 400); g.rotate(-Math.PI / 2); g.fillStyle = K.style ? '#ffffff' : '#0b0d12'; font(0.42); g.fillText(K.no, 0, 0); g.restore(); g.restore();
  g.save(); g.beginPath(); g.rect(0, ROW[3], 800, 352); g.clip(); g.translate(400, ROW[3] + 60); g.fillStyle = K.style ? '#10204a' : '#e8ecf2'; font(0.1); g.fillText('POLICE', 0, 0); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; sheets.set(id, t); return t;
}
export function wrap(m, art) { // the sheet onto the paint
  m.color.set('#ffffff'); m.metalness = 0.15; m.roughness = 0.3; m.iridescence = 0; if (m.isMeshPhysicalMaterial) { m.clearcoat = 1; m.clearcoatRoughness = 0.04; }
  const before = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { before?.call(m, sh, r); sh.uniforms.uArt = { value: art };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp, vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vLp = position; vLn = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp, vLn; uniform sampler2D uArt;').replace('#include <color_fragment>', `#include <color_fragment>
 { vec3 ln = normalize(vLn); const float K = ${(1 / 5.4).toFixed(6)}; float v0 = clamp((1.38 - vLp.y) * K, 0.002, 0.2165);
   vec3 a = texture2D(uArt, vec2(0.5 - vLp.z * K, 1.0 - v0)).rgb, b = texture2D(uArt, vec2(0.5 + vLp.z * K, 1.0 - v0 - 0.21875)).rgb;
   vec3 t = texture2D(uArt, vec2(0.5 - vLp.z * K, 1.0 - 0.4375 - clamp((vLp.x + 1.05) * K, 0.002, 0.388))).rgb, e = texture2D(uArt, vec2(clamp((1.05 - vLp.x) * K, 0.002, 0.388), 1.0 - 0.828125 - clamp((1.0 - vLp.y) * K, 0.002, 0.168))).rgb;
   vec3 side = vLp.x > 0.0 ? a : b; float up = step(0.62, abs(ln.y)) * step(0.5, vLp.y), back = step(0.72, -ln.z) * (1.0 - up); diffuseColor.rgb = mix(mix(side, e, back), t, up); }`); };
  m.customProgramCacheKey = () => 'police' + key; m.userData.art = art; /* so that it goes to the graphics chip early, see carMaterials() */ m.needsUpdate = true;
}
const lit = () => new THREE.MeshBasicMaterial({ color: '#000', fog: false }), DARK = new THREE.MeshStandardMaterial({ color: '#0c0d10', roughness: 0.42, metalness: 0.2 }), STEEL = new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.38, metalness: 0.7 });
function pill(w, h, d) { // a flat bar with round ends
  const s = new THREE.Shape(), a = w / 2 - d / 2, r = d / 2; s.moveTo(-a, -r); s.lineTo(a, -r); s.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-a, r); s.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 10 }); g.rotateX(-Math.PI / 2); return g;
}
function tube(pts, r) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.12), 28, r, 8); }
// dresses a finished car mesh; returns its lamps: red and blue ones that take turns, and white ones
export function policeKit(mesh, spec, glowTex) {
  if (spec.bike) return bikeKit(mesh, spec, glowTex);
  const K = COPS[spec.id] || { bar: [spec.look.roof - spec.look.g, -0.2, 1.1], nose: [spec.dims[2] / 2 - 0.1, 0.5, 0.5] }, g = new THREE.Group(), g0 = spec.look.g, R = lit(), B = lit(), W = lit(), add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (COPS[spec.id] && mesh.userData.shared) { const art = sheet(spec.id), done = new Set(); mesh.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if ((m.name || '').startsWith('Paint') && !done.has(m)) { done.add(m); wrap(m, art); } }); }
  const [by, bz, bw] = K.bar; add(pill(bw, 0.028, 0.27), DARK, 0, by, bz); add(pill(bw - 0.05, 0.012, 0.23), DARK, 0, by + 0.088, bz); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.05, 0.2), STEEL, s * (bw / 2 - 0.16), by - 0.03, bz); // foot, body, lid
  const n = 8, pw = (bw - 0.2) / n; for (let i = 0; i < n; i++) { const x = -(bw - 0.2) / 2 + (i + 0.5) * pw, m = i === 3 || i === 4 ? W : x > 0 ? R : B; add(new THREE.BoxGeometry(pw * 0.86, 0.046, 0.235), m, x, by + 0.06, bz); }
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.112, 0.112, 0.046, 18, 1, false, s > 0 ? 0 : Math.PI, Math.PI), s > 0 ? R : B, s * (bw / 2 - 0.122), by + 0.06, bz);
  const [nz, ny, nx] = K.nose; for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.13, 0.03, 0.03), s > 0 ? R : B, s * nx * 0.5, ny, nz); // strobes in the nose
  if (K.push) { const [pz, py, pw2] = K.push, w = pw2 / 2; for (const s of [-1, 1]) add(tube([[s * w * 0.62, py - 0.3, pz - 0.1], [s * w * 0.62, py - 0.24, pz + 0.02], [s * w * 0.62, py + 0.2, pz + 0.02], [s * w * 0.6, py + 0.27, pz - 0.05]], 0.032), STEEL); for (const y of [-0.16, 0.05, 0.2]) add(tube([[-w, py + y, pz - 0.1], [-w * 0.86, py + y, pz + 0.03], [w * 0.86, py + y, pz + 0.03], [w, py + y, pz - 0.1]], 0.024), STEEL); }
  const halo = [B, R].map((_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(...(i ? [1, 0.06, 0.05] : [0.08, 0.2, 1])).multiplyScalar(1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.position.set((i ? 1 : -1) * bw * 0.32, by + 0.08, bz); s.scale.setScalar(1.9); g.add(s); return s; });
  g.position.y = g0; mesh.add(g); g.traverse((o) => { if (o.isMesh) o.castShadow = false; }); return { lamps: [R, B, W], halo: [halo[1], halo[0]], group: g };
}
// the motorcycle has its own livery: a beacon on a stalk behind the rider and two strobes beside the headlamp
function bikeKit(mesh, spec, glowTex) {
  const g = new THREE.Group(), R = lit(), B = lit(), W = lit(), host = mesh.userData.tilt || mesh, L = spec.bike.at.lamp, box = new THREE.Box3(), top = new THREE.Vector3(0, 1.25, -1.05); if (mesh.userData.tilt) { host.updateWorldMatrix(true, true); const inv = host.matrixWorld.clone().invert(); host.traverse((o) => { if (o.isMesh && [o.material].flat().some((m) => m.name === 'Beacon')) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld))); } }); if (!box.isEmpty()) box.getCenter(top); }
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); }; add(new THREE.CylinderGeometry(0.043, 0.047, 0.07, 16), R, top.x, top.y, top.z); for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.042, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), s > 0 ? B : R, s * 0.19, L[1] - 0.16, L[2] - 0.04); add(new THREE.SphereGeometry(0.05, 12, 8), W, 0, L[1] - 0.0, L[2] - 0.02);
  const halo = [[1, 0.06, 0.05, top.x, top.y, top.z], [0.08, 0.2, 1, 0, L[1] - 0.1, L[2] + 0.02]].map((c) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(c[0], c[1], c[2]).multiplyScalar(1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.position.set(c[3], c[4], c[5]); s.scale.setScalar(1.3); g.add(s); return s; }); host.add(g); return { lamps: [R, B, W], halo, group: g };
}
// one beat of the lights: red and blue in turn, each a quick double flash, white in between
export function flashKit(k, now, on, near) {
  const f = (now * 2.2) % 1, dbl = (x) => (x > 0 && x < 0.13) || (x > 0.2 && x < 0.36), a = on && dbl(f), b = on && dbl(f - 0.5), w = on && (now * 3.1) % 1 < 0.16; k.lamps[0].color.setRGB(1, 0.03, 0.03).multiplyScalar(a ? 10 : 0.25); k.lamps[1].color.setRGB(0.02, 0.09, 1).multiplyScalar(b ? 11 : 0.3); k.lamps[2].color.setRGB(1, 1, 1).multiplyScalar(w ? 7 : 0.25);
  k.halo.forEach((s, i) => { s.material.opacity = (i ? b : a) ? 0.8 : 0; s.scale.setScalar(near); });
}
