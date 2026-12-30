// Free roam: one open city. A blue line leads over the streets to a track, the track is timed when you drive through its start gate, and its way out
// brings you back to the streets, where the next one is prepared while you drive.
import * as THREE from 'three';
import { PRESETS } from './tracks.js';
import { buildPath, trackSteps, trackMaterials, nearestSample, useLanes } from './track.js';
import { road, TOUR } from './roads.js';
import { Streets, Line, way, corner } from './streets.js';
import { targets, medal } from './career.js';
import { racingLine, lineSteps, planSpeeds } from './raceline.js';
import { planStands } from './show.js';
import { HOMES, homeOf, into, out } from './estate.js';
import * as Land from './land.js';
import { turfSpot, turfSpots, turfKnown, GANGS } from './turf.js';
import { driftSpot } from './drift.js';
import { DOWNTOWN, inDowntown } from './downtown.js';
const V3 = THREE.Vector3, _v = new V3(), _q = new THREE.Quaternion(), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), C2 = (x) => Math.max(0, Math.min(1, x));
// what the city leaves out: buildings on the blocks of the houses, and anything on the pavement that would stand in a gateway
const KEEP = { west: true, marks: [[-9, -1, 1], [0, 4, 0], [6, -4, 0]], blocks: HOMES.map((h) => h.block), clear: (x, z) => HOMES.some((h) => { const [a, b] = into(h, x, z); return Math.abs(a) < 40 && Math.abs(b) < 38.6 || Math.abs(a) < 8 && b > 0 && b < 46; }) };
const track = (id) => PRESETS.find((t) => t.id === id);

// a ring of light standing on the street
function beacon(color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.4, 56, 1, true), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying float y; varying vec3 n, v; void main(){ y = uv.y; n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); v = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; varying float y; varying vec3 n, v; void main(){ float f = abs(dot(normalize(n), normalize(v))), a = 0.30 * pow(1.0 - y, 2.2) + 1.1 * smoothstep(0.045, 0.01, y); gl_FragColor = vec4(c * a * smoothstep(0.02, 0.55, f) * smoothstep(0.6, 3.0, length(v)), 1.0); }' }));
  m.renderOrder = 5; m.visible = false; return m;
}

let lifeSpot = () => null; export const useLife = (f) => (lifeSpot = f);
export const placeOf = (id) => (id?.[0] === '&' ? lifeSpot(id) : id?.[0] === '!' ? turfSpot(id) : id?.[0] === '%' ? driftSpot(id) : id?.[0] === '#' ? DOWNTOWN : homeOf(id)); // a house, or the start of a race against a gang
const ground = (P) => Land.height(P.x, P.z, null, P.y), outside = (P) => Math.max(Math.abs(P.x), Math.abs(P.z)) > 1650 && Land.at(P.x + Math.sign(P.x) * 60, P.z + Math.sign(P.z) * 60) !== null; // the streets in the hills are not at nought
export class Roam {
  // x: what the game lets this mode see and do, see main.js
  constructor(x) { this.x = x; this.on = false; this.streets = new Streets(x.scene, x.city.mats.prop, null); this.line = new Line(x.scene); this.mark = beacon('#ffb43a'); this.sale = beacon('#2ad0ff'); x.scene.add(this.mark, this.sale); this.gps = null; this.at = 0; this.t = 0; this.dest = null; this.job = null; }
  static next(id) { return TOUR[(TOUR.indexOf(id) + 1) % TOUR.length]; }
  get best() { return this.x.store.get('roam', {}); }
  // everything for a track in one go, behind the loading picture
  open(id) { const g = this.opening(id); while (!g.next().done); }
  // the first half can be made long before: nothing of it shows. sketch() goes on with it bit by bit and says whether it is done
  sketch(id) { if (this.plan?.id !== id) this.plan = { id, it: this.make(id) }; const p = this.plan; if (!p.N) { const r = p.it.next(); if (r.done) p.N = r.value; } return !!p.N; }
  * opening(id) {
    while (!this.sketch(id)) yield; const N = this.plan.N; this.plan = null; yield* this.x.land();
    this.on = true; this.live = null; this.home = this.away = false; this.asked = null; this.job = null; this.seen = null; this.cp = this.good = null; this.dest = id; this.x.estates.show(true); yield; this.x.west(true); yield; const { R, p, mats, group, c } = N; this.road = R; for (const j of c.jobs) { j(); yield; }
    yield* this.x.mounting({ track: R.track, path: p, group, mats, solid: c.solid.concat(this.x.estates.solids) }); yield; this.streets.close(); this.streets.open(this.x.city, p, c.solid); this.gps = null; this.t = 0;
  }
  stands(p, R) { const l = planStands(p), a = p.start, b = p.finish; return l.filter((q) => { const i = nearestSample(p, q.p); return i > a + 20 && i < b - 20; }); }
  close() { this.x.life?.close(); if (!this.on) return; this.on = this.zone = false; this.job = null; this.live = null; this.gps = null; this.line.set(null); this.mark.visible = this.sale.visible = false; this.streets.close(); this.x.estates.show(false); this.x.west(false); }
  // where the player can start: in front of the garage of a house, on the street at the gate of one that is for sale, or on the street before a track
  spot(id) { if (id?.[0] === '#') return { ...DOWNTOWN.street, still: true }; if (id?.[0] === '%') return { ...driftSpot(id).street, still: true, side: 0 }; if (id?.[0] === '&') { const p = this.x.life?.before(id); if (p) return { ...p, still: true, side: 2.2 }; id = null; } if (id?.[0] === '!') { this.met = id; return { ...turfSpot(id).street, still: true }; } const h = homeOf(id || this.x.homeId()); if (h) return h.ring && this.x.owned(h.id) ? { x: h.ring[0] + Math.sin(h.yaw) * 5.5, z: h.ring[1] + Math.cos(h.yaw) * 5.5, h: h.yaw, lot: h.id } : { x: h.street.x - Math.sin(h.street.h) * 30, z: h.street.z - Math.cos(h.street.h) * 30, h: h.street.h }; const w = road(track(id)).in, back = 46; return { x: w.x - Math.sin(w.h) * back, z: w.z - Math.cos(w.h) * back, h: w.h }; }

