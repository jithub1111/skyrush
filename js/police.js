// Pursuit units: rivals that drive to stop you instead of beating you. They close in, pull alongside, lean on the car and box it in.
import { Bot } from './bots.js';
import { CARS } from './cars.js';
import { policeKit, flashKit } from './livery.js';
export const UNITS = ['tormenta', 'outlaw', 'summit', 'sentinel']; // what the police drive
export class Police {
  constructor(scene, glowTex) { this.scene = scene; this.glowTex = glowTex; this.units = []; this.s = { bust: 0, wrecks: 0 }; }
  static cars() { return UNITS.map((id) => CARS.find((c) => c.id === id)); }
  start({ path, world, n, skill, car, idx }) {
    this.stop(); this.car = car; this.s = { bust: 0, wrecks: 0, t: 0 }; this.t = 0;
    const all = Police.cars(), pick = 1 + Math.floor(Math.random() * 3); // the fast one, then one of the others
    for (let i = 0; i < n; i++) { const b = new Bot(all[i ? [pick, 1, 2, 3][i % 4] : 0], i, path, world, this.scene, skill, { color: '#e9edf2', accent: '#0c1220' }); if (b.spec.bike) { b.custom.color = b.car.paint = b.spec.paint; b.remesh(); } b.name = 'Unit ' + (i + 1); b.hunt = car; b.goal = [3, -2, 6][i % 3]; b.levels = { min: 0.8, max: 1.75 }; b.onMesh = (m) => this.bar(b, m); this.bar(b, b.mesh); b.place(Math.max(1, idx - 24 - i * 16), i % 2 ? 3 : -3); this.units.push(b); }
    const cars = [car, ...this.units.map((b) => b.car)]; for (const b of this.units) b.setRivals(cars.filter((c) => c !== car));
  }
  stop() { this.units.forEach((b) => b.dispose()); this.units = []; }
  bar(b, mesh) { b.kit = policeKit(mesh, b.spec, this.glowTex); } // livery, light bar, strobes
  save() { return { s: { ...this.s } }; }
  load(o) { this.s = { ...o.s }; }
  hit(a, b, v) { // called for every contact between cars; a hard one can take a unit out of the chase
    const u = this.units.find((q) => q.car === a || q.car === b); if (!u) return null; const me = a === this.car || b === this.car; if (!me) return null;
    if (v > 6.5 && !u.out) { u.wreckT = (u.wreckT || 0) + v; if (u.wreckT > 19) { this.wreck(u); return 'Takedown'; } } else this.s.bust = Math.min(1, this.s.bust + 0.015); return null;
  }
  wreck(u) { u.out = 5; u.wreckT = 0; this.s.wrecks++; u.car.w.y += (Math.random() - 0.5) * 7; u.car.vel.y += 3.5; }
  flash(b, now = performance.now() / 1000) { flashKit(b.kit, now + b.goal * 0.11, !b.out, Math.max(0.55, Math.min(2.6, 0.35 + 0.035 * b.car.pos.distanceTo(this.eye || this.car.pos)))); }
  blink(eye) { this.eye = eye; for (const b of this.units) this.flash(b); this.eye = null; }
  update(dt, idx, racing) { // returns 1 when the player has been stopped
    const c = this.car, now = performance.now() / 1000; this.close = 1e9;
    for (const b of this.units) {
      b.car.pos.distanceTo(c.pos) < this.close && (this.close = b.car.pos.distanceTo(c.pos)); b.wreckT = Math.max(0, (b.wreckT || 0) - dt * 2);
      if (b.car.hit && b.car.hit.v > 13 && !b.out && racing) this.wreck(b);
      this.flash(b, now);
      if (b.out) { b.out -= dt; b.stall = true; if (b.out <= 0) { b.out = 0; b.stall = false; b.place(Math.max(2, idx - 95), 0, Math.min(45, c.speed)); } }
      else if (racing && (b.aheadT = c.speed < 9 && b.progress() > b.playerAt + 25 ? (b.aheadT || 0) + dt : 0) > 1.5) { b.aheadT = 0; b.place(Math.max(2, idx - 80 - 14 * Math.abs(b.goal)), b.goal > 0 ? 3 : -3, 15); } // drove past a driver who stopped: come back from behind
      else if (racing && (b.progress() < b.playerAt - 260 || b.car.pos.distanceTo(c.pos) > 330)) b.place(Math.max(2, idx - 110), b.goal > 0 ? 3 : -3, Math.max(20, Math.min(60, c.speed + 6)));
    }
    if (racing) { const boxed = this.close < 12 && c.speed < 9; this.s.bust = Math.max(0, Math.min(1, this.s.bust + (boxed ? dt * 0.33 : -dt * 0.14))); } return this.s.bust >= 1 ? 1 : 0;
  }
}
