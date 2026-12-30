// Motorcycle catalogue. A bike drives with the same rules as a car (mass and power are in car terms, so events, tuning and ratings work alike);
// what makes it a bike is in lean.js (how far it lies in a bend, wheelies), bike.js (its moving parts) and rider.js (who sits on it).
const base = { rest: 0.3, sag: 0.45, anchorY: -0.05, steer: 0.42, brake: 1.25, drag: 0.42, drive: 'rwd', track: 0.72 };
// at: places on the bike in metres, ground at 0, halfway between the axles: hand, foot, seat (where the hips go), tail lamp, exhaust, headlamp. head: a point on the steering axis, rake: how far it lies back
// bal, stop: how high a held wheelie and a stoppie stand (radians). grab: how soon the tail comes back in line after a skid (per second). leg: puts the inside foot out in a slow bend
// sit: how far the rider leans forward, and tucked in at speed. max: how far the bike can lie over
const bike = (id, name, blurb, credit, o) => ({ id, name, blurb, ...base, dims: [0.86, 1.15, o.l], wheelR: o.r, wheelbase: o.wb, ...o.spec, bike: { max: 0.96, whl: 0.55, quick: 9, heft: 0.4, bal: 0.72, stop: 0.62, grab: 2.4, ...o.bike, at: o.at, wb: o.wb, rf: o.rf, rr: o.rr, head: o.head, rake: o.rake },
  model: { url: `./models/${id}/model.json`, wheelY: o.r, midZ: 0, roof: o.h, exact: true, wheels: [], hide: [], credit }, shape: { l: o.l, w: 0.8, n: 3, spoiler: 0, rims: 5, keys: [[-1, o.at.tail[1], 0.2, 0.5], [-0.98, o.at.tail[1], 0.2, 0.5], [0, 0.9, 0.2, 0.6], [1, 0.8, 0.2, 0.4]], cab: [-0.3, -0.2, 0, 0.1], roof: o.h } });
export const BIKES = [
  bike('ronin', 'Ronin 636', 'Supersport with a screaming four. Lies down in every bend and lifts the front out of it.', '3D model: "Kawasaki ninja ZX-6R" by valvetin (Sketchfab), CC BY 4.0. Badges removed.', {
    l: 2.03, h: 1.12, r: 0.304, wb: 1.418, rf: 0.297, rr: 0.31, rake: 0.43, head: [0, 0.843, 0.415], at: { grip: [0.284, 0.877, 0.356], peg: [0.196, 0.349, -0.211], seat: [0, 0.86, -0.36], tail: [0, 0.95, -0.92], pipe: [-0.205, 0.511, -0.83], lamp: [0, 0.784, 0.86] },
    spec: { paint: '#22a03a', mass: 1290, power: 545, maxForce: 17800, grip: 1.45, downforce: 1.2, drag: 0.36 }, bike: { sit: 0.84, tuck: 1.26, max: 1.0 } }),
  bike('shiden', 'Shiden 750', 'Big sister of the Ronin: more engine, long legs in every gear, two stacked lamps in the nose.', 'Engine, frame and wheels from "Kawasaki ninja ZX-6R" by valvetin (Sketchfab), CC BY 4.0. Nose, screen, tail, exhaust and paint made for Skyrush.', {
    l: 2.03, h: 1.11, r: 0.304, wb: 1.418, rf: 0.297, rr: 0.31, rake: 0.43, head: [0, 0.843, 0.415], at: { grip: [0.284, 0.877, 0.356], peg: [0.196, 0.349, -0.211], seat: [0, 0.855, -0.36], tail: [0, 0.86, -0.85], pipe: [-0.23, 0.483, -0.70], lamp: [0, 0.866, 0.9] },
    spec: { paint: '#1450dc', mass: 1330, power: 572, maxForce: 18000, grip: 1.44, downforce: 1.25, drag: 0.345 }, bike: { sit: 0.84, tuck: 1.26, max: 0.98, quick: 8.5, bal: 0.7 } }),
  bike('nomad', 'Nomad X', 'Tall adventure bike with long legs. Shrugs off kerbs, jumps and bad landings.', '3D model: "Honda CB500X" by DevanirGrau (Sketchfab), CC BY 4.0. Badges and luggage removed.', {
    l: 2.12, h: 1.42, r: 0.322, wb: 1.444, rf: 0.33, rr: 0.313, rake: 0.471, head: [0, 0.933, 0.359], at: { grip: [0.37, 1.13, 0.20], peg: [0.245, 0.358, -0.271], seat: [0, 0.86, -0.32], tail: [0, 0.92, -1.0], pipe: [-0.24, 0.52, -0.83], lamp: [0, 0.97, 0.7] },
    spec: { paint: '#e8eaee', mass: 1400, power: 555, maxForce: 18600, grip: 1.43, downforce: 1.15, drag: 0.44 }, bike: { sit: 0.22, tuck: 0.62, max: 0.86, quick: 7.5, bal: 0.66, stop: 0.38 } }),
  bike('dusty', 'Dusty 450', 'Motocross bike. Weighs nothing, lives in the air, holds a slide for as long as you like.', '3D model: "2022 Yamaha YZ450F" by Res1n (Sketchfab), CC BY 4.0.', {
    l: 2.17, h: 1.28, r: 0.343, wb: 1.481, rf: 0.35, rr: 0.335, rake: 0.488, head: [0, 1.067, 0.328], at: { grip: [0.367, 1.229, 0.21], peg: [0.19, 0.42, -0.18], seat: [0, 1.0, -0.22], tail: [0, 0.96, -0.98], pipe: [-0.118, 0.866, -0.77], lamp: [0, 1.02, 0.45] },
    spec: { paint: '#1f3fd8', mass: 1240, power: 500, maxForce: 17600, grip: 1.42, downforce: 1.05, drag: 0.42, steer: 0.48 }, bike: { sit: 0.30, tuck: 0.62, max: 0.86, whl: 0.75, quick: 10, bal: 0.86, stop: 0.68, grab: 0.7, leg: 1 } }),
  bike('sentinel', 'Sentinel V2', 'Big police tourer. Heavy, unhurried, and it still scrapes its boards in a fast bend.', '3D model: "Harley-Davidson Police" by Comrade1280 (Sketchfab), CC BY 4.0. Badges removed.', {
    l: 2.45, h: 1.49, r: 0.334, wb: 1.643, rf: 0.334, rr: 0.334, rake: 0.471, head: [0, 0.966, 0.454], at: { grip: [0.40, 1.075, 0.21], peg: [0.236, 0.29, 0.14], seat: [0, 0.79, -0.33], tail: [0, 0.58, -1.2], pipe: [-0.2, 0.26, -1.27], lamp: [0, 0.93, 0.68] },
    spec: { paint: '#16171a', mass: 1520, power: 575, maxForce: 19400, grip: 1.42, downforce: 1.2, drag: 0.48 }, bike: { sit: 0.02, tuck: 0.22, max: 0.72, whl: 0.35, quick: 6, bal: 0.42, stop: 0.16 } }),
];
