// People on the pavements: they walk round the blocks, jog, chat, wait for the bus, sit on benches and outside the cafes, and jump aside for cars.
// Twelve light bodies with recorded movements (Microsoft Rocketbox, MIT licence; made by tools/folk), bent on the graphics chip: every movement is kept
// as a picture of bone positions, so a hundred people cost one draw call per kind of body.
import * as THREE from 'three';
import { rng } from './citymats.js';
import * as Land from './land.js';
const DIR = './models/folk/', PHONE = matchMedia('(pointer:coarse)').matches, B = 100, N = 16, WALL = 36.35, LANE = 37.15;
const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const TINTS = [[1, 1, 1], [1, 1, 1], [0.82, 0.9, 1.08], [1.08, 0.95, 0.8], [0.72, 0.74, 0.78], [0.95, 1.05, 0.9], [1.1, 0.86, 0.84], [0.6, 0.66, 0.8]];
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

const SKIN = `
uniform highp sampler2D uBones; attribute vec4 aW; attribute vec3 aS; vec4 kA, kB, kC;
vec4 bone(float b, int c) { ivec2 p = ivec2(int(b) * 3 + c, int(aS.x)); vec4 r = texelFetch(uBones, p, 0); p.y = int(aS.y); return mix(r, texelFetch(uBones, p, 0), aS.z); }
void bend() { float w = aW.z / 255.0; kA = bone(aW.x, 0) * w; kB = bone(aW.x, 1) * w; kC = bone(aW.x, 2) * w; if (w < 0.996) { w = 1.0 - w; kA += bone(aW.y, 0) * w; kB += bone(aW.y, 1) * w; kC += bone(aW.y, 2) * w; } }
`;
function skin(m, tex, look) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBones = { value: tex }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN + (look ? 'attribute float ao; varying float vAo;' : '')).replace('#include <uv_vertex>', '#include <uv_vertex>\nbend();' + (look ? ' vAo = ao;' : ''))
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(dot(kA.xyz, normal), dot(kB.xyz, normal), dot(kC.xyz, normal));')
      .replace('#include <begin_vertex>', 'vec4 q0 = vec4(position, 1.0); vec3 transformed = vec3(dot(kA, q0), dot(kB, q0), dot(kC, q0));');
    if (look) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;')
      .replace('#include <color_fragment>', `{ vec3 c = diffuseColor.rgb; float s = smoothstep(0.018, 0.07, c.r - c.b) * smoothstep(1.18, 1.5, c.r / max(c.g, 1e-4)); /* skin keeps its colour, clothes take a tint */
        #ifdef USE_COLOR
        diffuseColor.rgb *= mix(vColor, vec3(1.0), s);
        #endif
        diffuseColor.rgb *= 0.35 + 0.65 * vAo; }`);
  }; m.customProgramCacheKey = () => (look ? 'folk' : 'folkd'); return m;
}

