// The moving parts of a motorcycle: everything hangs on a frame that can lie over on the line between its tyres, lift its front wheel round the
// back one (or the other way round), and turns its fork about the steering axis.
import * as THREE from 'three'; import { Rider, loadRider, riderReady } from './rider.js';
const REST = 0.17, _q = new THREE.Quaternion(), UPY = new THREE.Vector3(0, 1, 0);
export function bikeParts(root, body, car, custom) {
  const S = car.bike, lay = new THREE.Group(), tip = new THREE.Group(), inn = new THREE.Group(), fork = body.getObjectByName('Fork'), wf = body.getObjectByName('WheelFront'), wr = body.getObjectByName('WheelRear'); lay.name = 'Lay'; lay.position.y = car.look.g; root.add(lay); lay.add(tip); tip.add(inn); body.position.set(0, 0, 0); inn.add(body); root.updateMatrixWorld(true);
  const hub = (w, on) => { const s = new THREE.Group(); s.position.copy(w.position); if (on) { on.attach(w); s.position.copy(w.position); s.quaternion.copy(w.quaternion); on.add(s); } else w.parent.add(s); s.updateMatrixWorld(true); const spin = new THREE.Group(); s.add(spin); spin.updateMatrixWorld(true); spin.attach(w); return { piv: s, spin, w, pads: [] }; };
  const F = hub(wf, fork), R = hub(wr); root.userData.wheels = []; root.userData.tilt = inn; const stand = new THREE.Group(), leg = new THREE.Mesh(LEG(), new THREE.MeshStandardMaterial({ color: '#1d1f22', roughness: 0.5, metalness: 0.7, name: 'Stand' })); stand.add(leg); stand.visible = false; leg.castShadow = true; inn.add(stand);
  root.userData.bike = { S, lay, tip, inn, fork, f0: fork.quaternion.clone(), F, R, stand, color: custom.color, rider: null };  if (riderReady()) mount(root); else loadRider().catch(() => {}); parkBike(root); return root;
}
function mount(mesh) { const b = mesh.userData.bike; b.rider = new Rider(b.S, b.color); b.inn.add(b.rider.root); b.rider.root.visible = false; }
let _leg = null; const LEG = () => (_leg ||= (() => { const a = new THREE.Vector3(0.07, 0.30, -0.02), b = new THREE.Vector3(0.235, 0.046, -0.08), d = b.clone().sub(a), g = new THREE.CapsuleGeometry(0.012, d.length(), 3, 8); g.applyQuaternion(_q.setFromUnitVectors(UPY, d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; })());
export function parkBike(mesh) { const b = mesh.userData.bike; if (!b) return; b.lay.rotation.set(0, 0, -REST); b.lay.position.x = 0; b.tip.rotation.x = 0; b.fork.quaternion.copy(b.f0).multiply(_q.setFromAxisAngle(UPY, 0.42)); b.stand.visible = true; if (b.rider) b.rider.root.visible = false; }
export function syncBike(mesh, car) { // called for every picture
  const b = mesh.userData.bike, S = b.S, k = car.bk, W = car.wheels, hub = (i) => W[i].local.y - W[i].len - W[i].r, f = (hub(0) + hub(1)) / 2, r = (hub(2) + hub(3)) / 2; b.lay.position.y = (f + r) / 2; b.F.spin.rotation.x = W[0].spin * W[0].r / S.rf; b.R.spin.rotation.x = W[2].spin * W[2].r / S.rr;
  if (car.ridden === false || !k) { parkBike(mesh); return; } const l = k.lean, w = k.whl; b.stand.visible = false;
  b.lay.rotation.set(Math.atan2(r - f, S.wb), 0, -l); b.lay.position.y += 0.07 * (1 - Math.cos(l)) + 0.14 * Math.sin(l) ** 8; b.tip.position.set(0, w >= 0 ? S.rr : S.rf, (w >= 0 ? -0.5 : 0.5) * S.wb); b.inn.position.copy(b.tip.position).negate(); b.tip.rotation.x = -w; const st = k.steer * 0.85 - l * 0.04; b.fork.quaternion.copy(b.f0).multiply(_q.setFromAxisAngle(UPY, st));
  if (!b.rider && riderReady()) mount(mesh);
  if (b.rider) { b.rider.root.visible = true; const now = performance.now(), dt = Math.min(0.05, Math.max(0.001, (now - (b.t || now)) / 1000)); b.t = now; b.rider.level(mesh.userData.level || 0, b.eyes); b.rider.pose({ ...k, eyes: b.eyes, steer: st, tuck: b.eyes ? k.tuck * 0.3 : k.tuck }, dt); }
}
export function rideGhost(mesh, lean) { const b = mesh.userData.bike; mesh.userData.lean = lean; b.lay.rotation.set(0, 0, -lean); b.stand.visible = false; b.fork.quaternion.copy(b.f0); if (!b.rider) return; b.rider.root.visible = true; b.rider.level(2); b.rider.pose({ lean, whl: 0, tuck: 0.4, foot: 0, hang: Math.max(-1, Math.min(1, lean / 0.75)), steer: 0 }); } // the ghost of a best time
