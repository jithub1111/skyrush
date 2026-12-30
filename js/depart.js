// The chosen car leaves home: lights on, the glass door goes up, down the drive, through the gate and away along the street.
import * as THREE from 'three'; import { lean } from './lean.js';
const ramp = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, Y = new THREE.Vector3(0, 1, 0), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const GO = 1.7, ACC = 2.7, TOP = 8.2, Z1 = 26.2, RAD = 6.4; // when it moves off, how briskly, where it turns into the street
// Work that has to be done before the player can take over, in small steps while the film runs. A step may say 'wait' (nothing to do in this picture) or 'go':
// then everything is ready, and go() does what is left
export class Trip {
  constructor(job) { this.job = job; this.ready = false; }
  step(ms) { const t0 = performance.now(); while (!this.ready && performance.now() - t0 < ms) { const r = this.job.next(); if (r.value === 'go' || r.done) this.ready = true; else if (r.value === 'wait') return; } }
  go() { while (!this.job.next().done); }
}
export class Depart {
  constructor(o) { Object.assign(this, o); this.on = false; this.seen = false; this.trip = null; this.loud = 1; }
  // trip: the way straight into the city, see Trip; stands: the city needs little time, so the short film will do
  start(car, mesh, then, trip = null, stands = true) { const seen = this.seen && stands; Object.assign(this, { trip, due: false, dark: 0, late: false, beat: 17, loud: 1 }); Object.assign(this, { car, mesh, then, on: true, s: 0, v: 0, ended: false, t: seen ? 3.75 : 0, y0: car.pos.y, half: car.spec?.look?.l / 2 || 2.3 }); if (seen) { this.s = 6.2; this.v = 5.6; this.house.nodes.door.position.y = 3; this.house.nodes.gate.position.x = 5; } this.seen = true; this.house.door = this.house.gate = 1; this.house.dressCar(mesh); this.shot = 0; }
  end() { // a tap, or the end of the film
    if (!this.on || this.ended) return; if (this.trip) { if (this.trip.ready && !this.dark) this.due = true; else if (!this.dark) { this.dark = 0.001; this.fade(1); } return; } this.ended = true; this.fade(1); setTimeout(() => { this.on = false; this.house.door = this.house.gate = 0; this.house.nodes.door.position.y = this.house.nodes.gate.position.x = 0; this.house.beam(0); this.camera.near = 0.3; this.then(); setTimeout(() => this.fade(0), 120); }, 330);
  }
  drop() { this.on = this.due = false; this.trip = null; this.fade(0); }
  home() { const H = this.house; this.on = this.due = false; this.trip = null; H.door = H.gate = 0; H.nodes.door.position.y = H.nodes.gate.position.x = 0; H.beam(0); this.camera.near = 0.3; }
  // after the picture is drawn: the last one of the film stays for a moment and dissolves into the street, where the car rolls on just as fast
  after() {
    if (!this.on || !this.due) return; const { trip } = this, still = this.dark ? null : this.keep(); try { trip.go(); this.out(); } catch (e) { console.warn('the way out', e); this.home(); still?.remove(); this.then(); return; }
    this.home(); if (this.dark) { setTimeout(() => this.fade(0), 120); return; }
    let n = 0; const wait = () => { if (++n < 4) { requestAnimationFrame(wait); return; } still.style.opacity = 0; setTimeout(() => still.remove(), 480); }; requestAnimationFrame(wait);
  }
  keep() { const c = this.canvas, k = Math.min(1, 1280 / Math.max(c.width, c.height)), o = document.createElement('canvas'); o.width = c.width * k; o.height = c.height * k; o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); o.className = 'still'; c.after(o); return o; }
  frame(dt) {
    this.beat += (dt * 1000 - this.beat) * 0.1; // how long a picture takes: on a slow phone more is done in each, or it would never end
    const c = this.car, P = this.house.pos, was = this.v; this.t += dt; const t = this.t, move = t > GO;
    if (move) this.v = this.late ? Math.max(3.4, this.v - 1.6 * dt) : Math.min(TOP, this.v + ACC * dt * (this.v < 1 ? 0.6 : 1)); this.s += this.v * dt; const arc = RAD * Math.PI / 2, k = Math.max(0, Math.min(1, (this.s - Z1) / arc)), a = k * Math.PI / 2, over = Math.min(34, Math.max(0, this.s - Z1 - arc));
    const x = -RAD * (1 - Math.cos(a)) - over, z = Math.min(this.s, Z1) + RAD * Math.sin(a), yaw = -a; const acc = (this.v - was) / Math.max(dt, 1e-3);
    this.dip = (this.dip || 0) + (acc * 0.006 - (this.dip || 0)) * Math.min(1, dt * 5); c.pos.set(P.x + x, this.y0 - 0.07 * ramp(10.6, 11.6, z), P.z + z); c.q.setFromAxisAngle(Y, yaw).multiply(_q.setFromAxisAngle(_x, -this.dip)); c.vel.set(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(this.v); c.speed = this.v; c.steer += ((k > 0 && k < 1 ? -0.42 : 0) - c.steer) * Math.min(1, dt * 6); c.contacts = 4; c.hit = null; c.justLanded = 0; if (c.spec?.bike) { c.w.set(0, k > 0 && k < 1 ? -this.v / RAD : 0, 0); c.vf = this.v; lean(c, dt); }
    for (const w of c.wheels) w.spin += this.v / (w.r || 0.34) * dt; const g = this.v / 9, start = ramp(0.25, 0.45, t); c.rpm = start * (0.2 + 0.32 * Math.exp(-Math.max(0, t - 0.4) * 3.4) + (move ? 0.42 * (g % 0.62) + 0.12 : 0)); this.th = move ? 0.55 : t > 0.3 && t < 0.6 ? 0.5 : 0.05;
    _a.set(Math.sin(yaw), 0, Math.cos(yaw)); this.house.beam(start * 9, x + _a.x * this.half, 0.62, z + _a.z * this.half, _a.x, -0.09, _a.z, yaw);
    const n = t < 3.75 ? 0 : z < 25.4 ? 1 : 2, C = this.camera; let fov = 46; C.near = 0.12; C.up.set(0, 1, 0); const tall = innerHeight > innerWidth;
    if (n === 0) { const u = t / 3.75; C.position.set(-2.5 + u * 0.5, 0.72 + 0.2 * u, -6.3 + u * 1.4); _b.set(0.1, 0.72, Math.max(1.5, z + 1)); fov = 44; } // from behind: the door goes up and the drive opens
    else if (n === 1) { C.position.set(2.9, 0.62, 21.4); _b.set(x * 0.8, 0.62, z); fov = 40 + 14 * ramp(12, 21, z); } // low beside the drive as it comes past
    else { C.position.set(6.6, 1.25, 37.2); _b.set(x * 0.72 - 0.3, 0.95, z - 0.5); fov = 50; } // from the street, with the house behind it
    if (n !== this.shot) { this.shot = n; this.cut?.(n); } C.position.add(P); C.lookAt(_b.add(P)); C.fov = tall ? Math.min(86, fov * 1.55) : fov; if (C.view?.enabled) C.clearViewOffset(); C.updateProjectionMatrix();
    if (!this.trip) { if (over > 7) this.end(); return; }
    // not ready yet: the car rolls on slowly down the street, and at its end the picture goes dark
    this.late = over > 7 && !this.trip.ready; if (over > 30) this.end(); this.loud += ((this.dark ? 0.12 : 1) - this.loud) * Math.min(1, dt * 4); try { this.trip.step(Math.max(this.dark ? 14 : 7, Math.min(18, this.beat * 0.35))); } catch (e) { console.warn('the way out', e); this.home(); this.then(); return; }
    if (this.dark) this.dark += dt; if (this.trip.ready && (this.dark ? this.dark > 0.34 : over > 7)) this.due = true;
  }
}
const _q = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0);
