// The gangs of the city. Every area belongs to one; win two of its three races and it is yours. When all areas of a district are yours its boss comes out:
// first a race through the streets, then a duel on the canyon road, driven twice. Gangs that are not beaten yet try to win areas back.
import * as Land from './land.js';
const { toWorld, B } = Land;
export const GANGS = {
  heirs: { name: 'The Heirs', color: '#b48cff', boss: 'Sterling', crew: ['Ashby', 'Wren', 'Percy'], cars: ['regent', 'monarch', 'aurora', 'coaster'], bossCar: 'monarch', text: 'Old money, new engines. They grew up on these hills and think they own them.' },
  voltage: { name: 'Voltage', color: '#2ac4ff', boss: 'Juno', crew: ['Amp', 'Kilo', 'Fuse'], cars: ['aurora', 'vortex', 'comet', 'ridge'], bossCar: 'vortex', text: 'Fast hands, bright lights. The middle of the city runs on their time.' },
  runners: { name: 'Riverside Runners', color: '#5bd18a', boss: '', crew: ['Reed', 'Otter', 'Brook'], cars: ['lynx', 'wasp', 'fiamma'], text: 'A small crew that knows every bridge.' },
  breakwater: { name: 'Breakwater', color: '#e9a14a', boss: '', crew: ['Salt', 'Harker', 'Bosun'], cars: ['outlaw', 'summit', 'hammer'], text: 'A small crew from the sea front.' },
  union: { name: 'Hillfoot Union', color: '#9aa7b8', boss: '', crew: ['Dozer', 'Mags', 'Tino'], cars: ['brute', 'hammer', 'outlaw'], text: 'A small crew that holds the way into the hills.' },
};
// marks: junctions the course goes through. end: metres driven on after the finish, so there is room to stop
const R = (id, type, name, time, marks, o = {}) => ({ id, type, name, time, marks, ...o }), loop = (laps) => ({ loop: true, laps });
// poly: the outline of an area on the map, for the districts whose areas are not strips of the hills
export const DISTRICTS = [{ id: 'midtown', name: 'Midtown', gang: 'voltage', flat: true, view: { x: 0, z: 0, w: 3900, h: 3500 }, zones: [
  { id: 'exchange', name: 'Exchange', gang: 'voltage', poly: [[1620, 340], [-60, 280], [-60, 1450], [80, 1620], [1420, 1620], [1620, 1440]], races: [R('exch1', 'race', 'Opening Bell', 'night', [[14, 4], [6, 4], [6, 9], [12, 9], [12, 14], [1, 14]]), R('exch2', 'race', 'Bull Run', 'sunset', [[3, 5], [13, 5], [13, 10], [3, 10]], loop(2)), R('exch3', 'drift', 'Sliding Rates', 'night', [[2, 13], [7, 13], [7, 9], [11, 9], [11, 5], [15, 5]])] },
  { id: 'riverside', name: 'Riverside', gang: 'runners', poly: [[-60, 280], [-1620, 330], [-1620, 1420], [-1440, 1620], [80, 1620], [-60, 1450]], races: [R('river1', 'race', 'High Water', 'dawn', [[-2, 4], [-13, 4], [-13, 9], [-6, 9], [-6, 14], [-15, 14]]), R('river2', 'wreck', 'Rough Crossing', 'night', [[-5, 6], [-10, 6], [-10, 11], [-5, 11]], loop(3)), R('river3', 'traps', 'Towpath', 'day', [[-14, 14], [-14, 5], [1, 5]])] },
  { id: 'civic', name: 'Civic Centre', gang: 'voltage', poly: [[1620, 340], [330, 295], [250, 150], [250, -1620], [1440, -1620], [1620, -1430]], races: [R('civic1', 'race', 'City Limits', 'sunset', [[5, 0], [14, 0], [14, -8], [8, -8], [8, -14], [15, -14]]), R('civic2', 'knockout', 'Order in Court', 'night', [[5, -3], [11, -3], [11, -8], [5, -8]], loop(3)), R('civic3', 'race', 'Town Hall', 'day', [[15, -5], [4, -5], [4, -12], [13, -12]])] },
  { id: 'tower', name: 'Tower Row', gang: 'voltage', poly: [[330, 295], [-60, 280], [-760, 302], [-690, 130], [-690, -1620], [250, -1620], [250, 150]], races: [R('tower1', 'race', 'Express Lift', 'night', [[-6, 1], [2, 1], [2, -7], [-4, -7], [-4, -15]]), R('tower2', 'drift', 'Glass Canyon', 'sunset', [[2, -2], [-2, -2], [-2, -5], [-5, -5], [-5, -9], [0, -9], [0, -14]]), R('tower3', 'race', 'Penthouse View', 'night', [[-5, -4], [2, -4], [2, -12], [-5, -12]], loop(2))] },
  { id: 'seawall', name: 'Seawall', gang: 'breakwater', poly: [[-760, 302], [-1620, 330], [-1620, -1440], [-1450, -1620], [-690, -1620], [-690, 130]], races: [R('sea1', 'race', 'Spring Tide', 'dawn', [[-14, 2], [-14, -9], [-9, -9], [-9, -15]]), R('sea2', 'traps', 'Salt Spray', 'sunset', [[-8, 2], [-8, -6], [-15, -6], [-15, -15]]), R('sea3', 'race', 'Storm Warning', 'storm', [[-8, -1], [-14, -1], [-14, -10], [-8, -10]], loop(2))] },
], boss: { street: R('midtown-boss', 'duel', 'Juno', 'night', [[14, 12], [3, 12], [3, 3], [-8, 3], [-8, -6], [5, -6], [5, -13], [15, -13]], { end: 200 }), canyon: { id: 'midtown-canyon', type: 'canyon', name: 'Low Serpent duel', time: 'night', road: 'serpent', from: 700, to: 4400 } } }, { id: 'heights', view: { x: 4720, z: 1440, w: 5200, h: 7700 }, road: ['Serpent Ridge', 6500, 1050], name: 'The Heights', gang: 'heirs', zones: [
  { id: 'hill', gang: 'union', races: [R('hill1', 'race', 'Way Up', 'sunset', [[22, -10], [32, -10], [32, -5], [42, -5], [42, -15]]), R('hill2', 'race', 'Corner Shops', 'night', [[27, -10], [37, -10], [37, -5], [27, -5]], { loop: true, laps: 2 }), R('hill3', 'traps', 'Slip Road', 'day', [[20, -13], [20, 26]])] },
  { id: 'lake', gang: 'heirs', races: [R('lake1', 'race', 'Round the Lake', 'sunset', [[32, 0], [42, 0], [42, 5], [32, 5]], { loop: true, laps: 2 }), R('lake2', 'race', 'Boat House', 'dawn', [[47, 0], [27, 0], [27, 10], [16, 10]]), R('lake3', 'knockout', 'Last Light', 'night', [[27, 5], [32, 5], [32, 10], [27, 10]], { loop: true, laps: 3 })] },
  { id: 'orchard', gang: 'heirs', races: [R('orch1', 'race', 'Garden Walls', 'day', [[22, 11], [22, 20], [37, 20], [37, 10], [49, 10]]), R('orch2', 'drift', 'Leaf Blower', 'sunset', [[27, 15], [32, 15], [32, 20], [37, 20], [37, 25], [45, 25]]), R('orch3', 'race', 'Sunday Drive', 'night', [[32, 15], [42, 15], [42, 25], [32, 25]], { loop: true, laps: 1 })] },
  { id: 'crest', gang: 'heirs', races: [R('crest1', 'race', 'Front Gates', 'night', [[52, 30], [37, 30], [37, 40], [26, 40]]), R('crest2', 'wreck', 'Bad Manners', 'sunset', [[42, 30], [47, 30], [47, 35], [42, 35]], { loop: true, laps: 3 }), R('crest3', 'race', 'The Long Drive', 'storm', [[47, 41], [47, 35], [32, 35], [32, 30], [20, 30]])] },
], boss: { street: R('heights-boss', 'duel', 'Sterling', 'night', [[22, -10], [42, -10], [42, 15], [47, 15], [47, 39], [52, 39]], { end: 240 }), canyon: { id: 'heights-canyon', type: 'canyon', name: 'Serpent Ridge duel', time: 'night', road: 'serpent', from: 5250, to: 9350 } } }];
export const zones = DISTRICTS.flatMap((d) => d.zones.map((z) => Object.assign(z, { name: z.name || Land.ZONES.find((q) => q.id === z.id).name, district: d })));
for (const z of zones) for (const r of z.races) Object.assign(r, { zone: z, gang: z.gang, turf: true, track: r.id, chapter: 2, pay: 1500 }); for (const d of DISTRICTS) { Object.assign(d.boss.street, { district: d, boss: 1, gang: d.gang, turf: true, track: d.boss.street.id, chapter: 2, pay: 4000 }); Object.assign(d.boss.canyon, { district: d, boss: 2, gang: d.gang, turf: true, track: d.boss.canyon.id, chapter: 2, pay: 9000 }); }
export const allRaces = [...zones.flatMap((z) => z.races), ...DISTRICTS.flatMap((d) => [d.boss.street, d.boss.canyon])];

