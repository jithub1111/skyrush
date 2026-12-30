// Racing with friends. Everyone who has the page open shares one live channel; people with the same room code race together.
// Each player's own device drives their car and sends where it is about 20 times a second; the others draw it a moment ahead,
// so cars run side by side in spite of the delay. Everything here is what other people's pages sent: numbers are checked and names are text.
import * as THREE from 'three';
import { Car } from './physics.js'; import { lean } from './lean.js';
import { CARS, buildCarMesh, syncCarMesh, modelReady, loadCarModel } from './cars.js';
import { Bot, nameTag } from './bots.js';
import { LinkRoom } from './link.js';
import { coat, BLUE, unit } from './chase.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion, _v = new V3(), _q = new Q(), _s = new V3();
const num = (x, lo, hi, d = 0) => (typeof x === 'number' && isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d);
const hex = (s, d) => (/^#[0-9a-f]{6}$/i.test(s) ? s : d), clean = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.\-!]/gu, '').trim().slice(0, 14) || 'Driver';
export const WEB = !globalThis.claude?.use; // outside claude.ai the game connects players by itself, see link.js
export const MAX = 8, CODE = /^[a-z0-9]{4,8}$/;
export const newCode = () => Array.from({ length: 5 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');

export class Net {
  constructor(on) { this.on = on; this.room = null; this.state = 'off'; this.code = null; this.off = 0; this.syncs = []; this.seen = new Map(); this.me = {}; this.sendT = 0; }
  now() { return performance.now(); }
  time() { return this.now() + this.off; } // the shared race clock, ms (the first host's clock)
  async connect() {
    if (this.room || this.state === 'wait') return; this.state = 'wait'; this.on('state'); let r = null; try { r = await window.claude?.use?.('room'); } catch { /* no live channel here */ }
    if (!r && WEB) { r = new LinkRoom(globalThis.SKYRUSH_NET); this.link = true; addEventListener('pagehide', () => r.exit()); addEventListener('pageshow', (e) => { if (e.persisted && this.code) r.enter(this.code); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && this.code) { this.syncs = []; r.wake(); } }); }
    if (!r) { this.state = 'none'; this.on('state'); return; }
    this.room = r; r.presence(this.me).catch(() => {}); const dead = () => { this.state = 'none'; this.on('state'); };
    r.onPeers((c) => this.peersChanged(c), dead); r.onConnection((ok) => { this.state = ok ? 'on' : 'lost'; this.on('state'); }, dead); if (this.link) { this.state = 'on'; if (this.code) r.enter(this.code); this.on('state'); }
  }
  put(patch) { Object.assign(this.me, patch); for (const k in patch) if (patch[k] === null) delete this.me[k]; this.room?.presence(patch).catch(() => {}); }
  all() { return (this.room?.peers() || []).filter((p) => p.kind === 'viewer' && p.presence); }
  self() { return this.all().find((p) => p.sameTab)?.peer || ''; }
  mates() { return this.code ? this.all().filter((p) => p.sameTab || p.presence.r === this.code).sort((a, b) => this.rank(a) - this.rank(b) || (a.peer < b.peer ? -1 : 1)).slice(0, MAX) : []; }
  rank(p) { return num((p.sameTab ? this.me : p.presence).j, 0, 1e15, 1e15); }
  host() { return this.mates()[0] || null; }
  get isHost() { return !!this.host()?.sameTab; }
  data(p) { return p.sameTab ? this.me : p.presence; }
  of(peer) { return this.room?.peers().find((p) => p.peer === peer)?.presence; }
  open() { const m = new Map(); for (const p of this.all()) { const r = p.presence.r; if (!p.sameTab && CODE.test(r)) { const o = m.get(r) || { code: r, n: 0, name: '', j: 1e16 }; o.n++; const j = this.rank(p); if (j < o.j) { o.j = j; o.name = clean(p.presence.n); } m.set(r, o); } } return [...m.values()].filter((o) => o.n < MAX); }
  join(code, first) { this.leave(); this.code = code; this.off = 0; this.syncs = []; this.first = null; this.put({ r: code, j: first ? 0 : Date.now(), l: 0, f: null, s: null }); this.room?.enter?.(code); this.on('room'); }
  leave() { if (this.code) this.put({ r: null, j: null, k: null, g: null, e: null, s: null, f: null, l: null, a: null, h: null, b: null, x: null, o: null, ci: null, v: null }); if (this.code) this.room?.exit?.(); this.code = null; this.on('room'); }
  peersChanged(c) {
    const now = this.now(); for (const p of c.updated.concat(c.joined)) if (!p.sameTab) { const T = p.presence.T; if (this.seen.get(p.peer)?.T !== T) this.seen.set(p.peer, { T, at: now }); }
    for (const p of c.left) this.seen.delete(p.peer);
    if (!this.code) { this.on('peers'); return; }
    const h = this.host(); if (h && !h.sameTab && c.joined.some((p) => p.peer === h.peer)) this.syncs = []; if (h && !h.sameTab) { // set our clock by the host's: the reply with the shortest round trip is the best
      const e = h.presence.e?.[this.self()]; if (Array.isArray(e) && e[0] !== this.lastE) { this.lastE = e[0]; const rtt = now - num(e[0], 0, 1e12) - num(e[1], 0, 1e6); if (rtt >= 0 && rtt < 3000) { this.syncs.push([rtt, num(e[2], -1e12, 1e12) + rtt / 2 - now]); if (this.syncs.length > 24) this.syncs.shift(); this.off = this.syncs.reduce((a, b) => (b[0] < a[0] ? b : a))[1]; this.ping = rtt; } }
    }
    this.on('peers');
  }
  tick(state) { // called every frame; state: the numbers for our car while racing
    if (!this.code || this.state === 'none') return; const now = this.now(); if (now < this.sendT) return; this.sendT = now + (state ? 48 : 300); const p = { T: Math.round(now) }; if (state) p.s = state;
    if (this.isHost) { const e = {}; for (const [k, v] of this.seen) if (this.mates().some((m) => m.peer === k)) e[k] = [v.T, Math.round(now - v.at), Math.round(this.time())]; p.e = e; } this.put(p);
  }
}

// what one car looks like on the wire, and back
export const pack = (car, t, idx, lap, prog) => [Math.round(t), ...car.pos.toArray().map((x) => Math.round(x * 100)), ...car.q.toArray().map((x) => Math.round(x * 2000)), ...car.vel.toArray().map((x) => Math.round(x * 20)), ...car.w.toArray().map((x) => Math.round(x * 100)), Math.round((car.steer + (car.caster || 0)) * 200), (car.contacts > 1 ? 1 : 0) | (car.nitroOn || car.boost > 0 ? 2 : 0) | (car.drift > 0.4 ? 4 : 0) | (car.braking ? 8 : 0) | (car.thrown ? 16 : 0), idx, lap, Math.round(prog), car.gear, Math.round(car.rpm * 100), ...(car.bk ? [Math.round(car.bk.whl * 100), Math.round(car.bk.fwd * 100)] : [])];
export const skin = (c) => [c.color, c.accent, c.rims, c.finish, c.neon, c.neonOn ? 1 : 0, c.spoiler ? 1 : 0, c.tint == null ? null : Math.round(c.tint * 100)];
const unskin = (a, F) => { a = Array.isArray(a) ? a : []; return { color: hex(a[0], '#d7dde5'), accent: hex(a[1], '#16171a'), rims: hex(a[2], '#c9ced6'), finish: F.includes(a[3]) ? a[3] : 'metallic', neon: hex(a[4], '#00e5ff'), neonOn: !!a[5], spoiler: !!a[6], ...(Number.isFinite(a[7]) && { tint: Math.min(1, Math.max(0, a[7] / 100)) }) }; };

// another player's car. It answers to the same calls as a computer rival, so the race treats it the same way.
export class NetCar extends Bot {
  constructor(net, peer, path, world, scene, finishes, cop = false) { // cop: they drive a police car in this round
    const d = net.data(peer), spec = cop ? unit(d.pc) : CARS.find((c) => c.id === d.c) || CARS[0]; super(spec, 0, path, world, scene, 1, cop ? coat(spec) : unskin(d.u, finishes)); this.cop = cop; this.net = net; this.peer = peer.peer; this.name = clean(d.n); this.live = true; this.err = new V3(); this.acc = new V3(); this.sv = new V3(); this.sw = new V3(); this.sp = new V3(); this.sq = new Q(); this.age = 0; this.prog = 0; this.last = null; this.tag = nameTag(this.name, cop ? BLUE : this.custom.color); scene.add(this.tag);
  }
  dispose() { super.dispose(); }
  think() {} catchUp() {} setRivals() {}
  progress() { return this.prog; }
  hold(steps, DT) { if (this.last) this.step(steps * DT); else super.hold(steps, DT); }
  read() {
    const p = this.net.all().find((x) => x.peer === this.peer), d = p?.presence; if (!d || d.r !== this.net.code) { this.gone = true; this.mesh.visible = false; return; }
    if (typeof d.f === 'number' && !this.done) { this.done = true; this.finishT = d.f > 0 ? d.f / 1000 : 9999; if (d.f === -2) { this.busted = true; this.by = Array.isArray(d.x) ? String(d.x[1]) : ''; } /* caught by the police */ else if (d.f < 0) this.gone = true; }
    const s = d.s; if (!Array.isArray(s) || s.length < 21 || s[0] === this.last || !s.every((x) => typeof x === 'number' && isFinite(x))) return; const dt = this.last == null ? 0 : (s[0] - this.last) / 1000;
    _v.set(s[8] / 20, s[9] / 20, s[10] / 20); if (dt > 0.01 && dt < 0.4) this.acc.lerp(_s.subVectors(_v, this.sv).divideScalar(dt).clampLength(0, 30), 0.6); else this.acc.set(0, 0, 0);
    const c = this.car, first = this.last == null; this.last = s[0]; this.sp.set(s[1] / 100, s[2] / 100, s[3] / 100); this.sq.set(s[4], s[5], s[6], s[7]).normalize(); this.sv.copy(_v); this.sw.set(s[11] / 100, s[12] / 100, s[13] / 100).clampLength(0, 12);
    const f = s[15] | 0; c.contacts = f & 1 ? 4 : 0; this.inp.nitro = c.nitroOn = !!(f & 2); c.drift = f & 4 ? 1 : 0; this.inp.brake = f & 8 ? 1 : 0; this.inp.throttle = f & 8 ? 0 : 1; this.idx = Math.round(num(s[16], 0, this.path.samples.length - 1)); this.lap = num(s[17], 1, 99, 1); this.prog = num(s[18], -1e5, 1e6); c.gear = num(s[19], 1, 7, 1); c.rpm = num(s[20] / 100, 0, 1); c.wrecked = !!(f & 16); c.far = s.length > 22 ? [num(s[21] / 100, -0.8, 1), num(s[22] / 100, -1, 1)] : null; // how far the wheel is up and where the rider's weight is
    c.steer = num(s[14] / 200, -1, 1); c.lastSample = this.path.samples[this.idx];
    this.where(); if (first) { this.err.set(0, 0, 0); c.pos.copy(this.at); c.q.copy(this.aq); } else { this.err.subVectors(c.pos, this.at); if (this.err.lengthSq() > 200) this.err.set(0, 0, 0); }
  }
  where() { // where the car should be right now, from the last thing heard
    const a = num((this.net.time() - this.last) / 1000, 0, 0.45); (this.at ||= new V3()).copy(this.sp).addScaledVector(this.sv, a).addScaledVector(this.acc, a * a * 0.5); const w = this.sw.length(); (this.aq ||= new Q()).copy(this.sq); if (w > 0.01) this.aq.premultiply(_q.setFromAxisAngle(_s.copy(this.sw).divideScalar(w), w * Math.min(a, 0.25)));
    this.age = a;
  }
  step(dt) {
    this.read(); if (this.gone) { this.mesh.visible = this.tag.visible = false; return; } if (this.last == null) return; this.where(); const c = this.car; this.err.multiplyScalar(Math.exp(-dt * 9)); c.pos.copy(this.at).add(this.err); c.p0.copy(c.pos); c.q.slerp(this.aq, 1 - Math.exp(-dt * 16)); c.q0.copy(c.q); c.vel.copy(this.sv).addScaledVector(this.acc, this.age); c.w.copy(this.sw); c.speed = c.vel.length(); c.fw(_v); c.vf = c.vel.dot(_v); _s.crossVectors(c.up(_s), _v); c.driftA = c.contacts && c.speed > 9 ? Math.atan2(c.vel.dot(_s), Math.max(1, Math.abs(c.vf))) : 0;
    if (c.spec.bike) lean(c, dt); for (const w of c.wheels) { w.contact = c.contacts > 0; w.n.copy(c.lastSample?.U || w.n); w.spin += c.vf / w.r * dt; w.len += ((c.contacts ? w.rest * 0.55 : w.rest) - w.len) * Math.min(1, dt * 10); w.slide = c.contacts && !w.front && Math.abs(c.driftA) > 0.16 ? Math.min(1, Math.abs(c.driftA) * 2) : 0; }
    this.tag.visible = true; this.tag.position.copy(c.pos); this.tag.position.y += 2.3;
    this.mesh.visible = true; syncCarMesh(this.mesh, c);
  }
}
export { clean };
