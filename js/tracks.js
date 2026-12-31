import * as Land from './land.js';
// Pre-built tracks. Pieces are turtle instructions (see track.js). Angles in degrees, + = left.
const S = (len, o = {}) => ({ type: 'straight', len, bank: 0, ...o });
const T = (angle, radius, bank = 10, o = {}) => ({ type: 'turn', angle, radius, bank, ...o });
const R = (len, rise, o = {}) => ({ type: 'ramp', len, rise, ...o });
const I = (len, angle, o = {}) => ({ type: 'incline', len, angle, ...o });
const L = (radius, side = 1, o = {}) => ({ type: 'loop', radius, side, ...o });
const SP = (angle, radius, rise, bank = 20, o = {}) => ({ type: 'spiral', angle, radius, rise, bank, ...o });
const GAP = (len, rise = -4, pitch = 0) => ({ type: 'gap', len, rise, ...(pitch ? { pitch } : {}) }); // pitch: slope of the landing
const W = { walls: true }, B = { boost: true }, WB = { walls: true, boost: true }, P = { pipe: true }, PB = { pipe: true, boost: true };

// A run down a canyon road of the open land (regions.js). It is worked out when somebody first asks for it: road, from, to: metres along the road, backwards if from is the larger
const RUN = (id, name, road, from, to, a, b, desc) => { let t = null; const make = () => { if (t) return t; const L = Land.canyon(road), sg = Math.sign(to - from), P = []; for (let i = from; i !== to + sg; i += sg) { const q = L[i]; P.push({ x: q.x, z: q.z, h: sg > 0 ? q.h : q.h > 0 ? q.h - Math.PI : q.h + Math.PI, y: q.y + 0.07, b: q.b * sg }); } const cut = P.length - 161, piece = (i, j) => ({ type: 'route', pts: P.slice(i, j + 1), y1: P[j].y }); return (t = { start: { pos: [P[0].x, P[0].y, P[0].z], heading: P[0].h * 180 / Math.PI }, pieces: [piece(0, cut)], tail: piece(cut, P.length - 1) }); };
  return { id, name, kind: 'Canyon', road, west: true, laps: 1, width: 12, theme: { a, b }, desc, get start() { return make().start; }, get pieces() { return make().pieces; }, get tail() { return make().tail; } }; };