// ---------- a race becomes a track like any other ----------
const built = {}, DEG = 180 / Math.PI;
export function trackOf(e) {
  if (built[e.id]) return built[e.id]; const g = GANGS[e.gang], base = { id: e.id, name: e.zone ? e.zone.name : e.district.name, kind: 'Turf', west: true, width: e.road ? 12 : 14, laps: e.laps || 1, theme: { a: g.color, b: '#ffb43a' } }; let P;
  if (e.road) { const L = Land.canyon(e.road); P = []; for (let i = e.from; i <= e.to; i++) { const q = L[i]; P.push({ x: q.x, z: q.z, h: q.h, y: q.y + 0.07, b: q.b }); } } else P = Land.course(e.marks, { loop: e.loop, R: (e.zone?.district || e.district)?.flat ? 18 : 27 });
  const n = P.length, piece = (a, b) => ({ type: 'route', pts: P.slice(a, b + 1), y1: P[b].y }), cut = e.loop ? n - 1 : n - 1 - (e.end || (e.road ? 160 : 170));
  return (built[e.id] = { ...base, start: { pos: [P[0].x, P[0].y, P[0].z], heading: P[0].h * DEG }, pieces: [piece(0, cut)], tail: e.loop ? null : piece(cut, n - 1), desc: '' });
}
export const startOf = (e) => { const p = trackOf(e).start; return { x: p.pos[0], y: p.pos[1], z: p.pos[2], h: p.heading / DEG }; };

