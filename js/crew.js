// Free roam with friends. Everyone from the lobby who is in the city drives in the same streets: same places, same time of day, same traffic lights.
// Each phone has only one track standing in its city, the one it is heading for, so a friend up on another track is shown by name tag and on the
// map, and as a car again as soon as both see the same road. Whoever picks a place for everybody on the map leads the way.
import * as THREE from 'three';
import { NetCar, pack, clean } from './net.js';
import { TOUR, roamTrack } from './roam.js';
import { nearestSample } from './track.js';
const V3 = THREE.Vector3, _v = new V3(), HALT = 16, TIMED = 32, ROAD = 64, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const num = (x, d = 0) => (typeof x === 'number' && isFinite(x) ? x : d), place = (id) => (TOUR.includes(id) ? id : null);

// a friend's car in the city
export class Mate extends NetCar {
  constructor(x, peer) { super(x.net, peer, x.path, x.world, x.scene, x.finishes); this.x = x; this.c2 = this.tag.material.map.image; this.said = null; this.gone = true; this.on = null; this.label(''); }
  get data() { return this.net.of(this.peer); }
  read() { const d = this.data; if (!d || d.r !== this.net.code || !d.ci) { this.left = this.gone = true; return; } super.read(); if (!Array.isArray(d.s)) return; const f = num(d.s[15]) | 0; this.halt = !!(f & HALT); this.timed = !!(f & TIMED); this.road = !!(f & ROAD); this.on = TOUR[num(d.s[18], -1)] || null; if (!this.here) this.car.lastSample = null; }
  get here() { return this.road && this.on === this.x.path.track.id; } // on the road that also stands in our city
  step(dt) {
    this.path = this.x.path; this.gone = false; super.step(dt); if (this.gone || this.last == null) { this.gone = true; return; }
    // up on a track that is not in our city: no car hanging in the air. Asleep, looking at the map or just arrived: nobody can run into them
    const c = this.car, away = this.on !== this.x.path.track.id && (this.road || c.pos.y > 3), quiet = this.net.time() - this.last > 1600; this.away = away; this.age2 = (this.age2 || 0) + dt; c.ghost = this.halt || quiet || this.age2 < 2.5; if (away) { this.gone = true; this.mesh.visible = false; }
    this.tag.visible = !quiet; this.tag.position.copy(c.pos); this.tag.position.y += 2.3; const d = c.pos.distanceTo(this.x.car.pos); this.d = d; this.label(quiet ? '' : this.halt ? 'Paused' : d < 60 ? '' : this.x.far(d));
  }
  label(t) { // the name, and how far away
    if (this.said === t) return; this.said = t; const c = this.c2, g = c.getContext('2d'), F = '"Chakra Petch", sans-serif'; g.clearRect(0, 0, 256, 64); g.font = `700 32px ${F}`; g.textBaseline = 'middle'; let n = this.name, w1 = g.measureText(n).width; g.font = `600 25px ${F}`; const w2 = t ? g.measureText(t).width + 12 : 0, k = Math.min(1, 216 / (w1 + w2)), w = (w1 + w2) * k + 30, x = 128 - w / 2; g.fillStyle = 'rgba(6,10,20,.66)'; g.beginPath(); g.roundRect?.(x, 8, w, 46, 12); g.fill(); g.fillStyle = this.custom.color; g.fillRect(x + 10, 50, w - 20, 4); g.save(); g.translate(x + 15, 30); g.scale(k, k); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `700 32px ${F}`; g.fillText(n, 0, 0); if (t) { g.fillStyle = '#9fdcff'; g.font = `600 25px ${F}`; g.fillText(t, w1 + 12, 1); } g.restore(); this.tag.material.map.needsUpdate = true;
  }
}

