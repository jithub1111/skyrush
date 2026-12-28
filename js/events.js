// What each kind of event adds to a race: knockouts, speed traps, drift and skill targets, police and traffic. The state that
// must survive a rewind lives in race.s and holds only plain values.
import { trapSpots, pace } from './career.js';
import { duelStep, duelStatus } from './turf.js';

const SETUP = {
  knockout(r, x) { const n = x.bots.length, par = pace(x.path).lap * r.laps; r.s.every = Math.max(12, Math.min(38, par / (n + 0.7))); r.s.next = r.s.every; r.s.outs = 0; },
  traps(r, x) { r.traps = trapSpots(x.path); r.s.sum = 0; r.s.done = {}; r.s.last = 0; },
  getaway(r, x) { r.s.warn = 0; },
  wreck(r, x) { r.s.all = r.s.left = Math.max(50, pace(x.path).lap * r.laps * 1.12 + 6); r.s.downs = 0; },
};
const STEP = {
  wreck(r, x, dt) { // against the clock, so nobody can dawdle for a gold
    r.s.left -= dt; const n = Math.ceil(r.s.left); if (n <= 5 && n > 0 && n !== r.s.beep) { r.s.beep = n; x.cue([520], 0.1, 0.14); } const g = r.T.at.filter((a) => r.s.downs >= a).length; if (g > (r.s.g || 0)) { r.s.g = g; x.split(['', 'Bronze', 'Silver', 'Gold'][g] + ' secured'); } if (r.s.left <= 0) x.finish(); },
  knockout(r, x, dt) {
    r.s.next -= dt; const n = Math.ceil(r.s.next); if (n <= 5 && n > 0 && n !== r.s.beep) { r.s.beep = n; x.cue([520], 0.1, 0.14); } if (r.s.next > 0) return; r.s.next = r.s.every; r.s.beep = 0;
    const alive = x.bots.filter((b) => !b.gone); let last = null, low = x.progress(); for (const b of alive) if (b.progress() < low) { low = b.progress(); last = b; }
    if (!last) return x.fail('Eliminated', alive.length + 1); last.gone = true; r.s.outs++; x.flash(`${last.name} is out`, 1.6); x.cue([392, 330, 262], 0.3, 0.16, 0.12); if (alive.length === 1) x.finish();
  },
  traps(r, x) { const i = x.idx, was = r.s.at ?? i, key = (k) => `${r.lap}:${k}`; r.s.at = i; for (const k of r.traps) if (!r.s.done[key(k)] && (i >= k && was < k && i - was < 120)) { const v = Math.round(x.car.speed * 3.6); r.s.done[key(k)] = v; r.s.sum += v; r.s.last = v; x.trap(v, pace(x.path).v[k] * 3.6); } },
  getaway(r, x, dt) { if (x.police.update(dt, x.idx, true)) x.fail('Busted'); const b = x.police.s.bust; if (b > 0.35 && !r.s.warn) { r.s.warn = 1; x.flash('They are boxing you in', 1.2, 'Keep moving'); } if (b < 0.1) r.s.warn = 0; },
};
STEP.canyon = duelStep;
STEP.chase = STEP.patrol = (r, x, dt) => { x.chase.step(dt); r.s.downs = x.chase.caught; };
export function setup(race, x) { race.s = {}; SETUP[race.type]?.(race, x); }
export function step(race, x, dt) { STEP[race.type]?.(race, x, dt); }
// the number the event is judged on
export function result(race, x) {
  switch (race.T.kind) { case 'place': return race.place; case 'time': return race.t; case 'speed': return race.s.sum; case 'count': return race.s.downs || 0; default: return race.type === 'canyon' ? Math.round(race.s.score || 0) : race.type === 'drift' ? x.skills.s.total : x.skills.s.total; }
}
// what the display shows for the event: { label, value, bar, hot }
export function status(race, x) {
  const next = (v) => race.T.at.find((a) => (race.T.kind === 'time' ? false : v < a));
  switch (race.type) {
    case 'knockout': return { label: 'Knockout in', value: Math.max(0, race.s.next).toFixed(0), bar: race.s.next / race.s.every, hot: race.s.next < 5 };
    case 'traps': { const n = Object.keys(race.s.done).length, all = race.traps.length * race.laps, g = next(race.s.sum); return { label: `Trap ${n}/${all}`, value: `${race.s.sum}`, sub: g ? `next medal ${g}` : 'Gold', bar: race.s.sum / race.T.at[2] }; }
    case 'wreck': { const v = race.s.downs, g = next(v); return { label: `Takedowns · ${Math.max(0, Math.ceil(race.s.left))} s left`, value: String(v), sub: g ? `next medal ${g}` : 'Gold', bar: v / race.T.at[2], hot: race.s.left < 8 }; }
    case 'canyon': return duelStatus(race);
    case 'chase': case 'patrol': return x.chase.status();
    case 'getaway': return { label: 'Busted', value: '', bar: x.police.s.bust, hot: x.police.s.bust > 0.3, sub: x.police.s.wrecks ? `${x.police.s.wrecks} wrecked` : '' };
    case 'drift': case 'skill': { const v = x.skills.s.total, g = next(v); return { label: race.type === 'drift' ? 'Drift score' : 'Skill score', value: String(v), sub: (race.clips ? `Posts ${race.s.clips || 0}/${race.clips} · ` : '') + (g ? `next medal ${g}` : 'Gold'), bar: v / race.T.at[2] }; }
    case 'time': { const g = race.T.at; const k = race.t <= g[2] ? 2 : race.t <= g[1] ? 1 : race.t <= g[0] ? 0 : -1; return { label: k < 0 ? 'Out of medal time' : ['Bronze', 'Silver', 'Gold'][k] + ' pace until', value: k < 0 ? '' : x.fmt(g[k]), bar: k < 0 ? 0 : 1 - race.t / g[k] }; }
  }
  return null;
}