// the start of a race as a place in the city, named '!' and the race
const SPOTS = {}; export const turfSpot = (id) => { if (SPOTS[id]) return SPOTS[id]; const e = allRaces.find((q) => '!' + q.id === id); return e ? (SPOTS[id] = { id, e, name: `${e.name}, ${e.zone ? e.zone.name : GANGS[e.gang].boss}`, street: startOf(e) }) : null; };
export const turfSpots = () => allRaces.map((e) => turfSpot('!' + e.id));

// ---------- who holds what ----------
export class Turf {
  constructor(store) { this.store = store; this.d = Object.assign({ won: {}, boss: {}, threat: null, n: 0 }, store.get('turf', {})); }
  save() { this.store.set('turf', this.d); }
  wins(z) { return z.races.filter((r) => this.d.won[r.id]).length; }
  mine(z) { return !!this.d.boss[z.district.id] || this.wins(z) >= 2; }
  holder(z) { return this.mine(z) ? null : z.gang; }
  held(d) { return d.zones.filter((z) => this.mine(z)).length; }
  stage(d) { return this.d.boss[d.id] ? 3 : this.held(d) < d.zones.length ? 0 : this.d.street?.[d.id] ? 2 : 1; } // 0 areas missing, 1 the street race, 2 the canyon, 3 beaten
  open(e) { return !e.boss || this.stage(e.district) === 3 || this.stage(e.district) === e.boss; }
  threat() { const t = this.d.threat && allRaces.find((r) => r.id === this.d.threat); return t && this.mine(t.zone) && !this.d.boss[t.zone.district.id] ? t : null; }
  won(e, medal) { return e.type === 'canyon' ? medal > 0 : ['drift', 'traps', 'wreck'].includes(e.type) ? medal >= 2 : medal === 3; }
  static need(e) { return e.type === 'canyon' ? 'Finish the second run with points left' : ['drift', 'traps', 'wreck'].includes(e.type) ? 'Silver or better wins it' : 'First place wins it'; }
  // after a race: { title, line, big } for the results, or null
  result(e, medal) {
    const ok = this.won(e, medal), D = this.d, z = e.zone, gang = GANGS[e.gang].name; let out;
    if (e.boss === 1) { if (ok) (D.street ||= {})[e.district.id] = 1; out = ok ? { title: 'Now the canyon', line: `${GANGS[e.gang].boss} wants to settle it on the canyon road.` } : { title: `${GANGS[e.gang].boss} stays in charge`, line: 'Win the street race to get to the canyon.' }; }
    else if (e.boss === 2) { const first = ok && !D.boss[e.district.id]; if (ok) { D.boss[e.district.id] = 1; D.threat = null; } out = ok ? { title: `${e.district.name} is yours`, line: `${gang} are finished here.`, big: true, credits: first ? 15000 : 0 } : { title: `${GANGS[e.gang].boss} wins the duel`, line: 'You can ask for a new duel at any time.' }; }
    else { const had = this.mine(z), risk = this.threat() === e; if (risk) { D.threat = null; if (!ok) delete D.won[e.id]; else D.won[e.id] = 1; const lost = !this.mine(z); out = ok ? { title: `${z.name} stays yours`, line: `You held off ${gang}.`, credits: 1200 } : { title: lost ? `${gang} took ${z.name} back` : `${z.name} stays yours`, line: lost ? 'Win one more race there to get it back.' : 'You still have two wins there.' }; }
      else { if (ok) D.won[e.id] = 1; const now = this.mine(z), n = this.wins(z), all = this.held(z.district) === z.district.zones.length; out = now && !had ? { title: `${z.name} is yours`, line: all ? `All of ${z.district.name} is yours. ${GANGS[z.district.gang].boss}, who leads ${GANGS[z.district.gang].name}, wants to race you.` : `${gang} lost it to you.`, big: true, credits: 2500 } : ok ? { title: 'Race won', line: had ? '' : `${n} of 2 wins to take ${z.name}.` } : { title: 'Not won', line: Turf.need(e) + '.' }; } }
    D.n++; if (!D.threat && D.n % 4 === 0) { const l = zones.filter((q) => this.mine(q) && !D.boss[q.district.id] && q !== z), q = l[Math.floor(Math.random() * l.length)], r = q?.races.filter((x) => D.won[x.id] && x.type === 'race'); if (r?.length) { D.threat = r[Math.floor(Math.random() * r.length)].id; out.line += ` ${GANGS[q.gang].name} want ${q.name} back.`; } }
    this.save(); return out;
  }
  next() { const t = this.threat(); if (t) return t; for (const d of DISTRICTS) { const s = this.stage(d); if (s === 1) return d.boss.street; if (s === 2) return d.boss.canyon; if (s === 0) for (const z of d.zones) if (!this.mine(z)) return z.races.find((r) => !this.d.won[r.id]); } return null; }
}

