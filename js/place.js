// The place where the player left off. Leaving the app pauses whatever is going on; when the phone throws the page away in the meantime,
// the same spot is there again, paused, as soon as the game is opened. After the app was closed for good it starts in the garage, which offers to go on, as the menu does.
import * as THREE from 'three';
import { snap, put } from './rewind.js';
const KEY = 'skyrush.place', DAY = 864e5, r5 = (v) => (Number.isFinite(v) ? Math.round(v * 1e5) / 1e5 : v);
// vectors and rotations keep their kind on the way through JSON; meshes and functions stay behind
export const write = (o) => JSON.stringify(o, function (k, v) { const w = this[k]; if (w?.isVector3) return { $v: w.toArray().map(r5) }; if (w?.isQuaternion) return { $q: w.toArray().map(r5) }; if (w?.isObject3D || w?.isMaterial || w?.isTexture) return undefined; if (w === Infinity) return { $n: 1 }; if (w === -Infinity) return { $n: -1 }; return typeof v === 'number' ? r5(v) : v; });
export const read = (s) => JSON.parse(s, (k, v) => (v?.$v ? new THREE.Vector3(...v.$v) : v?.$q ? new THREE.Quaternion(...v.$q) : v?.$n ? v.$n * Infinity : v));
const RACE = ['idx', 'count', 'hits', 'wrong', 'place', 'recT', 'rewinds', 'lift', 'away'];
const session = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { } } };
const local = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };

export class Place {
  // x: what the game lets this see and do, see main.js
  constructor(x) {
    this.x = x; const away = () => { x.halt(); this.save(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else this.clear(); }); addEventListener('pagehide', away); // while the game is in view there is nothing to keep
  }
  now() { // what there is to go back to, or null on the menus
    const { mode, race } = this.x, at = Date.now(), base = { at, career: this.x.inCareer, car: this.x.carId, sky: this.x.sky, cam: this.x.cam }; if (['race', 'paused', 'photo'].includes(mode) && race && !race.done && !race.mp && !race.test) {
      const own = Object.fromEntries(RACE.map((k) => [k, race[k]])), arr = { rec: race.rec, splits: race.splits, lapTimes: race.lapTimes }, W = this.x.W;
      if (race.roam) { const R = this.x.roam; return { ...base, k: 'roam', on: this.x.path.track.id, dest: R.dest, home: R.home, live: !!race.live, crew: !!race.crew, snap: snap({ car: W.car, bots: [], race, extra: () => W.extra() }), own, arr, good: R.good, cp: R.cp }; }
      const { ev, mp, ...opts } = race.opts; void mp; return { ...base, k: 'race', track: this.x.preset(race.track.id) ? race.track.id : race.track, laps: race.laps, opts, ev: ev?.id || null, intro: race.intro > 0, snap: snap(W), own, arr, only: this.x.skills.only, chase: this.x.chase.save?.() || null };
    }
    if (mode === 'garage' && !this.x.leaving) { const w = this.x.walk, act = w.on && w.act?.constructor.name, L = this.x.house.byLift?.(0.5, 1.7), at0 = act === 'Ride' ? { x: L.x, z: L.z } : act === 'Enter' ? { x: 3.4, z: 6.4 } : { x: w.x, z: w.z }; return { ...base, k: 'house', walk: w.on, lv: this.x.house.level, ...at0, yaw: w.yaw, lookY: w.lookY, lookP: w.lookP, seat: w.on && w.seat && !w.act?.frame ? w.seat : null, glass: w.on ? w.drink?.held ? w.drink.full : 0 : 0, keep: !!this.x.house.keep }; }
    return null;
  }
  save() { let s = null; try { const v = this.now(); if (v?.snap) for (const c of [v.snap.me, ...v.snap.bots.map((b) => b.c)]) c.s = null; s = v && write(v); } catch (e) { console.warn('place', e.message); } session.set(KEY, s); local.set(KEY, s); }
  clear() { session.set(KEY, null); local.set(KEY, null); }
  // the page went away while the app was still open: go straight back. The note is used up first, so a spot that fails to load is tried once only
  async back() { const s = session.get(KEY); session.set(KEY, null); return s ? this.go(s) : false; }
  // for the menu: what the player was doing when the app was closed
  get left() { try { const v = JSON.parse(local.get(KEY)); return v && v.k !== 'house' && Date.now() - v.at < 3 * DAY ? { roam: v.k === 'roam', name: v.k === 'roam' ? 'Free roam' : this.x.preset(v.track)?.name || v.track?.name || 'Your race' } : null; } catch { return null; } }
  resume() { return this.go(local.get(KEY)); }
  async go(s) {
    let v; try { v = read(s); } catch { return false; } if (!v || Date.now() - v.at > 3 * DAY) return false;
    try { if (v.k === 'house') await this.home(v); else if (this.x.free(v)) this[v.k](v); else return false; return true; } catch (e) { console.warn('place', e.stack); this.clear(); this.x.menu(); return false; }
  }
  fill(v) { const { race } = this.x; for (const k of ['rec', 'splits', 'lapTimes']) race[k] = v.arr[k]; put({ car: this.x.W.car, get bots() { return v.k === 'roam' ? [] : v.bots; }, race, restore: (e) => this.x.W.restore(e) }, v.snap); const S = this.x.path.samples; if (v.k === 'race') { this.x.W.car.lastSample = S[v.own.idx] || null; for (const b of v.bots) b.car.lastSample = S[b.idx] || null; } for (const k of RACE) if (v.own[k] !== undefined && v.own[k] !== null) race[k] = v.own[k]; }
  race(v) {
    const { x } = this, track = typeof v.track === 'string' ? x.preset(v.track) : v.track; if (!track) throw new Error('no such track'); x.take(v); x.startRace(track, { ...v.opts, laps: v.laps, ...(v.ev ? { ev: x.event(v.ev) } : {}) });
    if (!v.intro) { v.bots = x.W.bots; if (v.bots.length !== v.snap.bots.length) v.bots = []; this.fill(v); x.race.intro = 0; if (x.race.count <= 0) for (const b of v.bots) b.wait = 0; if (v.chase) x.chase.load?.(v.chase); }
    x.settle();
  }
  roam(v) {
    const { x } = this, R = x.roam; x.take(v); x.startRoam(v.on, v.on); if (v.crew) x.crew(); if (v.live) R.begin(); this.fill(v); x.race.live = !!v.live; R.was = null; R.gps = null; R.gpsT = 0; R.good = v.good || null; R.cp = v.cp || null; if (v.home) R.aim(null, v.home); else if (v.dest !== v.on) R.aim(v.dest); x.settle();
  }
  async home(v) {
    const { x } = this; x.garage(); await Promise.race([x.houseReady(), new Promise((r) => setTimeout(r, 15000))]); if (!x.house.ready) return; if (v.walk) await x.stand(v); x.halt();
  }
}