  // ---------- the next track is built while you drive ----------
  aim(id, home = false) { this.home = home; this.gps = null; this.gpsT = 0; if (home || !id || id === this.dest && !this.job) return; this.dest = id; this.job = this.build(id); this.ready = null; }
  * build(id) { this.ready = yield* this.make(id); }
  * make(id) {
    const R = road(track(id)); yield; const p = R.path(); yield; p.stands = this.stands(p, R); yield; const mats = trackMaterials(R.track.theme), it = trackSteps(p, mats, { later: true }); let r; while (!(r = it.next()).done) yield; const group = r.value; const cs = this.x.city.steps(p, KEEP); let c; while (!(c = cs.next()).done) yield; yield* lineSteps(p); yield;
    if (!this.T?.[id]) { const b = buildPath(track(id)); yield; yield* lineSteps(b); yield; (this.T ||= {})[id] = targets('time', b, 1, 0); yield; } // the times to beat, long before the start
    return { R, p, mats, group, c: c.value };
  }
  work(dt) { // a few milliseconds a frame
    if (!this.job) return; const t0 = performance.now(), P = this.x.car.pos;
    if (!this.ready) { while (performance.now() - t0 < 4) if (this.job.next().done) return; return; }
    const N = this.ready; if (!N.jobs) { // swap only when the player is on the open street, away from the old road and from anything that is about to appear
      if (P.y > ground(P) + 2.2 || this.x.car.contacts < 2 || nearestSample(this.x.path, P) >= 0 || nearestSample(N.p, P) >= 0 || N.c.solid.some((b) => P.x > b.x0 - 5 && P.x < b.x1 + 5 && P.z > b.z0 - 5 && P.z < b.z1 + 5)) return;
      N.jobs = N.c.jobs.slice(); this.cp = null; this.road = N.R; this.x.mount({ track: N.R.track, path: N.p, group: N.group, mats: N.mats, solid: N.c.solid.concat(this.x.estates.solids) }, true); this.streets.reshut(N.p, N.c.solid); this.gps = this.seen = null; this.gpsT = 0; return; }
    while (N.jobs.length && performance.now() - t0 < 4) N.jobs.shift()(); if (!N.jobs.length) { this.job = this.ready = null; this.x.shadows(); }
  }

