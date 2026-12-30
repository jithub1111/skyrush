// The view out of a motorcycle helmet: the eyes behind the bars, live instruments where each bike has its own, and the edge of the helmet round it all.
import * as THREE from 'three';
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), F = '"Chakra Petch",sans-serif';
// where the instruments sit (metres on the bike), which way they face, how large. on: 'fork' turns with the bars
const DIALS = {
  ronin: { at: [0.003, 0.9605, 0.5905], n: [0, 0.59, -0.81], w: 0.212, h: 0.074, up: 0.0085, face: 'sport' }, shiden: { at: [0.003, 0.9605, 0.5890], n: [0, 0.59, -0.81], w: 0.212, h: 0.074, up: 0.0085, face: 'sport', led: '#49b8ff' },
  nomad: { at: [0.001, 1.1245, 0.4495], n: [0, 0.50, -0.866], w: 0.156, h: 0.070, up: 0.0035, face: 'sport', led: '#ffb03a' }, dusty: { at: [0, 1.262, 0.262], n: [0, 0.76, -0.65], w: 0.104, h: 0.052, up: 0.0085, face: 'small', pitch: -0.05, on: 'fork', led: '#ffe14a' },
  sentinel: { at: [0.003, 1.0045, 0.1975], n: [0, 0.90, -0.435], w: 0.090, h: 0.090, up: 0.003, face: 'round', eye: [0.06, -0.05], pitch: -0.13 },
};
const box = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d); return g; };