export class Crew {
  // x: what the game lets this mode see and do, see main.js
  constructor(x) { this.x = x; this.on = false; this.t = 0; this.goal = null; this.alone = false; this.told = new Map(); this.runs = {}; this.mapT = 0; }
  // the others from the lobby who are in the city right now
  out() { const n = this.x.net; return n.code ? n.mates().filter((p) => !p.sameTab && p.presence.ci) : []; }
  names(l = this.out()) { const n = l.map((p) => clean(p.presence.n)); return n.length > 2 ? `${n[0]} and ${n.length - 1} others` : n.join(' and '); }
  // where the group is heading: what somebody picked for everybody last
  pick() { let b = null; for (const p of this.out()) { const c = p.presence.ci, t = num(c.t); if (place(c.g) && t > 0 && t < this.x.net.time() + 4000 && (!b || t > b.t)) b = { g: c.g, t, name: clean(p.presence.n) }; } return b; }
  dest() { const b = this.pick(); return b ? b.g : place(this.out()[0]?.presence.ci.d); }

  start(goal, by) { // called when the city opens, also after a jump to another place in it; by: the friend we stop next to
    const again = this.on; this.on = true; if (!again) { this.alone = false; this.goal = goal; this.at = this.pick()?.t || 0; this.told.clear(); this.runs = {}; this.seen = new Map(this.out().map((p) => [p.peer, p.presence.v?.n])); this.fresh = this.x.net.now(); }
    if (by) { const g = !this.alone && this.pick()?.g || place(this.x.net.of(by)?.ci?.d); if (g && g !== this.x.roam.dest) { this.goal = g; this.turn = true; } } this.tell(true); this.watch();
  }
  stop() { if (!this.on) return; this.on = false; this.t = 0; this.x.net.put({ ci: null, s: null, v: null }); }
  tell(force) { const d = this.x.roam.dest || this.goal, c = { d, g: this.at ? this.goal : null, t: Math.round(this.at || 0) }, k = JSON.stringify(c); if (force || k !== this.key) { this.key = k; this.x.net.put(force ? { ci: c, f: null } : { ci: c }); } }
  lead(id) { this.alone = false; this.goal = id; this.at = this.x.net.time(); this.tell(); } // "drive there together"