  // ---------- every step while cruising ----------
  step(dt, inp) {
    const { car, path } = this.x, race = this.x.race, P = car.pos; this.t += dt; this.work(dt); const p = this.x.path; void path;
    // where along the road of the track we are, if we are on it
    const near = nearestSample(p, P); if (near >= 0) race.idx = near; const on = near >= 0 && P.distanceTo(p.samples[near].p) < p.W, S = p.samples; this.onRoad = on; this.over(near, on); if (near < 0 && car.contacts > 2) car.lastSample = null;
    this.keep(dt, near, on);
    // through the start gate: the clock runs
    const g = S[p.start], rel = _v.subVectors(P, g.p), al = rel.dot(g.T), la = Math.abs(rel.dot(g.R)), hi = rel.dot(g.U); if (this.was != null && this.was < 0 && al >= 0 && al < 12 && la < p.W / 2 + 3 && hi > -3 && hi < 12 && !this.home && !(this.job && this.dest !== p.track.id)) this.begin(); this.was = la < 40 && Math.abs(al) < 60 ? al : null;
    // the way there
    this.gpsT = (this.gpsT || 0) - dt; if (this.gpsT <= 0) { this.gpsT = 0.25; this.navigate(near, on); }
    if (this.gps) { const l = this.gps, a = this.at; let bi = a, bd = 1e9; for (let i = Math.max(0, a - 6); i < Math.min(l.length, a + 40); i++) { const d = (l[i].x - P.x) ** 2 + (l[i].z - P.z) ** 2; if (d < bd) { bd = d; bi = i; } } this.at = bi; this.off = Math.sqrt(bd); }
    { const c = inDowntown(P.x, P.z, this.core ? 50 : -8); if (c !== this.core) { if (c && this.core === false && !race.live) this.x.entered?.(DOWNTOWN.name); this.core = c; } }
    // the houses: a ring of light in front of the garage of yours, one at the gate of those you can buy
    this.lot = this.x.estates.inside(P); let N = null, nd = 1e9; for (const h of HOMES) { const d = Math.hypot(P.x - h.cx, P.z - h.cz); if (d < nd) { nd = d; N = h; } } const own = this.x.owned(N.id), R = own ? N.ring : N.sale, B = own ? this.mark : this.sale; this.mark.visible = this.sale.visible = false; let house = 1e9;
    if (R && nd < 420 && !race.live) { B.visible = true; B.position.set(R[0], 1.25, R[1]); const k = 1 + 0.06 * Math.sin(this.t * 3); B.scale.set(k, 1 + 0.18 * Math.sin(this.t * 3 + 1), k); const dh = (house = Math.hypot(P.x - R[0], P.z - R[1])); if (dh > 18) this.away = N.id; if (this.away === N.id && dh < 5 && car.speed < 4 && P.y < 3) { this.away = this.home = false; own ? this.x.goHome(N.id) : this.x.offer(N.id); return; } }
    // the races against the gangs: a ring in their colour at the start, stop in it to race
    if (!race.live && this.x.duel && turfKnown() && P.y < ground(P) + 3) { let q = null, d0 = Math.min(420, house); /* the nearer one of house and race shows its ring */ for (const s of turfSpots()) { const d = Math.hypot(P.x - s.street.x, P.z - s.street.z); if (d < d0 && this.x.duel.open(s.e)) { d0 = d; q = s; } }
      const c = q ? GANGS[q.e.gang].color : '#ffb43a'; if (this.ringOf !== c) { this.ringOf = c; this.mark.material.uniforms.c.value.set(c); } if (q) { this.sale.visible = false; const k = 1.5 + 0.06 * Math.sin(this.t * 3); this.mark.visible = true; this.mark.position.set(q.street.x, ground(q.street) + 1.4, q.street.z); this.mark.scale.set(k, 1.3, k); }
      if (this.met && (!q || q.id !== this.met || d0 > 18)) this.met = null; if (q && q.id !== this.met && d0 < 7 && car.speed < 4) { this.met = q.id; if (this.home === q.id) this.aim(null); this.x.duel.ask(q.e); return; } } else if (this.ringOf && this.ringOf !== '#ffb43a') { this.ringOf = '#ffb43a'; this.mark.material.uniforms.c.value.set('#ffb43a'); }
    // upside down, stuck or fallen: back on the street
    race.flipT = car.speed < 2.5 && car.up(_v).y < 0.25 ? (race.flipT || 0) + dt : 0; if (race.flipT > 1.8) this.rescue(); if (P.y < -8) this.rescue(); this.wetT = Land.water(P.x, P.z, P.y) ? (this.wetT || 0) + dt : 0; if (this.wetT > 0.7) { this.wetT = 0; this.rescue(); } this.x.hills?.(dt, P); void inp;
  }
  // what the button on the display would do here: start the race of the gang whose ring one stands in
  act() { const s = this.met && !this.x.race.live && this.x.duel?.open(turfSpot(this.met).e) ? turfSpot(this.met) : null, P = this.x.car.pos; return s && Math.hypot(P.x - s.street.x, P.z - s.street.z) < 18 ? { name: 'START RACE', hot: true, go: () => this.x.duel.go(s.e) } : null; }
  // over the finish without the clock, or with a gate missed: the track is behind you all the same, so the blue line goes on to the next one
  over(near, on) { const p = this.x.path, was = this.seen; if (near < 0 || !on) return; this.seen = near; if (was != null && was <= p.finish && near > p.finish && near - was < 150 && !this.home && !this.job && this.dest === p.track.id) this.onward('No time this lap'); }
  after(id) { const g = this.x.goal?.(); return g && g !== id ? g : Roam.next(id); } // where to go when a track is done: where the friends are heading, or the next one on the tour
  onward(why) { const id = this.after(this.dest); this.aim(id); this.x.flash(`Next: ${track(id).name}`, 2, why); }
  missed() { const race = this.x.race, p = this.x.path; if (!this.live || race.idx <= p.finish + 6 || race.order[race.next] === p.finish || this.x.car.contacts < 2) return; this.stop(''); this.onward('A gate was missed, so no time'); }
  goal() { if (this.home && !placeOf(this.home)) this.home = false; if (this.home) { const h = placeOf(this.home).street; return { x: h.x, z: h.z }; } const w = (this.ready?.R || (this.job ? road(track(this.dest)) : this.road)).in; return w; }
  // in a drift zone the blue line shows the way through it
  guide(l) { this.zone = !!l; if (l) l.src = 'zone'; this.gps = l; this.at = 0; this.off = 0; this.gpsT = 0; if (this.on) this.line.set(l); }
  navigate(near, on) {
    if (this.zone) return; if (this.home && !placeOf(this.home)) this.aim(null); if (this.home?.[0] === '&' || this.home?.[0] === '#') { const q = placeOf(this.home).street; if (Math.hypot(q.x - this.x.car.pos.x, q.z - this.x.car.pos.z) < 40) this.aim(null); }
    const { car } = this.x, P = car.pos, G = this.goal(), p = this.x.path, S = p.samples; car.fw(_v);
    if (on && near > p.finish + 3) { const o = this.road.out; if (!this.gps || this.gps.src !== 'out' + this.dest + this.home) { this.route({ x: o.x, z: o.z, h: o.h }, G, 'out' + this.dest + this.home); } return; } // still on the way out: the line starts where it ends
    if (on && near < p.finish && !this.home && !this.job) { if (this.gps) { this.gps = null; this.line.set(null); } this.lead = Math.max(0, S[p.start].dist - S[near].dist); return; } // on the way in
    this.lead = null; if (this.lot) { if (this.home === this.lot.id) { this.gps = null; this.line.set(null); return; } if (this.gps?.src === 'lot') return; const q = this.lot.street, a = way(q, G, this.streets.bar), b = way({ ...q, h: q.h + Math.PI }, G, this.streets.bar), l = !b || a && a.at(-1).d <= b.at(-1).d ? a : b; if (l) { l.src = 'lot'; this.gps = l; this.at = 0; this.off = 0; this.line.set(l); } return; }
    if (this.gps && this.gps.src === 'me' && this.off < 16 && ((this.gpsAge = (this.gpsAge || 0) + 1) < 60 || outside(P)) && /* a way through the hills takes long to work out: only when the driver has left it */ !(car.speed > 6 && this.back(car))) return; if (P.y > ground(P) + 9) return;
    this.route({ x: P.x, z: P.z, h: Math.atan2(_v.x, _v.z) }, G, 'me');
  }
  back(car) { const l = this.gps, q = l[Math.min(l.length - 1, this.at + 3)]; return Math.sin(q.h) * car.vel.x + Math.cos(q.h) * car.vel.z < -5 && this.off < 9 && l[this.at].d > 12; }
  route(from, to, src) { const l = (outside(from) || outside(to) ? Land.wayTo : way)(from, to, this.streets.bar); this.gpsAge = 0; if (!l) { this.gps = null; this.gpsT = 3; this.line.set(null); return; } l.src = src; this.gps = l; this.at = 0; this.off = 0; this.line.set(l); }
  // what the display says: { name, dist, side, turn }
  info() {
    const t = track(this.dest), name = this.home ? placeOf(this.home)?.name || t.name : t.name; if (this.lead != null && !this.home) return { name, dist: this.lead, turn: null, gate: true }; const l = this.gps; if (!l) return { name, dist: null, turn: null, here: this.home && this.lot?.id === this.home }; const c = l.src === 'me' || l.src === 'zone' ? corner(l, this.at) : null; return { name, dist: l.at(-1).d - l[this.at].d + (this.home ? 0 : Math.max(0, S0(this.road))), turn: c && c.d < 170 ? c : null };
  }
  // the place to come back to: the last gate passed on the road of a track, also without the clock, or the last good spot on the streets
  keep(dt, near, on) {
    const { car, path: p } = this.x, P = car.pos, ok = car.contacts > 2 && car.up(_v).y > 0.9; if (on && car.contacts > 1 && near < p.finish + 40) { let g = p.start; for (const i of [...p.cps, p.finish]) if (i <= near) g = Math.max(g, i); this.cp = near < p.start - 60 && P.y < 3 ? null : { i: g, t: 0 }; return; }
    if (this.cp && !on) { if (car.contacts > 1) this.cp.t += dt; if (this.cp.t > 45 || near > p.finish || P.distanceTo(p.samples[this.cp.i].p) > 420) this.cp = null; }
    if (!ok || on || P.y > ground(P) + 1.6 || car.speed < 3) return; if (outside(P)) { car.fw(_v); const h = Math.atan2(_v.x, _v.z), c = Land.onCanyon(P.x, P.z, 5); if (c) { const q = c.q; this.good = { x: q.x, z: q.z, h: Math.cos(wrap(q.h - h)) > 0 ? q.h : q.h + Math.PI }; return; } const s = Land.snap(P.x, P.z), g = s && (s.ax ? [s.u, s.line * 100] : [s.line * 100, s.u]); if (!s || s.d > 7) return; const a = Land.toWorld(...g), b = Land.toWorld(g[0] + (s.ax ? 2 : 0), g[1] + (s.ax ? 0 : 2)), k = Math.atan2(b[0] - a[0], b[1] - a[1]); if (Math.abs(Math.cos(wrap(k - h))) > 0.8) this.good = { x: a[0], z: a[1], h: Math.cos(wrap(k - h)) > 0 ? k : k + Math.PI }; return; } const gx = Math.round(P.x / 100) * 100, gz = Math.round(P.z / 100) * 100, dx = Math.abs(P.x - gx), dz = Math.abs(P.z - gz); if (Math.min(dx, dz) > 6) return; car.fw(_v); const ns = dx < dz; if (Math.abs(ns ? _v.z : _v.x) < 0.8) return;
    this.good = ns ? { x: gx, z: P.z, h: _v.z > 0 ? 0 : Math.PI } : { x: P.x, z: gz, h: _v.x > 0 ? Math.PI / 2 : -Math.PI / 2 };
  }
  rescue() { // to the last gate of the track, or onto the street where the car last drove well
    const { car, path: p } = this.x, P = car.pos, race = this.x.race; race.flipT = 0; let best = null; if (this.cp) { let i = this.cp.i; let back = 0; if (i === p.start) { while (i > 0 && p.samples[p.start].dist - p.samples[i].dist < 14) i--; if (i === p.start) back = 14; } this.x.place(i, 16, back); this.was = null; this.gps = null; this.gpsT = 0; this.cp.t = 0; this.x.flash(this.cp.i === p.start ? 'Back at the start' : 'Back at the last checkpoint', 1); return; }
    const G = this.good; if (G && Math.hypot(G.x - P.x, G.z - P.z) < (outside(P) ? 700 : 160) && nearestSample(p, _v.set(G.x, 0.5, G.z)) < 0) { this.put(G); this.x.flash('Back on the street', 0.9); return; } const l = this.gps?.src === 'me' ? this.gps[this.at] : null; if (l && this.off < 60) best = l;
    else if (outside(P)) { const s = Land.snap(P.x, P.z), c = !s && Land.nearCanyon(P.x, P.z, 1500), g = s && (s.ax ? [s.u, s.line * 100] : [s.line * 100, s.u]), a = g && Land.toWorld(...g), b = g && Land.toWorld(g[0] + (s.ax ? 2 : 0), g[1] + (s.ax ? 0 : 2)); if (s) best = { x: a[0], z: a[1], h: Math.atan2(b[0] - a[0], b[1] - a[1]) }; else if (c) best = c.L[c.i]; }
    else for (let n = 0; n < 9 && !best; n++) { const i = Math.round(P.x / 100) + [0, 0, 1, -1, 0, 1, -1, 1, -1][n], j = Math.round(P.z / 100) + [0, 1, 0, 0, -1, 1, 1, -1, -1][n]; if (this.streets.free(false, i, j) && nearestSample(this.x.path, _v.set(i * 100, 0.5, j * 100 + 30)) < 0) best = { x: i * 100, z: j * 100 + 30, h: 0 }; }
    best ||= homeOf('vista').street; this.put(best); this.x.flash('Back on the street', 0.9);
  }
  put({ x, z, h, lot, side = lot ? 0 : 2.2 }, speed = 0) { const gx = x - Math.cos(h) * side, gz = z + Math.sin(h) * side; this.x.landAt?.(gx, gz); this.x.car.harm = null; this.x.car.reset(_v.set(gx, 0.9 + ground({ x: gx, z: gz }), gz), _q.setFromAxisAngle(new V3(0, 1, 0), h), speed); this.x.snap(); this.gps = null; this.gpsT = 0; this.was = null; this.at = 0; }

