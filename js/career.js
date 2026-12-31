// The career: events and their medals, credits, driver level, and the parts fitted to each car.
import { planSpeeds, racingLine } from './raceline.js';

export const TYPES = {
  race: { name: 'Race', icon: 'M4 21V3h16l-4 5 4 5H6v8z', desc: 'First over the line wins. Hit a rival hard enough and they are out for a while.' },
  duel: { name: 'Duel', icon: 'M5 3l14 14M19 3L5 17M3 19l4-4M21 19l-4-4', desc: 'One on one against the best driver in the city.' },
  time: { name: 'Time trial', icon: 'M12 8v5l3 2M9 2h6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16', desc: 'Just you and the clock.' },
  knockout: { name: 'Knockout', icon: 'M5 12h14M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14', desc: 'Whoever is last when the timer runs out is eliminated.' },
  drift: { name: 'Drift', icon: 'M3 18c5 0 5-12 10-12 4 0 4 6 8 6M4 21h5', desc: 'Link slides into long chains. Steer against a slide to hold it, into the bend to tighten it.' },
  traps: { name: 'Speed traps', icon: 'M4 18a8 8 0 1 1 16 0M12 18l4-6', desc: 'Your speed through every trap is added up.' },
  traffic: { name: 'Rush hour', icon: 'M4 16v-4l2-5h12l2 5v4zM7 19v-3M17 19v-3', desc: 'A race through everyday traffic. Near misses fill your boost.' },
  getaway: { name: 'Getaway', icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', desc: 'Reach the finish before the police box you in.' },
  patrol: { name: 'Police patrol', icon: 'M4 16v-4l2-4h12l2 4v4zM7 19v-3M17 19v-3M9 5h2M13 5h2', desc: 'You drive the police car. Ram the runners, box them in and block the road before they reach the finish.' },
  chase: { name: 'Pursuit', hide: true, icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', desc: 'Reach the finish before the police catch you.' },
  wreck: { name: 'Takedown', icon: 'M12 2l2.4 6.2L21 6l-3.2 5.6L22 16l-6.4.3L14 22l-3.4-5.2L4.6 20l.9-6.6L2 9l6.4-.4z', desc: 'Ram rivals, shove them into walls, and take out as many as you can.' },
  canyon: { name: 'Canyon duel', hide: true, icon: 'M3 20l6-14 4 8 3-5 5 11z', desc: 'Two runs down the canyon. First stay close behind to earn points, then lead and keep them. Going over the edge loses.' },
  skill: { name: 'Skill run', icon: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17l-5.6 3.2 1.2-6.3L3 9.6l6.3-.8z', desc: 'Chain every trick you know for points.' },
};
const E = (type, track, name, time, o = {}) => ({ type, track, name, time, ...o });
export const CHAPTERS = [
  { name: 'First Lights', need: 0, blurb: 'Nobody here knows your name yet.', events: [E('race', 'loops', 'Open Night', 'night'), E('time', 'harbor', 'Learn the Harbour', 'day', { laps: 1 }), E('race', 'ring', 'Overpass Sprint', 'sunset', { laps: 1 }), E('drift', 'descent', 'Sideways', 'night'), E('traps', 'speedway', 'Clocked', 'day', { laps: 1 })] },
  { name: 'Rush Hour', need: 7, blurb: 'The streets do not close for anyone.', events: [E('traffic', 'highway', 'Commuter Run', 'sunset'), E('race', 'grandprix', 'Street Circuit', 'day', { laps: 1 }), E('knockout', 'crossover', 'Figure of Fate', 'storm', { laps: 3 }), E('skill', 'skyline', 'Show Off', 'sunset'), E('time', 'tubes', 'Glass Tunnel', 'night'), E('wreck', 'harbor', 'Rough Trade', 'sunset', { laps: 2 })] },
  { name: 'Heat', need: 17, blurb: 'Someone called the police.', events: [E('getaway', 'highway', 'Blue Lights', 'night'), E('duel', 'ring', 'Dre', 'night', { laps: 1 }), E('traffic', 'harbor', 'Harbour Weave', 'dawn', { laps: 2 }), E('race', 'rooftops', 'Rooftop Relay', 'dawn'), E('drift', 'crossover', 'Bowl Riders', 'sunset', { laps: 1 }), E('traps', 'grandprix', 'Speed Cameras', 'night', { laps: 1 }), E('patrol', 'highway', 'Night Shift', 'night')] },
  { name: 'High Rise', need: 29, blurb: 'Now it leaves the ground.', events: [E('race', 'skyline', 'Skyline Ascent', 'night'), E('knockout', 'speedway', 'Last on the Banking', 'night', { laps: 3 }), E('skill', 'gravity', 'Coaster', 'dawn'), E('getaway', 'ring', 'Ring of Blue', 'sunset', { laps: 2 }), E('time', 'insane', 'Sky Madness', 'sunset'), E('duel', 'tubes', 'Ash', 'night'), E('race', 'airtime', 'Sixteen Leaps', 'sunset'), E('wreck', 'crossover', 'Demolition', 'night', { laps: 3 })] },
  { name: 'Wanted', need: 43, blurb: 'Every unit in the city has your plate.', events: [E('getaway', 'grandprix', 'Lockdown', 'storm', { laps: 2 }), E('traffic', 'highway', 'Wrong Way', 'night', { oncoming: true }), E('race', 'gravity', 'Gravity Park', 'sunset'), E('knockout', 'harbor', 'Harbour Cull', 'night', { laps: 3 }), E('drift', 'grandprix', 'Hairpin Money', 'night', { laps: 1 }), E('traps', 'wall', 'Terminal Velocity', 'day'), E('skill', 'airtime', 'Ringmaster', 'night'), E('wreck', 'grandprix', 'No Survivors', 'storm', { laps: 2 }), E('race', 'stratos', 'Edge of Space', 'sunset'), E('patrol', 'grandprix', 'Clean Streets', 'storm', { laps: 2 })] },
  { name: 'Skyrush', need: 58, blurb: 'One name left on the board.', events: [E('duel', 'highway', 'Max', 'storm', { traffic: true }), E('race', 'insane', 'Madness', 'night'), E('getaway', 'skyline', 'Rooftop Escape', 'night'), E('race', 'wall', 'The Climb', 'sunset'), E('race', 'grandprix', 'The Final', 'storm', { laps: 3 }), E('skill', 'stratos', 'Zero Gravity', 'night')] },
  { name: 'Canyon Run', need: 10, blurb: 'No walls, no lamps. The road, the rock and the drop.', events: [E('race', 'redstone', 'Red Dust', 'sunset'), E('drift', 'raven', 'Staircase', 'night'), E('time', 'gannet', 'Above the Bay', 'dawn'), E('duel', 'rattle', 'Kim', 'night'), E('traps', 'redstone', 'Desert Radar', 'day'), E('race', 'raven', 'Down the Stairs', 'night'), E('drift', 'rattle', 'Snake Charmer', 'sunset'), E('race', 'gannet', 'Cliff Hangers', 'storm'), E('time', 'rattle', 'Free Fall', 'sunset')] },
  { name: 'Back Streets', need: 0, blurb: 'Old cars, small money. Everybody starts here.', events: [E('race', 'harbor', 'First Money', 'day', { laps: 1 }), E('race', 'highway', 'Out of Town', 'sunset'), E('race', 'ring', 'Rust Bucket Cup', 'dawn', { laps: 1 }), E('time', 'harbor', 'Every Horse Counts', 'day', { laps: 1 }), E('race', 'speedway', 'Flat Out in Fourth', 'day', { laps: 1 }), E('race', 'grandprix', 'Second Hand Prix', 'night', { laps: 1 })] },
  { name: 'New Ground', need: 14, blurb: 'Five new roads, and nobody holds a record on them yet.', events: [E('race', 'cloverleaf', 'Four Leaves', 'day'), E('drift', 'helix', 'Corkscrew', 'night'), E('time', 'bobsled', 'Ice Cold', 'dawn'), E('race', 'centrifuge', 'Off the Wall', 'sunset'), E('traffic', 'cloverleaf', 'Interchange', 'storm', { laps: 1 }), E('race', 'limits', 'The Long Way Round', 'sunset'), E('race', 'helix', 'Going Down', 'dawn'), E('getaway', 'limits', 'Ring Road', 'night'), E('race', 'bobsled', 'Glass Rocket', 'night')] },
];
const TIERS = [1, 1, 2, 2, 3, 3, 2, 0, 2]; // the class of car that races in each chapter, see market.js
export const ORDER = [7, 0, 1, 2, 6, 8, 3, 4, 5]; // in the order they are shown
CHAPTERS.forEach((c, i) => c.events.forEach((e, j) => { e.id = `c${i + 1}e${j + 1}`; e.chapter = i; e.tier = TIERS[i]; e.pay = i === 7 ? 1100 : 900 + (i === 8 ? 3 : i) * 450 + (e.type === 'race' || e.type === 'duel' ? 200 : 0); }));
export const allEvents = ORDER.flatMap((i) => CHAPTERS[i].events), STREET = CHAPTERS[7].events;

// ---------- one new event a day, the same for everybody, worth extra once ----------
const DAY = [['race', 'grandprix rooftops skyline loops gravity airtime ring stratos cloverleaf centrifuge helix bobsled limits'], ['wreck', 'harbor grandprix crossover'], ['traffic', 'highway harbor ring cloverleaf'], ['drift', 'descent crossover grandprix helix'], ['skill', 'airtime skyline gravity stratos'], ['traps', 'speedway grandprix wall'], ['getaway', 'highway ring grandprix limits'], ['knockout', 'crossover speedway harbor'], ['time', 'tubes insane descent rooftops bobsled']];
export const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); // days are counted on the player's own clock
export function daily(day = today()) {
  const r = (k) => { const x = Math.sin(day * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, [type, l] = DAY[(day * 4) % DAY.length], T = l.split(' '), two = /harbor|crossover|speedway|ring|cloverleaf/;
  const track = T[Math.floor(r(1) * T.length)]; return { id: `day${day}`, daily: day, type, track, name: 'Daily challenge', time: ['night', 'sunset', 'day', 'storm', 'dawn'][Math.floor(r(2) * 5)], laps: two.test(track) ? 2 : 1, chapter: 0, pay: 2200 };
}

// ---------- what a good drive looks like on a track: a quick estimate of the lap from the racing line ----------
const REF = { mass: 1300, power: 460, maxForce: 17000, grip: 1.4, downforce: 1.2, drag: 0.42 };
const BEST = { harbor: 134 / 3, ring: 91 / 2, skyline: 65, loops: 45, tubes: 39, insane: 84, wall: 135, grandprix: 58, speedway: 82 / 3, crossover: 119 / 3, descent: 77, highway: 67, rooftops: 49, gravity: 68, airtime: 108, stratos: 101, cloverleaf: 73, centrifuge: 79.5, bobsled: 57.5, helix: 94, limits: 150 }; // laps driven by the rivals at full effort
export function pace(path) {
  if (path.pace) return path.pace; const S = path.samples, n = S.length, L = racingLine(path).map((x) => x * 0.8), P = planSpeeds(path, REF, 0.9, L), v = new Float32Array(n).fill(20); let t = 0;
  for (let pass = 0; pass < (path.closed ? 2 : 1); pass++) { if (!pass) v[0] = 1; else v[0] = Math.max(1, v[n - 1]); let boost = 0; t = 0; for (let i = 1; i < n; i++) { const ds = Math.max(0.2, S[i].dist - S[i - 1].dist || 1), u = v[i - 1]; if (S[i].boost) boost = 1.6; const dt = ds / Math.max(3, u); boost -= dt; let a = Math.min(REF.maxForce, REF.power * 1000 / Math.max(6, u)) / REF.mass - REF.drag * u * u / REF.mass - 9.81 * S[i].T.y + (boost > 0 ? 13 : 0) + 2.2; v[i] = Math.min(P.max[i], Math.sqrt(Math.max(36, u * u + 2 * a * ds))); }
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 9 * 1)); for (let i = 1; i < (path.closed ? n : path.finish); i++) t += (S[i].dist - S[i - 1].dist || 1) / Math.max(4, (v[i] + v[i - 1]) / 2); }
  const lap = BEST[path.track.id] || t * 1.15, k = Math.min(1, t / lap) ** 0.6; return (path.pace = { v: v.map((x) => x * k), lap });
}
// the fastest spots, well apart, for speed traps
export function trapSpots(path, count = 5) {
  const p = pace(path), S = path.samples, n = path.closed ? S.length : path.finish, out = [], gap = S[n - 1].dist / (count + 1.5); // never on the run-off after the finish
  const ord = [...p.v.keys()].filter((i) => i > 150 && i < n - 25 && !S[i].pipe && S[i].U.y > 0.8 && !S[i].brk).sort((a, b) => p.v[b] - p.v[a]);
  for (const i of ord) { if (out.every((j) => Math.abs(S[i].dist - S[j].dist) > gap)) out.push(i); if (out.length === count) break; } return out.sort((a, b) => a - b);
}
// medal targets: three numbers, bronze to gold, and whether lower is better
export function targets(type, path, laps, bots, slow = 1) { // slow: how much longer the cars of this race take, see market.js
  const par = (pace(path).lap * laps + 1) * slow, r5 = (x) => Math.round(x / 50) * 50;
  if (type === 'race' || type === 'traffic' || type === 'duel' || type === 'knockout') return { kind: 'place', at: type === 'duel' ? [2, 1, 1] : [3, 2, 1], label: ['3rd', '2nd', '1st'] };
  if (type === 'canyon') return { kind: 'score', at: [1, 1500, 3000] };
  if (type === 'time') return { kind: 'time', at: [par * 1.4, par * 1.2, par * 1.06] };
  if (type === 'patrol') { const n = Math.max(1, bots | 0); return { kind: 'count', at: [1, Math.max(1, Math.ceil(n * 0.6)), n] }; }
  if (type === 'getaway' || type === 'chase') return { kind: 'time', at: [1e9, par * 1.35, par * 1.14] };
  if (type === 'traps') { const v = trapSpots(path).reduce((s, i) => s + pace(path).v[i] * 3.6 / slow, 0); return { kind: 'speed', at: [v * 0.82, v * 0.92, v * 1.01].map(Math.round) }; }
  if (type === 'wreck') { const g = Math.max(4, Math.round(par / 17)); return { kind: 'count', at: [Math.max(1, Math.round(g * 0.35)), Math.max(2, Math.round(g * 0.65)), g] }; }
  const pts = par / slow ** 2; if (type === 'drift') return { kind: 'score', at: [r5(pts * 18), r5(pts * 45), r5(pts * 85)] };
  return { kind: 'score', at: [r5(pts * 18), r5(pts * 38), r5(pts * 65)] };
}
export function medal(T, value) { let m = 0; T.at.forEach((x, i) => { if (T.kind === 'place' || T.kind === 'time' ? value <= x + 1e-6 : value >= x) m = i + 1; }); return m; }

// ---------- parts ----------
export const PARTS = {
  // cost: its share of the price table below. steps: what each stage puts in. A small engine has more to give: a plain everyday car gains up to three times as much
  engine: { name: 'Engine', desc: 'More power', cost: 1, steps: ['Air filter, new map: more power', 'Camshafts and injectors: more power', 'Big turbo, forged pistons: full power'], apply: (s, k) => { const room = Math.max(0, Math.min(1, (390 - s.power) / 170)); s.power *= 1 + (0.065 + 0.13 * room) * k; s.maxForce *= 1 + (0.03 + 0.06 * room) * k; } },
  exhaust: { name: 'Exhaust', desc: 'Louder, with flames', cost: 0.5, steps: ['Steel tips, a deeper sound', 'Titanium, pops and flames', 'Cannons, loud with big flames'], apply: (s, k) => { s.power *= 1 + 0.015 * k; s.loud = k; } },
  tyres: { name: 'Tyres', desc: 'More grip', cost: 0.6, steps: ['Sport tyres: more grip', 'Soft tyres: more grip', 'Slicks: most grip'], apply: (s, k) => { s.grip += 0.035 * k; } },
  brakes: { name: 'Brakes', desc: 'Stops later and harder', cost: 0.45, steps: ['Sport pads', 'Slotted discs', 'Ceramic discs'], apply: (s, k) => { s.brake += 0.11 * k; } },
  weight: { name: 'Weight', desc: 'Quicker everywhere', cost: 0.8, steps: ['Out with the back seats', 'Thin glass, light seats', 'Carbon panels'], apply: (s, k) => { s.mass = Math.round(s.mass * (1 - 0.033 * k)); } },
  aero: { name: 'Aero', desc: 'Pressed down at speed', cost: 0.7, steps: ['Flat floor', 'Shaped underbody', 'Full racing floor'], apply: (s, k) => { s.downforce *= 1 + 0.14 * k; s.drag *= 1 - 0.035 * k; } },
  boost: { name: 'Nitrous', desc: 'Lasts longer, refills faster', cost: 0.75, steps: ['Bigger bottle: longer boost', 'Two bottles, fast refill', 'Race system: longest boost'], apply: (s, k) => { s.nitroK = 1 + 0.22 * k; } },
};
export const COST = [900, 2400, 5200];
export function fitted(spec, up = {}) { const s = { ...spec }; for (const k in PARTS) if (up[k]) PARTS[k].apply(s, up[k]); return s; }
export function rating(s) { const x = 260 * Math.min(1.5, s.power / s.mass / 0.38) + 330 * (s.grip - 0.9) / 0.6 + 70 * s.downforce / 2.2 + 60 * (s.brake - 1) / 0.6 + 60 * ((s.nitroK || 1) - 0.6) / 1.06 + 90 * (1 - s.drag / 0.6); const n = Math.max(100, Math.min(999, Math.round(x))); return { n, c: n >= 800 ? 'S' : n >= 700 ? 'A' : n >= 600 ? 'B' : n >= 500 ? 'C' : 'D' }; }

export class Career {
  constructor(store) { this.store = store; this.d = Object.assign({ stars: {}, credits: 1500, xp: 0, up: {}, races: 0, wins: 0 }, store.get('career', {})); this.d.own ||= ['hopper']; this.d.ride ||= 'hopper'; }
  get on() { return !!this.d.on; } // the player is in the career: only the cars owned there, with the looks and parts bought for them
  set on(v) { this.d.on = v; }
  owns(id) { return this.d.own.includes(id); }
  gain(id) { if (!this.owns(id)) this.d.own.push(id); this.save(); }
  save() { this.store.set('career', this.d); }
  get stars() { return Object.entries(this.d.stars).reduce((a, [k, b]) => a + (k[0] === 'c' && k[2] === 'e' ? b : 0), 0); } // the races against the gangs count on their own map
  get level() { return 1 + Math.floor((Math.sqrt(1 + this.d.xp / 250) - 1) * 2); }
  levelAt(l) { return (((l - 1) / 2 + 1) ** 2 - 1) * 250; } // xp needed to reach a level
  get progress() { const a = this.levelAt(this.level), b = this.levelAt(this.level + 1); return (this.d.xp - a) / (b - a); }
  open(i) { return this.stars >= CHAPTERS[i].need; }
  next() { return allEvents.find((e) => this.open(e.chapter) && !this.d.stars[e.id]) || allEvents.find((e) => this.open(e.chapter) && this.d.stars[e.id] < 3); }
  ups(id) { return this.d.up[id] || {}; }
  has = () => false; // which houses are owned: each of them pays off in its own way
  cost(k) { return Math.round(COST[k] * (this.has('ashford') ? 0.85 : 1) / 5) * 5; }
  spend(n) { if (this.d.credits < n) return false; this.d.credits -= n; this.save(); return true; }
  buy(id, part, price) { const u = (this.d.up[id] ||= {}), k = u[part] || 0, c = price ?? this.cost(k); if (k >= 3 || this.d.credits < c) return false; this.d.credits -= c; u[part] = k + 1; this.save(); return true; }
  // the running score against every named rival: { w: times you beat them, l: times they beat you, d: takedowns }
  versus(name) { return ((this.d.vs ||= {})[name] ||= { w: 0, l: 0, d: 0 }); }
  met(list) { for (const { name, beaten, downs } of list) { const v = this.versus(name); v[beaten ? 'w' : 'l']++; v.d += downs || 0; } this.save(); }
  // pays out after a race; returns the lines shown on the results screen
  award({ ev, medal: m, skill, clean, beaten, downs, caught, roam }) {
    const lines = [], base = ev ? ev.pay : 500, was = ev ? this.d.stars[ev.id] || 0 : 0, lv = this.level; lines.push([['Finished', 'Bronze', 'Silver', 'Gold'][m], Math.round(base * [0.25, 0.55, 0.8, 1.2][m])]);
    if (ev?.daily) { const D = (this.d.day ||= { n: 0, run: 0, medal: 0 }), again = D.n === ev.daily; if (again) { lines[0][1] = Math.round(lines[0][1] * 0.25); D.medal = Math.max(D.medal, m); } if (m && !(again && D.paid)) { D.run = D.n === ev.daily - 1 || again && D.run ? D.run + (again ? 0 : 1) : 1; D.paid = true; lines.push([D.run > 1 ? `${D.run} days in a row` : 'Daily bonus', 800 + 200 * Math.min(6, D.run - 1)]); } else if (!again) D.paid = false; D.medal = again ? D.medal : m; if (m || again) D.n = ev.daily; }
    else if (ev && m > was) { lines.push([was ? 'Medal improved' : 'First medal', 350 * (m - was)]); this.d.stars[ev.id] = m; } if (skill > 0) lines.push(['Skill points', Math.round(Math.min(2500, skill / 6) * (this.has('canopy') ? 1.25 : 1))]); if (clean) lines.push(['Clean race', 250]); if (beaten) lines.push(['Rivals beaten', beaten * 80]); if (downs) lines.push([caught ? 'Arrests' : 'Takedowns', downs * (caught ? 260 : 120)]);
    { const k = (this.has('ravenstone') ? 0.25 : 0) + (roam && this.has('driftwood') ? 0.1 : 0), b = Math.round(lines.reduce((a, l) => a + l[1], 0) * k); if (b) lines.push(['From your houses', b]); }
    const total = lines.reduce((a, l) => a + l[1], 0), xp = Math.round(120 + m * 90 + Math.min(500, skill / 12)); this.d.credits += total; this.d.xp += xp; this.d.races++; if (m === 3) this.d.wins++; const up = this.level - lv; if (up > 0) { const b = 750 * up; lines.push([`Driver level ${this.level}`, b]); this.d.credits += b; } this.save(); return { lines, total: lines.reduce((a, l) => a + l[1], 0), xp, levelUp: up > 0 };
  }
}
