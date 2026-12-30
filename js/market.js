// The cars of the career: what they cost, which class of race they belong to, and how strong they are there before anything is bought for them.
// Everywhere else in the game all cars are equally fast; in the career an everyday car is slower than a supercar.
import { CARS } from './cars.js';
import { fitted } from './career.js';

// class: 0 basic, 1 everyday, 2 sport, 3 super
const LIST = { hopper: [0, 2500], kitsune: [0, 5500], wasp: [1, 11000], coaster: [1, 12000], summit: [1, 13000], kurier: [1, 14000], falke: [1, 14500], baron: [1, 15000], kanzler: [1, 17000],
  outlaw: [2, 25000], hammer: [2, 27000], bastion: [2, 29000], brute: [2, 32000], ridge: [2, 34000], regent: [2, 36000], lynx: [2, 40000], aurora: [2, 44000], brio: [2, 48000], argent: [2, 52000], comet: [2, 56000], fiamma: [2, 60000],
  notte: [3, 80000], tormenta: [3, 100000], toro: [3, 110000], vortex: [3, 140000], monarch: [3, 200000] };
export const CLASSES = ['Basic', 'Everyday', 'Sport', 'Super'], STARTER = 'hopper';
export const tierOf = (id) => LIST[id]?.[0] ?? 1, priceOf = (id) => LIST[id]?.[1] ?? 0, forSale = () => CARS.filter((c) => LIST[c.id]).sort((a, b) => priceOf(a.id) - priceOf(b.id));
const LESS = [[1, 1, 0], [0.66, 0.74, 0.1], [0.84, 0.89, 0.05], [1, 1, 0]]; // power, pull and grip of a class
const weaker = (c, [p, f, g]) => (p === 1 && !g ? c : { ...c, power: Math.round(c.power * p), maxForce: Math.round(c.maxForce * f), grip: +(c.grip - g).toFixed(3) });
export const stock = (c) => (c.bike ? c : weaker(c, LESS[tierOf(c.id)]));
// a rival for a race of a class: a stronger car comes in a plain version
export function rival(id, tier) { const c = CARS.find((q) => q.id === id), t = tierOf(id); return tier === 0 && t > 0 ? weaker(c, [250 / c.power, 0.52, 0.2]) : t > tier ? weaker(c, LESS[Math.max(1, tier)]) : stock(c); }
export const FIELD = [['kitsune', 'hopper', 'wasp', 'coaster', 'hopper'], ['kurier', 'falke', 'wasp', 'summit', 'baron', 'coaster'], ['brute', 'comet', 'outlaw', 'lynx', 'ridge', 'argent', 'aurora'], ['toro', 'vortex', 'notte', 'monarch', 'tormenta', 'fiamma']];
// the bosses have done more to their cars than their crews
export const bossSpec = (G) => fitted(stock(CARS.find((c) => c.id === G.bossCar)), G.small ? { engine: 1, tyres: 1 } : { engine: 2, tyres: 2, brakes: 1, weight: 1 }), bossParts = (G) => (G.small ? { engine: 1, tyres: 1 } : { engine: 2, tyres: 2, brakes: 1, weight: 1 });
// how much slower than usual a race of a class is driven: for its medals by time, speed and points
export const SLOW = [1.34, 1.13, 1.04, 1];