// ---------- the duel on the canyon road ----------
// First run: the rival drives in front, and the closer you stay the more points you get. Second run: you drive in front and lose points while the rival is close.
export const DUEL = { near: 70, rate: 100, drain: 62, lead: 10, lost: 260 };
export function duelStep(r, x, dt) {
  const s = r.s, b = x.bots[0]; if (!b) return; s.score ??= r.opts.score || 0; const second = r.opts.run === 2, gap = b.progress() - x.progress(), d = Math.abs(gap); s.gap = gap; // above nought: the rival is in front
  const here = x.path.samples[x.idx]; if (x.car.pos.y < here.p.y - 7 || !x.car.contacts && x.car.pos.y < here.p.y - 4) { x.fail('Over the edge'); return; }
  if (b.car.pos.y < x.path.samples[b.idx].p.y - 12) b.place(b.lastGood, 0, 14);
  const ahead = second ? gap > 0 : gap < 0; s.lead = ahead ? (s.lead || 0) + dt : 0; if (ahead && d < 1e6 && s.lead > DUEL.lead) { if (second) x.fail('Overtaken'); else { s.score += 2500; r.short = true; x.finish(); } return; }
  if (r.t < 3) return; const k = Math.max(0, 1 - Math.max(0, d - 6) / DUEL.near); if (second) { s.score -= k * DUEL.drain * dt; if (s.score <= 0) { s.score = 0; x.fail('Out of points'); } } else { s.score += (ahead ? 1 : k) * DUEL.rate * dt; if (gap > DUEL.lost) x.fail('Too far behind'); }
}
export function duelStatus(r) { const s = r.s, second = r.opts.run === 2, l = s.lead || 0; return { label: second ? 'Second run: stay ahead' : 'First run: stay close', value: Math.round(s.score ?? r.opts.score ?? 0).toLocaleString('en'), sub: l > 0.5 ? (second ? `get past in ${Math.ceil(DUEL.lead - l)} s` : `hold it for ${Math.ceil(DUEL.lead - l)} s to win now`) : s.gap != null ? `${Math.round(Math.abs(s.gap))} m ${s.gap > 0 ? 'behind' : 'ahead'}` : '', bar: Math.min(1, (s.score || 0) / 6000), hot: second && (s.score || 0) < 800 }; }
// the outline of an area for the maps, with cut corners like a badge
export const middle = (z) => { if (z.poly) { const xs = z.poly.map((p) => p[0]), zs = z.poly.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; } const q = Land.ZONES.find((o) => o.id === z.id); return toWorld(28.5 * B, (q.j0 + q.j1) / 2 * B); };
export function outline(z) { if (z.poly) return z.poly; const q = Land.ZONES.find((o) => o.id === z.id), a = Land.DIST.i0 - 0.5, b = Land.DIST.i1 + 0.5, top = q.id === 'crest', low = q.id === 'hill', P = []; if (top) P.push([a + 5, q.j1 + 0.5], [b - 4, q.j1 + 0.5], [b, q.j1 - 4]); else P.push([a, q.j1], [a + 9, q.j1 + 1.2], [b - 8, q.j1 - 1.2], [b, q.j1]); if (low) P.push([b, q.j0 + 3], [b - 5, q.j0 - 0.5], [a + 3, q.j0 - 0.5], [a, q.j0 + 2.5]); else P.push([b, q.j0], [b - 8, q.j0 - 1.2], [a + 9, q.j0 + 1.2], [a, q.j0]); if (top) P.push([a, q.j1 - 6]); return P.map(([i, j]) => toWorld(i * B, j * B)); }
