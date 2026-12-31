// Free roam: every track gets a way in from the street and a way out to the street, so they all belong to one city.
import { buildPath } from './track.js';
import { plan, trace } from './route.js';
const D2R = Math.PI / 180, turnTo = (a) => a - 360 * Math.round(a / 360);
// the order in which the blue line takes you round: every track starts near the end of the one before it
export const TOUR = ['skyline', 'rooftops', 'descent', 'highway', 'wall', 'gravity', 'tubes', 'insane', 'crossover', 'loops', 'ring', 'harbor', 'grandprix', 'airtime', 'speedway', 'stratos', 'cloverleaf', 'centrifuge', 'bobsled', 'helix', 'limits']; // new ones go at the end: friends' cars are sent with the number in this list
// circuits open up after a lap: the last piece is left out and the road leads on to the streets
const CUT = { harbor: -1, ring: -1, grandprix: -1, speedway: -1, crossover: -1, cloverleaf: -1, limits: -1 };
const TAIL = { speedway: [{ type: 'ramp', len: 420, rise: -33.8, walls: true }], crossover: [{ type: 'turn', angle: 180, radius: 230, bank: 9, walls: true }] };
// up to a start line high above the city: [heading at the street, pieces]
const climb = (h, a = 34, runIn = 40) => { const s = Math.sin(a * D2R), ease = 60 * s * 0.52, L = Math.max(20, (h - 2 * ease) / s), n = Math.max(1, Math.round(L / 70)); return [{ type: 'straight', len: runIn, bank: 0 }, { type: 'incline', len: 60, angle: a, walls: true, boost: true }, ...Array.from({ length: n }, () => ({ type: 'straight', len: L / n, bank: 0, walls: true, boost: true })), { type: 'incline', len: 60, angle: 0, walls: true }, { type: 'straight', len: 30, bank: 0, walls: true }]; };
const LEAD = {
  speedway: (h) => [0, [{ type: 'ramp', len: 230, rise: h - 0.06, walls: true }]],
  descent: (h) => [90, climb(h)], bobsled: (h) => [90, climb(h)], rooftops: (h) => [0, climb(h, 30)],
  stratos: (h) => [180, [{ type: 'ramp', len: 430, rise: 74, walls: true, boost: true }, { type: 'spiral', angle: 180, radius: 25, rise: 6, bank: 12, walls: true }, ...climb(h - 80, 32, 20)]],
  airtime: () => [90, [{ type: 'straight', len: 34, bank: 0 }, { type: 'turn', angle: -90, radius: 24, bank: 0 }, { type: 'straight', len: 27.3, bank: 0 }]],
};
const street = (v) => Math.abs(v - 100 * Math.round(v / 100)) < 3;
const cache = new Map();
// { track, lead, own, path(), in: { x, z, h } where the way in leaves the street, out: where the way out reaches it }
export function road(t) {
  if (cache.has(t.id)) return cache.get(t.id); const s0 = t.start || { pos: [0, 0.3, 0], heading: 0 }, base = CUT[t.id] ? t.pieces.slice(0, CUT[t.id]) : t.pieces, own = [...base, ...(TAIL[t.id] || [])];
  let lead = [], start = s0, way = { x: s0.pos[0], z: s0.pos[2], h: s0.heading * D2R };
  if (LEAD[t.id]) { // lay the way in from the origin, see where it ends, and move it so that it ends at the start line
    const [h, pcs] = LEAD[t.id](s0.pos[1]), at = (y) => { const p = buildPath({ ...t, start: { pos: [0, y, 0], heading: h }, pieces: [...pcs, { type: 'straight', len: 2 }] }), e = p.pieceStart[pcs.length]; return e; }; const e = at(500); // high up, so the ground does not interfere
    lead = pcs; start = { pos: [s0.pos[0] - e.p.x, s0.pos[1] - (e.p.y - 500), s0.pos[2] - e.p.z], heading: h }; way = { x: start.pos[0], z: start.pos[2], h: h * D2R };
  }
  const T = { ...t, start, laps: 1, pieces: [...lead, ...own] }, p = buildPath(T, { lead: lead.length }), S = p.samples, a = S.at(-1), low = S.filter((s, i) => s.p.y < 7 && i < S.length - 45).map((s) => [s.p.x, s.p.z, s.psi]);
  // out: straight on when the road already runs along a street, otherwise to the first street that can be reached
  const along = Math.abs(turnTo(a.psi / D2R / 90 * 360) / 4) < 4 && (Math.abs(Math.sin(a.psi)) < 0.1 ? street(a.p.x) : street(a.p.z)); let pts;
  if (along) { pts = []; for (let k = 0; k <= 70; k++) pts.push({ x: a.p.x + Math.sin(a.psi) * k, z: a.p.z + Math.cos(a.psi) * k, h: a.psi }); }
  else { const r = plan({ x: a.p.x, z: a.p.z, h: a.psi }, null, low), l = trace(r.pts, 58), k = l.findIndex((q) => q.open); pts = l.slice(0, (k < 0 ? l.length : k + 24)); }
  const e = pts.at(-1), track = { ...T, pieces: [...T.pieces, { type: 'route', pts, y1: 0.06, sweep: true }] };
  const R = { id: t.id, track, lead: lead.length, own: lead.length + own.length, in: way, out: { x: e.x, z: e.z, h: e.h }, path: () => buildPath(track, { lead: lead.length, own: lead.length + own.length }) }; cache.set(t.id, R); return R;
}