  // twice a second: who is here, who left, where to
  watch() {
    const x = this.x, l = this.out(), B = x.bots(); for (const b of B.slice()) if (!l.some((p) => p.peer === b.peer)) { b.dispose(); B.splice(B.indexOf(b), 1); this.dirty = true; if (this.told.get(b.peer)) x.news(`${b.name} has left the city`); this.told.delete(b.peer); }
    for (const p of l) if (!B.some((b) => b.peer === p.peer) && Array.isArray(p.presence.s)) { const b = new Mate(x, p); B.push(b); this.dirty = true; if (!this.told.has(p.peer)) { if (x.net.now() - this.fresh > 6000) x.news(`${b.name} is in the city with you`); this.told.set(p.peer, 1); } }
    if (this.dirty) { this.dirty = false; x.sounds(); }
    const g = this.pick(); if (g && g.t > (this.at || 0)) { this.at = g.t; if (!this.alone) { this.goal = g.g; if (x.roam.dest !== g.g) { x.news(`${g.name} leads the way: ${roamTrack(g.g).name}`); this.turn = true; } } }
    if (this.turn && !x.roam.live && !x.roam.home) { this.turn = false; if (x.roam.dest !== this.goal) x.roam.aim(this.goal); }
    for (const p of l) { const v = p.presence.v; if (!v || typeof v !== 'object' || v.n === this.seen.get(p.peer)) continue; this.seen.set(p.peer, v.n); const id = place(v.id), t = num(v.t) / 1000; if (!id || !(t > 3)) continue; const n = clean(p.presence.n); this.run(id, p.peer, n, t); const mine = this.runs[id]?.me?.t; x.news(`${n}: ${roamTrack(id).name} in ${x.fmt(t)}${mine ? `, ${Math.abs(t - mine).toFixed(2)} s ${t < mine ? 'faster than' : 'behind'} you` : ''}`); }
    this.tell();
  }
  run(id, who, n, t) { const r = (this.runs[id] ||= {}); if (!r[who] || t < r[who].t) r[who] = { n, t }; }
  done(id, t) { // our own time, for the others; returns how it compares on this drive
    this.run(id, 'me', 'You', t); this.x.net.put({ v: { id, t: Math.round(t * 1000), n: (this.count = (this.count || 0) + 1) } }); const l = Object.values(this.runs[id]).sort((a, b) => a.t - b.t); if (l.length < 2) return ''; const i = l.findIndex((r) => r.n === 'You' && r === this.runs[id].me), o = l[i ? 0 : 1]; return i ? `${o.n} is ahead with ${this.x.fmt(o.t)}` : `Fastest on this drive, ${o.n} has ${this.x.fmt(o.t)}`;
  }
  // every frame: our own car goes out, and while our picture stands still (map, pause) the others drive on in it
  frame(dt, still) { if (!this.on) return; if ((this.t -= dt) <= 0) { this.t = 0.5; this.watch(); } if (still) { for (const b of this.x.bots()) b.step(dt); if ((this.mapT -= dt) <= 0) { this.mapT = 0.5; this.x.redraw(); } } }
  state(still) {
    const { car, race, roam, path } = this.x, a = pack(car, this.x.net.time(), race.idx, 1, TOUR.indexOf(path.track.id)); if (still) { for (let i = 8; i < 14; i++) a[i] = 0; a[15] |= HALT; } if (race.live) a[15] |= TIMED; if (roam.onRoad || race.live) a[15] |= ROAD; return a;
  }
  // a place on the street behind a friend, in the lane for their direction. Friends on a track: null, that starts in front of it
  beside(b) {
    b.read(); if (b.last == null || b.road || b.at?.y > 3) return null; const P = b.at, roam = this.x.roam, S = roam.streets, f = _v.set(0, 0, 1).applyQuaternion(b.sq), i = Math.round(P.x / 100), j = Math.round(P.z / 100), dx = Math.abs(P.x - i * 100), dz = Math.abs(P.z - j * 100), ax = dz < dx ? 1 : 0, sg = (ax ? f.x : f.z) >= 0 ? 1 : -1, line = ax ? j : i, u0 = ax ? P.x : P.z, h = ax ? sg * Math.PI / 2 : sg > 0 ? 0 : Math.PI;
    for (const back of [16, 24, 34, 48, -22, -36, 64, 90]) { const u = u0 - sg * back, q = ax ? { x: u, z: line * 100, h } : { x: line * 100, z: u, h }; if (S.free(ax, line, Math.floor(u / 100)) && nearestSample(this.x.path, _v.set(q.x, 0.5, q.z)) < 0 && !this.x.bots().some((o) => o.at && dist(o.at, q) < 9)) return q; } return null;
  }
  // for the maps and the display
  list() { return this.on ? this.x.bots().filter((b) => b.last != null && !b.left).map((b) => ({ id: '~' + b.peer, b, name: b.name, color: b.custom.color, x: b.car.pos.x, z: b.car.pos.z, d: b.d ?? dist(b.car.pos, this.x.car.pos) })) : []; }
  where(b) { const d = b.car.pos.distanceTo(this.x.car.pos); return d < 25 ? 'Right next to you' : b.road && b.on ? `On ${roamTrack(b.on).name}` : `In the city, ${this.x.far(d)} from you`; }
  rival() { // on the clock together: the nearest friend who is on it too, and the gap in metres
    const { path, race } = this.x, S = path.samples; let r = null; for (const b of this.x.bots()) if (b.timed && b.here && !b.left) { const g = S[b.idx].dist - S[race.idx].dist; if (!r || Math.abs(g) < Math.abs(r.g)) r = { b, g }; } return r;
  }
}
