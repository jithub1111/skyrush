// People: a skinned body that moves with real motion capture (Microsoft Rocketbox, MIT licence), plus inverse kinematics on top,
// so a hand can reach for a door handle and a foot can step over a sill wherever the car stands.
import * as THREE from 'three';
import { CAST, castU } from './cast.js';
const DIR = './models/people/', V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const PEOPLE = [['leo', 'Leo', 'm'], ['dre', 'Dre', 'm'], ['ash', 'Ash', 'm'], ['max', 'Max', 'm'], ['kim', 'Kim', 'f'], ['eva', 'Eva', 'f'], ['zoe', 'Zoe', 'f']].map(([id, name, g]) => ({ id, name, g }));
const files = {}, get = (n) => (files[n] ||= fetch(DIR + n + '.json').then((r) => { if (!r.ok) throw new Error(n); return r.json(); }).catch((e) => { delete files[n]; throw e; }));
const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const pic = (n, linear) => new THREE.TextureLoader().loadAsync(`${DIR}${n}.webp`).then((t) => { t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
const BOW = [['Spine', 0.33], ['Spine1', 0.33], ['Spine2', 0.33]], BACK = [['Pelvis', 0.55], ['Spine', 0.2], ['Spine1', 0.15], ['Spine2', 0.1], ['Neck', -0.4], ['Head', -0.35]];
const LOOPS = { walk: 1, stroll: 1, run: 1, idle: 1, look: 1, sit: 1, hold: 1 };

export async function loadPerson(id) {
  const w = PEOPLE.find((p) => p.id === id) || PEOPLE[0], [d, mv] = await Promise.all([get(w.id), get('move_' + w.g)]), slots = d.mats.map((n) => n.split('_').pop());
  const maps = await Promise.all(slots.flatMap((s) => (s === 'opacity' ? [pic(w.id + '_hair'), null] : [pic(w.id + '_' + s), pic(w.id + '_' + s + '_n', 1)]))); return new Person(w, d, mv, slots, maps);
}
// The recorded bodies are fairly coarse. Every triangle becomes four, and the new points lie on the curve that the directions of the surface describe,
// so shoulders, heads and hands get a round outline. Points at the same place stay together, so nothing tears at the seams.
function finer(d, pos, uv, ao) {
  const n0 = d.n, N = raw(d.nor, Int8Array), ji = raw(d.ji, Uint8Array), jw = raw(d.jw, Uint8Array), I = raw(d.idx, Uint16Array), key = new Map(), at = new Uint32Array(n0), sum = []; for (let v = 0; v < n0; v++) { const k = `${pos[v * 3].toFixed(2)},${pos[v * 3 + 1].toFixed(2)},${pos[v * 3 + 2].toFixed(2)}`; let g = key.get(k); if (g === undefined) { key.set(k, (g = sum.length)); sum.push([0, 0, 0]); } at[v] = g; for (let c = 0; c < 3; c++) sum[g][c] += N[v * 3 + c]; } for (const q of sum) { const l = Math.hypot(...q) || 1; q[0] /= l; q[1] /= l; q[2] /= l; }
  const P = [...pos], T = [...uv], Q = [...N], J = [...ji], W = [...jw], A = [...ao], mids = new Map(); let n = n0;
  const mid = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let v = mids.get(k); if (v !== undefined) return v; v = n++; mids.set(k, v); const na = sum[at[a]], nb = sum[at[b]], m = [0, 1, 2].map((c) => (pos[a * 3 + c] + pos[b * 3 + c]) / 2), da = [0, 1, 2].reduce((t, c) => t + (m[c] - pos[a * 3 + c]) * na[c], 0), db = [0, 1, 2].reduce((t, c) => t + (m[c] - pos[b * 3 + c]) * nb[c], 0), flat = na[0] * nb[0] + na[1] * nb[1] + na[2] * nb[2] < 0.1 ? 0 : 0.36;
    for (let c = 0; c < 3; c++) { P.push(m[c] - flat * (da * na[c] + db * nb[c])); Q.push((N[a * 3 + c] + N[b * 3 + c]) / 2); } const l = Math.hypot(Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]) || 1; for (let c = 0; c < 3; c++) Q[v * 3 + c] *= 127 / l; T.push((uv[a * 2] + uv[b * 2]) / 2, (uv[a * 2 + 1] + uv[b * 2 + 1]) / 2); A.push((ao[a] + ao[b]) / 2);
    const w = new Map(); for (const q of [a, b]) for (let c = 0; c < 4; c++) if (jw[q * 4 + c]) w.set(ji[q * 4 + c], (w.get(ji[q * 4 + c]) || 0) + jw[q * 4 + c]); const L = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), t = L.reduce((x, y) => x + y[1], 0); while (L.length < 4) L.push([0, 0]); const o = L.map((x) => Math.round(x[1] / t * 255)); o[0] += 255 - o[0] - o[1] - o[2] - o[3]; for (const x of L) J.push(x[0]); W.push(...o); return v; };
  const X = []; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], p = mid(a, b), q = mid(b, c), r = mid(c, a); X.push(a, p, r, p, b, q, r, q, c, p, q, r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(Q), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(T), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(J), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(W), 4, true)); g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(A), 1, true)); g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(X) : new Uint16Array(X), 1)); let s = 0; d.groups.forEach((c, i) => { g.addGroup(s * 4, c * 4, i); s += c; }); return g;
}
// Skin lets light in and gives it back softer and redder; cloth is dull with a little fluff at the edge; eyes are wet. One light from above throws a real shadow.
function flesh(m, slot, U) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, castU, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; varying float vAo; varying vec3 vPw;').replace('#include <project_vertex>', '#include <project_vertex>\nvAo = ao; vPw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAo; varying vec3 vPw; uniform vec3 uKc; uniform float uKa; float gGloss, gSkin; ${CAST}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.3, 0.6, 0.1)); gSkin = smoothstep(0.018, 0.07, c.r - c.b) * smoothstep(1.18, 1.5, c.r / max(c.g, 1e-4)) * smoothstep(0.02, 0.06, l) * ${slot === 'opacity' ? '0.0' : slot === 'head' ? '1.0' : '0.9'}; gGloss = 0.0; }`)
      .replace('#include <normal_fragment_maps>', `{ vec3 n = texture2D(normalMap, vNormalMapUv).xyz; gGloss = n.z; n.xy = (n.xy * 2.0 - 1.0) * normalScale; n.z = sqrt(max(0.05, 1.0 - dot(n.xy, n.xy))); normal = normalize(tbn * n); }`.replace(/^.*$/s, (t) => (slot === 'opacity' ? '' : t)))
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness; bool eye = ${slot === 'head' ? 'vMapUv.y < 0.16 && vMapUv.x > 0.19 && vMapUv.x < 0.36' : 'false'};`)
      .replace('#include <lights_physical_fragment>', `roughnessFactor = eye ? 0.07 : mix(mix(roughness, roughness * 0.55, smoothstep(0.03, 0.35, gGloss)), 0.56 - 0.30 * smoothstep(0.04, 0.45, gGloss), gSkin);\n#include <lights_physical_fragment>`)
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition), N = normal, G = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), Lk = normalize((viewMatrix * vec4(uKd, 0.0)).xyz), base = material.diffuseColor; float nv = clamp(dot(N, V), 0.0, 1.0), nl = dot(N, Lk), gl = dot(G, Lk), o = vAo * vAo * 0.55 + vAo * 0.45, lit = fall(vPw + inverseTransformDirection(G, viewMatrix) * 0.012, 0.0022, 0.035);
          vec3 occ = mix(vec3(o), pow(vec3(o), vec3(0.62, 0.95, 1.05)), gSkin), dif = reflectedLight.indirectDiffuse * occ * mix(1.0, 0.72, uKa); // the room, without what the body itself hides
          vec3 wrap = mix(vec3(max(nl, 0.0)), max((vec3(mix(nl, gl, 0.6), mix(nl, gl, 0.25), nl) + vec3(0.42, 0.16, 0.10)) / vec3(1.42, 1.16, 1.10), 0.0), gSkin), s = mix(vec3(lit), pow(vec3(lit), vec3(0.78, 0.98, 1.04)), gSkin); vec3 key = uKc * uKa;
          vec3 H = normalize(Lk + V); float a = max(0.02, roughnessFactor * roughnessFactor), nh = clamp(dot(N, H), 0.0, 1.0), d = a * a / max(1e-4, 3.1416 * pow(nh * nh * (a * a - 1.0) + 1.0, 2.0)), vis = 0.25 / mix(1.0, max(nl, 0.0) * nv * 4.0 + 0.1, 0.6), f = 0.04 + 0.96 * pow(1.0 - clamp(dot(V, H), 0.0, 1.0), 5.0);
          vec3 spec = reflectedLight.indirectSpecular * clamp(pow(nv + o, 1.6) - 1.0 + o, 0.0, 1.0) * (eye ? 1.6 : 1.0);
          outgoingLight = dif + base * key * wrap * s + spec + key * min(d * vis * f * max(nl, 0.0), 6.0) * lit;
          outgoingLight += (1.0 - gSkin) * reflectedLight.indirectDiffuse * o * 0.55 * pow(1.0 - nv, 3.0) + gSkin * base * key * vec3(1.0, 0.28, 0.12) * 0.25 * pow(1.0 - nv, 2.0) * o; }\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => 'person' + slot;
}
export class Person {
  constructor(who, d, mv, slots, maps) {
    this.who = who; const G = (this.root = new THREE.Group()), rig = (this.rig = new THREE.Group()); rig.scale.setScalar(0.01); G.add(rig); this.b = {};
    const bones = d.bones.map((b) => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.q); this.b[b.n.slice(6) || 'root'] = o; return o; }); d.bones.forEach((b, i) => (b.p < 0 ? rig : bones[b.p]).add(bones[i]));
    const P = raw(d.pos, Uint16Array), n = d.n, pos = new Float32Array(n * 3), V = raw(d.uv, Uint16Array), uv = new Float32Array(n * 2); for (let i = 0; i < n * 3; i++) pos[i] = d.lo[i % 3] + P[i] / 65535 * d.sz[i % 3]; for (let i = 0; i < n * 2; i++) uv[i] = V[i] / 65535 * 3 - 1;
    const g = finer(d, pos, uv, d.ao ? raw(d.ao, Uint8Array) : new Uint8Array(n).fill(200)); this.U = { uKc: { value: new THREE.Color(1, 0.9, 0.78) }, uKa: { value: 1 } };
    this.mats = slots.map((s, i) => { const m = new THREE.MeshStandardMaterial({ map: maps[i * 2], normalMap: maps[i * 2 + 1], roughness: s === 'body' ? 0.86 : 0.62, envMapIntensity: 2.5, fog: false }); if (s === 'opacity') { m.alphaTest = 0.4; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.roughness = 0.52; } flesh(m, s, this.U); return m; });
    const m = (this.mesh = new THREE.SkinnedMesh(g, this.mats)); m.frustumCulled = false; rig.add(m); m.bind(new THREE.Skeleton(bones, d.inv.map((a) => new THREE.Matrix4().fromArray(a))), new THREE.Matrix4());
    this.mix = new THREE.AnimationMixer(rig); this.act = {}; this.sp = {};
    for (const [k, c] of Object.entries(mv)) {
      const q = raw(c.q, Int16Array), T = Float32Array.from({ length: c.n }, (_, i) => i / (c.n - 1) * c.dur), tr = c.names.map((nm, i) => new THREE.QuaternionKeyframeTrack(nm + '.quaternion', T, Float32Array.from(q.subarray(i * c.n * 4, (i + 1) * c.n * 4), (v) => v / 32767))); tr.push(new THREE.VectorKeyframeTrack(d.bones[0].n + '.position', T, k === 'sit' || k === 'up' ? c.r.map((v, i) => (i % 3 === 2 ? v - 46 : v)) : c.r)); // sitting and getting up go on where sitting down ended: 46 cm behind the feet
      const a = (this.act[k] = this.mix.clipAction(new THREE.AnimationClip(k, c.dur, tr))); this.sp[k] = c.sp; if (!LOOPS[k]) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.enabled = true; a.setEffectiveWeight(0);
    }
    this.arm = { w: 0, t: 0, d: 0, s: 0 }; this.w = {}; this.want = {}; this.play('idle', 0); this.ik = {}; this.v = 0; this.mix.update(0);
  }
  play(k, fade = 0.3, at = 0) { // moves over to clip k
    if (this.cur === k) return this.act[k]; const a = this.act[k]; if (!LOOPS[k] || !a.isRunning()) { a.reset(); a.time = at; } a.play(); a.paused = false; this.cur = k; this.fade = fade; return a;
  }
  get done() { const a = this.act[this.cur]; return !LOOPS[this.cur] && a.time >= a.getClip().duration - 0.02; }
  // walk: metres a second. The step length of the recording is kept, so the feet stay where they land
  go(v, dt) { this.v += (v - this.v) * (1 - Math.exp(-dt * 7)); const s = this.v, K = this.sp; if (s < 0.12) this.play('idle', 0.28); else if (s < (K.walk + K.run) * 0.5) { this.play('walk', 0.22, this.act.run.time / this.act.run.getClip().duration * this.act.walk.getClip().duration); this.act.walk.timeScale = Math.max(0.55, s / K.walk); } else { this.play('run', 0.25, this.act.walk.time / this.act.walk.getClip().duration * this.act.run.getClip().duration); this.act.run.timeScale = s / K.run; } }
  update(dt) {
    let sum = 0; const e = this.fade > 0 ? Math.min(1, dt / this.fade * 2.2) : 1; for (const k in this.act) { const t = k === this.cur ? 1 : 0; let w = this.w[k] || 0; w += (t - w) * e; if (Math.abs(t - w) < 0.004) w = t; this.w[k] = w; sum += w; } for (const k in this.act) { const w = this.w[k] / sum, a = this.act[k]; a.setEffectiveWeight(w); if (w === 0 && a.isRunning() && k !== this.cur) a.stop(); }
    const B = (this.all ||= Object.values(this.b)), Q = (this.raw ||= B.map((o) => o.quaternion.clone())); for (let i = 0; i < B.length; i++) B[i].quaternion.copy(Q[i]); // the mixer only writes what changed, so undo last frame's bending first
    this.mix.update(dt); for (let i = 0; i < B.length; i++) Q[i].copy(B[i].quaternion); const A = this.arm; if (A.w > 0.001) { this.pose('hold', A.t, A.w); if (A.d > 0.001) this.pose('drink', A.s, A.w * A.d, 1); } if (this.lean) this.bend(this.lean); this.reach();
  }
  pose(k, t, w, head) { // lays the right arm (and the head) of another recording over whatever the body is doing: a hand that holds a glass
    const c = this.act[k].getClip(), T = ((this.tr ||= {})[k] ||= c.tracks.map((q) => [q.name.replace(/^Bip01_?/, '').replace('.quaternion', ''), q]).filter(([n]) => /^R_(Clavicle|UpperArm|Forearm|Hand|Finger)|^(Neck|Head)$/.test(n)).map(([n, q]) => [this.b[n], q.createInterpolant(new Float32Array(4)), /^(Neck|Head)/.test(n)])); t = Math.min(c.duration, t % (LOOPS[k] ? c.duration : 1e9));
    for (const [b, f, top] of T) if (b && (!top || head)) { const v = f.evaluate(t); b.quaternion.slerp(_u4.set(v[0], v[1], v[2], v[3]), w); }
  }
  bend(a) { // the back leans forward, or back as in a car seat: then the hips turn as well and the head stays up to look at the road
    this.root.updateMatrixWorld(true); const ax = _u.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q)); for (const [n, f] of a < 0 ? BACK : BOW) { const o = this.b[n], w = o.getWorldQuaternion(_r), p = o.parent.getWorldQuaternion(_h).invert(); _s.setFromAxisAngle(ax, a * f); o.quaternion.copy(p.multiply(_s.multiply(w))); o.updateMatrixWorld(true); }
  }
  // ---------- inverse kinematics: two bones and a goal ----------
  // ik.handR = { p: place in the world, w: how much of it, pole: which way the elbow points, q: how the hand is turned (optional) }
  reach() {
    let any = 0; for (const k in this.ik) if (this.ik[k]?.w > 0.001) any = 1; if (!any) return; this.root.updateMatrixWorld(true);
    for (const [k, a, b, c] of [['handL', 'L_UpperArm', 'L_Forearm', 'L_Hand'], ['handR', 'R_UpperArm', 'R_Forearm', 'R_Hand'], ['footL', 'L_Thigh', 'L_Calf', 'L_Foot'], ['footR', 'R_Thigh', 'R_Calf', 'R_Foot']]) { const g = this.ik[k]; if (g?.w > 0.001) this.solve(this.b[a], this.b[b], this.b[c], g); }
  }
  solve(A, B, C, g) {
    const a = A.getWorldPosition(_a), b = B.getWorldPosition(_b), c = C.getWorldPosition(_c), hq = C.getWorldQuaternion(_h), T = _t.copy(c).lerp(g.p, g.w), la = a.distanceTo(b), lb = b.distanceTo(c), d = Math.min(Math.max(a.distanceTo(T), Math.abs(la - lb) + 0.01), (la + lb) * 0.999), dir = _d.subVectors(T, a).normalize();
    const pole = _p.subVectors(b, a); if (g.pole) pole.lerp(_u.copy(g.pole).multiplyScalar(la), g.w); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).addScaledVector(dir, -dir.z); pole.normalize(); // the elbow or knee keeps to this side
    const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x)), nb = _n.copy(a).addScaledVector(dir, x).addScaledVector(pole, h);
    this.swing(A, _u.subVectors(b, a), _w.subVectors(nb, a)); const b2 = B.getWorldPosition(_b), c2 = C.getWorldPosition(_c); this.swing(B, _u.subVectors(c2, b2), _w.copy(a).addScaledVector(dir, d).sub(b2));
    const pq = C.parent.getWorldQuaternion(_q).invert(); C.quaternion.copy(pq.multiply(g.q ? _r.copy(hq).slerp(g.q, g.w) : hq)); C.updateMatrixWorld(true); // hand and foot keep their own turn unless told
  }
  swing(o, from, to) { _s.setFromUnitVectors(from.normalize(), to.normalize()); const w = o.getWorldQuaternion(_r), p = o.parent.getWorldQuaternion(_q).invert(); o.quaternion.copy(p.multiply(_s.multiply(w))); o.updateMatrixWorld(true); }
  set hide(v) { this.hid = v; this.mesh.layers.set(v ? 3 : 0); this.extra?.traverse((o) => o.layers.set(v ? 3 : 0)); } // seen through their own eyes the person is only in the mirror (layer 3)
  light(env, cool = 0, k = 1, key = null) { if (this.env === env) return; this.env = env; if (key) { this.U.uKc.value.set(key.c).multiplyScalar(key.i); this.keyK = key.s; castU.uKd.value.set(...key.d).normalize(); } for (const m of this.mats) { m.envMap = env; m.envMapIntensity = 2.5 * k; m.color.setRGB(1 - 0.16 * cool, 1, 1 + 0.22 * cool); m.needsUpdate = true; } } // cool: takes the orange of many warm lamps off the skin
  at(bone, out = new V3()) { return this.b[bone].getWorldPosition(out); }
  dispose() { this.mesh.geometry.dispose(); this.mats.forEach((m) => { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }); this.root.removeFromParent(); }
}
const _a = new V3(), _b = new V3(), _c = new V3(), _t = new V3(), _d = new V3(), _p = new V3(), _u = new V3(), _w = new V3(), _n = new V3(), _q = new Q4(), _r = new Q4(), _s = new Q4(), _h = new Q4(), _u4 = new Q4();