let once = null;
const loadFolk = () => (once ||= (async () => {
  const [j, C] = await Promise.all([fetch(DIR + 'folk.json').then((r) => { if (!r.ok) throw new Error('folk ' + r.status); return r.json(); }), new THREE.TextureLoader().loadAsync(DIR + 'folk.webp')]); C.flipY = false; C.colorSpace = THREE.SRGBColorSpace; C.anisotropy = 4;
  const rest = () => new Promise((r) => setTimeout(r)), nb = j.bones, F = j.clips.reduce((n, c) => n + c.n, 0), ids = Object.keys(j.who), W = nb * 3, data = new Uint16Array(W * F * ids.length * 4), half = THREE.DataUtils.toHalfFloat, clips = {}; { let at = 0; for (const c of j.clips) { clips[c.k] = { ...c, at }; at += c.n; } }
  const mv = { m: 0, f: 0 }; for (const g of 'mf') mv[g] = { q: raw(j['move_' + g].q, Int16Array), r: raw(j['move_' + g].r, Int16Array) };
  const L = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), M = Array.from({ length: nb + 1 }, () => new THREE.Matrix4()), I = new THREE.Matrix4();
  for (let w = 0; w < ids.length; w++) { // the place of every bone at every step
    const d = j.who[ids[w]], { q: Q, r: R } = mv[d.g], inv = d.inv.map((a) => new THREE.Matrix4().set(...a, 0, 0, 0, 1)); let k = 0; for (const c of j.clips) { const up = d.up[j.clips.indexOf(c)];
      for (let s = 0; s < c.n; s++, k++) for (let i = 0; i <= nb; i++) {
        const o = (i * F + k) * 4; q.set(Q[o], Q[o + 1], Q[o + 2], Q[o + 3]).normalize(); if (i) p.fromArray(d.t[i - 1]).multiplyScalar(0.01); else p.set(R[k * 3], R[k * 3 + 1], R[k * 3 + 2]).multiplyScalar(1e-4); L.compose(p, q, one); if (!i) { M[0].copy(L); continue; } M[i].multiplyMatrices(M[d.par[i - 1]], L);
        const e = I.multiplyMatrices(M[i], inv[i - 1]).elements, t = ((w * F + k) * W + (i - 1) * 3) * 4; for (let h = 0; h < 3; h++) for (let v = 0; v < 4; v++) data[t + h * 4 + v] = half(e[v * 4 + h] + (h === 1 && v === 3 ? up : 0));
      } } await rest(); }
  const tex = new THREE.DataTexture(data, W, F * ids.length, THREE.RGBAFormat, THREE.HalfFloatType); tex.needsUpdate = true;
  const shape = (s) => { const g = new THREE.BufferGeometry(), P = raw(s.p, Int16Array), n = P.length / 3, A = raw(s.n, Int8Array), ix = raw(s.i, Uint16Array), ao = new Float32Array(n); for (let i = 0; i < n; i++) ao[i] = Math.max(0, A[i * 4 + 3]) / 127;
    for (let i = 0; i < ix.length; i += 3) for (let c = 0; c < 3; c++) { const v = ix[i + c] * 4; if (A[v] || A[v + 1] || A[v + 2]) continue; const p = (k, h) => P[ix[i + k] * 3 + h] - P[ix[i] * 3 + h], x = p(1, 1) * p(2, 2) - p(1, 2) * p(2, 1), y = p(1, 2) * p(2, 0) - p(1, 0) * p(2, 2), z = p(1, 0) * p(2, 1) - p(1, 1) * p(2, 0), l = Math.hypot(x, y, z); if (l) { A[v] = x / l * 127; A[v + 1] = y / l * 127; A[v + 2] = z / l * 127; } } // where cloth lies back to back the two sides cancel out: a point without a direction is drawn as a broken dot
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(P, (v) => v / 10000), 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(A, 4), 3, 0, true)); g.setAttribute('ao', new THREE.BufferAttribute(ao, 1)); g.setAttribute('uv', new THREE.BufferAttribute(raw(s.u, Uint16Array), 2, true)); g.setAttribute('aW', new THREE.BufferAttribute(raw(s.w, Uint8Array), 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
  const mat = skin(new THREE.MeshStandardMaterial({ map: C, roughness: 0.82, alphaTest: 0.42, side: THREE.DoubleSide }), tex, true), dark = skin(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: C, alphaTest: 0.42, side: THREE.DoubleSide }), tex, false);
  return { clips, F, mat, dark, who: ids.map((id) => ({ id, g: j.who[id].g, near: shape(j.who[id].near), far: shape(j.who[id].far) })) };
})().catch((e) => { once = null; throw e; }));

