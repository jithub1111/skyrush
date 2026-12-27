// Free roam: one open city. A blue line leads over the streets to a track, the track is timed when you drive through its start gate, and its way out
// brings you back to the streets, where the next one is prepared while you drive.
import * as THREE from 'three';
import { PRESETS } from './tracks.js';
import { buildPath, trackSteps, trackMaterials, nearestSample, useLanes } from './track.js';
import { road, TOUR } from './roads.js';
import { Streets, Line, way, corner } from './streets.js';
import { targets, medal } from './career.js';
import { racingLine, planSpeeds } from './raceline.js';
import { planStands } from './show.js';
const V3 = THREE.Vector3, _v = new V3(), _q = new THREE.Quaternion(), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), C2 = (x) => Math.max(0, Math.min(1, x));
export const HOME = { block: [-2, -5], x: -150, z: -400, h: Math.PI / 2, door: [-150, -403.4] }; // the gate of your house, on the street in front of it, and the light you stop in to go inside
const KEEP = { marks: [[-9, -1, 1], [0, 4, 0], [6, -4, 0]], blocks: [], clear: () => false };
const track = (id) => PRESETS.find((t) => t.id === id);

// a ring of light standing on the street
function beacon(color) {
  const g = new THREE.CylinderGeometry(3.4, 3.4, 2.4, 56, 1, true), n = g.attributes.position.count, c = new Float32Array(n * 3), k = new THREE.Color(color); for (let i = 0; i < n; i++) { const a = g.attributes.position.getY(i) > 0 ? 0 : 0.3; c.set([k.r * a, k.g * a, k.b * a], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 5; m.frustumCulled = true; m.visible = false; return m;
}

export class Roam {
  // x: what the game lets this mode see and do, see main.js
  constructor(x) { this.x = x; this.on = false; this.streets = new Streets(x.scene, x.city.mats.prop, null); this.line = new Line(x.scene); this.mark = beacon('#ffb43a'); this.mark.position.set(HOME.door[0], 1.25, HOME.door[1]); x.scene.add(this.mark); this.gps = null; this.at = 0; this.t = 0; this.dest = null; this.job = null; }
  static next(id) { return TOUR[(TOUR.indexOf(id) + 1) % TOUR.length]; }
  get best() { return this.x.store.get('roam', {}); }
  // everything for a track in one go, behind the loading picture
  open(id) {
    this.on = true; this.live = null; this.home = this.away = false; this.job = null; this.dest = id; const R = road(track(id)), p = R.path(); this.road = R; const mats = trackMaterials(R.track.theme); p.stands = this.stands(p, R); const g = this.group(p, mats, false); let c; { const it = this.x.city.steps(p, KEEP); let r; do r = it.next(); while (!r.done); c = r.value; c.go(); }
    this.x.mount({ track: R.track, path: p, group: g, mats, solid: c.solid }); this.streets.close(); this.streets.open(this.x.city, p, c.solid); this.gps = null; this.t = 0;
  }
  group(p, mats, later) { const it = trackSteps(p, mats, { later }); let r; do r = it.next(); while (!r.done); return r.value; }
  stands(p, R) { const l = planStands(p), a = p.start, b = p.finish; return l.filter((q) => { const i = nearestSample(p, q.p); return i > a + 20 && i < b - 20; }); }
  close() { if (!this.on) return; this.on = false; this.job = null; this.live = null; this.gps = null; this.line.set(null); this.mark.visible = false; this.streets.close(); }
  // where the player can start: at the gate of the house, or on the street before a track
  spot(id) { if (!id) return { ...HOME }; const w = road(track(id)).in, back = 46; return { x: w.x - Math.sin(w.h) * back, z: w.z - Math.cos(w.h) * back, h: w.h }; }

  // ---------- the next track is built while you drive ----------
  aim(id, home = false) { this.home = home; this.gps = null; this.gpsT = 0; if (home || !id || id === this.dest && !this.job) return; this.dest = id; this.job = this.build(id); this.ready = null; }
  * build(id) {
    const R = road(track(id)); yield; const p = R.path(); yield; p.stands = this.stands(p, R); yield; const mats = trackMaterials(R.track.theme), it = trackSteps(p, mats, { later: true }); let r; while (!(r = it.next()).done) yield; const group = r.value; const cs = this.x.city.steps(p, KEEP); let c; while (!(c = cs.next()).done) yield; racingLine(p); yield;
    this.ready = { R, p, mats, group, c: c.value };
  }
  work(dt) { // a few milliseconds a frame
    if (!this.job) return; const t0 = performance.now(), P = this.x.car.pos;
    if (!this.ready) { while (performance.now() - t0 < 4) if (this.job.next().done) return; return; }
    const N = this.ready; if (!N.jobs) { // swap only when the player is on the open street, away from the old road and from anything that is about to appear
      if (P.y > 2.2 || this.x.car.contacts < 2 || nearestSample(this.x.path, P) >= 0 || nearestSample(N.p, P) >= 0 || N.c.solid.some((b) => P.x > b.x0 - 5 && P.x < b.x1 + 5 && P.z > b.z0 - 5 && P.z < b.z1 + 5)) return;
      N.jobs = N.c.jobs.slice(); this.road = N.R; this.x.mount({ track: N.R.track, path: N.p, group: N.group, mats: N.mats, solid: N.c.solid }, true); this.streets.reshut(N.p, N.c.solid); this.gps = null; this.gpsT = 0; return; }
    while (N.jobs.length && performance.now() - t0 < 4) N.jobs.shift()(); if (!N.jobs.length) { this.job = this.ready = null; this.x.shadows(); }
  }

  // ---------- every step while cruising ----------
  step(dt, inp) {
    const { car, path } = this.x, race = this.x.race, P = car.pos; this.t += dt; this.work(dt); const p = this.x.path; void path;
    // where along the road of the track we are, if we are on it
    const near = nearestSample(p, P); if (near >= 0) race.idx = near; const on = near >= 0 && P.distanceTo(p.samples[near].p) < p.W, S = p.samples; this.onRoad = on; if (near < 0 && car.contacts > 2) car.lastSample = null;
    // through the start gate: the clock runs
    const g = S[p.start], rel = _v.subVectors(P, g.p), al = rel.dot(g.T), la = Math.abs(rel.dot(g.R)), hi = rel.dot(g.U); if (this.was != null && this.was < 0 && al >= 0 && al < 12 && la < p.W / 2 + 3 && hi > -3 && hi < 12 && !this.home && !(this.job && this.dest !== p.track.id)) this.begin(); this.was = la < 40 && Math.abs(al) < 60 ? al : null;
    // the way there
    this.gpsT = (this.gpsT || 0) - dt; if (this.gpsT <= 0) { this.gpsT = 0.25; this.navigate(near, on); }
    if (this.gps) { const l = this.gps, a = this.at; let bi = a, bd = 1e9; for (let i = Math.max(0, a - 6); i < Math.min(l.length, a + 40); i++) { const d = (l[i].x - P.x) ** 2 + (l[i].z - P.z) ** 2; if (d < bd) { bd = d; bi = i; } } this.at = bi; this.off = Math.sqrt(bd); }
    // home again
    const dh = Math.hypot(P.x - HOME.door[0], P.z - HOME.door[1]); this.mark.visible = dh < 420 && !race.live; if (this.mark.visible) { const k = 1 + 0.06 * Math.sin(this.t * 3); this.mark.scale.set(k, 1 + 0.18 * Math.sin(this.t * 3 + 1), k); }
    if (dh > 26) this.away = true; if (this.away && !race.live && dh < 6 && car.speed < 4 && P.y < 3) { this.away = this.home = false; this.x.goHome(); return; }
    // upside down, stuck or fallen: back on the street
    race.flipT = car.speed < 2.5 && car.up(_v).y < 0.25 ? (race.flipT || 0) + dt : 0; if (race.flipT > 1.8) this.rescue(); if (P.y < -8) this.rescue(); void inp;
  }
  goal() { if (this.home) return { x: HOME.door[0], z: HOME.z }; const w = (this.ready?.R || (this.job ? road(track(this.dest)) : this.road)).in; return w; }
  navigate(near, on) {
    const { car } = this.x, P = car.pos, G = this.goal(), p = this.x.path, S = p.samples; car.fw(_v);
    if (on && near > p.finish + 3) { const o = this.road.out; if (!this.gps || this.gps.src !== 'out' + this.dest + this.home) { this.route({ x: o.x, z: o.z, h: o.h }, G, 'out' + this.dest + this.home); } return; } // still on the way out: the line starts where it ends
    if (on && near < p.finish && !this.home && !this.job) { if (this.gps) { this.gps = null; this.line.set(null); } this.lead = Math.max(0, S[p.start].dist - S[near].dist); return; } // on the way in
    this.lead = null; if (this.gps && this.gps.src === 'me' && this.off < 16 && (this.gpsAge = (this.gpsAge || 0) + 1) < 60 && !(car.speed > 6 && this.back(car))) return; if (P.y > 9) return;
    this.route({ x: P.x, z: P.z, h: Math.atan2(_v.x, _v.z) }, G, 'me');
  }
  back(car) { const l = this.gps, q = l[Math.min(l.length - 1, this.at + 3)]; return Math.sin(q.h) * car.vel.x + Math.cos(q.h) * car.vel.z < -5 && this.off < 9 && l[this.at].d > 12; }
  route(from, to, src) { const l = way(from, to, this.streets.shut); this.gpsAge = 0; if (!l) { this.gps = null; this.line.set(null); return; } l.src = src; this.gps = l; this.at = 0; this.off = 0; this.line.set(l); }
  // what the display says: { name, dist, side, turn }
  info() {
    const t = track(this.dest), name = this.home ? 'Home' : t.name; if (this.lead != null && !this.home) return { name, dist: this.lead, turn: null, gate: true }; const l = this.gps; if (!l) return { name, dist: null, turn: null }; const c = l.src === 'me' ? corner(l, this.at) : null; return { name, dist: l.at(-1).d - l[this.at].d + (this.home ? 0 : Math.max(0, S0(this.road))), turn: c && c.d < 170 ? c : null };
  }
  rescue() { // onto the nearest street, facing the way to go
    const { car } = this.x, P = car.pos, race = this.x.race; race.flipT = 0; let best = null; const l = this.gps?.src === 'me' ? this.gps[this.at] : null; if (l && this.off < 60) best = l;
    else for (let n = 0; n < 9 && !best; n++) { const i = Math.round(P.x / 100) + [0, 0, 1, -1, 0, 1, -1, 1, -1][n], j = Math.round(P.z / 100) + [0, 1, 0, 0, -1, 1, 1, -1, -1][n]; if (this.streets.free(false, i, j) && nearestSample(this.x.path, _v.set(i * 100, 0.5, j * 100 + 30)) < 0) best = { x: i * 100, z: j * 100 + 30, h: 0 }; }
    best ||= HOME; this.put(best); this.x.flash('Back on the street', 0.9);
  }
  put({ x, z, h }, speed = 0) { this.x.car.reset(_v.set(x - Math.cos(h) * 2.2, 0.9, z + Math.sin(h) * 2.2), _q.setFromAxisAngle(new V3(0, 1, 0), h), speed); this.x.snap(); this.gps = null; this.gpsT = 0; this.was = null; this.at = 0; }

  // ---------- a timed run ----------
  begin() {
    const race = this.x.race, p = this.x.path, id = this.dest, t = track(id); race.t = 0; race.live = true; race.next = 0; race.idx = race.lastCp = p.start; race.lapStart = 0; race.splits = []; race.lapTimes = []; race.hits = 0; race.s = {}; race.rewinds = 3; race.prevAlong = null; race.lift = undefined; race.offT = race.stuckT = race.wrong = race.away = 0; this.x.skills.reset();
    const B = this.best[id]; race.best = B?.t; race.bestSplits = B?.s || []; this.T ||= {}; race.T = this.T[id] ||= targets('time', buildPath(t), 1, 0); this.line.set(null); this.gps = null; this.live = id; this.x.onRun(true, t);
  }
  stop(why = 'Run stopped') { const race = this.x.race; if (!race.live) return; race.live = false; this.live = null; this.was = null; this.gpsT = 0; this.x.onRun(false); if (why) this.x.flash(why, 1.2); }
  finish() { // called instead of the results screen
    const race = this.x.race, id = this.live, t = race.t, m = medal(race.T, t), all = this.best, old = all[id], isBest = !old || t < old.t; race.live = false; this.live = null; this.was = null;
    all[id] = { t: isBest ? t : old.t, m: Math.max(m, old?.m || 0), s: isBest ? race.splits : old.s }; this.x.store.set('roam', all); const next = Roam.next(id); this.aim(next); this.x.onRun(false); this.x.onFinish({ id, t, m, isBest, old, next: track(next) });
  }
}
const S0 = (R) => { const p = R._s ??= R.lead ? R.track.pieces.slice(0, R.lead).reduce((a, q) => a + (q.len || Math.abs(q.angle || 0) * Math.PI / 180 * (q.radius || 0)), 0) : 0; return p; };
export { TOUR, track as roamTrack, C2, wrap, planSpeeds, useLanes };