export class Helmet {
  constructor({ scene }) {
    this.scene = scene; this.on = false; this.look = { yaw: 0, roll: 0, v: 0, a: 0, x: 0, y: 0, t: 0 }; this.tick = 0;
    this.edge = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uAsp: { value: 1 }, uOff: { value: new THREE.Vector2() }, uSky: { value: new V3() }, uSun: { value: new THREE.Vector4() } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform float uAsp; uniform vec2 uOff; uniform vec3 uSky; uniform vec4 uSun; varying vec2 vP;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() { // the opening of a full-face helmet: flat along the brow, deeper at the cheeks, the chin piece at the bottom
  vec2 p = vP + uOff; float wide = min(1.0, uAsp), x = abs(p.x), brow = 0.965 - 0.05 * x * x, chin = 0.93 + 0.10 * x * x - 0.055 * smoothstep(0.30, 0.0, x); float dx = (1.03 - 0.035 * (1.0 - p.y) * 0.5 - x) * uAsp, dy = p.y > 0.0 ? brow - p.y : chin + p.y;
  float r = 0.30, d = min(max(dx, dy), 0.0); vec2 q = vec2(r) - vec2(dx, dy); d = q.x > 0.0 && q.y > 0.0 ? r - length(q) : min(dx, dy); // how far inside the opening
  float a = smoothstep(0.012, -0.004, d); if (a < 0.002 && d > 0.16) discard; float in_ = -d; vec2 c = vP * vec2(uAsp, 1.0) * 90.0; float weave = 0.75 + 0.25 * sin(c.x + 0.6 * sin(c.y)) * sin(c.y) + 0.18 * (hash(floor(c * 3.0)) - 0.5);
  float seal = smoothstep(0.0, 0.010, in_) * smoothstep(0.040, 0.026, in_), pad = smoothstep(0.036, 0.060, in_), roll = sin(clamp((in_ - 0.045) / 0.20, 0.0, 1.0) * 3.1416); vec3 col = vec3(0.010) + uSky * 0.010; // the rubber round the visor, then the lining
  col += uSky * seal * (0.05 + 0.10 * smoothstep(0.016, 0.022, in_) * smoothstep(0.030, 0.024, in_)) * (0.6 + 0.4 * p.y); col = mix(col, (vec3(0.018, 0.019, 0.022) + uSky * (0.045 + 0.055 * max(-p.y, 0.0))) * weave * (0.35 + 0.8 * roll), pad);
  float shade = smoothstep(0.16, 0.0, d) * 0.42 * (1.0 - a), tint = smoothstep(0.30, 0.0, brow - p.y) * 0.22 * (1.0 - a); float g = max(0.0, 1.0 - length((vP - uSun.xy) * vec2(uAsp, 1.0)) * 0.55), arcs = smoothstep(0.02, 0.0, abs(length((vP + uSun.xy * 0.55) * vec2(uAsp, 1.0)) - 0.62)) * 0.018; vec3 glow = vec3(1.0, 0.93, 0.82) * uSun.z * (g * g * 0.10 + arcs); // the visor catches the sun
  gl_FragColor = vec4(col * a + glow * (1.0 - a), max(a, min(0.75, shade + tint)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
    const m = this.edge.material; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; this.edge.frustumCulled = false; this.edge.renderOrder = 900; this.edge.visible = false; this.edge.name = 'Helmet'; scene.add(this.edge);
  }
  hide() { this.shine(0); if (this.bike) this.bike.eyes = false; if (this.cam) { this.cam.near = 0.3; this.cam.updateProjectionMatrix(); } this.on = false; this.edge.visible = false; if (this.dial) this.dial.visible = false; }
  // so close to the eye, bright metal must not mirror the whole glow of the night
  shine(n) { if (this.sh === n && this.shB === this.bike && !(n && this.tick % 60 === 0)) return; this.sh = n; this.shB = this.bike; this.bike?.inn.traverse((o) => { const m = o.material; if (!m?.color || m.name === 'Paint' || !(m.metalness > 0.7 || m.name === 'Lens')) return; const c = (m.userData.c0 ||= m.color.clone()); m.color.copy(c).multiplyScalar(1 - 0.74 * n); if (m.name === 'Lens' && m.transparent) m.opacity = (m.userData.o0 ??= m.opacity) * (1 - 0.6 * n); }); }
  // hangs the instruments on a bike, once
  fit(mesh) {
    const b = mesh.userData.bike, D = DIALS[mesh.userData.id] || null; if (this.bike === b) return; if (this.bike) this.shine(0); this.dial?.removeFromParent(); this.bike = b; this.dial = null; const id = this.id, K = DIALS[id] || D; if (!K) return; this.K = K; this.led = K.led || '#ff5a3a';
    const round = K.face === 'round', W = K.face === 'sport' ? 640 : round ? 384 : 384, H = Math.round(W * K.h / K.w); if (!this.c || this.c.width !== W || this.c.height !== H) { this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.t?.dispose(); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.t.generateMipmaps = false; this.t.minFilter = THREE.LinearFilter; }
    const g = (this.dial = new THREE.Group()), n = new V3(...K.n).normalize(), up = new V3(0, 1, 0).addScaledVector(n, -n.y).normalize(), rx = new V3().crossVectors(up, n), mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: round }); this.mat = mat; g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(rx, up, n)); g.position.set(...K.at).addScaledVector(n, K.up);
    const face = new THREE.Mesh(round ? new THREE.CircleGeometry(K.w / 2, 40) : new THREE.PlaneGeometry(K.w, K.h), mat); face.position.z = 0.0022; g.add(face);
    if (!round) { const shell = new THREE.Mesh(box(K.w + 0.007, K.h + 0.007, K.on ? 0.014 : 0.012, Math.min(K.w, K.h) * 0.24), new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: 0.35, metalness: 0.1, name: 'DialShell' })); g.add(shell); } else { const rim = new THREE.Mesh(new THREE.TorusGeometry(K.w / 2, 0.0028, 8, 44), new THREE.MeshStandardMaterial({ color: '#dfe2e6', roughness: 0.12, metalness: 1, name: 'DialRim' })); g.add(rim); }
    g.name = 'Dial'; b.inn.add(g); if (K.on === 'fork') { const q = b.fork.quaternion.clone(); b.fork.quaternion.copy(b.f0); mesh.updateMatrixWorld(true); b.fork.attach(g); b.fork.quaternion.copy(q); }
  }
  frame(dt, { car, mesh, camera, env, id, info, boost, rush }) {
    this.id = id; this.cam = camera; this.fit(mesh); this.on = true; const b = mesh.userData.bike, g = b.S.at.grip, L = this.look, k = (r) => 1 - Math.exp(-dt * r), bk = car.bk || {}, vf = car.vf || 0, tall = camera.aspect < 0.8; if (this.dial) this.dial.visible = true;
    const K = this.K || {}, ey = K.eye || [0, 0], acc = clamp((vf - L.v) / Math.max(dt, 0.004), -22, 16), sp = car.speed; L.v = vf; L.a += (acc - L.a) * k(6); L.t += dt * (3 + sp * 0.35); const gust = Math.min(1, sp / 75) ** 2, lean = bk.lean || 0;
    // the head stays upright longer than the bike, looks into the bend, dips under the brakes and is shaken by the wind
    L.yaw += (clamp(lean * 0.34 + car.steer * 0.10, -0.42, 0.42) - L.yaw) * k(5); mesh.updateMatrixWorld(true); const M = b.inn.matrixWorld, low = 0.05 * Math.min(1, sp / 60) + (boost ? 0.02 : 0);
    camera.position.set((bk.hang || 0) * 0.07 + Math.sin(L.t * 2.3) * 0.0012 * gust, g[1] + 0.355 + ey[0] - low + Math.sin(L.t * 3.7) * 0.0016 * gust - Math.max(0, -L.a) * 0.0016, g[2] - 0.40 + ey[1] - L.a * 0.0028).applyMatrix4(M); _i.set(0, 1, 0).applyQuaternion(mesh.quaternion); camera.up.set(0, 1, 0).transformDirection(M).multiplyScalar(0.45).add(_i).normalize();
    const f = _f.set(0, 0, 1).applyQuaternion(mesh.quaternion), s = _s.crossVectors(camera.up, f).normalize(), p = (tall ? -0.27 : -0.185) + (K.pitch || 0) * (tall ? 0.5 : 1) - Math.max(0, -L.a) * 0.0022 + Math.sin(L.t * 2.9) * 0.0012 * gust; f.multiplyScalar(Math.cos(L.yaw)).addScaledVector(s, Math.sin(L.yaw)); camera.lookAt(_t.copy(camera.position).addScaledVector(f, 25 * Math.cos(p)).addScaledVector(camera.up, 25 * Math.sin(p))); this.eyes?.head(camera);
    camera.near = 0.12; const fov = (tall ? 82 : 60) + Math.min(12, sp * 0.13) + (rush || 0) * 7 + (boost ? 5 : 0); if (Math.abs(camera.fov - fov) > 25) camera.fov = fov; camera.fov += (fov - camera.fov) * k(3.5); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const U = this.edge.material.uniforms, h = env.p.haze, n = env.p.night; this.edge.visible = true; U.uAsp.value = camera.aspect; L.x += (clamp(-L.yaw * 0.10, -0.03, 0.03) - L.x) * k(9); L.y += (clamp(L.a * 0.0016, -0.025, 0.02) + Math.sin(L.t * 3.3) * 0.0016 * gust - L.y) * k(9); U.uOff.value.set(L.x, L.y); U.uSky.value.set(h[0], h[1], h[2]).multiplyScalar(1.2).addScalar(0.03 + 0.12 * n);
    _t.copy(env.sun).transformDirection(camera.matrixWorldInverse); const see = _t.z < -0.05 ? clamp((-_t.z - 0.05) * 2, 0, 1) : 0, z = Math.max(0.1, -_t.z) * Math.tan(camera.fov * Math.PI / 360); U.uSun.value.set(clamp(_t.x / z / camera.aspect, -3, 3), clamp(_t.y / z, -3, 3), see * (1 - n), 0);
    this.shine(n); if (this.dial && (this.tick = (this.tick + 1) % 60) % 2 === 0) { this.draw(info); this.mat.color.setScalar(0.95 - 0.35 * n); }
  }
  draw(I) {
    const { c, t, K, led: A } = this, g = c.getContext('2d'), W = c.width, H = c.height, red = I.rpm > 0.92; g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'butt'; const col = ['#36e2ff', '#ff9a2e', '#ff4fc0'], unit = I.mph ? 'mph' : 'km/h';
    const clock = (x, y, R, v, max, step, from, size) => { const a0 = Math.PI * 0.76, a1 = Math.PI * 2.24, at = (q) => a0 + (a1 - a0) * q; if (from) { g.strokeStyle = '#e02a1c'; g.lineWidth = R * 0.08; g.beginPath(); g.arc(x, y, R * 0.95, at(from), a1); g.stroke(); } g.strokeStyle = g.fillStyle = '#f4f1ea';
      for (let i = 0; i <= max + 0.01; i += step / 2) { const q = at(i / max), m = Math.round(i / (step / 2)) % 2 === 0, l = m ? 0.17 : 0.09, C = Math.cos(q), S = Math.sin(q); g.lineWidth = R * (m ? 0.040 : 0.022); g.beginPath(); g.moveTo(x + C * R * 0.98, y + S * R * 0.98); g.lineTo(x + C * R * (0.98 - l), y + S * R * (0.98 - l)); g.stroke(); if (m) { g.font = `700 ${R * size}px ${F}`; g.fillText(Math.round(i), x + C * R * 0.66, y + S * R * 0.66); } }
      const q = at(clamp(v / max, 0, 1.03)), C = Math.cos(q), S = Math.sin(q); return () => { g.strokeStyle = '#ff3d22'; g.lineWidth = R * 0.055; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - C * R * 0.16, y - S * R * 0.16); g.lineTo(x + C * R * 0.86, y + S * R * 0.86); g.stroke(); g.lineCap = 'butt'; g.fillStyle = '#17181b'; g.beginPath(); g.arc(x, y, R * 0.12, 0, 7); g.fill(); }; };
    if (K.face === 'round') { // one big clock for the speed, the gear and the revs in small windows
      const R = W / 2; g.fillStyle = '#0b0b0d'; g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.fill(); const hand = clock(R, R, R * 0.93, I.v, I.mph ? 160 : 260, 20, 0, 0.135); g.fillStyle = '#b9b3a4'; g.font = `600 22px ${F}`; g.fillText(unit, R, R * 0.66); g.fillStyle = '#1a120c'; g.fillRect(R - 74, R * 1.30, 148, 50); g.fillStyle = '#ff9a3c'; g.font = `700 44px ${F}`; g.fillText(I.v, R - 22, R * 1.30 + 27); g.fillText(I.gear, R + 52, R * 1.30 + 27);
      for (let i = 0; i < 14; i++) { g.fillStyle = i / 14 < I.rpm ? (i > 11 ? '#ff3a2a' : '#ffb35a') : 'rgba(255,255,255,.12)'; g.fillRect(R - 70 + i * 10, R * 1.30 + 58, 7, 9); } I.boost.forEach((b, i) => { g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(R - 46 + i * 32, R * 1.30 + 74, 28, 7); g.fillStyle = col[i]; g.fillRect(R - 46 + i * 32, R * 1.30 + 74, 28 * b, 7); }); hand();
    } else if (K.face === 'small') { // a motocross bike carries next to nothing: speed, gear, a row of lights
      g.fillStyle = '#0a0d0b'; g.fillRect(0, 0, W, H); for (let i = 0; i < 12; i++) { g.fillStyle = i / 12 < I.rpm ? (red ? '#ff2a2a' : i > 9 ? '#ff3a2a' : i > 6 ? '#ffb020' : '#7dff8a') : 'rgba(255,255,255,.10)'; g.fillRect(14 + i * 30, 12, 24, 20); } g.fillStyle = '#fff'; g.font = `700 118px ${F}`; g.fillText(I.v, 138, 104); g.fillStyle = A; g.fillText(I.gear, 312, 104); g.fillStyle = '#93a19a'; g.font = `600 21px ${F}`; g.fillText(unit, 138, 170);
      I.boost.forEach((b, i) => { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(252 + i * 40, 162, 34, 14); g.fillStyle = col[i]; g.fillRect(252 + i * 40, 162, 34 * b, 14); });
    } else { // revs on a clock, everything else beside it
      g.fillStyle = '#07090d'; g.fillRect(0, 0, W, H); const R = H * 0.47, x = R + 16, hand = clock(x, H / 2, R, I.rpm * 14, 14, 2, 0.86, 0.23); hand(); if (red) { g.fillStyle = '#ff2a20'; g.beginPath(); g.arc(x, H * 0.80, 13, 0, 7); g.fill(); } const l = x + R + 18, w = W - l - 16;
      const n = 16; for (let i = 0; i < n; i++) { g.fillStyle = i / n < I.rpm ? (red ? '#ff2a2a' : i > 13 ? '#ff3a2a' : i > 10 ? '#ffb020' : '#dcefff') : 'rgba(255,255,255,.09)'; g.fillRect(l + i * w / n, 14, w / n - 4, 16); }
      g.fillStyle = '#fff'; g.font = `700 132px ${F}`; g.textAlign = 'right'; g.fillText(I.v, l + w * 0.62, H * 0.51); g.textAlign = 'left'; g.fillStyle = '#90a2b8'; g.font = `600 26px ${F}`; g.fillText(unit, l + w * 0.65, H * 0.70); g.fillStyle = red ? '#ff3a2a' : A; g.font = `700 96px ${F}`; g.textAlign = 'center'; g.fillText(I.gear, l + w * 0.84, H * 0.42);
      I.boost.forEach((b, i) => { const q = w / 3; g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(l + i * q, H - 34, q - 8, 18); g.fillStyle = col[i]; g.fillRect(l + i * q, H - 34, (q - 8) * b, 18); });
    }
    t.needsUpdate = true;
  }
}
const _i = new V3(), _f = new V3(), _s = new V3(), _t = new V3();