export class Folk {
  constructor(scene, city) { this.scene = scene; this.city = city; this.on = false; this.blocks = new Map(); this.live = []; this.t = 0; this.scan = 0; this.shown = 0; this.frus = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.ball = new THREE.Sphere(new THREE.Vector3(), 1.2); this.share = 1; }
  load() { return loadFolk().then((k) => {
    this.kit = k; const cap = [14, 40], mk = (g, n) => { const m = new THREE.InstancedMesh(g.clone(), k.mat, n); m.geometry.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.customDepthMaterial = k.dark; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; this.scene.add(m); return m; };
    this.mesh = k.who.map((w) => [mk(w.near, cap[0]), mk(w.far, cap[1])]); this.cap = cap; }); }
  // who is out on this block. The pavement runs between the walls (36 m from the middle) and the kerb (40 m)
  crew(i, j) {
    const cx = i * B + 50, cz = j * B + 50, d = Math.hypot(cx, cz - 500), r = rng(7001 + (i + 40) * 977 + (j + 40) * 31), P = this.city.pave, L = [], W = this.kit.who.length; if (P.blocks?.has(i * 100 + j) || d > 1900) return L;
    const free = (x, z) => P.free(x, z), someone = (o) => { const v = { who: Math.floor(r() * W), rgb: TINTS[Math.floor(r() * TINTS.length)], k: 0.95 + r() * 0.1, ph: r(), cx, cz, dx: 0, dz: 0, ln: 0, run: 0, back: 0, face: null, ...o }; L.push(v); return v; };
    // the way round, cut where a race track crosses it
    const R = 4 * 2 * LANE, open = []; { const n = 99, f = Array.from({ length: n }, (_, q) => { const [x, z] = Folk.ring(q / n * R, 0); return free(cx + x, cz + z); }); if (f.every(Boolean)) open.push(null); else { const s0 = f.indexOf(false); let a = -1; for (let q = 1; q <= n; q++) { const ok = f[(s0 + q) % n]; if (ok && a < 0) a = q; if (!ok && a >= 0) { if (q - a > 5) open.push([(s0 + a + 1) / n * R, (s0 + q - 2) / n * R]); a = -1; } } } }
    const many = d < 700 ? 20 : d < 1150 ? 13 : d < 1500 ? 6 : 3;
    if (open.length) for (let q = 0; q < many; q++) {
      const arc = open[Math.floor(r() * open.length)], len = arc ? arc[1] - arc[0] : R, jog = r() < 0.07, dir = r() < 0.5 ? 1 : -1, v = jog ? 2.7 + r() * 0.5 : 1.0 + r() * 0.55, s = (arc ? arc[0] : 0) + r() * len, lane = jog ? 0.75 : dir > 0 ? 0.35 + r() * 0.35 : -0.35 + r() * 0.35, a = someone({ do: 'go', jog, arc, s, dir, v, lane });
      if (!jog && r() < 0.3) { let who = Math.floor(r() * W); if (who === a.who) who = (who + 1) % W; someone({ do: 'go', arc, s: s + 0.15, dir, v, lane: lane > 0 ? lane - 0.72 : lane + 0.72, who }); } // two together
    }
    if (d < 1200) { // standing about: small groups by the walls
      for (let q = 0; q < 4; q++) if (r() < 0.45) { const side = Math.floor(r() * 4), al = -28 + r() * 56, [x, z] = Folk.side(side, al, 36.95), n = 2 + (r() < 0.4 ? 1 : 0), a0 = r() * 6.28; if (free(cx + x, cz + z)) for (let h = 0; h < n; h++) { const a = a0 + h * 6.28 / n + r() * 0.3, e = 0.5 + r() * 0.12; someone({ do: r() < 0.5 ? 'idle' : 'look', x: cx + x + Math.sin(a) * e, z: cz + z + Math.cos(a) * e, y: a + Math.PI + (r() - 0.5) * 0.5 }); } }
      // at the stops, on the benches, at the cafe tables and the kiosks
      for (const p of this.spots(i, j)) { if (!free(p.x, p.z)) continue; const at = (x, z, y, act) => { const c = Math.cos(p.y), s = Math.sin(p.y); someone({ do: act, x: p.x + x * c + z * s, z: p.z - x * s + z * c, y: p.y + y }); };
        if (p.k === 'bench') { for (const x of [-0.45, 0.42]) if (r() < 0.34) at(x, 0.47, (r() - 0.5) * 0.3, 'sit'); } else if (p.k === 'shelter') { if (r() < 0.55) at(-1.1, 0.02, 0, 'sit'); if (r() < 0.45) at(-0.2, 0.02, 0, 'sit'); if (r() < 0.75) at(0.9 + r() * 0.6, 0.35, (r() - 0.5) * 1.1, r() < 0.5 ? 'look' : 'idle'); if (r() < 0.4) at(-2.5 - r() * 0.5, 0.2, 0.4 + r() * 0.8, 'look'); }
        else if (p.k === 'cafe') { for (const a of [0, 2.1, 4.2]) if (r() < 0.42) at(Math.cos(a) * 0.4, Math.sin(a) * 0.4, Math.atan2(-Math.cos(a), -Math.sin(a)), 'sit'); } else if (r() < 0.7) { at(-0.4 + r() * 0.8, 1.6, Math.PI + (r() - 0.5) * 0.4, 'idle'); } }
      for (let q = 0; q < 4; q++) if (r() < 0.3) { const [x, z] = Folk.side(q, 36.6 + r() * 1.2, 38.9); if (free(cx + x, cz + z)) someone({ do: 'look', x: cx + x, z: cz + z, y: Math.atan2([1, 0, -1, 0][q], [0, 1, 0, -1][q]) + (r() - 0.5) * 0.6 }); } // waiting to cross
    }
    for (const p of L) if (p.do !== 'go') { const x = p.x - cx, z = p.z - cz, k = Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 2) : z > 0 ? 1 : 3, c = [1, 0, -1, 0][k], e = [0, 1, 0, -1][k], out = x * c + z * e; if (out < 38.3) { p.s = k * 2 * LANE + LANE + (z * c - x * e); p.lane = out - LANE; } }
    return this.share < 1 ? L.filter((_, q) => (q * 0.618) % 1 < this.share) : L;
  }
  spots(i, j) { if (!this.byBlock) { this.byBlock = new Map(); for (const p of this.city.props) if (p.k === 'bench' || p.k === 'shelter' || p.k === 'cafe' || p.k === 'kiosk') { const k = Math.floor(p.x / B) * 1000 + Math.floor(p.z / B); let a = this.byBlock.get(k); if (!a) this.byBlock.set(k, (a = [])); a.push(p); } } return this.byBlock.get(i * 1000 + j) || []; }
  static side(s, along, out) { const c = [1, 0, -1, 0][s], e = [0, 1, 0, -1][s]; return [c * out - e * along, e * out + c * along]; }
  static ring(s, lane) { // a point on the way round a block, s metres from the start: [x, z, direction]
    const h = LANE, S = 2 * h; s = ((s % (4 * S)) + 4 * S) % (4 * S); const k = Math.min(3, Math.floor(s / S)), a = s - k * S - h, o = h + lane, [x, z] = Folk.side(k, Math.max(-o, Math.min(o, a * o / h)), o), T = [[0, 1], [-1, 0], [0, -1], [1, 0]]; let [tx, tz] = T[k]; const e = 1.6, t = a > h - e ? (a - h + e) / (2 * e) : a < e - h ? (a + h - e) / (2 * e) : 0; if (t) { const [ux, uz] = T[(k + (t > 0 ? 1 : 3)) % 4], q = Math.abs(t); tx = tx * (1 - q) + ux * q; tz = tz * (1 - q) + uz * q; }
    return [x, z, Math.atan2(tx, tz)];
  }
  // movers: cars { x, y, z, vx, vz, h (heading), l, w (half sizes) }
  update(dt, cam, camera, movers, near = PHONE ? 17 : 25, reach = PHONE ? 105 : 135) {
    if (!this.kit) return; const P = this.city.pave; if (!P) return; if (this.pave !== P) { this.pave = P; this.blocks.clear(); this.scan = 0; } this.t += dt; const on = cam.y < 90;
    if ((this.scan -= dt) <= 0) { this.scan = 0.4; this.live = []; if (on) { const R = reach + 52; for (let i = Math.floor((cam.x - R) / B); i <= Math.floor((cam.x + R) / B); i++) for (let j = Math.floor((cam.z - R) / B); j <= Math.floor((cam.z + R) / B); j++) { if (i < -N || i >= N || j < -N || j >= N) continue; const dx = Math.max(0, Math.abs(cam.x - i * B - 50) - 40), dz = Math.max(0, Math.abs(cam.z - j * B - 50) - 40); if (dx * dx + dz * dz > reach * reach) continue; const k = i * 1000 + j; let l = this.blocks.get(k); if (!l) this.blocks.set(k, (l = this.crew(i, j))); this.live.push(l); } for (const l of this.extra || []) this.live.push(l); /* people at a scene, see life.js */ if (this.blocks.size > 90) this.blocks.clear(); } }
    const M = this.mesh; for (const m of M) m[0].count = m[1].count = 0; this.shown = 0; if (on) { this.frus.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const C = movers.filter((c) => c.y < 3.2 && Math.abs(c.x - cam.x) + Math.abs(c.z - cam.z) < 260); for (const l of this.live) for (const p of l) this.step(p, dt, cam, C, near, reach, l); }
    for (const q of M) for (const m of q) { m.visible = m.count > 0; if (!m.visible) continue; for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aS]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; } }
  }
  step(p, dt, cam, cars, near, reach, all) {
    let x, z, y; const go = p.do === 'go'; if (go) { if (!p.run) { p.s += p.v * p.dir * dt; if (p.arc) { if (p.s > p.arc[1]) { p.s = p.arc[1]; p.dir = -1; p.lane = -p.lane; } else if (p.s < p.arc[0]) { p.s = p.arc[0]; p.dir = 1; p.lane = -p.lane; } } } const [a, b, h] = Folk.ring(p.s, p.lane + p.ln); x = p.cx + a; z = p.cz + b; y = h + (p.dir < 0 ? Math.PI : 0); } else { x = p.x; z = p.z; y = p.y; }
    const X = x - cam.x, Z = z - cam.z, D = X * X + Z * Z + cam.y * cam.y * 0.5; if (D > reach * reach) { p.dx = p.dz = p.run = 0; return; }
    if (go && D < 1600 && dt) { // two on the same line each give way a little
      let k = 0; const mine = p.lane + p.ln, R = 8 * LANE; for (const o of all) { if (o === p || o.s === undefined) continue; let ds = o.s - p.s; ds -= R * Math.round(ds / R); if (ds > 2.8 || ds < -2.8) continue; const dl = mine - o.lane - o.ln, gap = 0.64 - Math.abs(dl); if (gap > 0) k += (dl > 0 || dl === 0 && p.ph > o.ph ? 1 : -1) * gap * Math.min(1, (2.8 - Math.abs(ds)) / 1.4); }
      p.ln = Math.max(-0.8 - p.lane, Math.min(0.95 - p.lane, p.ln + (k ? k * 3.2 : -p.ln * 0.5) * dt)); }
    // out of the way of cars, never into a wall and never under a wheel
    let act = go ? (p.jog ? 'run' : p.v < 1.14 ? 'stroll' : 'walk') : p.do, v = go ? p.v : 0; if (cars.length && D < 70 * 70) {
      let fx = 0, fz = 0; for (const c of cars) { const rx = x + p.dx - c.x, rz = z + p.dz - c.z; if (rx * rx + rz * rz > 1600) continue; const sp = Math.hypot(c.vx, c.vz), ux = sp > 2 ? c.vx / sp : Math.sin(c.h), uz = sp > 2 ? c.vz / sp : Math.cos(c.h), al = rx * ux + rz * uz, la = rx * uz - rz * ux, hull = Math.abs(al) < c.l + 0.5 && Math.abs(la) < c.w + 0.5; if (!hull && !(sp > 3 && al > -c.l && al < c.l + 3 + sp * 1.25 && Math.abs(la) < c.w + 1.35)) continue;
        let s = la >= 0 ? 1 : -1; const inWall = (k) => Math.max(Math.abs(x + p.dx + uz * k - p.cx), Math.abs(z + p.dz - ux * k - p.cz)) < WALL; if (inWall(s * (c.w + 1.5 - Math.abs(la)))) s = -s; if (hull) { const k = s * (c.w + 0.52) - la; p.dx += uz * k; p.dz -= ux * k; } fx += uz * s; fz -= ux * s; p.run = 1.1; }
      const f = Math.hypot(fx, fz); if (f > 0) { const k = 6.2 * dt / f; p.dx += fx * k; p.dz += fz * k; p.face = Math.atan2(fx, fz); act = 'run'; v = 5; const ox = x + p.dx - p.cx, oz = z + p.dz - p.cz, m = Math.max(Math.abs(ox), Math.abs(oz)); if (m < WALL && m > 30) { if (Math.abs(ox) > Math.abs(oz)) p.dx += Math.sign(ox) * (WALL - m); else p.dz += Math.sign(oz) * (WALL - m); } } }
    if (act !== 'run' || v !== 5) { if (p.run > 0) { p.run = Math.max(0, p.run - dt); act = 'look'; v = 0; } else if (p.dx || p.dz) { const l = Math.hypot(p.dx, p.dz), k = Math.min(l, 1.5 * dt); p.face = Math.atan2(-p.dx, -p.dz); p.dx -= p.dx / l * k; p.dz -= p.dz / l * k; if (l - k < 0.05) { p.dx = p.dz = 0; p.face = null; } else { act = 'walk'; v = 1.4; } } }
    x += p.dx; z += p.dz; p.px = x; p.pz = z; if (p.face != null) y = p.face; p.yaw = p.yaw == null || D > 2500 ? y : p.yaw + wrap(y - p.yaw) * Math.min(1, dt * 9); y = p.yaw;
    const c = this.kit.clips[act], g = c[this.kit.who[p.who].g]; p.ph += v ? dt * v / g.v / g.dur : dt / g.dur; p.ph -= Math.floor(p.ph);
    this.ball.center.set(x, 0.9, z); if (D > 150 && !this.frus.intersectsSphere(this.ball)) return; const lod = D < near * near ? 0 : 1, m = this.mesh[p.who][lod], o = m.count; if (o >= this.cap[lod]) return; m.count++; this.shown++;
    const back = act === 'sit' || act === 'drink', t = back ? (p.ph < 0.5 ? p.ph * 2 : 2 - p.ph * 2) * (c.n - 1) : p.ph * c.n, i = Math.min(c.n - 1, Math.floor(t)), n = back ? Math.min(c.n - 1, i + 1) : (i + 1) % c.n, base = p.who * this.kit.F + c.at, S = m.geometry.attributes.aS.array; S[o * 3] = base + i; S[o * 3 + 1] = base + n; S[o * 3 + 2] = t - i;
    const A = m.instanceMatrix.array, q = o * 16, C = Math.cos(y) * p.k, E = Math.sin(y) * p.k; A.fill(0, q, q + 16); A[q] = A[q + 10] = C; A[q + 2] = -E; A[q + 8] = E; A[q + 5] = p.k; A[q + 12] = x; A[q + 13] = p.dx || p.dz || !go ? Land.height(x, z) - 0.055 : -0.055; A[q + 14] = z; A[q + 15] = 1; m.instanceColor.array.set(p.rgb, o * 3);
  }
}