  // ---------- a timed run ----------
  begin() {
    const race = this.x.race, p = this.x.path, id = this.dest, t = track(id); race.t = 0; race.live = true; race.next = 0; race.idx = race.lastCp = p.start; race.lapStart = 0; race.splits = []; race.lapTimes = []; race.hits = 0; race.s = {}; race.rewinds = race.crew ? 0 : this.x.owned('palmera') ? 4 : 3; // the others can not go back in time with you race.prevAlong = null; race.lift = undefined; race.offT = race.stuckT = race.wrong = race.away = 0; this.x.skills.reset();
    const B = this.best[id]; race.best = B?.t; race.bestSplits = B?.s || []; this.T ||= {}; race.T = this.T[id] ||= targets('time', buildPath(t), 1, 0); this.line.set(null); this.gps = null; this.live = id; this.x.onRun(true, t);
  }
  stop(why = 'Run stopped') { const race = this.x.race; if (!race.live) return; race.live = false; this.live = null; this.was = null; this.gpsT = 0; this.x.onRun(false); if (why) this.x.flash(why, 1.2); }
  finish() { // called instead of the results screen
    const race = this.x.race, id = this.live, t = race.t, m = medal(race.T, t), all = this.best, old = all[id], isBest = !old || t < old.t; race.live = false; this.live = null; this.was = null;
    all[id] = { t: isBest ? t : old.t, m: Math.max(m, old?.m || 0), s: isBest ? race.splits : old.s }; this.x.store.set('roam', all); const next = this.after(id); this.aim(next); this.x.onRun(false); this.x.onFinish({ id, t, m, isBest, old, next: track(next) });
  }
}
const S0 = (R) => { const p = R._s ??= R.lead ? R.track.pieces.slice(0, R.lead).reduce((a, q) => a + (q.len || Math.abs(q.angle || 0) * Math.PI / 180 * (q.radius || 0)), 0) : 0; return p; };
export { HOMES, homeOf, out, TOUR, track as roamTrack, C2, wrap, planSpeeds, useLanes };
