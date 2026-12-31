// Car catalogue (original designs) and procedural, curved car meshes.
// Bodies are lofted from smooth cross-sections (superellipses) with cut wheel arches,
// a glass greenhouse with body-coloured roof and pillars, detailed wheels and lights.
import * as THREE from 'three';
import { model } from './unpack.js'; import { lamps } from './lamps.js'; import { BIKES } from './bikes.js'; import { bikeParts, syncBike } from './bike.js'; import { loadRider } from './rider.js';
import { fitHarm, showHarm, markWing, fitWing, showWing } from './crumple.js'; import { lampMat, coatMat, fitLamps, glassMat, coverMat, PANES, wheelPart, wheelMat, fitWheels, addPlates, shellPanes, TINT, setTint } from './finish.js';
import { fitKit } from './kits.js';
import { dressBoss } from './boss.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const base = { rest: 0.3, sag: 0.45, anchorY: -0.05, steer: 0.62, brake: 1.25, drag: 0.42 };
// a plain body in the right size, only seen while a detailed model loads
function stand(kind, l, w, h) {
  const low = kind === 'low', K = low ? [[-1, 0.84, 0.26, 0.94], [-0.985, 0.91, 0.2, 0.98], [-0.6, 0.93, 0.12, 1], [-0.25, 0.86, 0.11, 0.96], [0.25, 0.78, 0.11, 0.94], [0.6, 0.8, 0.12, 1], [0.86, 0.62, 0.12, 0.95], [0.97, 0.42, 0.14, 0.82], [1, 0.34, 0.18, 0.66]]
    : [[-1, 0.9, 0.32, 0.95], [-0.985, 0.96, 0.26, 0.99], [-0.7, 0.98, 0.2, 1], [-0.3, 0.96, 0.17, 0.98], [0.3, 0.95, 0.17, 0.98], [0.7, 0.93, 0.19, 1], [0.94, 0.88, 0.24, 0.97], [1, 0.8, 0.3, 0.9]], q = h / (low ? 1.2 : 1.36);
  return { l, w, n: low ? 3.2 : 4.2, spoiler: 0, rims: low ? 10 : 5, keys: K.map(([z, t, b, f]) => [z, t * q, b, f]), cab: low ? [-0.5, -0.2, 0.05, 0.45] : kind === 'suv' ? [-0.92, -0.86, 0.12, 0.34] : [-0.6, -0.4, 0, 0.2], roof: h };
}
// shape.keys: [z (-1 rear .. 1 front), top height, bottom height (m above ground), half-width fraction]
// shape.cab: [rear-glass base, roof start, roof end, windshield base] (z fractions), roof height (m)
export const CARS = [
  { id: 'aurora', name: 'Aurora EV', blurb: 'Fully modelled electric supercar: real paint, glass, interior and tyres. Quick and planted.', ...base,
    mass: 1400, dims: [2.0, 1.25, 4.7], track: 1.952, wheelbase: 2.8, wheelR: 0.384, power: 530, maxForce: 18000, grip: 1.43, downforce: 1.3, drag: 0.4, drive: 'awd',
    model: { url: './models/aurora/aurora.json', wheelY: 0.384, midZ: 0.0858, roof: 1.25, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: ['License Plate', 'InteriorSteeringEmblem'], credit: '3D model: "Car Concept" by Eric Chadwick / Darmstadt Graphics Group, after Unity Fan, CC BY 4.0' },
    shape: { l: 4.7, w: 2.0, n: 3.2, spoiler: 0, rims: 10, // fallback while the model loads
      keys: [[-1, 0.84, 0.26, 0.94], [-0.985, 0.91, 0.2, 0.98], [-0.6, 0.93, 0.12, 1], [-0.25, 0.86, 0.11, 0.96], [0.25, 0.78, 0.11, 0.94], [0.6, 0.8, 0.12, 1], [0.86, 0.62, 0.12, 0.95], [0.97, 0.42, 0.14, 0.82], [1, 0.34, 0.18, 0.66]],
      cab: [-0.5, -0.2, 0.05, 0.45], roof: 1.2 } },
  { id: 'comet', name: 'Comet RS', blurb: 'Rear-engined endurance race coupe. Huge wing, sharp turn-in, loves fast corners.', ...base,
    mass: 1250, dims: [1.99, 1.22, 4.62], track: 1.63, wheelbase: 2.44, wheelR: 0.336, power: 495, maxForce: 16500, grip: 1.45, downforce: 1.4, drag: 0.38, drive: 'rwd',
    model: { url: './models/comet/model.json', wheelY: 0.336, midZ: 0, roof: 1.215, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "2024 Porsche 992 GT3 R" by Dave Love (Sketchfab), CC BY 4.0. Badges removed.' },
    shape: { l: 4.5, w: 1.95, n: 3.2, spoiler: 1, rims: 10,
      keys: [[-1, 0.82, 0.3, 0.92], [-0.985, 0.9, 0.24, 0.97], [-0.8, 0.94, 0.19, 0.99], [-0.55, 0.97, 0.14, 1], [-0.2, 0.93, 0.13, 0.97], [0.2, 0.87, 0.13, 0.96], [0.55, 0.81, 0.14, 0.99], [0.82, 0.69, 0.15, 0.95], [0.95, 0.55, 0.18, 0.86], [1, 0.44, 0.24, 0.72]],
      cab: [-0.66, -0.3, 0.05, 0.42], roof: 1.27 } },
  { id: 'brute', name: 'Brute GTR', blurb: 'Touring-car coupe with a big V8 and a tall wing. Loose tail, lots of pull.', ...base,
    mass: 1450, dims: [1.91, 1.32, 4.52], track: 1.46, wheelbase: 2.66, wheelR: 0.327, power: 568, maxForce: 18600, grip: 1.41, downforce: 1.25, drag: 0.44, drive: 'rwd',
    model: { url: './models/brute/model.json', wheelY: 0.327, midZ: 0, roof: 1.322, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "BMW M3 E92" by Dave Love (Sketchfab), CC BY 4.0. Badges removed.' },
    shape: { l: 4.9, w: 2.0, n: 4.2, spoiler: 0, rims: 5,
      keys: [[-1, 0.9, 0.32, 0.95], [-0.985, 0.96, 0.26, 0.99], [-0.7, 0.98, 0.2, 1], [-0.3, 0.96, 0.17, 0.98], [0.3, 0.95, 0.17, 0.98], [0.7, 0.93, 0.19, 1], [0.94, 0.88, 0.24, 0.97], [1, 0.8, 0.3, 0.9]],
      cab: [-0.6, -0.4, 0.0, 0.2], roof: 1.36 } },
  { id: 'wasp', name: 'Wasp 67', blurb: 'Tiny classic mid-engined coupe. Featherweight, nimble and forgiving.', ...base,
    mass: 950, dims: [1.71, 1.03, 3.97], track: 1.34, wheelbase: 2.36, wheelR: 0.31, power: 392, maxForce: 12500, grip: 1.44, downforce: 0.95, drag: 0.29, drive: 'rwd',
    model: { url: './models/wasp/model.json', wheelY: 0.31, midZ: 0, roof: 1.026, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Alfa Romeo Stradale 1967" by Ipatov Kirill (Sketchfab), CC BY-NC 4.0 (non-commercial). Badges removed.' },
    shape: { l: 4.0, w: 1.85, n: 3.6, spoiler: 2, rims: 6,
      keys: [[-1, 0.98, 0.3, 0.95], [-0.985, 1.0, 0.24, 0.98], [-0.7, 1.0, 0.16, 1], [0, 0.96, 0.14, 0.98], [0.5, 0.88, 0.15, 0.99], [0.82, 0.78, 0.17, 0.95], [0.96, 0.62, 0.2, 0.86], [1, 0.5, 0.26, 0.74]],
      cab: [-0.95, -0.78, 0.0, 0.38], roof: 1.44 } },
  { id: 'vortex', name: 'Vortex X', blurb: 'Hybrid hypercar. Strong downforce, at home in loops and tubes.', ...base, rest: 0.26, sag: 0.4,
    mass: 1300, dims: [2.18, 1.25, 4.76], track: 1.73, wheelbase: 2.72, wheelR: 0.347, power: 525, maxForce: 17200, grip: 1.46, downforce: 1.6, drag: 0.42, drive: 'awd',
    model: { url: './models/vortex/model.json', wheelY: 0.347, midZ: 0, roof: 1.252, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Mercedes AMG One" by DRIVER-FIRE (Sketchfab), CC BY 4.0. Badges removed.' },
    shape: { l: 4.7, w: 2.05, n: 3.0, spoiler: 3, rims: 7,
      keys: [[-1, 0.84, 0.26, 0.94], [-0.985, 0.91, 0.2, 0.98], [-0.6, 0.93, 0.12, 1], [-0.25, 0.84, 0.11, 0.96], [0.25, 0.76, 0.11, 0.94], [0.6, 0.81, 0.12, 1], [0.86, 0.62, 0.12, 0.95], [0.97, 0.4, 0.14, 0.82], [1, 0.32, 0.18, 0.66]],
      cab: [-0.48, -0.18, 0.1, 0.52], roof: 1.12 } },
  { id: 'ridge', name: 'Rapier', blurb: 'Wide-body street racer with a big rear wing. Strong all-rounder.', ...base,
    mass: 1350, dims: [2.2, 1.3, 4.6], track: 1.9, wheelbase: 2.67, wheelR: 0.39, power: 530, maxForce: 17500, grip: 1.43, downforce: 1.3, drag: 0.42, drive: 'awd',
    model: { url: './models/ridge/model.json', wheelY: 0.39, midZ: 0, roof: 1.345, wheels: [], hide: [], credit: '3D model: "Racecar #0_5" by -X-ScornGames (Sketchfab), CC BY 4.0. Wheels are part of the body in this model.' },
    shape: { l: 4.6, w: 2.2, n: 5, spoiler: 0, rims: 6,
      keys: [[-1, 1.18, 0.6, 0.9], [-0.96, 1.26, 0.52, 0.98], [-0.6, 1.3, 0.48, 1], [0.3, 1.3, 0.48, 1], [0.7, 1.26, 0.5, 1], [0.94, 1.18, 0.55, 0.96], [1, 1.08, 0.62, 0.9]],
      cab: [-0.9, -0.8, 0.12, 0.34], roof: 1.95 } },
  { id: 'fiamma', name: 'Fiamma Spider', blurb: 'Open-top mid-engined V8. Screams, turns in hard, sounds best with no roof.', ...base, rest: 0.28, sag: 0.42, open: true,
    mass: 1430, dims: [1.94, 1.21, 4.53], track: 1.65, wheelbase: 2.646, wheelR: 0.358, power: 545, maxForce: 18200, grip: 1.44, downforce: 1.3, drag: 0.4, drive: 'rwd',
    model: { url: './models/fiamma/model.json', wheelY: 0.358, midZ: 0, roof: 1.234, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Ferrari 458" by vicent091036 (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('low', 4.53, 1.94, 1.21) },
  { id: 'tormenta', name: 'Tormenta V12', blurb: 'Hybrid V12 with sharp edges everywhere. Four driven wheels and a wild launch.', ...base, rest: 0.28, sag: 0.42,
    paint: '#ff6a00', mass: 1550, dims: [2.03, 1.16, 4.95], track: 1.7, wheelbase: 2.78, wheelR: 0.335, power: 590, maxForce: 20000, grip: 1.43, downforce: 1.45, drag: 0.42, drive: 'awd',
    model: { url: './models/tormenta/model.json', wheelY: 0.335, midZ: 0, roof: 1.154, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Lamborghini Revuelto" by DRIVER-FIRE (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('low', 4.95, 2.03, 1.16) },
  { id: 'monarch', name: 'Monarch Super Sport', blurb: 'The record car: bare carbon above, colour below, roof ducts and a wing that rises at speed. Sixteen cylinders, brutally fast in a straight line.', ...base, rest: 0.28, sag: 0.42,
    paint: '#ff6a00', mass: 1750, dims: [2.0, 1.2, 4.46], track: 1.66, wheelbase: 2.7, wheelR: 0.35, power: 690, maxForce: 22800, grip: 1.43, downforce: 1.35, drag: 0.46, drive: 'awd',
    model: { url: './models/monarch/model.json', wheelY: 0.35, midZ: 0, roof: 1.203, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Bugatti Veyron 16.4 Super Sport - Lowpoly" by andikapratamaw (Sketchfab), CC BY 4.0. Roof, wing, front and colours changed, badges removed.' }, shape: stand('low', 4.46, 2.0, 1.2) },
  { id: 'toro', name: 'Vendaval V12', blurb: 'Wide-body V12 with a huge rear wing. Loud, low and planted at any speed.', ...base, rest: 0.28, sag: 0.42,
    paint: '#0fa958', mass: 1570, dims: [2.05, 1.12, 4.94], track: 1.74, wheelbase: 2.686, wheelR: 0.32, power: 598, maxForce: 20300, grip: 1.43, downforce: 1.5, drag: 0.425, drive: 'awd',
    model: { url: './models/toro/model.json', wheelY: 0.32, midZ: 0, roof: 1.117, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Lamborghini Aventador" by BlackCube (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('low', 4.94, 2.05, 1.12) },
  { id: 'notte', name: 'Notturno V12', blurb: 'Turn-of-the-century flagship. Clean wedge, manual manners, twelve cylinders behind your head.', ...base, rest: 0.28, sag: 0.42,
    paint: '#ffc400', mass: 1580, dims: [2.04, 1.11, 4.58], track: 1.69, wheelbase: 2.67, wheelR: 0.318, power: 602, maxForce: 20400, grip: 1.43, downforce: 1.3, drag: 0.425, drive: 'awd',
    model: { url: './models/notte/model.json', wheelY: 0.318, midZ: 0, roof: 1.112, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Lamborghini Murcielago VT 2001" by Alex.Ka. (Sketchfab), CC BY-NC 4.0 (non-commercial). Badges and showroom removed.' }, shape: stand('low', 4.58, 2.04, 1.11) },
  { id: 'brio', name: 'Brio V10', blurb: 'The small one of the family. Short, light and always up for one more lap.', ...base, rest: 0.28, sag: 0.42,
    paint: '#c8101c', mass: 1440, dims: [1.95, 1.13, 4.34], track: 1.62, wheelbase: 2.542, wheelR: 0.321, power: 552, maxForce: 18900, grip: 1.44, downforce: 1.3, drag: 0.41, drive: 'awd',
    model: { url: './models/brio/model.json', wheelY: 0.321, midZ: 0, roof: 1.136, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Lamborghini Gallardo 2010" by Artem P (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('low', 4.34, 1.95, 1.13) },
  { id: 'outlaw', name: 'Outlaw 350', blurb: 'Wide modern muscle with a flat-out V8. Hangs its tail out when you ask.', ...base,
    paint: '#f2f2f0', mass: 1500, dims: [1.93, 1.38, 4.81], track: 1.59, wheelbase: 2.716, wheelR: 0.364, power: 570, maxForce: 18900, grip: 1.43, downforce: 1.25, drag: 0.43, drive: 'rwd',
    model: { url: './models/outlaw/model.json', wheelY: 0.364, midZ: 0, roof: 1.42, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Ford Mustang GT-350R" by iSteven (Sketchfab), CC BY-NC-SA 4.0 (non-commercial, this model file is shared under the same licence). Badges removed.' }, shape: stand('coupe', 4.81, 1.93, 1.38) },
  { id: 'lynx', name: 'Lynx Roadster', blurb: 'Supercharged soft-top. Short, loud and quick to change direction.', ...base, open: true,
    paint: '#8e969e', mass: 1450, dims: [1.92, 1.31, 4.47], track: 1.59, wheelbase: 2.606, wheelR: 0.381, power: 552, maxForce: 18600, grip: 1.43, downforce: 1.25, drag: 0.42, drive: 'awd',
    model: { url: './models/lynx/model.json', wheelY: 0.381, midZ: 0, roof: 1.36, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Jaguar F-type" by Munawar-Khan (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 4.47, 1.92, 1.31) },
  { id: 'regent', name: 'Regent Cabrio', blurb: 'Grand tourer with the roof down. Leather, twelve cylinders and four driven wheels.', ...base, open: true,
    paint: '#0d3b2e', mass: 1750, dims: [1.95, 1.38, 4.8], track: 1.61, wheelbase: 2.74, wheelR: 0.371, power: 680, maxForce: 22300, grip: 1.42, downforce: 1.25, drag: 0.5, drive: 'awd',
    model: { url: './models/regent/model.json', wheelY: 0.371, midZ: 0, roof: 1.409, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "2011 Bentley Continental GT Supersports" by iSteven (Sketchfab), CC BY-NC 4.0 (non-commercial). Badges removed.' }, shape: stand('coupe', 4.8, 1.95, 1.38) },
  { id: 'coaster', name: 'Coaster 65', blurb: 'Sixties convertible, rebuilt with modern power. Light nose, long bonnet, open sky.', ...base, open: true,
    paint: '#8ec9d6', mass: 1150, dims: [1.75, 1.23, 4.61], track: 1.52, wheelbase: 2.72, wheelR: 0.297, power: 470, maxForce: 15000, grip: 1.43, downforce: 1.0, drag: 0.36, drive: 'rwd',
    model: { url: './models/coaster/model.json', wheelY: 0.297, midZ: 0, roof: 1.229, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "1965 Ford Mustang Convertible" by Kristian LaGrange (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 4.61, 1.75, 1.23) },
  { id: 'hammer', name: 'Hammer 70', blurb: 'Drag-strip muscle with a supercharger through the bonnet. All launch, no manners.', ...base,
    paint: '#6c2bd9', mass: 1600, dims: [1.95, 1.34, 5.28], track: 1.61, wheelbase: 2.982, wheelR: 0.36, power: 620, maxForce: 20600, grip: 1.42, downforce: 1.15, drag: 0.49, drive: 'rwd',
    model: { url: './models/hammer/model.json', wheelY: 0.36, midZ: 0, roof: 1.411, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "1970 Dodge Charger R/T" by Emmanual Robinson, Jr. (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 5.28, 1.95, 1.34) },
  { id: 'summit', name: 'Summit Sport', blurb: 'Fast luxury SUV. You sit high, it still corners flat.', ...base,
    paint: '#1f3fd8', mass: 1800, dims: [2.0, 1.75, 4.85], track: 1.676, wheelbase: 2.91, wheelR: 0.4, power: 695, maxForce: 23000, grip: 1.42, downforce: 1.2, drag: 0.52, drive: 'awd',
    model: { url: './models/summit/model.json', wheelY: 0.4, midZ: 0, roof: 1.794, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Range Rover Sport SVR" by iSteven (Sketchfab), CC BY-NC 4.0 (non-commercial). Badges removed.' }, shape: stand('suv', 4.85, 2.0, 1.75) },
  { id: 'bastion', name: 'Bastion V8', blurb: 'A box on wheels with a huge engine. Goes through things other cars go around.', ...base,
    paint: '#16171a', mass: 1850, dims: [1.95, 1.9, 4.76], track: 1.58, wheelbase: 2.888, wheelR: 0.409, power: 715, maxForce: 23600, grip: 1.42, downforce: 1.2, drag: 0.53, drive: 'awd',
    model: { url: './models/bastion/model.json', wheelY: 0.409, midZ: 0, roof: 1.99, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Mercedes Benz G-class W263" by Lexyc16 (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('suv', 4.76, 1.95, 1.9) },
  { id: 'argent', name: 'Argent V10', blurb: 'Mid-engined, ten cylinders, four driven wheels. A supercar you could take to the shops.', ...base, rest: 0.28, sag: 0.42,
    paint: '#b4bac3', mass: 1480, dims: [1.94, 1.23, 4.43], track: 1.576, wheelbase: 2.662, wheelR: 0.32, power: 592, maxForce: 19400, grip: 1.45, downforce: 1.32, drag: 0.41, drive: 'awd',
    model: { url: './models/argent/model.json', wheelY: 0.32, midZ: 0, roof: 1.229, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Audi R8" by kulonee, with seats, steering wheel and engine from "Audi R8" by wallon (both Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('low', 4.43, 1.94, 1.23) },
  { id: 'kurier', name: 'Kurier 3', blurb: 'Four doors, six cylinders and wide hips. Goes to work on Monday, goes sideways on Friday.', ...base,
    paint: '#e3a71a', mass: 1540, dims: [1.87, 1.43, 4.67], track: 1.532, wheelbase: 2.806, wheelR: 0.333, power: 585, maxForce: 19600, grip: 1.43, downforce: 1.22, drag: 0.42, drive: 'rwd',
    model: { url: './models/kurier/model.json', wheelY: 0.333, midZ: 0, roof: 1.444, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "BMW M3 (F80)" by GT Cars: Hyperspeed (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 4.67, 1.87, 1.43) },
  { id: 'baron', name: 'Baron 5', blurb: 'The quick saloon in the next lane. Quiet, comfortable and far faster than it looks.', ...base,
    paint: '#1c3f74', mass: 1720, dims: [1.9, 1.47, 4.96], track: 1.586, wheelbase: 2.978, wheelR: 0.341, power: 655, maxForce: 21900, grip: 1.42, downforce: 1.2, drag: 0.43, drive: 'awd',
    model: { url: './models/baron/model.json', wheelY: 0.341, midZ: 0, roof: 1.472, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "BMW 5-series G30 2021" by Nieve5677 (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 4.96, 1.9, 1.47) },
  { id: 'kanzler', name: 'Kanzler 7', blurb: 'The long limousine. Soft leather, a big engine, and nobody expects you to win.', ...base,
    paint: '#17181c', mass: 1850, dims: [1.92, 1.43, 5.07], track: 1.625, wheelbase: 3.14, wheelR: 0.333, power: 705, maxForce: 23500, grip: 1.41, downforce: 1.2, drag: 0.45, drive: 'rwd',
    model: { url: './models/kanzler/model.json', wheelY: 0.333, midZ: 0, roof: 1.431, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "BMW 7-series (F01)" by Black Snow (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 5.07, 1.92, 1.43) },
  { id: 'falke', name: 'Falke S5', blurb: 'A five-door coupe with a long sloping roof. Four driven wheels, calm in every corner.', ...base,
    paint: '#9a1420', mass: 1600, dims: [1.87, 1.41, 4.77], track: 1.586, wheelbase: 2.796, wheelR: 0.342, power: 608, maxForce: 20500, grip: 1.43, downforce: 1.22, drag: 0.42, drive: 'awd',
    model: { url: './models/falke/model.json', wheelY: 0.342, midZ: 0, roof: 1.421, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Audi A5 Sportback S Line - 2021" by Unn Interativa (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 4.77, 1.87, 1.41) },
  { id: 'hopper', name: 'Hopper 1.6', blurb: 'A square little hatchback with a square little engine. Everybody starts somewhere.', ...base, basic: true,
    paint: '#b8241e', mass: 980, dims: [1.68, 1.4, 3.99], track: 1.45, wheelbase: 2.46, wheelR: 0.324, power: 225, maxForce: 9800, grip: 1.22, downforce: 0.8, drag: 0.36, drive: 'fwd',
    model: { url: './models/hopper/model.json', wheelY: 0.324, midZ: 0, roof: 1.41, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "Volkswagen Golf II" by ARDmation (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 3.99, 1.68, 1.4) },
  { id: 'kitsune', name: 'Kitsune 78', blurb: 'A long nose, a straight six and wide arches. Old, light and lively at the back.', ...base, basic: true,
    paint: '#e07a18', mass: 1130, dims: [1.73, 1.3, 4.42], track: 1.4, wheelbase: 2.366, wheelR: 0.345, power: 330, maxForce: 12600, grip: 1.3, downforce: 0.95, drag: 0.36, drive: 'rwd',
    model: { url: './models/kitsune/model.json', wheelY: 0.345, midZ: 0, roof: 1.3, exact: true, wheels: ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'], hide: [], credit: '3D model: "[FREE] Datsun 280Z" by Martin Trafas (Sketchfab), CC BY 4.0. Badges removed.' }, shape: stand('coupe', 4.42, 1.73, 1.3) },
];

CARS.push(...BIKES);
// ground height (local y) and derived look values used by physics/effects
for (const c of CARS) {
  const wcY = c.anchorY - c.rest * (1 - c.sag), g = wcY - c.wheelR, S = c.shape;
  const minBot = Math.min(...S.keys.map((k) => k[2]));
  c.look = { l: S.l, w: S.w, yb: g + minBot, roof: g + (c.model ? c.model.roof : S.roof), deck: g + S.keys[1][1], spoiler: S.spoiler, g, wcY };
}

// ---------- detailed glTF models ----------
const MODELS = {}; // url -> { scene } | { promise } | { error }
let clock = 0; const KEEP = 9; // a phone has room for about this many detailed cars; the ones not seen for longest are let go and fetched again when needed
function trim() {
  const l = Object.entries(MODELS).filter(([, m]) => m.scene).sort((a, b) => a[1].used - b[1].used);
  for (const [url, m] of l.slice(0, Math.max(0, l.length - KEEP))) { delete MODELS[url]; const seen = new Set(); m.scene.traverse((o) => { if (!o.isMesh) return; for (const g of [o.geometry, ...(o.geometry.fine || []), ...(o.geometry.far || [])]) g?.dispose(); if (o.material !== CAST) for (const k in o.material) if (o.material[k]?.isTexture) seen.add(o.material[k]); }); seen.forEach((t) => t.dispose()); }
}
export function modelReady(car) { return !!(car.model && MODELS[car.model.url]?.scene); }
export function loadCarModel(car, onProgress) {
  if (!car.model) return Promise.resolve(null);
  const m = MODELS[car.model.url] || (MODELS[car.model.url] = {}); m.used = ++clock;
  if (m.scene) return Promise.resolve(m.scene);
  // geometry travels packed inside the glTF JSON (see unpack.js), together with the pictures
  if (!m.promise) m.promise = model(car.model.url).then((g) => { m.scene = markWing(car.id, levels(g.scene)); trim(); return m.scene; }).catch((e) => { m.error = e; m.promise = null; throw e; });
  return m.promise;
}
// A light copy of every car (tools/lite.mjs: same shape and colours, no pictures, about 100 KB) stands in until the full one is there. They are never let go.
const LITE = {}; const liteUrl = (car) => car.model.url.slice(0, car.model.url.lastIndexOf('/') + 1) + 'lite.json';
export const liteReady = (car) => !!LITE[car.id]?.scene;
export function loadLite(car) {
  const m = LITE[car.id] ||= {}; if (m.scene || !car.model) return Promise.resolve(m.scene);
  return m.promise ||= Promise.all([model(liteUrl(car)), car.bike && loadRider().catch(() => {})]).then(([g]) => (m.scene = markWing(car.id, shade(levels(g.scene))))).catch((e) => { m.promise = null; throw e; });
}
// A model file holds every piece at several levels of detail (tools/merge.mjs): 0 as modelled, 1 a few millimetres coarser, 2 and 3 for a
// car well down the road, where all the small plain pieces of a part are one, with their colours in the corners. Hang them on the piece they stand for.
const CAST = new THREE.MeshBasicMaterial({ name: 'Cast', side: THREE.DoubleSide }); CAST.visible = false; // seen only by the shadow map, see castPass()
const FAR = new THREE.MeshStandardMaterial({ name: 'Far', vertexColors: true, roughness: 1, metalness: 1 });
function farMat(rims, two) { const m = FAR.clone(); if (two) m.side = THREE.DoubleSide; m.defines.USE_UV = ''; m.defines.LOCAL_PROBE = 1; m.onBeforeCompile = (sh) => { sh.uniforms.uRim = { value: new THREE.Color(rims) }; // uv holds roughness and metalness; 2 more on the metal marks a rim, which takes the player's colour
  sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n\tif ( uv.y > 1.5 ) vColor.xyz *= uRim;').replace('void main() {', 'uniform vec3 uRim;\nvoid main() {');
  sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vUv.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vUv.y > 1.5 ? vUv.y - 2.0 : vUv.y;'); }; m.customProgramCacheKey = () => 'carfar'; return m; }
export function castPass(renderer) { const r = renderer.shadowMap.render; renderer.shadowMap.render = function (...a) { CAST.visible = true; r.apply(this, a); CAST.visible = false; }; }
function levels(scene) {
  const all = []; scene.traverse((o) => { if (o.isMesh) all.push(o); });
  for (const o of all) { const u = o.geometry.userData; if (u.cast) { o.material = CAST; o.name = 'Cast'; o.castShadow = true; continue; } if (u.lod === undefined) { o.castShadow = true; continue; } if (u.lod) { o.name = 'L' + u.lod; o.visible = false; } }
  for (const o of all) { const u = o.geometry.userData; if (!(u.id >= 0) || !o.parent) continue; const main = u.lod === 0 ? o : null; if (main) { const one = all.find((q) => q.parent === o.parent && q.geometry.userData.id === u.id && q.geometry.userData.lod === 1); main.geometry.fine = one ? [o.geometry, one.geometry] : [o.geometry, o.geometry]; if (one) { one.geometry.fine = o.geometry.fine; one.removeFromParent(); } main.name = 'L0'; }
    else if (u.lod === 2) { const three = all.find((q) => q.parent === o.parent && q.geometry.userData.id === u.id && q.geometry.userData.lod === 3); o.geometry.far = [o.geometry, three ? three.geometry : null]; if (three) three.removeFromParent(); } }
  return scene;
}
// A light car throws its shadow with one body and four plain wheels instead of all its pieces.
function shade(scene) {
  const by = new Map(), made = new Map(); scene.traverse((o) => { if (o.isMesh && o.castShadow && o.material !== CAST) { if (!by.has(o.parent)) by.set(o.parent, []); by.get(o.parent).push(o); } });
  for (const [node, list] of by) {
    const wheel = (() => { const b = new THREE.Box3(); for (const o of list) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox); } const s = b.getSize(new THREE.Vector3()); return Math.abs(s.y - s.z) < 0.12 * s.y && s.x < 0.75 * s.y && s.y < 1.4 ? b : null; })(); // round and thin
    const key = list.map((o) => o.geometry.uuid).join(); let g = made.get(key);
    if (!g && wheel) { const s = wheel.getSize(new THREE.Vector3()), c = wheel.getCenter(new THREE.Vector3()); g = new THREE.CylinderGeometry(s.y * 0.497, s.y * 0.497, s.x * 0.96, 24, 1).rotateZ(Math.PI / 2).translate(c.x, c.y, c.z); }
    else if (!g) { const parts = list.map((o) => { const q = new THREE.BufferGeometry(), p = o.geometry; q.setAttribute('position', p.attributes.position.clone()); if (p.index) q.setIndex(p.index.clone()); o.updateMatrix(); return q.applyMatrix4(o.matrix); }); g = parts.length > 1 ? mergeGeometries(parts) : parts[0]; if (!g) continue; }
    made.set(key, g); const c = new THREE.Mesh(g, CAST); c.name = 'Cast'; c.castShadow = true; node.add(c); for (const o of list) o.castShadow = false;
  }
  return scene;
}
// which version of a rival to draw, by its distance: the change is smaller than a dot on the screen
const STEPS = [8, 19, 46];
export function carLevel(mesh, d) {
  const U = mesh.userData, L = U.levels; if (!L) return; let k = U.level ?? 0; while (k < 3 && d > STEPS[k] * 1.06) k++; while (k > 0 && d < STEPS[k - 1] * 0.94) k--; if (k === U.level) return; U.level = k;
  for (const o of L.near) { o.visible = k < 2; if (k < 2) o.geometry = o.geometry.fine[k]; }
  for (const o of L.far) { const g = k >= 2 && o.geometry.far[k - 2]; o.visible = !!g; if (g) { g.far = o.geometry.far; o.geometry = g; } }
}
function finishMat(m, custom, color) { m.color.set(color); coatMat(m, custom.finish); if (custom.finish === 'pearl') { m.iridescence = 0.6; m.iridescenceIOR = 1.5; } }
export { setTint }; export const tintOf = (car, custom) => custom.tint ?? DARK[car.id] ?? TINT;
const DARK = { monarch: 0.88 }, INNER = { brute: /^08_-_Default/, comet: /^INT_Windows/ }; // nothing was modelled behind the first one's windows; the inner sides of double panes are left out
function buildModelCar(car, custom, lite) {
  const M = car.model, src = lite || MODELS[M.url].scene;
  const root = new THREE.Group(), body = src.clone(true); root.add(body);
  body.position.set(0, car.look.wcY - M.wheelY, -M.midZ);
  const mats = new Map(); // clone materials per car so paint can differ
  body.traverse((o) => {
    if (M.hide.includes(o.name)) o.visible = false;
    if (!o.isMesh) return; if (INNER[car.id]?.test(o.material.name)) { o.visible = false; o.geometry.fine = o.geometry.far = undefined; return; }
    o.receiveShadow = false; if (o.material === CAST) return; if (o.material.name.startsWith('Far')) { const two = o.material.name === 'Far2'; o.material = (mats['far' + two] ||= farMat(custom.rims, two)); return; }
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const out = list.map((mt) => {
      if (!mats.has(mt)) {
        let c = mt.clone(); const n = mt.name || '';
        if (n.startsWith('Paint') && !c.isMeshPhysicalMaterial) { // upgrade to a clear-coated paint
          const pm = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(pm, c);
          pm.defines = { STANDARD: '', PHYSICAL: '' }; pm.name = n; c = pm;
        }
        if (n.startsWith('Paint')) { finishMat(c, custom, custom.color); }
        if (!car.bike && PANES.test(n) || c.transmission > 0) { glassMat(c, tintOf(car, custom), car.id); }
        else if (n === 'Glass') { c.transparent = true; c.opacity = 0.38; c.color.set('#0b1016'); c.roughness = 0.02; c.metalness = 0.2; c.depthWrite = false; }
        if (n.startsWith('Rim')) { c.color.set(custom.rims); }
        if (n === 'Brakelight') { if ((c.map || c.emissiveMap) && car.id !== 'wasp') c.emissive?.set('#ff1a2a'); else lampMat(c, true); root.userData.brake = c; }
        if (n === 'RedLens') coverMat(c, true); else if (n === 'Lens' && !car.bike) coverMat(c, false);
        if (n === 'Signallight') { c.color.set('#5a2600'); c.emissiveIntensity = 0.06; } // not blinking now
        if (n === 'Headlight' || n.endsWith('runninglight')) { lampMat(c, false); c.emissiveIntensity = 2; }
        if (car.id === 'ridge' && !n.startsWith('Far')) shellPanes(c, tintOf(car, custom)); if (n === 'Grille') c.roughness = Math.max(c.roughness, 0.6);
        if (!car.bike) { const w = wheelPart(car.id, n); if (w) wheelMat(c, w, car.id !== 'toro'); }
        if (c.isMeshStandardMaterial) c.defines.LOCAL_PROBE = 1; // cars reflect what is around them, see probes in main.js
        mats.set(mt, c);
      }
      return mats.get(mt);
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  { // the lamps this model came without
    const G = lamps(car.id), U = root.userData; for (const k in G || {}) { const red = k === 'red', old = U.brake, m = red && old && !old.map && !old.emissiveMap ? old : lampMat(new THREE.MeshStandardMaterial({ name: red ? 'Brakelight' : 'Headlight', side: THREE.DoubleSide }), red); m.defines.LOCAL_PROBE = 1; m.side = THREE.DoubleSide; if (red) { if (old && old !== m) U.brake2 = m; else U.brake = m; } else m.emissiveIntensity = 2; const o = new THREE.Mesh(G[k], m); o.name = 'Lamps'; body.add(o); }
  }
  fitLamps(car, body, lite); fitWheels(body); if (!car.bike) addPlates(car.id, body);
  root.userData.shared = true; root.userData.lite = !!lite; { const L = { near: [], far: [] }; body.traverse((o) => { if (o.isMesh && o.geometry.fine) L.near.push(o); else if (o.isMesh && o.geometry.far) L.far.push(o); }); if (L.near.length) { root.userData.levels = L; root.userData.level = 0; } }
  root.userData.paint = [...mats.values()].find((m) => (m.name || '').startsWith('Paint')); 
  const underglow = () => {
    if (custom.neonOn) {
      const ng = new THREE.Mesh(new THREE.PlaneGeometry(car.shape.w * 1.5, car.shape.l * 1.12), new THREE.MeshBasicMaterial({ map: glowTex(), color: custom.neon, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      ng.rotation.x = -Math.PI / 2; ng.position.y = car.look.g + 0.02; root.add(ng); root.userData.neon = ng;
    }
  };
  if (car.bike) { bikeParts(root, body, car, custom); underglow(); return root; }
  root.updateMatrixWorld(true);
  root.userData.wheels = [];
  const order = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  M.wheels.forEach((name, i) => {
    const w = body.getObjectByName(name); if (!w) return;
    const [sx, sz] = order[i];
    const piv = new THREE.Group(); piv.position.set(sx * car.track / 2, car.look.wcY, sz * car.wheelbase / 2); root.add(piv);
    const spin = new THREE.Group(); piv.add(spin); root.updateMatrixWorld(true); if (M.exact) { w.getWorldPosition(spin.position).sub(piv.position); spin.updateMatrixWorld(true); } // turns about the wheel's own middle, whatever the axle numbers say
    const pads = w.children.filter((c) => /BrakePad/.test(c.name));
    spin.attach(w); pads.forEach((p) => piv.attach(p));
    root.userData.wheels.push({ piv, spin, w, pads });
  });
  // the model is posed with its front wheels turned: straighten them to match the rear wheels
  const W = root.userData.wheels;
  if (W.length === 4) for (let i = 0; i < 2; i++) {
    const f = W[i], r = W[i + 2], d = r.w.quaternion.clone().multiply(f.w.quaternion.clone().invert());
    f.w.quaternion.premultiply(d); f.w.position.applyQuaternion(d);
    f.pads.forEach((p) => { p.quaternion.premultiply(d); p.position.applyQuaternion(d); });
  }
  fitKit(car, root, body, custom, () => { const pm = new THREE.MeshPhysicalMaterial({ name: 'KitPaint' }); pm.defines = { STANDARD: '', PHYSICAL: '', LOCAL_PROBE: 1 }; finishMat(pm, custom, custom.color); return pm; });
  fitWing(car, root, body, custom); fitHarm(root, body, car.look.g); showWing(root, 0); underglow();
  root.userData.paint = [...mats.values()].find((m) => (m.name || '').startsWith('Paint'));
  if (custom.wrap) dressBoss(root, custom.wrap); // the livery of a boss, see boss.js
  return root;
}

export const PAINTS = ['#c8101c', '#ff6a00', '#ffc400', '#0fa958', '#0094e0', '#1f3fd8', '#6c2bd9', '#e6247e', '#f2f2f0', '#8e969e', '#16171a', '#0d3b2e'];
export const FINISHES = { gloss: 'Gloss', metallic: 'Metallic', matte: 'Matte', chrome: 'Chrome', pearl: 'Pearl' };
export const DEFAULT_CUSTOM = { color: '#c8101c', accent: '#16171a', rims: '#c9ced6', finish: 'metallic', neon: '#00e5ff', neonOn: false, spoiler: true };

// ---------- textures ----------
const TEX = {};
function ctex(key, w, h, draw, srgb = true) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return (TEX[key] = t);
}
const flakeTex = () => ctex('flake', 256, 256, (g, w, h) => {
  g.fillStyle = '#8080ff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const r = 100 + Math.random() * 56, b = 100 + Math.random() * 56; g.fillStyle = `rgb(${r | 0},${b | 0},255)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
}, false);
const treadTex = () => ctex('tread', 64, 512, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000';
  for (let y = 0; y < h; y += 16) { g.fillRect(10, y, 6, 9); g.fillRect(w - 16, y + 8, 6, 9); g.fillRect(28, y + 4, 8, 3); }
  g.fillRect(22, 0, 3, h); g.fillRect(w - 25, 0, 3, h);
}, false);
const grilleTex = () => ctex('grille', 128, 64, (g, w, h) => {
  g.fillStyle = '#050505'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3a3c40'; g.lineWidth = 2;
  for (let y = 0; y < h + 8; y += 8) for (let x = ((y / 8) % 2) * 6; x < w + 12; x += 12) { g.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI * 2; g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 4); } g.stroke(); }
});
const plateTex = () => ctex('plate', 256, 64, (g, w, h) => {
  g.fillStyle = '#f4f4ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d3f8f'; g.fillRect(0, 0, 26, h);
  g.fillStyle = '#16171a'; g.font = 'bold 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SKY 7RX', w / 2 + 12, h / 2 + 2);
  g.strokeStyle = '#16171a'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
});
const lampTex = () => ctex('lamp', 128, 64, (g, w, h) => {
  g.fillStyle = '#222'; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(36, 32, 2, 36, 32, 26); r.addColorStop(0, '#fff'); r.addColorStop(1, '#9aa'); g.fillStyle = r;
  g.beginPath(); g.arc(36, 32, 22, 0, 7); g.fill(); g.beginPath(); g.arc(90, 32, 16, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(6, 54, w - 12, 5);
});

function paintMat(color, finish) {
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25 });
  if (finish === 'metallic' || finish === 'pearl') { m.normalMap = flakeTex(); m.normalScale.set(0.025, 0.025); m.normalMap.repeat.set(6, 6); }
  if (finish === 'gloss') { m.metalness = 0.0; m.roughness = 0.38; }
  if (finish === 'matte') { m.metalness = 0.1; m.roughness = 0.72; m.clearcoat = 0; m.envMapIntensity = 0.6; }
  if (finish === 'chrome') { m.metalness = 1; m.roughness = 0.05; m.clearcoat = 0.4; }
  if (finish === 'pearl') { m.metalness = 0.3; m.iridescence = 0.6; m.iridescenceIOR = 1.5; m.iridescenceThicknessRange = [200, 600]; }
  return m;
}

// ---------- shape helpers ----------
function interp(keys, col) { // Catmull-Rom over keypoints, returns f(zf)
  return (z) => {
    let i = 0; while (i < keys.length - 2 && z > keys[i + 1][0]) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const t = Math.min(1, Math.max(0, (z - k1[0]) / (k2[0] - k1[0] || 1))), t2 = t * t, t3 = t2 * t;
    const p0 = k0[col], p1 = k1[col], p2 = k2[col], p3 = k3[col];
    return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  };
}
const se = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);
// loft a grid of points fn(i along, j around) -> [x,y,z]; closed around if ring, caps ends
function loft(nz, na, fn, { ring = true, caps = ring } = {}) {
  const pos = [], idx = [], uv = [];
  for (let i = 0; i < nz; i++) for (let j = 0; j < na; j++) { pos.push(...fn(i, j)); uv.push(j / (na - 1), i / (nz - 1)); }
  const ja = ring ? na : na - 1;
  for (let i = 0; i < nz - 1; i++) for (let j = 0; j < ja; j++) {
    const a = i * na + j, b = i * na + ((j + 1) % na), c = a + na, d = b + na;
    idx.push(a, b, c, b, d, c);
  }
  if (caps) for (const [i, flip] of [[0, true], [nz - 1, false]]) {
    let cx = 0, cy = 0, cz = 0; for (let j = 0; j < na; j++) { cx += pos[(i * na + j) * 3]; cy += pos[(i * na + j) * 3 + 1]; cz += pos[(i * na + j) * 3 + 2]; }
    const ci = pos.length / 3; pos.push(cx / na, cy / na, cz / na); uv.push(0.5, 0.5);
    for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + ((j + 1) % na); flip ? idx.push(ci, b, a) : idx.push(ci, a, b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildCarMesh(car, custom = DEFAULT_CUSTOM) {
  if (modelReady(car)) return buildModelCar(car, custom); if (liteReady(car)) return buildModelCar(car, custom, LITE[car.id].scene);
  if (car.bike) { const g = new THREE.Group(); g.userData.wheels = []; return g; } // a motorcycle has no stand-in shape
  const S = car.shape, L = car.look, g = L.g, l2 = S.l / 2, hw0 = S.w / 2;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const paint = paintMat(custom.color, custom.finish);
  const accent = new THREE.MeshPhysicalMaterial({ color: custom.accent, roughness: 0.35, metalness: 0.2, clearcoat: 0.6 });
  const carbon = new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.55, metalness: 0.2 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0a0f15', metalness: 0.1, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, transparent: true, opacity: 0.9, envMapIntensity: 1.6 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e8ebef', metalness: 1, roughness: 0.08 });
  const black = new THREE.MeshStandardMaterial({ color: '#08090a', roughness: 0.9 });
  const top = interp(S.keys, 1), bot = interp(S.keys, 2), hwf = interp(S.keys, 3);
  const wz = [car.wheelbase / 2, -car.wheelbase / 2], Ra = car.wheelR + (S.offroad ? 0.1 : 0.05);
  const archBot = (z) => { let b = bot(z / l2); for (const c of wz) { const d = z - c; if (Math.abs(d) < Ra) b = Math.max(b, (L.wcY - g) + Math.sqrt(Ra * Ra - d * d)); } return b; };
  const NZ = 150, NA = 40, n = S.n;
  const bodyPt = (z, a) => {
    const zf = z / l2, T = top(zf), B = archBot(z), cy = (T + B) / 2, hh = (T - B) / 2, hw = hw0 * hwf(zf);
    const c = Math.cos(a), s = Math.sin(a);
    return [hw * se(c, 2 / n), g + cy + hh * se(s, s < 0 ? 2 / 7 : 2 / n), z];
  };
  const beltAt = (z) => { const zf = z / l2, T = top(zf), B = bot(zf); return B + (T - B) * 0.92; };
  const zs = (i) => -l2 + (i / (NZ - 1)) * S.l;
  const shell = new THREE.Mesh(loft(NZ, NA, (i, j) => bodyPt(zs(i), (j / NA) * Math.PI * 2)), paint);
  shell.castShadow = true; body.add(shell);
  // greenhouse
  const [c0, c1, c2, c3] = S.cab.map((v) => v * l2);
  const roofAt = (z) => {
    const b = beltAt(z);
    if (z < c1) return b + (S.roof - b) * Math.sin(Math.min(1, Math.max(0, (z - c0) / (c1 - c0))) * Math.PI / 2) ** 0.7;
    if (z > c2) return b + (S.roof - b) * Math.cos(Math.min(1, Math.max(0, (z - c2) / (c3 - c2))) * Math.PI / 2) ** 0.8;
    return S.roof;
  };
  const cabPt = (z, a, grow = 0) => {
    const zf = z / l2, belt = beltAt(z), hh = Math.max(0.005, roofAt(z) - belt), T = top(zf), B = bot(zf);
    const e = n > 3 ? 2 / 5 : 2 / 3;
    const hwB = hw0 * hwf(zf) * Math.pow(Math.max(0, 1 - Math.pow((belt - (T + B) / 2) / ((T - B) / 2), n)), 1 / n) * 0.98;
    const c = Math.cos(a), s = Math.sin(a);
    let y = hh * se(s, e), x = hwB * se(c, e);
    if (y < 0) y = Math.max(y, -0.12);
    x *= 1 - (S.offroad ? 0.08 : 0.26) * Math.max(0, y / hh);
    return [x * (1 + grow), g + belt + y * (1 + grow) + grow * 0.02, z];
  };
  const NC = 60, zc = (i) => c0 + (i / (NC - 1)) * (c3 - c0);
  const cab = new THREE.Mesh(loft(NC, 36, (i, j) => cabPt(zc(i), (j / 36) * Math.PI * 2)), glass); cab.castShadow = true; body.add(cab);
  const skin = (za, zb, a0, a1, mat, grow = 0.012) => {
    const nz = Math.max(3, Math.ceil((zb - za) / 0.05));
    const m = new THREE.Mesh(loft(nz, 12, (i, j) => cabPt(za + (i / (nz - 1)) * (zb - za), a0 + (j / 11) * (a1 - a0), grow), { ring: false, caps: false }), mat);
    m.material.side = THREE.FrontSide; m.castShadow = true; body.add(m); return m;
  };
  const D = Math.PI / 180;
  skin(c1 - 0.06, c2 + 0.08, 38 * D, 142 * D, paint); // roof
  for (const [a0, a1] of [[18 * D, 40 * D], [140 * D, 162 * D]]) { skin(c2 + 0.02, c3 - 0.02, a0, a1, paint); skin(c0 + 0.03, c1, a0, a1, paint); } // A & C pillars
  const mid = (c1 + c2) / 2 - 0.1;
  for (const [a0, a1] of [[-8 * D, 40 * D], [140 * D, 188 * D]]) skin(mid - 0.05, mid + 0.05, a0, a1, black, 0.006); // B pillars
  for (const [a0, a1] of [[-12 * D, 2 * D], [178 * D, 192 * D]]) skin(c0 + 0.05, c3 - 0.05, a0, a1, chrome, 0.004); // window trim
  // wheel wells (dark liners seen through the arches)
  const wellM = new THREE.MeshStandardMaterial({ color: '#060607', roughness: 1, side: THREE.DoubleSide });
  for (const zz of wz) {
    const wr = Math.min(Ra + 0.01, top(zz / l2) - (L.wcY - g) - 0.05);
    const well = new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, S.w * 0.96, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), wellM);
    well.position.set(0, L.wcY, zz); body.add(well);
  }
  const fz = l2 - 0.02, rz = -l2 + 0.02, nose = (zf) => [top(zf), bot(zf), hw0 * hwf(zf)];
  // front: lamps, grille, splitter, plate
  const lampMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', map: lampTex(), emissive: '#fff4e0', emissiveMap: lampTex(), emissiveIntensity: 1.8, metalness: 0.6, roughness: 0.15 });
  const lensMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0, metalness: 0, transparent: true, opacity: 0.25, clearcoat: 1 });
  {
    const zf = 0.87, [T, , hw] = nose(zf), z = zf * l2;
    for (const sx of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), lampMat); lamp.scale.set(0.21, 0.05, 0.17);
      lamp.position.set(sx * hw * 0.64, g + T - 0.075, z); lamp.rotation.set(-0.35, sx * 0.25, 0); body.add(lamp);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), lensMat); lens.scale.set(0.22, 0.055, 0.18); lens.position.copy(lamp.position); lens.rotation.copy(lamp.rotation); body.add(lens);
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.04), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#e8f4ff', emissiveIntensity: 4 }));
      drl.position.set(sx * hw * 0.62, g + T - 0.13, z + 0.04); drl.rotation.y = sx * 0.3; body.add(drl);
    }
    const [T2, B2, hw2] = nose(0.985);
    const grM = new THREE.MeshStandardMaterial({ map: grilleTex(), roughness: 0.6, metalness: 0.4 });
    const gr = new THREE.Mesh(new THREE.BoxGeometry(hw2 * 1.1, Math.max(0.12, (T2 - B2) * 0.5), 0.08), grM);
    gr.position.set(0, g + B2 + (T2 - B2) * 0.38, fz); body.add(gr);
    for (const sx of [-1, 1]) { const it = new THREE.Mesh(new THREE.BoxGeometry(hw2 * 0.32, Math.max(0.08, (T2 - B2) * 0.3), 0.08), grM); it.position.set(sx * hw2 * 0.78, g + B2 + (T2 - B2) * 0.26, fz - 0.05); body.add(it); }
    const sp = new THREE.Mesh(new THREE.BoxGeometry(hw2 * 2.1, 0.035, 0.2), carbon); sp.position.set(0, g + bot(0.97) - 0.01, fz - 0.06); body.add(sp);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.5 })); pl.position.set(0, g + B2 + (T2 - B2) * 0.72, fz + 0.012); body.add(pl);
  }
  // rear: tail lights, diffuser, exhausts, plate
  {
    const [T, B, hw] = nose(-0.97), z = rz;
    const tl = new THREE.MeshStandardMaterial({ color: '#3a0004', emissive: '#ff1525', emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.3 });
    root.userData.brake = tl;
    const lensR = new THREE.MeshPhysicalMaterial({ color: '#5a0008', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55 });
    const ty = g + T - 0.13, frame = new THREE.MeshStandardMaterial({ color: '#0c0c0e', metalness: 0.5, roughness: 0.3 });
    for (const sx of [-1, 1]) {
      const fr = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.62, 0.15, 0.04), frame); fr.position.set(sx * hw * 0.6, ty, z - 0.005); body.add(fr);
      const main = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.56, 0.05, 0.03), tl); main.position.set(sx * hw * 0.6, ty + 0.035, z - 0.02); body.add(main);
      const low = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.4, 0.025, 0.03), tl); low.position.set(sx * hw * 0.66, ty - 0.035, z - 0.02); body.add(low);
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.03), new THREE.MeshStandardMaterial({ color: '#ddd', emissive: '#fff', emissiveIntensity: 0.4 })); rev.position.set(sx * hw * 0.3, ty - 0.035, z - 0.02); body.add(rev);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.6, 0.13, 0.02), lensR); lens.position.set(sx * hw * 0.6, ty, z - 0.035); body.add(lens);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.6, 0.018, 0.03), tl); bar.position.set(0, ty + 0.035, z - 0.02); body.add(bar);
    const bump = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.9, 0.06, 0.05), carbon); bump.position.set(0, g + B + 0.2, z - 0.01); body.add(bump);
    const df = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.5, 0.12, 0.35), carbon); df.position.set(0, g + B + 0.03, z + 0.1); body.add(df);
    for (let k = -2; k <= 2; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.32), carbon); f.position.set(k * hw * 0.28, g + B + 0.03, z + 0.08); body.add(f); }
    for (const sx of (car.id === 'brute' || car.id === 'ridge') ? [-0.7, 0.7] : [-0.18, 0.18]) {
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.22, 16, 1, true).rotateX(Math.PI / 2), chrome);
      ex.position.set(sx * hw, g + B + 0.1, z - 0.02); body.add(ex);
      const ei = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), black); ei.rotation.y = Math.PI; ei.position.set(sx * hw, g + B + 0.1, z - 0.1); body.add(ei);
    }
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.115), new THREE.MeshStandardMaterial({ map: plateTex(), roughness: 0.5 })); pl.rotation.y = Math.PI; pl.position.set(0, g + B + (T - B) * 0.45, z - 0.012); body.add(pl);
  }
  // side skirts and mirrors
  for (const sx of [-1, 1]) {
    const sk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, car.wheelbase - Ra * 2.2), S.offroad ? chrome : carbon);
    sk.position.set(sx * (hw0 * hwf(0) - 0.01), g + bot(0) + 0.05, 0); body.add(sk);
    const mz = c3 - 0.12, mb = beltAt(mz);
    const mir = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), paint); mir.scale.set(0.11, 0.065, 0.075);
    const [bx] = cabPt(mz, sx > 0 ? 0 : Math.PI); mir.position.set(bx + sx * 0.17, g + mb + 0.1, mz); mir.castShadow = true; body.add(mir);
    const ms = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.04), carbon); ms.position.set(bx + sx * 0.08, g + mb + 0.07, mz); body.add(ms);
    const mg = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.08), chrome); mg.position.set(bx + sx * 0.17, g + mb + 0.1, mz - 0.076); mg.rotation.y = Math.PI; body.add(mg);
  }
  // panel gaps and door handles
  const seamM = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.9 });
  const seam = (z, a0, a1) => {
    const m = new THREE.Mesh(loft(2, 14, (i, j) => { const [x, y, zz] = bodyPt(z + i * 0.012, a0 + (j / 13) * (a1 - a0)); const zf = z / l2, cy = g + (top(zf) + archBot(z)) / 2; return [x * 1.004, cy + (y - cy) * 1.004, zz]; }, { ring: false, caps: false }), seamM);
    body.add(m);
  };
  const doorF = c3 - 0.08, doorR = S.cab[1] < -0.7 ? (c0 + c3) / 2 - 0.1 : c0 + 0.1;
  for (const [a0, a1] of [[-50 * D, 68 * D], [112 * D, 230 * D]]) { seam(doorF, a0, a1); seam(doorR, a0, a1); }
  seam(c3 + 0.1, 40 * D, 140 * D); // bonnet
  if (c0 > -l2 + 0.5) seam(c0 - 0.12, 40 * D, 140 * D); // boot lid
  for (const sx of [-1, 1]) {
    const hz = doorF - 0.55, [hx] = bodyPt(hz, sx > 0 ? 0.35 : Math.PI - 0.35), hy = g + beltAt(hz) - 0.16;
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.16), chrome); hd.position.set(hx + sx * 0.01, hy, hz); body.add(hd);
  }
  // spoiler
  if (custom.spoiler && S.spoiler) {
    const sp = new THREE.Group(), kind = S.spoiler;
    const wingW = S.w * (kind === 2 ? 0.86 : 0.96), hgt = kind === 3 ? 0.26 : kind === 2 ? 0.03 : 0.12;
    const prof = new THREE.Shape(); prof.moveTo(-0.16, 0); prof.quadraticCurveTo(0, 0.05, 0.16, 0.012); prof.lineTo(0.16, -0.005); prof.quadraticCurveTo(0, 0.015, -0.16, -0.012); prof.closePath();
    const wingG = new THREE.ExtrudeGeometry(prof, { depth: wingW, bevelEnabled: false }).translate(0, 0, -wingW / 2).rotateY(Math.PI / 2);
    const wing = new THREE.Mesh(wingG, kind === 3 ? carbon : accent); wing.position.y = hgt; wing.rotation.x = 0.1; sp.add(wing);
    if (kind !== 2) for (const sx of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, hgt, 0.14), carbon); st.position.set(sx * wingW * 0.32, hgt / 2, 0); sp.add(st); }
    for (const sx of [-1, 1]) { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.12, 0.34), carbon); ep.position.set(sx * wingW / 2, hgt + 0.02, 0); sp.add(ep); }
    const zsp = kind === 2 ? c0 + (c1 - c0) * 0.35 : -l2 + 0.22;
    sp.position.set(0, g + (kind === 2 ? roofAt(zsp) - 0.01 : top(zsp / l2) - 0.01), zsp);
    sp.traverse((o) => (o.castShadow = true)); body.add(sp);
  }
  // roof rack + light bar for the off-roader
  if (S.offroad) {
    const lb = new THREE.Mesh(new THREE.BoxGeometry(S.w * 0.62, 0.04, 0.02), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff8e0', emissiveIntensity: 3 })); lb.position.set(0, g + S.roof + 0.08, c2 - 0.04); body.add(lb);
    for (const z of [c1 + 0.1, c2 - 0.3, c2 - 0.1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(S.w * 0.72, 0.04, 0.05), carbon); r.position.set(0, g + S.roof + 0.04, z); body.add(r); }
  }
  // neon underglow
  if (custom.neonOn) {
    const ng = new THREE.Mesh(new THREE.PlaneGeometry(S.w * 1.5, S.l * 1.12), new THREE.MeshBasicMaterial({ map: glowTex(), color: custom.neon, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    ng.rotation.x = -Math.PI / 2; ng.position.y = g + 0.02; root.add(ng); root.userData.neon = ng;
  }
  // wheels
  root.userData.wheels = [];
  const proto = buildWheel(car, custom);
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const piv = new THREE.Group(); piv.position.set(sx * car.track / 2, 0, sz * car.wheelbase / 2);
    const side = new THREE.Group(); side.scale.x = sx; piv.add(side); // mirrored so rims face outwards
    const spin = proto.spin.clone(); side.add(spin); side.add(proto.fixed.clone());
    root.add(piv); root.userData.wheels.push({ piv, spin });
  }
  root.userData.paint = paint;
  return root;
}

function buildWheel(car, custom) {
  const r = car.wheelR, off = !!car.shape.offroad, tw = off ? 0.36 : 0.27, rr = r * (off ? 0.6 : 0.7), h = tw / 2, sh = 0.05;
  const spin = new THREE.Group(), fixed = new THREE.Group();
  // tyre: lathe profile (radius, axial) with bulging sidewalls and rounded shoulders
  const pts = [new THREE.Vector2(rr * 0.97, -h * 0.86)];
  for (let k = 1; k <= 4; k++) { const t = k / 5; pts.push(new THREE.Vector2(rr + (r - sh - rr) * t, -h + 0.01 - Math.sin(t * Math.PI) * 0.012)); }
  for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + (k / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r - sh + Math.cos(a) * sh, -h + sh + Math.sin(a) * sh)); }
  for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r - sh + Math.cos(a) * sh, h - sh + Math.sin(a) * sh)); }
  for (let k = 4; k >= 1; k--) { const t = k / 5; pts.push(new THREE.Vector2(rr + (r - sh - rr) * t, h - 0.01 + Math.sin(t * Math.PI) * 0.012)); }
  pts.push(new THREE.Vector2(rr * 0.97, h * 0.86));
  pts.reverse();
  const tt = treadTex().clone(); tt.needsUpdate = true; tt.repeat.set(1, off ? 3 : 5);
  const tyreM = new THREE.MeshStandardMaterial({ color: '#1b1b1c', roughness: 0.9, side: THREE.DoubleSide, bumpMap: tt, bumpScale: off ? 4 : 1.5 });
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(pts, 56).rotateZ(Math.PI / 2), tyreM); tyre.castShadow = true; spin.add(tyre);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, tw * 0.86, 32, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a3d42', metalness: 0.9, roughness: 0.4, side: THREE.DoubleSide }));
  spin.add(barrel);
  // rim face: disc with spoke cut-outs, extruded with a bevel
  const rimM = new THREE.MeshStandardMaterial({ color: custom.rims, metalness: 0.95, roughness: 0.18 });
  const ns = car.shape.rims || 5, face = new THREE.Shape(); face.absarc(0, 0, rr, 0, Math.PI * 2, false);
  const half = ns >= 10 ? 0.07 : ns >= 7 ? 0.11 : 0.16, r0 = rr * 0.3, r1 = rr * 0.86;
  for (let k = 0; k < ns; k++) {
    const a0 = (k / ns) * Math.PI * 2 + half * (rr / r1) * 1.6, a1 = ((k + 1) / ns) * Math.PI * 2 - half * (rr / r1) * 1.6;
    const b0 = (k / ns) * Math.PI * 2 + half * (rr / (r0 + 0.03)) * 1.3, b1 = ((k + 1) / ns) * Math.PI * 2 - half * (rr / (r0 + 0.03)) * 1.3;
    if (b1 <= b0 || a1 <= a0) continue;
    const hole = new THREE.Path(); hole.absarc(0, 0, r1, a0, a1, false); hole.absarc(0, 0, r0 + 0.03, b1, b0, true); hole.closePath(); face.holes.push(hole);
  }
  const fg = new THREE.ExtrudeGeometry(face, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2, curveSegments: 24 }).rotateY(Math.PI / 2);
  const fm = new THREE.Mesh(fg, rimM); fm.position.x = tw * 0.3; fm.castShadow = true; spin.add(fm);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 8, 40).rotateY(Math.PI / 2), rimM); lip.position.x = tw * 0.4; spin.add(lip);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.6, r0 * 0.7, 0.05, 20).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#111', metalness: 0.8, roughness: 0.3 })); cap.position.x = tw * 0.36; spin.add(cap);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6).rotateZ(Math.PI / 2), rimM); nut.position.set(tw * 0.38, Math.cos(a) * r0 * 0.75, Math.sin(a) * r0 * 0.75); spin.add(nut); }
  // brake disc spins, caliper stays put
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.82, rr * 0.82, 0.03, 32).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8d9196', metalness: 0.9, roughness: 0.35 })); disc.position.x = tw * 0.08; spin.add(disc);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.2), new THREE.MeshStandardMaterial({ color: off ? '#2b2d30' : '#d41f1f', roughness: 0.4, metalness: 0.3 }));
  cal.position.set(tw * 0.14, rr * 0.55, -rr * 0.35); cal.rotation.x = 0.55; fixed.add(cal);
  return { spin, fixed };
}

let _glow;
function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return (_glow = new THREE.CanvasTexture(c));
}

// sync mesh with physics state
export function syncCarMesh(mesh, car) {
  mesh.position.copy(car.pos); mesh.quaternion.copy(car.q); if (mesh.userData.bike) return syncBike(mesh, car); showHarm(mesh, car); showWing(mesh, car.vf ?? car.speed);
  const ws = mesh.userData.wheels;
  car.wheels.forEach((w, i) => {
    const m = ws[i]; if (!m) return; m.piv.position.y = w.local.y - w.len;
    m.piv.rotation.y = w.front ? car.steer + (car.caster || 0) : 0; m.spin.rotation.x = w.spin;
  });
}
