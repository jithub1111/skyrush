// People: a skinned body that moves with real motion capture (Microsoft Rocketbox, MIT licence), plus inverse kinematics on top,
// so a hand can reach for a door handle and a foot can step over a sill wherever the car stands.
import * as THREE from 'three';
import { castU } from './cast.js';
import { get, raw, picture, headSteps, bodySteps, all, FACE } from './body.js';
import { headMats, bodyMat } from './skin.js';
import { SETS, garment, swimMat } from './swimwear.js';
import { Mold } from './shape.js';
import { Give } from './jiggle.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
// who there is, and what each of them wears until told otherwise
export const PEOPLE = [['leo', 'Leo', 'm', 'm_tee'], ['dre', 'Dre', 'm', 'm_denim'], ['ash', 'Ash', 'm', 'm_hoodie'], ['max', 'Max', 'm', 'm_suit'], ['nic', 'Nic', 'm', 'm_shirt'], ['kim', 'Kim', 'f', 'f_leather'], ['eva', 'Eva', 'f', 'f_tee'], ['zoe', 'Zoe', 'f', 'f_suit'], ['mia', 'Mia', 'f', 'f_party'], ['lea', 'Lea', 'f', 'f_green']].map(([id, name, g, fit]) => ({ id, name, g, fit }));
export const FITS = [['m_tee', 'T-shirt and jeans'], ['m_denim', 'Denim jacket'], ['m_hoodie', 'Hoodie'], ['m_summer', 'Summer outfit'], ['m_shirt', 'Blue shirt'], ['m_track', 'Tracksuit'], ['m_sport', 'Basketball kit'], ['m_suit', 'Black suit'], ['m_navy', 'Navy suit'], ['m_white', 'White shirt'], ['m_swim', 'Swim trunks'], ['m_board', 'Board shorts'], ['m_short', 'Striped swim shorts'], ['m_surf', 'Surf set'], ['m_linen', 'Linen shirt and shorts'], ['m_resort', 'Linen shirt and trousers'],
  ['f_tee', 'T-shirt and jeans'], ['f_leather', 'Leather jacket'], ['f_green', 'Green top'], ['f_shorts', 'Hoodie and shorts'], ['f_skirt', 'Sweater and skirt'], ['f_summer', 'Summer outfit'], ['f_party', 'Party dress'], ['f_suit', 'Dark suit'], ['f_red', 'Red jacket'], ['f_sport', 'Sports top'], ['f_swim', 'Swimsuit'], ['f_racer', 'Sport swimsuit'], ['f_two', 'Sporty two-piece'], ['f_bikini', 'Bikini'], ['f_high', 'High-waist two-piece'], ['f_surf', 'Surf set'], ['f_wrap', 'Bikini and wrap'], ['f_resort', 'One-shoulder with gold belt'], ['f_sarong', 'One-piece and long sarong'], ['f_kaftan', 'Kaftan'], ['f_linen', 'Linen set']].map(([id, name]) => ({ id, name, g: id[0], swim: (!!SETS[id] && !/linen|kaftan|m_resort/.test(id)), resort: /linen|resort|kaftan|sarong/.test(id), sets: SETS[id] }));
const FINE = !matchMedia('(pointer: coarse)').matches && !/[?&]lite/.test(location.search); // faces twice as smooth, not on phones
const BOW = [['Spine', 0.33], ['Spine1', 0.33], ['Spine2', 0.33]], BACK = [['Pelvis', 0.55], ['Spine', 0.2], ['Spine1', 0.15], ['Spine2', 0.1], ['Neck', -0.4], ['Head', -0.35]];
const CURL = [0.30, 0.42, 0.26];
const LOOPS = { walk: 1, stroll: 1, run: 1, idle: 1, look: 1, sit: 1, hold: 1, breast: 1, crawl: 1, back: 1 };

const TIE = { zoe: [0, 164, -12.5], leo: [0, 162, -9], kim: [0, 171, -10], lea: [0, 173, -10] }; // where tied hair is held together, at rest: the strands run there