export const PRESETS = [
  {
    id: 'harbor', name: 'Harbour Circuit', kind: 'Realistic', laps: 3, width: 14, theme: { a: '#e63946', b: '#ffd166' },
    desc: 'A walled street circuit through the city blocks with a chicane and a raised bridge.',
    start: { pos: [0, 0.25, -200], heading: 0 },
    pieces: [S(180, W), T(25, 80, 4, W), T(-25, 80, 4, W), S(100, W), T(-90, 56, 8, W), S(120, W), R(160, 14, W), R(160, -14, W), S(80, W), T(-90, 56, 8, W),
      S(180, W), T(25, 80, 4, W), T(-25, 80, 4, W), S(100, W), T(-90, 56, 8, W), S(520, W), T(-90, 56, 8, W)],
  },
  {
    id: 'ring', name: 'Overpass Ring', kind: 'Realistic', laps: 2, width: 15, theme: { a: '#3a86ff', b: '#8ecae6' },
    desc: 'A fast elevated motorway loop: long sweepers, gentle banking, flowing elevation.',
    start: { pos: [300, 0.25, 100], heading: 0 },
    pieces: [S(100, W), R(260, 28, W), T(-90, 140, 12, W), S(60, W), T(40, 90, 8, W), T(-40, 90, 8, W), S(60, W), R(160, 10, W), R(160, -10, W), T(-90, 140, 12, W),
      S(100, W), R(260, -28, W), T(-90, 140, 12, W), S(60, W), T(40, 90, 8, W), T(-40, 90, 8, W), S(380, W), T(-90, 140, 12, W)],
  },
  {
    id: 'skyline', name: 'Skyline Ascent', kind: 'Stunt', laps: 1, width: 14, theme: { a: '#ff7b00', b: '#00e5ff' },
    desc: 'Leave the streets, spiral 150 m into the sky and race across the rooftops of downtown.',
    start: { pos: [-300, 0.25, -300], heading: 0 }, // the end must stay west of x = 1650, where the trees and houses of the hills begin
    pieces: [S(140, W), R(320, 55, W), S(60, B), SP(540, 62, 95, 28), T(-90, 100, 20), S(200, B), R(380, -40), S(40), T(120, 95, 40), S(90), I(20, 13), GAP(48, -6),
      S(170, W), S(60, B), T(-90, 80, 28), S(40), R(420, -95), S(60, B), I(18, 12), GAP(44, -6), S(210, W), R(300, -7.1, W), S(60, W)],
  },
  {
    id: 'loops', name: 'Loop Rush', kind: 'Stunt', laps: 1, width: 14, theme: { a: '#ff2d95', b: '#7cff4f' },
    desc: 'Boost pads, three loops, a jump and a hairpin. Too slow and you fall off the top.',
    start: { pos: [-500, 0.25, 0], heading: 90 },
    pieces: [S(120, { ...W, ...B }), R(220, 32, W), S(80, B), L(20, 1), S(80), T(90, 70, 35), S(70, B), L(23, -1), S(60), I(20, 14), GAP(52, -6), S(180, W), S(50, B),
      T(-180, 62, 30), S(80, B), L(18, 1), S(40), T(70, 82, 25), R(240, -28.4), S(80, W)],
  },
  {
    id: 'tubes', name: 'Tube Run', kind: 'Stunt', laps: 1, width: 14, theme: { a: '#7b2cbf', b: '#00f5d4' },
    desc: 'Glass tubes high above the river grid: ride the walls through tube corners and a tube loop.',
    start: { pos: [400, 0.25, -600], heading: 0 },
    pieces: [S(100, W), R(240, 45, W), S(40, B), S(80, P), T(90, 60, 0, P), S(60, PB), T(-150, 45, 0, P), S(60, P), L(22, 1, P), S(50, P), T(60, 70, 0, P),
      S(60), I(15, 12), GAP(40, -6), S(170, W), S(50, B), SP(-360, 50, -30, 20, P), S(60, P), R(260, -10.5), S(60, W)],
  },
  {
    id: 'insane', name: 'Sky Madness', kind: 'Stunt', laps: 1, width: 14, theme: { a: '#ffbe0b', b: '#ff006e' },
    desc: 'Everything at once: a 220 m spiral, a free-fall drop, wall rides, tubes, loops and gaps in the sky.',
    start: { pos: [-200, 0.25, 600], heading: 180 },
    pieces: [S(80, { ...W, ...B }), SP(900, 70, 210, 30), S(60), T(45, 80, 20), S(40), R(360, -110), S(60, B), L(24, 1), S(80, B), T(-100, 62, 60),
      S(90), I(18, 15), GAP(60, -10), S(190, W), S(70, B), S(70, P), T(-120, 45, 0, PB), L(20, -1, P), S(40, P), T(90, 54, 70), S(60, B), I(20, 18), GAP(70, -12),
      S(230, W), T(180, 54, 50), S(60, B), L(22, 1), S(40), R(420, -83.4), S(80, W)],
  },
  {
    id: 'wall', name: 'Wall Climb', kind: 'Stunt', laps: 1, width: 14, theme: { a: '#00b4d8', b: '#ff4d6d' },
    desc: 'An 8.5 km climb: three 65° walls up to 330 m, 730 m and 1,100 m with flat runs between, then a spiral and a 45° straight dive back down. Hit every boost pad.',
    start: { pos: [-800, 0.25, -400], heading: 0 }, // three kilometres long: from here all of it stays over the city, clear of the hills in the east and of the houses for sale
    pieces: [S(200, W), S(120, { ...W, ...B }), I(50, 65), S(90, B), S(90, W), I(280, 0, W), S(160, W), T(-60, 90, 20), S(120), T(60, 90, 20),
      S(140, B), S(80, B), I(50, 65), S(70, B), S(80, W), I(480, 0, W), S(200, { ...W, ...B }), T(-90, 80, 25), S(160), T(-90, 80, 25), S(140, B),
      S(80, B), I(50, 65), S(70, B), S(80, W), I(480, 0, W), S(200, { ...W, ...B }), T(90, 80, 25), S(120),
      SP(540, 100, -300, 25), S(60, W), I(400, -45, W), S(420, W), I(160, 0, W), S(100, W), R(1800, -321.33, W), S(60), T(90, 120, 15), S(200, W)],
  },
  {
    id: 'grandprix', name: 'Grand Prix City', kind: 'Realistic', laps: 2, width: 15, theme: { a: '#d90429', b: '#f8f9fa' },
    desc: 'A full street circuit: long main straight, heavy braking, fast esses and a tight final corner.',
    start: { pos: [-700, 0.25, -500], heading: 0 },
    pieces: [S(300, W), T(-90, 58, 8, W), S(130, W), T(50, 80, 6, W), T(-50, 80, 6, W), S(90, W), T(-75, 68, 8, W), S(547.37, W), T(-105, 54, 9, W), S(140, W), T(60, 75, 6, W), T(-60, 75, 6, W), S(120, W), T(80, 60, 8, W), S(100, W), T(-170, 52, 10, W), S(443.45, W)],
  },
  {
    id: 'speedway', name: 'Velocity Oval', kind: 'Realistic', laps: 3, width: 18, theme: { a: '#ffb703', b: '#219ebc' },
    desc: 'A high-banked superspeedway above the rooftops. Flat out, three wide, slipstream or lose.',
    start: { pos: [500, 34, -600], heading: 0 },
    pieces: [S(620, W), T(-180, 175, 21, W), S(620, W), T(-180, 175, 21, W)],
  },
  {
    id: 'crossover', name: 'Crossover', kind: 'Realistic', laps: 3, width: 15, theme: { a: '#8338ec', b: '#ffbe0b' },
    desc: 'A figure of eight that jumps over itself on a bridge. One left-hand bowl, one right-hand bowl.',
    start: { pos: [-300, 0.25, 500], heading: 45 },
    pieces: [S(213.97, W), T(-270, 230, 9, W), R(107.62, 10.5, W), R(107.62, -10.5, W), T(270, 230, 9, W)],
  },
  {
    id: 'descent', name: 'Midnight Descent', kind: 'Drift', laps: 1, width: 14, theme: { a: '#ef476f', b: '#06d6a0' },
    desc: 'A mountain pass in the sky: nine hairpins, 200 m of drop and guard rails all the way. Made for drifting.',
    start: { pos: [-900, 206, 200], heading: 90 },
    pieces: [S(90, W), R(150, -18, W), T(-172, 50, 14, W), R(170, -22, W), T(172, 50, 14, W), R(150, -20, W), T(-172, 48, 14, W), S(60, W), T(40, 60, 10, W), T(-40, 60, 10, W), T(172, 50, 14, W), R(190, -28, W), T(-172, 54, 14, W), R(160, -22, W), T(172, 50, 14, W),
      R(180, -26, W), T(-172, 50, 14, W), R(170, -24, W), T(172, 52, 14, W), R(200, -26, W), T(-172, 56, 12, W), R(220, -19.7, W), S(160, W)],
  },
  {
    id: 'highway', name: 'Sunset Highway', kind: 'Highway', laps: 1, width: 30, two: true, theme: { a: '#fb8500', b: '#ff5d8f' },
    desc: 'Six kilometres of big open highway: three lanes each way, traffic coming at you across the yellow line, sweepers and flyovers.',
    start: { pos: [-1100, 0.25, -1500], heading: 0 },
    pieces: [S(260, W), R(240, 16, W), T(35, 320, 6, W), S(200, W), T(-60, 260, 7, W), S(240, { ...W, ...B }), R(260, 14, W), R(260, -14, W), T(70, 240, 8, W), S(260, W), T(-45, 300, 6, W), T(45, 300, 6, W), R(220, 12, W), S(240, { ...W, ...B }), T(80, 220, 9, W), S(300, W), T(-35, 340, 6, W), R(260, -14, W), S(320, { ...W, ...B }), T(60, 260, 8, W), R(300, -14, W), S(260, W)],
  },
  {
    id: 'rooftops', name: 'Rooftop Relay', kind: 'Stunt', laps: 1, width: 15, theme: { a: '#3a0ca3', b: '#4cc9f0' },
    desc: 'Five jumps from roof to roof, with a wall ride and a drop between them. Land straight or not at all.',
    start: { pos: [-300, 118, -900], heading: 0 },
    pieces: [S(110, { ...W, ...B }), I(18, 11), GAP(42, -7), S(150, W), S(70, B), T(-70, 85, 24), S(90, B), I(18, 12), GAP(48, -9), S(220, W), T(110, 70, 60), S(80, B), I(18, 11), GAP(44, -10), S(150, W), S(60, B), R(200, -30), S(70, B), I(18, 13), GAP(54, -12), S(230, W), T(-120, 74, 40), S(90, B), I(18, 11), GAP(44, -8), S(220, W), R(300, -50.85, W), S(90, W)],
  },
  {
    id: 'gravity', name: 'Gravity Park', kind: 'Stunt', laps: 1, width: 14, theme: { a: '#f72585', b: '#b5ff3d' },
    desc: 'A roller coaster for cars: twin loops, a 34 m giant, a tube corkscrew and one enormous drop.',
    start: { pos: [300, 0.25, 900], heading: 180 },
    pieces: [S(140, { ...W, ...B }), R(200, 24, W), S(90, B), L(18, 1), S(60, B), L(18, -1), S(90), T(90, 74, 38), S(120, B), S(60, B), L(30, 1), S(90), SP(-450, 60, 80, 28), S(80, B), S(60, P), SP(360, 46, -36, 0, P), S(60, P), S(70), T(-90, 82, 32), S(60, B), R(420, -67.95, W), S(60, { ...W, ...B }), L(24, -1), S(120, W)],
  },
  {
    id: 'airtime', name: 'Airtime', kind: 'Stunt', laps: 1, width: 16, theme: { a: '#ff5400', b: '#00f0ff' },
    desc: 'Sixteen jumps in one run: triple hops, stepping stones in the sky, a ski jump, a leap up onto a tower and a 150 m flight home. Fly through the rings for boost.',
    start: { pos: [-1250, 0.25, -1050], heading: 0 },
    pieces: [S(120, { ...W, ...B }), R(170, 24, W), S(60, { ...W, ...B }),
      I(18, 11, W), GAP(44, -4), S(150, W), // first hop
      I(16, 9, W), GAP(30, -2), S(112, W), I(16, 9, W), GAP(30, -2), S(112, W), I(16, 9, W), GAP(30, -2), S(170, W), // triple
      T(90, 125, 24), S(110, { ...W, ...B }), I(22, 15, W), GAP(58, 5), S(190, W), // step up
      T(-70, 135, 26), S(110, { ...W, ...B }), GAP(24, -3), S(66, W), GAP(24, -3), S(66, W), GAP(24, -3), S(66, W), GAP(24, -3), S(66, W), GAP(24, -3), S(150, W), // stepping stones
      R(260, 73, W), T(130, 115, 34), S(90, { ...W, ...B }), I(18, 10, W), GAP(78, -34, -22), S(90, W), I(70, 0, W), S(60, { ...W, ...B }), // ski jump
      I(20, 13, W), GAP(52, -5), S(170, W), T(-110, 110, 38), R(190, 34, W), S(90, { ...W, ...B }), I(24, 17, W), GAP(70, 9), S(180, W), // up onto the tower
      R(230, 72.35, W), T(80, 120, 28), S(80, { ...W, ...B }), I(18, 11, W), GAP(46, -6), S(100, W), I(18, 11, W), GAP(46, -6), S(180, W), // double
      T(60, 130, 22), S(140, { ...W, ...B }), S(60, { ...W, ...B }), I(26, 18, W), GAP(150, -58, -20), S(130, W), I(90, 0, W), S(150, W)],
  },
  {
    id: 'stratos', name: 'Stratosphere', kind: 'Stunt', laps: 1, width: 20, float: 0.55, theme: { a: '#00e5ff', b: '#ff2fd0' },
    desc: 'The giant jumps. Start 300 m up on a tower, fly 300 m to the next one, dive off a cliff, leap onto a roof and finish with a half-kilometre flight over the city.',
    start: { pos: [-1350, 300, -1530], heading: 0 },
    pieces: [S(110, WB), S(80, WB), S(60, WB), I(34, 18, W), GAP(300, -70, -20), S(140, W), I(90, 0, W), S(200, W), // off the launch tower
      T(80, 180, 26, W), S(90, WB), S(70, WB), I(30, 17, W), GAP(250, -14), S(400, W), S(90, WB), S(90, WB), I(30, 17, W), GAP(250, -14), S(430, W), // two giants
      T(-85, 180, 28, W), S(100, WB), S(60, WB), GAP(200, -70, -30), S(70, W), I(100, 0, W), S(190, W), // off the cliff
      S(90, WB), S(90, WB), I(40, 28, W), GAP(190, 40), S(420, W), // up onto the roof
      T(95, 160, 28, W), R(150, 55, WB), R(150, 55, WB), R(200, 70, WB), T(100, 170, 30, W), S(80, WB), // climb back up
      R(260, -50, WB), S(70, WB), S(60, WB), I(44, 24, W), GAP(520, -130, -20), S(160, W), I(130, 0, W), S(500, W)], // the big one, with a long strip to land on
  },
  // -- five more --
  {
    id: 'cloverleaf', name: 'Cloverleaf', kind: 'Realistic', laps: 2, width: 16, theme: { a: '#00c853', b: '#ffd600' },
    desc: 'A motorway junction turned into a race track: four giant loops, two tight and two wide, that cross over themselves on bridges.',
    start: { pos: [-600, 0.25, -100], heading: 0 },
    pieces: [S(190, W), SP(-270, 105, 11, 14, W), S(400, W), SP(-270, 150, -11, 11, W), S(400, W), SP(-270, 105, 11, 14, W), S(400, W), SP(-270, 150, -11, 11, W), S(210, W)],
  },
  {
    id: 'limits', name: 'City Limits', kind: 'Realistic', laps: 1, width: 18, theme: { a: '#ff1744', b: '#40c4ff' },
    desc: 'One enormous lap around the whole city, over ten kilometres long. Flat out down the shore, over the flyovers and through the fast esses.',
    start: { pos: [-1380, 0.25, -800], heading: 0 },
    pieces: [S(818, W), T(24, 320, 6, W), T(-24, 320, 6, W), S(300, WB), R(240, 16, W), R(240, -16, W), S(150, W), T(90, 200, 9, W),
      S(300, W), T(-20, 300, 6, W), T(40, 300, 6, W), T(-20, 300, 6, W), S(260, WB), R(260, 18, W), S(300, W), R(260, -18, W), S(300, W), T(90, 190, 9, W),
      S(329, W), T(45, 220, 8, W), S(200, W), T(-90, 170, 9, W), S(200, W), T(45, 220, 8, W), S(300, WB), R(260, 20, W), T(-25, 320, 5, W), T(25, 320, 5, W), R(260, -20, W), S(300, W), T(90, 180, 9, W),
      S(300, W), T(-35, 240, 7, W), T(70, 240, 7, W), T(-35, 240, 7, W), S(300, WB), R(240, 14, W), R(240, -14, W), S(588.5, W), T(90, 200, 9, W), S(505, W)],
  },
  {
    id: 'helix', name: 'Twin Helix', kind: 'Drift', laps: 1, width: 15, theme: { a: '#ff9100', b: '#d500f9' },
    desc: 'Up one corkscrew and down the other, with hairpins and long sweepers on the deck between them. Two and a half turns of drifting each way.',
    start: { pos: [-100, 0.25, 300], heading: 0 },
    pieces: [S(130, W), T(40, 90, 8, W), T(-40, 90, 8, W), S(50, W), SP(900, 52, 46, 12, W), S(70, W), T(-165, 48, 14, W), S(90, W), T(165, 50, 14, W), S(60, W), T(-60, 80, 12, W), R(200, 8, W), S(80, W), T(150, 100, 14, W), S(70, W), T(-120, 60, 14, W), S(60, W),
      SP(-900, 54, -46, 12, W), S(60, W), T(80, 60, 8, W), R(180, -7.7, W), T(-90, 58, 8, W), S(140, W)],
  },
  {
    id: 'centrifuge', name: 'Centrifuge', kind: 'Stunt', laps: 1, width: 15, theme: { a: '#651fff', b: '#c6ff00' },
    desc: 'The road stands on its side. Six wall rides up to 78 degrees, two loops and a jump: only speed keeps you up there.',
    start: { pos: [300, 0.25, -700], heading: 0 },
    pieces: [S(130, WB), R(260, 60, W), S(90, B), T(-130, 85, 66, W), S(70, B), T(170, 80, 72, W), S(80, B), L(23, 1), S(70, B), T(-190, 78, 78, W), S(80, B), R(200, 26, W), S(70, B), SP(450, 85, -50, 62, W), S(70, B), I(18, 12), GAP(50, -7), S(190, W),
      S(80, B), T(-150, 80, 74, W), S(70, B), L(21, -1), S(70, B), T(100, 85, 66, W), S(50), R(320, -31.2, W), S(110, W)],
  },
  {
    id: 'bobsled', name: 'Bobsled', kind: 'Stunt', laps: 1, width: 15, theme: { a: '#00e5ff', b: '#ffffff' },
    desc: 'A glass bob run from the top of a tower: three kilometres downhill without a flat metre. Ride high through the bends and do not lift.',
    start: { pos: [-700, 250, -900], heading: 90 },
    pieces: [S(80, WB), S(60, W), I(60, -4.5, W), S(60, P), T(-70, 130, 0, P), T(120, 120, 0, P), S(80, PB), T(-150, 105, 0, P), S(60, P), T(140, 100, 0, P), S(80, PB), SP(-540, 95, -48, 0, P), I(50, -4.5, P), T(80, 120, 0, P), T(-80, 120, 0, P), S(80, PB), T(160, 110, 0, P), S(60, P), T(-90, 130, 0, P), I(50, 0, P), L(26, 1, P), S(60, P), S(60, W), R(300, -23.15, W), S(120, W)],
  },
  RUN('redstone', 'Redstone Run', 'redstone', 420, 8420, '#ff6a2a', '#ffc53d', 'Eight kilometres through the red desert. Fast sweepers between sandstone walls, over two passes and down along the edge.'),
  RUN('rattle', 'Rattlesnake Drop', 'rattle', 2060, 6250, '#ffb12a', '#ff4b3e', 'From the top of the desert straight down: five hairpins stacked over each other, rock on one side and nothing on the other.'),
  RUN('raven', 'Raven Stairs', 'raven', 480, 6050, '#8fb8ff', '#ffffff', 'Up one staircase of hairpins to the summit and down another. Brake late and you will meet the ravens.'),
  RUN('gannet', 'Gannet Cliffs', 'gannet', 330, 4900, '#46d6c0', '#8fd8ff', 'Up the cliffs above Goldcoast and down again, with the city and the sea far below.'),
];

export const NEW_TRACK = () => ({ id: 'custom-' + Date.now().toString(36), name: 'My Track', kind: 'Custom', laps: 1, width: 14, theme: { a: '#ff4d2e', b: '#1fb6ff' },
  desc: 'Built in the track editor.', start: { pos: [0, 0.25, 0], heading: 0 }, pieces: [S(80, W), R(200, 25), S(60, B)] });