const shots = async (d) => Object.fromEntries(await Promise.all(Object.entries(d.pics).map(async ([k, p]) => [k, await picture(p, k.endsWith('_n'))])));
const outfit = async (id, set = 0) => { const o = await get(id === 'm_swim' ? 'm_trunk' : id), /* m_swim.json is the body under every garment of the men */ d = o.base ? await get(o.base) : o; return { id, set, d, over: o.base ? o : null, pics: await shots(d) }; };
export const loadFit = (id, set) => outfit(id, set);
const rest = () => new Promise((r) => setTimeout(r, 20));
export async function loadPerson(id, fit, set, build, slow) { // slow: a few milliseconds at a time, for when somebody is driving
  const who = PEOPLE.find((p) => p.id === id) || PEOPLE[0], wear = FITS.find((f) => f.id === fit && f.g === who.g)?.id || who.fit, [d, o, mv] = await Promise.all([get(who.id), outfit(wear, set), get('move_' + who.g)]); const P = new Person(who, d, await shots(d), build), it = P.begin(o, mv); if (slow) { await rest(); for (let t = performance.now(); !it.next().done;) if (performance.now() - t > 5) { await rest(); t = performance.now(); } } else all(it); return P;
}
export class Person {
  constructor(who, d, pics, build) { // begin() has to follow
    this.who = who; this.d = d; this.pics = pics; const G = (this.root = new THREE.Group()), rig = (this.rig = new THREE.Group()); rig.scale.setScalar(0.01); G.add(rig); this.b = {}; this.rest = {};
    const bones = d.bones.map((b) => { const o = new THREE.Bone(); o.name = b.n; o.position.fromArray(b.t); o.quaternion.fromArray(b.q); this.b[b.n.slice(6) || 'root'] = o; this.rest[b.n.slice(6)] = o.quaternion.clone(); return o; }); d.bones.forEach((b, i) => (b.p < 0 ? rig : bones[b.p]).add(bones[i])); this.skel = new THREE.Skeleton(bones, d.inv.map((a) => new THREE.Matrix4().fromArray(a)));
    this.U = { uKc: { value: new THREE.Color(1, 0.9, 0.78) }, uKa: { value: 1 }, uRim: { value: new THREE.Color(0.2, 0.25, 0.35) }, uTone: { value: new V3(1, 1, 1) }, uSway: { value: new V3() }, uFit: { value: new THREE.Vector2(1, 1) }, uWet: { value: new THREE.Vector2(0, 0) }, uMouth: { value: 0.05 }, uSoft: { value: [new V3(), new V3(), new V3(), new V3()] }, uHy: { value: new THREE.Vector2(d.lo[1] + d.sz[1] * 0.25, d.lo[1] + d.sz[1] * 0.72) } };
    this.headMats = headMats({ ...d, g: who.g, tie: TIE[who.id] }, pics, this.U, !matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory || 4) > 4); this.mold = new Mold(d.bones, d.inv, who.g); this.build = build || null;
  }
  * begin(fit, mv) {
    const { rig } = this; yield* this.dressing(fit); yield;
    this.mix = new THREE.AnimationMixer(rig); this.act = {}; this.sp = {};
    yield* this.lessons(mv); yield;
    this.arm = { w: 0, t: 0, d: 0, s: 0 }; this.w = {}; this.want = {}; this.play('idle', 0); this.ik = {}; this.v = 0; this.mix.update(0);
  }
  stand(dt) { // standing still: long recordings of people who wait, in turn, joined by the short one. All of them begin and end in the same place
    const ik = this.ik; if (this.cur !== 'idle' || this.v > 0.2 || this.scull > 0.01 || this.lean || this.twist || ik.handL?.w > 0.01 || ik.handR?.w > 0.01 || ik.footL?.w > 0.01 || ik.footR?.w > 0.01) { this.wait = null; this.waitT = 1 + Math.random() * 2; return this.cur; }
    if (!this.waits) { this.waits = []; get('idle_' + this.who.g).then((mv) => { if (this.gone) return; this.teach(mv); this.waits = Object.keys(mv); }).catch(() => {}); } if (!this.waits.length) return 'idle';
    const calm = this.arm.w > 0.01 || this.room?.arm > 0.1 || this.look, W = this.wait; if (W && ((calm && W !== this.waits[0]) || this.act[W].time > this.act[W].getClip().duration - 0.6)) { this.wait = null; this.waitT = 0.8 + Math.random() * 2.5; this.fade = 0.7; }
    if (!this.wait && (this.waitT -= dt) < 0) { const A = calm ? this.waits.slice(0, 1) : this.waits.filter((k) => k !== this.last), k = (this.wait = this.last = A[Math.random() * A.length | 0]); this.act[k].reset().play(); this.fade = 0.7; } return this.wait || 'idle';
  }
  teach(mv) { all(this.lessons(mv)); }
  * lessons(mv) { // recordings, made into moves of this skeleton
    const d = this.d;
    for (const [k, c] of Object.entries(mv)) {
      const q = raw(c.q, Int16Array), T = Float32Array.from({ length: c.n }, (_, i) => i / (c.n - 1) * c.dur), tr = c.names.map((nm, i) => new THREE.QuaternionKeyframeTrack(nm + '.quaternion', T, Float32Array.from(q.subarray(i * c.n * 4, (i + 1) * c.n * 4), (v) => v / 32767))); tr.push(new THREE.VectorKeyframeTrack(d.bones[0].n + '.position', T, k === 'sit' || k === 'up' ? c.r.map((v, i) => (i % 3 === 2 ? v - 46 : v)) : c.r)); // sitting and getting up go on where sitting down ended: 46 cm behind the feet
      const a = (this.act[k] = this.mix.clipAction(new THREE.AnimationClip(k, c.dur, tr))); this.sp[k] = c.sp; if (!LOOPS[k]) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } a.enabled = true; a.setEffectiveWeight(0); yield;
    }
  }
  async swims() { if (this.act.breast) return; this.teach(await get('swim_' + this.who.g)); } // strokes: CMU motion capture database, made to fit by tools/people/strokes.py
  wear(fit) { all(this.dressing(fit)); }
  * dressing(fit) { // puts the head on these clothes
    const part = (g, mats) => { const m = new THREE.SkinnedMesh(g, mats); m.frustumCulled = false; this.rig.add(m); m.bind(this.skel, new THREE.Matrix4()); return m; }, old = this.parts; this.fit = fit.id; this.set = fit.set; this.dark = null; const o = fit.d, t = (this.d.necks[fit.over ? fit.over.base : fit.id]?.n === 0 && this.d.scan || this.d.tone).map((v, i) => Math.min(1.6, Math.max(0.02, v / o.tone[i]))); this.U.uTone.value.set(...t);
    const hg = yield* headSteps(this.d, fit.over ? fit.over.base : fit.id, FINE), bg = yield* bodySteps(o, fit.over); yield; if (this.headMats.length > 2) hg.addGroup(hg.groups[1].start, hg.groups[1].count, 2); this.parts = [part(hg, this.headMats), part(bg, [bodyMat(o, fit.pics, this.U, bg.userData.cm)])]; this.mats = [...this.headMats, ...this.parts[1].material]; if (fit.over) { this.cloth = part(garment(fit.over, fit.id), [swimMat(fit.id, fit.set, this.U)]); this.parts.push(this.cloth); this.mats.push(...this.cloth.material); } else this.cloth = null;
    yield; yield* this.shaping(this.build);
    if (old) { for (const m of old) { m.geometry.dispose(); m.removeFromParent(); } this.free(old[1].material); old[2]?.material[0].dispose(); if (this.lit) { this.env = null; this.light(...this.lit); } if (this.hid) this.hide = true; }
  }
  shape(S) { all(this.shaping(S)); }
  * shaping(S) { // the build of this person, see shape.js
    this.build = S; const f = Math.min(2, S?.fit || 0), w = Math.min(2, S?.weight || 0); /* past 2 the shape still grows, the skin markings do not */ this.U.uFit.value.set(Math.max(0.25, 1 + (f > 0 ? 0.55 : 0.6) * f - 0.35 * Math.max(0, w) + 0.15 * Math.max(0, -w)), Math.max(0.35, 1 + (f > 0 ? 0.32 : 0.5) * f - 0.3 * Math.max(0, w))); this.mold.loose = !/bikini|two|high|wrap/.test(this.fit); this.mold.survey(this.parts.slice(1).map((m) => m.geometry)); for (const m of this.parts) { yield; this.mold.give(m.geometry); yield; this.mold.apply(m.geometry, S); } yield; (this.soft ||= new Give(this)).build(S); this.room = this.mold.pose(S); const k = this.room?.wide || 1; for (const s of ['L', 'R']) { const b = this.b[s + '_UpperArm']; (b.userData.at ||= b.position.clone()); b.position.copy(b.userData.at).multiplyScalar(k); } this.rig.scale.setScalar(0.01 * (this.room?.tall || 1));
  }
  spread(dt = 0) { // thicker arms and a wider body need room; standing in deep water the arms lie on it and scull
    if (/breast|crawl|back/.test(this.cur)) return; const K = (this.sk = (this.sk || 0) + ((this.scull || 0) - (this.sk || 0)) * (1 - Math.exp(-dt * 4))), q = this.L.t * 1.5, R = this.room || { arm: 0, leg: 0 }, up = _u.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q)).clone(), sit = this.cur === 'sit' || this.cur === 'down' || this.cur === 'up'; for (const [s, k] of [['L', 1], ['R', -1]]) { const w = 1 - Math.min(1, this.ik['hand' + s]?.w || 0), h = s === 'R' ? 1 - 0.6 * this.arm.w : 1; if (w > 0.01) this.turn(this.b[s + '_UpperArm'], _u4.setFromAxisAngle(up, k * (R.arm * (sit ? 0.5 : 1) * h + K * (0.62 + 0.10 * Math.sin(q))) * w)); if (R.arm > 0.06 && !sit && w > 0.01) this.turn(this.b[s + '_Forearm'], _u4.setFromAxisAngle(up, -k * 0.7 * (R.arm - 0.06) * h * w)); /* the elbows go round the body, the forearms hang down again */ if (K > 0.02 && w > 0.01) this.turn(this.b[s + '_Forearm'], _u4.setFromAxisAngle(_w.set(0, 1, 0), k * K * (-0.55 + 0.35 * Math.sin(q + 0.8)))); if (!sit && !(this.ik['foot' + s]?.w > 0.01)) this.turn(this.b[s + '_Thigh'], _u4.setFromAxisAngle(up, k * R.leg)); }
  }
  tint(k) { if (!this.cloth || k === this.set) return; this.set = k; const old = this.cloth.material[0], m = swimMat(this.fit, k, this.U); this.cloth.material = [m]; this.mats[this.mats.indexOf(old)] = m; old.dispose(); if (this.lit) { this.env = null; this.light(...this.lit); } } // the same garment in other colours
  free(mats) { for (const m of mats) { if (m.shared) { m.dispose(); continue; } m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); } }
  play(k, fade = 0.3, at = 0) { // moves over to clip k
    if (this.cur === k) return this.act[k]; const a = this.act[k]; if (!LOOPS[k] || !a.isRunning()) { a.reset(); a.time = at; } a.play(); a.paused = false; this.cur = k; this.fade = fade; return a;
  }
  get done() { const a = this.act[this.cur]; return !LOOPS[this.cur] && a.time >= a.getClip().duration - 0.02; }
  // walk: metres a second. The step length of the recording is kept, so the feet stay where they land
  go(v, dt) { this.goal = v; this.v += (v - this.v) * (1 - Math.exp(-dt * 7)); const s = this.v, K = this.sp; if (s < -0.1) { this.play('walk', 0.22); this.act.walk.timeScale = Math.min(-0.5, s / K.walk); } else if (s < 0.12) this.play('idle', 0.28); else if (s < (K.walk + K.run) * 0.5) { this.play('walk', 0.22, this.act.run.time / this.act.run.getClip().duration * this.act.walk.getClip().duration); this.act.walk.timeScale = Math.max(0.55, s / K.walk); } else { this.play('run', 0.25, this.act.walk.time / this.act.walk.getClip().duration * this.act.run.getClip().duration); this.act.run.timeScale = s / K.run; } }
  update(dt) {
    let sum = 0; const on = this.stand(dt); this.since = on === this.onto ? this.since + dt : 0; this.onto = on; const e = this.fade > 0 ? Math.min(1, dt / this.fade * 2.6 * Math.min(1, 0.12 + this.since / this.fade * 2.5)) : 1; for (const k in this.act) { const t = k === on ? 1 : 0; let w = this.w[k] || 0; w += (t - w) * e; if (Math.abs(t - w) < 0.004) w = t; this.w[k] = w; sum += w; } for (const k in this.act) { const w = this.w[k] / sum, a = this.act[k]; a.setEffectiveWeight(w); if (w === 0 && k !== on && k !== this.cur && (a.isRunning() || a.paused)) a.stop(); }
    const B = (this.all ||= Object.values(this.b)), Q = (this.raw ||= B.map((o) => o.quaternion.clone())); for (let i = 0; i < B.length; i++) B[i].quaternion.copy(Q[i]); // the mixer only writes what changed, so undo last frame's bending first
    this.mix.update(dt); for (let i = 0; i < B.length; i++) Q[i].copy(B[i].quaternion); this.loosen(dt); const A = this.arm; if (A.w > 0.001) { this.pose('hold', A.t, A.w); if (A.d > 0.001) this.pose('drink', A.s, A.w * A.d, 1); } if (this.lean) this.bend(this.lean); if (this.twist) { const up = _u.set(0, 1, 0).applyQuaternion(this.root.getWorldQuaternion(_q)).clone(); this.root.updateMatrixWorld(true); for (const n of ['Spine', 'Spine1', 'Spine2']) this.turn(this.b[n], _u4.setFromAxisAngle(up, this.twist / 3)); } this.life(dt); if (this.room || this.scull > 0.01) this.spread(dt); this.plant(dt); this.reach(); if (this.fist) this.close(); this.soft.update(dt);
  }
  loosen(dt) { // what the recordings lack: fingers that hang half closed, arms that swing less, weight on one leg and then the other
    const W = this.w, go = (W.walk || 0) + (W.stroll || 0), f = this.who.g === 'f', calm = this.wait && this.wait !== this.waits[0] ? 0.35 : 0.75; if (go > 0.01) { const M = (this.means ||= ['L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm'].map((n) => { const t = this.act.walk.getClip().tracks.find((q) => q.name.endsWith(n + '.quaternion')), v = [0, 0, 0, 0]; if (!t) return null; for (let i = 0; i < t.values.length; i++) v[i & 3] += t.values[i]; return [this.b[n], new Q4(...v).normalize()]; })); for (const m of M) if (m) m[0].quaternion.slerp(m[1], go * (f ? 0.42 : 0.28)); }
    for (const [s, w] of [['L', 1], ['R', 1 - this.arm.w]]) { const k = Math.min(1, W.run || 0), e = w * (1 - Math.min(1, this.ik['hand' + s]?.w || 0)) * (this.cur === 'idle' ? calm : go > 0.01 || k > 0.01 ? 0.8 : 0.4); if (e > 0.01 && !(this.fist?.[s]?.w > 0.5)) for (let n = 0; n < 5; n++) for (let j = 0; j < 3; j++) { const q = `${s}_Finger${n}${j || ''}`, o = this.b[q]; if (o) o.quaternion.slerp(_u4.copy(this.rest[q]).multiply(_q.setFromAxisAngle(_z, n ? (CURL[j] + k * 0.45) * (0.72 + 0.16 * n) : 0.12 + 0.08 * j)), e); } }
    const S = (this.sway ||= { x: 0, to: 0, t: 2 }), still = this.cur === 'idle' && this.v < 0.15 && !(this.scull > 0.01) && !(this.ik.footL?.w > 0.01 || this.ik.footR?.w > 0.01); S.t -= dt; if (S.t < 0) { S.t = 5 + Math.random() * 9; S.to = S.to ? (Math.random() < 0.3 ? 0 : -S.to) : Math.random() < 0.5 ? 1 : -1; } S.x += ((still ? S.to * (this.wait && calm < 0.5 ? 0.25 : 1) : 0) - S.x) * (1 - Math.exp(-dt * (still ? 1.5 : 7)));
    this.rig.position.x = S.x * 0.034; this.rig.position.y = -Math.abs(S.x) * 0.005; if (Math.abs(S.x) > 0.01) { this.root.updateMatrixWorld(true); const fw = _w.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q)).clone(), a = S.x * 0.062, T = (n, k) => this.turn(this.b[n], _u4.setFromAxisAngle(fw, a * k)); T('Pelvis', 1); T('L_Thigh', -1); T('R_Thigh', -1); T('Spine', -0.7); T('Spine1', -0.6); T('Spine2', -0.3); T('Neck', 0.35); }
  }
  pose(k, t, w, head) { // lays the right arm (and the head) of another recording over whatever the body is doing: a hand that holds a glass
    const c = this.act[k].getClip(), T = ((this.tr ||= {})[k] ||= c.tracks.map((q) => [q.name.replace(/^Bip01_?/, '').replace('.quaternion', ''), q]).filter(([n]) => /^R_(Clavicle|UpperArm|Forearm|Hand|Finger)|^(Neck|Head)$/.test(n)).map(([n, q]) => [this.b[n], q.createInterpolant(new Float32Array(4)), /^(Neck|Head)/.test(n)])); t = Math.min(c.duration, t % (LOOPS[k] ? c.duration : 1e9));
    for (const [b, f, top] of T) if (b && (!top || head)) { const v = f.evaluate(t); b.quaternion.slerp(_u4.set(v[0], v[1], v[2], v[3]), w); }
  }
  bend(a) { // the back leans forward, or back as in a car seat: then the hips turn as well and the head stays up to look at the road
    this.root.updateMatrixWorld(true); const ax = _u.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q)); for (const [n, f] of a < 0 ? BACK : BOW) { const o = this.b[n], w = o.getWorldQuaternion(_r), p = o.parent.getWorldQuaternion(_h).invert(); _s.setFromAxisAngle(ax, a * f); o.quaternion.copy(p.multiply(_s.multiply(w))); o.updateMatrixWorld(true); }
  }
  // ---------- what makes a body live: breath, blinks, eyes that wander or find something, a head that follows them, hair that swings after ----------
  turn(o, r) { const w = o.getWorldQuaternion(_r), p = o.parent.getWorldQuaternion(_h).invert(); o.quaternion.copy(p.multiply(_s.copy(r).multiply(w))); o.updateMatrixWorld(true); }
  life(dt) {
    const B = this.b, L = (this.L ||= { t: Math.random() * 9, b: 1.5, k: 1, n: 0, sy: 0, sp: 0, ey: 0, ep: 0, hy: 0, hp: 0, wy: 0, wn: 3, at: new V3(), was: new V3(), v: new V3(), x: new V3(), new: 1, yaw: 0, roll: 0, breath: 0 }), rnd = Math.random, ease = (r) => 1 - Math.exp(-dt * r); if (!(dt > 0)) dt = 1e-3; L.t += dt;
    L.b -= dt; L.k += dt; if (L.b < 0) { L.b = rnd() < 0.15 ? 0.28 : 1.8 + rnd() * 4.2; L.k = 0; } const shut = L.k < 0.06 ? L.k / 0.06 : L.k < 0.1 ? 1 : Math.max(0, 1 - (L.k - 0.1) / 0.16);
    L.n -= dt; if (L.n < 0) { L.n = 0.5 + rnd() * 2.2; const a = this.look ? 0.05 : 0.2; L.sy = (rnd() - 0.5) * a; L.sp = (rnd() - 0.5) * a * 0.5; } L.wn -= dt; if (L.wn < 0) { L.wn = 2 + rnd() * 4; L.wy = rnd() < 0.45 ? 0 : (rnd() - 0.5) * 1.3; }
    this.root.updateMatrixWorld(true); const R = this.root.getWorldQuaternion(new Q4()), head = B.Head.getWorldPosition(_a), still = this.cur === 'idle' || this.cur === 'sit' || this.cur === 'hold'; let ty = still && this.v < 0.2 ? L.wy * (this.gaze ?? 1) : 0, tp = 0, fix = 0;
    if (this.look) { const q = _b.copy(this.look).sub(head).applyQuaternion(_q.copy(R).invert()); const y = Math.atan2(q.x, q.z); if (Math.abs(y) < 1.9) { ty = Math.max(-1.15, Math.min(1.15, y)); tp = Math.max(-0.5, Math.min(0.6, Math.atan2(-(q.y - 0.09), Math.hypot(q.x, q.z)))); fix = 1; } }
    L.hy += (ty * 0.72 - L.hy) * ease(fix ? 4.5 : 2.6); L.hp += (tp * 0.6 - L.hp) * ease(4); L.ey += (Math.max(-0.5, Math.min(0.5, ty - L.hy + L.sy)) - L.ey) * ease(26); L.ep += (Math.max(-0.3, Math.min(0.35, tp - L.hp + L.sp)) - L.ep) * ease(26);
    if (Math.abs(L.hy) + Math.abs(L.hp) > 0.004) { const up = _u.set(0, 1, 0).applyQuaternion(R), rt = _w.set(1, 0, 0).applyQuaternion(R); for (const [n, f] of [['Spine2', 0.12], ['Neck', 0.38], ['Head', 0.5]]) { _q.setFromAxisAngle(up, L.hy * f); if (n !== 'Spine2') _q.multiply(_u4.setFromAxisAngle(rt, L.hp * f)); this.turn(B[n], _u5.copy(_q)); } }
    const br = Math.sin(L.t * (1.5 + Math.min(2.6, this.v * 0.7))) * (0.011 + 0.006 * Math.min(2, this.v)); B.Spine2.quaternion.multiply(_q.setFromAxisAngle(_z, -br)); B.L_Clavicle.quaternion.multiply(_q.setFromAxisAngle(_y, br * 0.8)); B.R_Clavicle.quaternion.multiply(_q.setFromAxisAngle(_y, -br * 0.8)); B.Neck.quaternion.multiply(_q.setFromAxisAngle(_z, br * 0.8));
    for (const s of ['L', 'R']) { const E = B[s + 'Eye'], T = B[s + 'EyeBlinkTop'], U = B[s + 'EyeBlinkBottom'], o = (this.eyes ||= {}); if (!E) break; const r = (o[s] ||= { q: E.quaternion.clone(), tq: T.quaternion.clone(), uq: U.quaternion.clone(), tp: T.position.clone().sub(E.position), up: U.position.clone().sub(E.position) }); E.quaternion.setFromAxisAngle(_x, -L.ey).multiply(_q.setFromAxisAngle(_z, L.ep)).multiply(r.q);
      const a = (this.lid ?? 0.17) + Math.max(-0.12, L.ep * 0.9), t = a + (1.02 - a) * shut, b = -0.05 - 0.16 * shut + Math.max(-0.05, L.ep * 0.35); _q.setFromAxisAngle(_z, t); T.quaternion.copy(_q).multiply(r.tq); T.position.copy(r.tp).applyQuaternion(_q).add(E.position); _q.setFromAxisAngle(_z, b); U.quaternion.copy(_q).multiply(r.uq); U.position.copy(r.up).applyQuaternion(_q).add(E.position); }
    this.mimic(dt, L, rnd, ease, shut);
    // leaning into a turn, and hair that lags behind the head
    const f = _b.set(0, 0, 1).applyQuaternion(R), yaw = Math.atan2(f.x, f.z), dy = Math.atan2(Math.sin(yaw - L.yaw), Math.cos(yaw - L.yaw)) / dt; L.yaw = yaw; L.pit = (L.pit || 0) + (Math.max(-0.07, Math.min(0.09, ((this.goal || 0) - this.v) * 0.05)) - (L.pit || 0)) * ease(7); this.rig.rotation.x = L.pit; L.roll += (Math.max(-0.13, Math.min(0.13, -(L.new ? 0 : dy) * this.v * 0.022)) - L.roll) * ease(5); this.rig.rotation.z = L.roll; if (!L.tip) { const t = new V3(0, -0.07, -0.11).applyQuaternion(R).add(B.Head.getWorldPosition(new V3())); L.tip = B.Head.worldToLocal(t); } L.at.copy(L.tip); B.Head.localToWorld(L.at); /* a point in the hair behind the head: turning the head swings it too */ if (L.new || L.at.distanceTo(L.was) > 0.6) { L.was.copy(L.at); L.x.set(0, 0, 0); L.v.set(0, 0, 0); L.new = 0; }
    const mv = _c.copy(L.at).sub(L.was); L.was.copy(L.at); L.x.sub(mv); const h = Math.min(dt, 0.04); L.v.addScaledVector(L.x, -90 * h).multiplyScalar(Math.exp(-7 * h)); L.x.addScaledVector(L.v, h).clampLength(0, 0.075); this.U.uSway.value.copy(L.x).applyQuaternion(_q.copy(R).invert()).multiplyScalar(100);
  }
  mimic(dt, L, rnd, ease, shut) { // the face: a calm look of its own, small moods that come and go, breath through the mouth after running
    const I = this.parts[0].morphTargetInfluences; if (!I) return; const F = (L.f ||= { t: 1 + rnd() * 3, puff: 0, now: FACE.map(() => 0), to: {}, own: 0.75 + rnd() * 0.5, side: rnd() * 0.16 - 0.08 }), T = L.t;
    F.t -= dt; if (F.t < 0) { const r = rnd(); F.t = 1.6 + rnd() * 4; F.to = r < 0.34 ? {} : r < 0.58 ? { smile: 0.35 + rnd() * 0.3, squint: 0.35, browOut: 0.12 } : r < 0.72 ? { browIn: 0.28, browOut: 0.4 } : r < 0.84 ? { browDown: 0.4, squint: 0.35 } : r < 0.94 ? { press: 0.5, browOut: 0.1 } : { pucker: 0.35, browDown: 0.15 }; if (F.to.press || F.to.pucker) F.t = 0.7 + rnd(); }
    F.puff += (Math.max(0, Math.min(1, (Math.abs(this.v) - 2) / 1.2)) - F.puff) * (1 - Math.exp(-dt * (Math.abs(this.v) > 2 ? 0.7 : 0.22))); const m = { ...F.to, ...this.face }, p = F.puff, air = 0.5 + 0.5 * Math.sin(T * (1.5 + Math.min(2.6, this.v * 0.7))), w = 0.03 * Math.sin(T * 0.9) + 0.02 * Math.sin(T * 2.3 + 1), s = (0.16 * F.own + (m.smile || 0)) * (1 - 0.6 * p) + w;
    const G = [s * (1 + F.side), s * (1 - F.side), (m.browIn || 0) + 0.10 * p + w, (m.browOut || 0) + Math.max(0, L.ep * -0.9), (m.browDown || 0) + 0.22 * p, 0.12 + (m.squint || 0) + 0.25 * p + 0.35 * shut, (m.jaw || 0) + p * (0.10 + 0.13 * air) + 0.012 * air, m.press || 0, m.pucker || 0, m.frown || 0]; for (let i = 0; i < G.length; i++) { F.now[i] += (G[i] - F.now[i]) * ease(i === 5 ? 14 : 5); I[i] = Math.max(0, F.now[i]); } const j = Math.min(1, Math.max(0, (I[6] - 0.04) / 0.16)); this.U.uMouth.value = 0.05 + 0.95 * j * j; // teeth and tongue are in the dark until the mouth opens
  }
  plant(dt) { // a foot that has come down stays exactly where it is until it lifts again
    const S = (this.feet ||= { L: { on: 0, at: new V3(), off: new V3() }, R: { on: 0, at: new V3(), off: new V3() } }), ok = /^(idle|look|walk|stroll|run)$/.test(this.cur) && !(this.ik.footL?.w > 0.001 || this.ik.footR?.w > 0.001); this.root.updateMatrixWorld(true); const y = this.root.matrixWorld.elements[13];
    for (const s of ['L', 'R']) { const f = S[s], p = this.b[s + '_Foot'].getWorldPosition(_f), h = p.y - y; if (!ok) { f.on = 0; f.off.set(0, 0, 0); continue; } f.low = Math.min(f.low ?? h, h) + dt * 0.004; const down = h < f.low + 0.028; if (!f.on && down) { f.on = 1; f.at.copy(p).add(f.off); } const far = Math.hypot(f.at.x - p.x, f.at.z - p.z); if (f.on && (!down || far > 0.13)) f.on = 0; if (far > 0.7) f.off.set(0, 0, 0); else if (f.on) f.off.set(f.at.x - p.x, 0, f.at.z - p.z); else f.off.multiplyScalar(Math.exp(-dt * 13));
      if (f.off.lengthSq() > 4e-6) { const g = (f.g ||= { p: new V3(), w: 1 }); g.p.copy(p).add(f.off); this.solve(this.b[s + '_Thigh'], this.b[s + '_Calf'], this.b[s + '_Foot'], g); } }
  }
  // ---------- fingers that close: fist.L / fist.R = { k: how far the three joints bend (radians each), t: the thumb, w: how much of it } ----------
  close() {
    for (const s of ['L', 'R']) { const f = this.fist[s]; if (!(f?.w > 0.001)) continue; for (let n = 1; n < 5; n++) f.k.forEach((a, j) => { const k = `${s}_Finger${n}${j || ''}`, o = this.b[k]; if (o) o.quaternion.slerp(_u4.copy(this.rest[k]).multiply(_q.setFromAxisAngle(_z, a * (1 + 0.05 * (n - 2)))), f.w); });
      f.t.forEach((a, j) => { const k = `${s}_Finger0${j || ''}`, o = this.b[k]; if (o) o.quaternion.slerp(_u4.copy(this.rest[k]).multiply(_q.setFromAxisAngle(_z, a)), f.w); }); this.b[s + '_Hand'].updateMatrixWorld(true); }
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
  set hide(v) { this.hid = v; for (const m of this.parts) m.layers.set(v ? 3 : 0); this.extra?.traverse((o) => o.layers.set(v ? 3 : 0)); } // seen through their own eyes the person is only in the mirror (layer 3)
  light(env, cool = 0, k = 1, key = null) { if (this.env === env) return; this.env = env; this.lit = [env, cool, k, key]; if (key) this.U.uRim.value.set(key.r || '#9fc0ff').multiplyScalar(0.55 * key.i); if (key) { this.U.uKc.value.set(key.c).multiplyScalar(key.i); this.keyK = key.s; castU.uKd.value.set(...key.d).normalize(); } for (const m of this.mats) { m.envMap = env; m.envMapIntensity = 2.5 * k; m.color.setRGB(1 - 0.16 * cool, 1, 1 + 0.22 * cool); m.needsUpdate = true; } } // cool: takes the orange of many warm lamps off the skin
  at(bone, out = new V3()) { return this.b[bone].getWorldPosition(out); }
  dispose() { this.gone = true; for (const m of this.parts) m.geometry.dispose(); this.free(this.mats); this.skel.dispose(); this.root.removeFromParent(); }
}
const _a = new V3(), _b = new V3(), _c = new V3(), _t = new V3(), _d = new V3(), _p = new V3(), _u = new V3(), _w = new V3(), _n = new V3(), _q = new Q4(), _r = new Q4(), _s = new Q4(), _h = new Q4(), _u4 = new Q4(), _u5 = new Q4(), _f = new V3(), _x = new V3(1, 0, 0), _y = new V3(0, 1, 0), _z = new V3(0, 0, 1);
