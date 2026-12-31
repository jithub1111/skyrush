import { Fuel, BRANDS } from './fuel.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Environment, SKIES, U, even, SOUND } from './env.js'; // first: it patches the shared shader code
import { useLanes, buildPath, buildTrackMeshes, trackMaterials, setGateMat } from './track.js';
import { World, Car, DEFAULT_TUNE, WET } from './physics.js';
import { rideGhost } from './bike.js'; import { Mount } from './mount.js';
import { CARS, PAINTS, FINISHES, DEFAULT_CUSTOM, buildCarMesh, setTint, tintOf, syncCarMesh, loadCarModel, loadLite, liteReady, modelReady, carLevel, castPass } from './cars.js';
import { City } from './city.js';
import * as Land from './land.js';
import { Turf, GANGS, allRaces as turfRaces, trackOf, sizeOf, turfSpot, findSpots } from './turf.js';
import { renderTurf } from './turfmap.js';
import { STARTER, FIELD, SLOW, forSale, tierOf, priceOf, stock, rival, bossSpec, bossParts } from './market.js'; import { fill as fillPics, renderFound, renderHead, renderCars, racers } from './takeover.js'; import { LOOKS as BOSS } from './boss.js';
import { Outlands } from './outland.js';
import { Lawn } from './green.js';
import { PRESETS } from './tracks.js';
import { Editor } from './editor.js';
import { Bot, pull } from './bots.js';
import { collideCars } from './collide.js';
import { planSpeeds, racingLine, LineGuide } from './raceline.js';
import { Wheel, readRoad, BARS } from './steer.js';
import { Skills } from './skills.js';
import { flight } from './air.js';
import { Net, WEB, NetCar, pack, skin, newCode, clean, CODE } from './net.js';
import { loadFleet } from './fleet.js';
import { Folk } from './folk.js';
import { Life } from './life.js'; import { Stroll } from './stroll.js';
import { Traffic, openRoad } from './traffic.js';
import { Parked } from './parked.js';
import { setupApp, fillScreen, installed } from './app.js';
import { Police } from './police.js';
import { Chase, HEAD, sides, grid, unit, coat } from './chase.js';
import { policeKit } from './livery.js';
import { Rewind } from './rewind.js';
import { Place } from './place.js';
import { Replay } from './replay.js';
import { Director, INTRO } from './director.js';
import { Career, allEvents, targets, medal, pace } from './career.js'; import { Shop, ownParts, kitFor } from './tuning.js';
import * as events from './events.js';
import { TYPES, icon, renderCareer, renderTracks, renderParts, renderResults, badge, goalsHtml, goalText, fitted, rating, pic, PadMenu } from './ui.js';
import * as CITYMATS from './citymats.js';
import { Effects, Streaks } from './effects.js';
import { Rings } from './rings.js';
import { Takedowns } from './takedown.js';
import { WetPass, Rain, Storm } from './weather.js';
import { Show, planStands } from './show.js';
import { DOWNTOWN } from './downtown.js';
import { Roam, TOUR, useLife } from './roam.js';
import { Estates, homeOf, out as houseOut } from './estate.js';
import { Map2, small as smallMap } from './roammap.js';
import { Crew } from './crew.js';
import { Drifts, Clips, driftSpot, findLines } from './drift.js';
import { Sound } from './sound.js';
import { House, STYLES } from './house.js';
import { Cast } from './cast.js';
import { keysLost, mayPress, Look, onKeysLost, Walk } from './walk.js';
import { Drink, Pour } from './drink.js';
import { Safe } from './safe.js';
import { Piano } from './piano.js';
import { decor } from './decor.js';
import { PEOPLE, FITS, loadPerson, loadFit } from './person.js';
import { Swim } from './swim.js';
import { Closet } from './closet.js';
import { Depart, Trip } from './depart.js';
import { Enter } from './enter.js';
import { Ride } from './lift.js';
import { Cabin } from './cabin.js'; import { Mirror } from './mirror.js'; import { Helmet } from './helmet.js';
import { bays, pictures, Picker } from './bays.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('skyrush.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('skyrush.' + k, JSON.stringify(v)); } catch { } },
};
const profile = Object.assign({ car: 'comet', custom: {}, tune: {}, quality: 'high', units: 'kmh', ghost: true, sound: true, fx: 1, mus: 0.6, vib: 1, rush: 1, line: 1, diff: 'normal', autoGas: false, intro: true, qType: 'race', grid: 3 }, store.get('profile', {}));
{ // progress carried over from the claude.ai version, see packMe. It never replaces progress that is further along.
  const m = /^#me=([\w-]{8,90000})$/.exec(location.hash); if (m) { try { const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))), (k, v) => (typeof v === 'string' ? v.replace(/[<>"'&`]/g, '') : v)), xp = (c) => (c && typeof c.xp === 'number' ? c.xp : 0); if (o && typeof o === 'object' && xp(o.career) >= xp(store.get('career', null))) { for (const k of ['profile', 'career', 'best', 'tracks', 'turf']) if (o[k] && typeof o[k] === 'object') store.set(k, o[k]); Object.assign(profile, store.get('profile', {})); } } catch { /* not a link of ours */ } history.replaceState(null, '', location.pathname); globalThis.__toMp = true; }
}
const career = new Career(store), shop = new Shop({ career });
// In the career the player has a car, a garage and a racer of their own. While it is on, these names stand for the ones kept with the career, so the
// garage, the city and the wardrobe need not know about it; what is saved with the profile stays the free game's
{ const free = {}, NAMES = { car: 'ride', bays: 'bays', loan: 'loan', who: 'who', kind: 'kind' }; for (const k in NAMES) { free[k] = profile[k]; Object.defineProperty(profile, k, { enumerable: true, get: () => (career.on ? career.d[NAMES[k]] : free[k]), set(v) { if (career.on) { career.d[NAMES[k]] = v; career.save(); } else free[k] = v; } }); } Object.defineProperty(profile, 'toJSON', { value() { return { ...this, ...free }; } }); }
const saveProfile = () => store.set('profile', profile), fleet = () => (career.on ? CARS.filter((c) => career.owns(c.id)) : CARS);
const fmt = (t) => { if (t == null || !isFinite(t)) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(2).padStart(5, '0')}`; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- renderer & scene ----------
const canvas = $('gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('ldText').textContent = 'This game needs WebGL. Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration on.'; throw e; }
renderer.toneMapping = THREE.NoToneMapping; // tone mapping happens once, in the final pass
renderer.debug.checkShaderErrors = /^(localhost|127\.)/.test(location.hostname); // reading every program's report back takes a phone longer than it is worth
castPass(renderer);
// Something new in the city (a safe house that has just arrived) is laid into the shadow picture of the whole city piece by piece. Taking that picture
// anew means drawing every building at once, some seven million triangles.
const casts = [], EMPTY = new THREE.Group(), weight = (o) => (o.geometry.index || o.geometry.attributes.position).count / 3 * (o.isInstancedMesh ? o.count : 1); { const r = renderer.shadowMap.render; renderer.shadowMap.render = function (lights, sc, cam) { if (casts.hold) return; if (!casts.length && !casts.blank) { r.call(this, lights, sc, cam); return; } const far = env.far, blank = casts.blank && far.shadow.map; if (blank) far.shadow.needsUpdate = false; r.call(this, lights, sc, cam); if (blank) { casts.blank = false; far.shadow.needsUpdate = true; r.call(this, [far], EMPTY, cam); far.shadow.needsUpdate = false; } if (!casts.length || !far.shadow.map) return;
  let n = 0; do { const o = casts.shift(); if (!o.parent || !o.castShadow) continue; const clear = renderer.clear, v = o.visible; renderer.clear = () => {}; o.visible = far.shadow.needsUpdate = true; try { r.call(this, [far], o, cam); } finally { renderer.clear = clear; o.visible = v; far.shadow.needsUpdate = false; } n += weight(o); } while (leave.on && casts.length && n < 2e5); }; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const PHONE = matchMedia('(pointer:coarse)').matches;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.3, 14000);
const env = new Environment(scene, renderer);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
for (const t of [composer.renderTarget1, composer.renderTarget2]) t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
composer.addPass(new RenderPass(scene, camera));
const wetPass = new WetPass(camera); composer.addPass(wetPass); wetPass.sun = env;
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.66, 1.0); composer.addPass(bloom);
{ const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('varying vec2 vUv;', 'varying vec2 vUv; ' + SOUND).replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = vec4(sound(texture2D( tDiffuse, vUv ).rgb), 1.0);'); }
// Motion blur: every dot is smeared along the way it really went since the last picture, worked out from its depth and from where the camera was. Cars have
// their own movement, so the one you follow stays sharp while the road streaks past. mA: from a dot of the screen to where it was; mB, mC: the same for what lies in the box of a car.
const MOB = PHONE ? 3 : 5, still = {
  m4: () => new THREE.Matrix4(), was: null, at: new THREE.Vector3(), look: new THREE.Vector3(), cars: new WeakMap(),
  step(cam, dt, on, list, long = 0) { // just before the picture is drawn
    const u = finalPass.uniforms, a = (_mA.copy(cam.matrixWorld)), look = _mv.set(0, 0, -1).transformDirection(a), ok = on && this.was && dt > 0.001 && this.at.distanceToSquared(cam.position) < 150 && look.dot(this.look) > 0.9; let n = 0;
    _mB.multiplyMatrices(a, cam.projectionMatrixInverse); // from the screen to the world
    if (ok) { u.mA.value.multiplyMatrices(this.was, _mB); u.mob.value = Math.min(1.6, (1 / 130 + long) / dt); u.mZ.value.set(cam.projectionMatrix.elements[14], cam.projectionMatrix.elements[10]); } else u.mob.value = 0;
    for (const [m, L] of on ? list : []) { if (!m) continue; m.updateMatrixWorld(); let w = this.cars.get(m); if (!w) this.cars.set(m, (w = { m: this.m4(), t: -1 }));
      if (ok && n < MOB && m.position.distanceToSquared(cam.position) < 8000) { _mC.copy(m.matrixWorld).invert().multiply(_mB); u.mB.value[n].copy(_mC); u.mC.value[n].multiplyMatrices(this.was, w.t === this.tick ? w.m : m.matrixWorld).multiply(_mC); u.mS.value[n].set(L.w / 2 + 0.2, L.l / 2 + 0.25, L.g + 0.05); n++; } w.m.copy(m.matrixWorld); w.t = this.tick + 1; }
    u.mN.value = n; this.tick++; this.at.copy(cam.position); this.look.copy(look); (this.was ||= this.m4()).multiplyMatrices(cam.projectionMatrix, _mD.copy(a).invert()); if (!on) this.was = null;
  }, tick: 0 }, _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4(), _mC = new THREE.Matrix4(), _mD = new THREE.Matrix4(), _mv = new THREE.Vector3();
// final pass: speed blur towards the edges, filmic tone curve, colour grade, vignette and a little film grain
const finalPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, exposure: { value: 1 }, blur: { value: 0 }, time: { value: 0 }, aspect: { value: 1 }, sat: { value: 1.14 }, con: { value: 0.22 }, wetLens: { value: 0 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, sunP: { value: new THREE.Vector3() }, tDepth: { value: null }, mob: { value: 0 }, mZ: { value: new THREE.Vector2() }, mN: { value: 0 }, mA: { value: still.m4() }, mB: { value: Array.from({ length: MOB }, still.m4) }, mC: { value: Array.from({ length: MOB }, still.m4) }, mS: { value: Array.from({ length: MOB }, () => new THREE.Vector3()) }, px: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float con, exposure, blur, time, aspect, sat; uniform float wetLens; uniform vec3 lift, gain, sunP; uniform vec2 px; varying vec2 vUv; uniform sampler2D tDepth; uniform float mob; uniform vec2 mZ; uniform int mN; uniform mat4 mA, mB[${MOB}], mC[${MOB}]; uniform vec3 mS[${MOB}];
    vec2 went(float z) { vec4 s = vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0), q = mA * s; for (int i = 0; i < ${MOB}; i++) { if (i >= mN) break; vec4 b = mB[i] * s; vec3 o = b.xyz / b.w; if (abs(o.x) < mS[i].x && abs(o.z) < mS[i].y && o.y > mS[i].z && o.y < 2.1) { q = mC[i] * s; break; } }
      if (q.w <= 0.0) return vec2(0.0); vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * mob; float l = length(v * vec2(aspect, 1.0)); return v * min(1.0, 0.045 / max(l, 1e-5)); }
    vec3 aces(vec3 c) { c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c; c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
      return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
    float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main(){ vec2 d = vUv - vec2(0.5, 0.52); float r = length(d * vec2(min(aspect, 1.6), 1.0)); float k = blur * smoothstep(0.22, 0.95, r);
      vec2 uv = vUv; float dr = 0.0; if (wetLens > 0.01) { vec2 q = vUv * vec2(11.0 * aspect, 11.0); q.y += time * 0.05; vec2 i = floor(q), f = fract(q) - 0.5; float a = h(i + 3.1), b = h(i + 17.7), life = fract(time * 0.23 + a * 7.0); f -= (vec2(a, b) - 0.5) * 0.5; float R = (0.05 + 0.08 * b) * step(0.74, h(i + 41.0)) * smoothstep(1.0, 0.75, life) * smoothstep(0.0, 0.03, life), l = length(f * vec2(1.0, 0.85)); // drops on the camera glass, kept to the edges
        if (l < R) { float m = wetLens * smoothstep(0.38, 0.62, r); float e = smoothstep(R, R * 0.35, l); dr = m * e; uv = vUv - f / R * e * 0.022 * m; } }
      vec3 c = mix(texture2D(tDiffuse, vUv).rgb, texture2D(tDiffuse, uv).rgb, 0.6 * step(0.01, dr)); float ca = r * r * 0.0022; c.r = mix(c.r, texture2D(tDiffuse, uv - d * ca * 2.0).r, step(dr, 0.01)); c.b = mix(c.b, texture2D(tDiffuse, uv + d * ca * 2.0).b, step(dr, 0.01));
      float mv = 0.0; if (mob > 0.0 && dr < 0.01) { float z = texture2D(tDepth, vUv).r; vec2 v = went(z); mv = length(v / px) * 0.75; // in dots
        if (mv > 1.2) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), w = 1.0, far = mZ.x / (z * 2.0 - 1.0 + mZ.y); for (int i = 0; i < ${PHONE ? 5 : 8}; i++) { vec2 u = vUv + v * ((float(i) + j) / ${PHONE ? '5.0' : '8.0'} - 0.5); float zs = mZ.x / (texture2D(tDepth, u).r * 2.0 - 1.0 + mZ.y), a = smoothstep(0.72, 0.9, zs / far); c += min(texture2D(tDiffuse, u).rgb, vec3(6.0)) * a; w += a; } c /= w; } } // what stands in front does not smear over what lies behind
      if (k > 0.002 && dr < 0.01) { float j = h(gl_FragCoord.xy + time) - 0.5, w = 1.0; for (int i = 1; i < 8; i++) { vec2 u = vUv - d * k * (float(i) + j) / 7.0; c += min(texture2D(tDiffuse, u).rgb, vec3(2.2)); w += 1.0; } c /= w; }
      if (k <= 0.004 && mv < 1.5 && dr < 0.01) { vec3 bl = texture2D(tDiffuse, vUv + px).rgb + texture2D(tDiffuse, vUv - px).rgb + texture2D(tDiffuse, vUv + vec2(px.x, -px.y)).rgb + texture2D(tDiffuse, vUv + vec2(-px.x, px.y)).rgb; vec3 lo = min(c, 4.0 - 0.0 * c); c = max(c + clamp((lo - min(bl * 0.25, vec3(4.0))) * 0.45, -0.25 * c, 0.25 * c + 0.01), 0.0); } // crisper detail
      if (sunP.z > 0.01) { vec2 sd = (sunP.xy - vUv); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); vec3 sh = vec3(0.0); float w = 1.0; for (int i = 0; i < 16; i++) { vec2 u = vUv + sd * (float(i) + j) / 16.0; if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) sh += clamp(texture2D(tDiffuse, u).rgb - 1.5, 0.0, 3.0) * w; w *= 0.93; }
        c += sh / 16.0 * sunP.z * exp(-length(sd * vec2(aspect, 1.0)) * 1.4); } // light shafts from a low sun
      c = aces(c * exposure * 1.55); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(0.41666)) - 0.055, step(0.0031308, c));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, sat); c = mix(c, c * c * (3.0 - 2.0 * c), con);
      c = c * gain + lift * (1.0 - l) + mix(vec3(-0.008, 0.001, 0.010), vec3(0.010, 0.003, -0.008), l); c *= mix(0.80, 1.0, smoothstep(0.98, 0.35, r)); c += (h(gl_FragCoord.xy + fract(time) * 91.0) - 0.5) * 0.014;
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`,
});
composer.addPass(finalPass); finalPass.uniforms.tDepth.value = composer.renderTarget2.depthTexture;
{ const draw = composer.render; composer.render = function (dt) { this.writeBuffer = this.renderTarget1; this.readBuffer = this.renderTarget2; draw.call(this, dt); }; } // the world always goes into the second picture, see smooth()
if (!profile.look3) { profile.look3 = 1; if (matchMedia('(pointer:coarse)').matches) profile.res = profile.resTop = 1; } // the game got lighter: every phone starts sharp again
if (!profile.look4) { profile.look4 = 1; for (const l of [profile.look, ...Object.values(profile.looks || {})]) if (l && (l.floor2 === 'bianco' || l.floor2 === 'oak')) l.floor2 = l.floor2 === 'oak' ? 'planks' : 'parquet'; } // the rooms upstairs got wooden floors
let resScale = Math.max(0.55, Math.min(1, profile.res || 1)); // the sharpness this device managed last time
function applyQuality() {
  const hi = profile.quality === 'high';
  const sm = hi ? (PHONE ? 2048 : 4096) : 1024, fm = hi && !PHONE ? 4096 : 2048; if (env.sm !== sm) { env.sm = sm; env.setShadowSize(sm, fm); }
  bloom.enabled = hi; wetPass.enabled = hi; wetPass.m.defines.STEPS = PHONE ? 15 : 22; wetPass.m.needsUpdate = true; wetPass.ao.defines.N = PHONE ? 6 : 9; wetPass.ao.defines.RAYS = PHONE ? 7 : 14; wetPass.ao.needsUpdate = true; city.near = hi ? (PHONE ? 520 : 900) : 300; city.fine = hi ? (PHONE ? 75 : 130) : 45; for (const t of [composer.renderTarget1, composer.renderTarget2]) smooth(t); sized = false;
}
// The world is drawn into the second of the two pictures and every full-size effect into the first, so only the second needs its edges smoothed.
const smooth = (t) => { const n = (profile.quality === 'high' && !lite || home.on > 1) && t !== composer.renderTarget1 ? (PHONE ? 2 : 4) : 0; if (t.samples !== n) { t.samples = n; t.dispose(); } };
// Changing the size of the canvas wipes it. That only ever happens at the start of a frame, which then draws the picture
// again before the screen shows it. Doing it after drawing, or between frames, shows as a black flash.
let sized = false;
// At home nothing races by, so a picture may take longer there and be sharper than on the road, most of all at the wardrobe, where people are seen from close.
// It has its own measure: on 1 = walking about, 2 = at the wardrobe; s: how sharp, top: sharper than this was too slow
const home = { on: 0, s: [1, ...(profile.sharp || (profile.quality === 'high' ? [0.85, 1] : [0.6, 0.75]))], top: [1, 1, 1], avg: 16, t: 0,
  go(on) { if (on === this.on) return; this.on = on; this.avg = rhythm.ms; this.t = -900; sized = false; [composer.renderTarget1, composer.renderTarget2].forEach(smooth); },
  frame(ms) { const k = this.on; if (!k || ms > 200) return; this.t += ms; if (this.t < 0) return; this.avg += (ms - this.avg) * 0.05; if (this.t < 1600) return; const s = this.s[k], slow = this.avg > rhythm.ms * (k > 1 ? 2.3 : 1.45); if (slow && s > 0.5) { this.top[k] = s - 0.05; this.s[k] = Math.max(0.5, s - 0.15); } else if (this.avg < rhythm.ms * 1.12 && s + 0.12 <= this.top[k]) this.s[k] = s + 0.12; else return; this.t = -400; sized = false; profile.sharp = this.s.slice(1); saveProfile(); },
  ratio() { return Math.min(devicePixelRatio, PHONE ? 1.6 : 2) * this.s[this.on]; } };
function resize() {
  const w = innerWidth, h = innerHeight; sized = true; const road = Math.min(devicePixelRatio, profile.quality === 'high' ? (PHONE ? 1.6 : 2) : 1) * resScale; renderer.setPixelRatio(home.on ? Math.max(road, home.ratio()) : road); renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix(); finalPass.uniforms.aspect.value = w / h;
}
addEventListener('resize', () => { sized = false; });
// keep it smooth: if frames stay slow, draw fewer pixels. It never sharpens again during a race, only before the next one,
// so the picture cannot swing back and forth between two sizes.
// A phone that saves power shows only 30 pictures a second, whatever it has to draw. That is measured by letting a few pictures pass
// undrawn, so it is not mistaken for a phone that can not keep up.
const rhythm = { n: 0, l: [], ms: 16.7, start() { this.n = 9; this.l.length = 0; }, idle(ms) { if (this.n <= 0) return false; this.l.push(ms); if (--this.n === 0) { const l = this.l.slice(2).sort((a, b) => a - b), m = l[l.length >> 1]; this.ms = m > 29 && m < 38 ? 33.4 : 16.7; } return true; } };
let ftAvg = 16, ftT = 0, lite = false; // lite: reflections and edge smoothing off, the last step for a slow phone
function autoResolution(ms) {
  if (mode !== 'race' || ms > 200 || race?.count > 0 || race?.intro > 0) return; ftAvg += (ms - ftAvg) * 0.04; ftT += ms; if (ftT < 2500) return;
  if (ftAvg > rhythm.ms * 1.38 && resScale > 0.55) { profile.resTop = resScale - 0.04; resScale = Math.max(0.55, resScale - 0.18); sized = false; } else if (ftAvg > rhythm.ms * 1.8 && !lite) { lite = true; [composer.renderTarget1, composer.renderTarget2].forEach(smooth); } else return;
  ftT = 0; profile.res = resScale; saveProfile();
}
function sharpen() { // before a race: a little sharper again when the last one ran with time to spare
  if (ftT > 2500 && ftAvg < rhythm.ms + 1.3 && resScale < 1) { const top = Math.min(1, (profile.resTop || 1)); if (resScale < top) { resScale = Math.min(top, resScale + 0.08); sized = false; } else profile.resTop = Math.min(1, top + 0.02); profile.res = resScale; saveProfile(); } ftT = 0; ftAvg = rhythm.ms;
}

const city = new City(scene); const fuel = new Fuel(city); const folk = new Folk(scene, city);
city.baking = () => env.far.shadow.needsUpdate;
const world = new World(), show3d = new Show(scene), rings = new Rings(scene);
trackMaterials();

// ---------- reflections ----------
// Photographs of the real surroundings taken along the track (one per frame until done); the cars reflect the nearest one.
const probes = {
  list: [], old: [], cam: null, cur: null, on: null,
  // the cars keep the last picture until a new one is there: one that has been thrown away reads as black
  reset() { for (const p of this.list) if (p.rt) { if (p === this.on) this.old.push(p.rt); else p.rt.dispose(); } this.list = []; this.cur = this.on = this.job = null; if (!path) return; const S = path.samples, n = PHONE ? 8 : 12; for (let i = 0; i < n; i++) { const s = S[Math.min(S.length - 1, Math.floor((i + 0.12) * S.length / n))]; this.list.push({ p: s.p.clone().addScaledVector(s.U, 1.6), t: s.T || s.F, rt: null }); } },
  update() {
    const pose = mode === 'menu' && carMesh?.visible; if ((mode !== 'race' && !pose) || !env.lit || app.skip) return;
    let best = null, bd = 1e12; for (const p of this.list) { const d = p.p.distanceToSquared(car.pos); if (d < bd) { bd = d; best = p; } }
    const todo = this.job || (best && !best.rt ? best : pose ? null : this.list.find((p) => !p.rt)); if (todo) this.shoot(todo);
    if (best?.rt && this.cur !== best) { this.cur = this.on = best; const l = Math.hypot(best.t.x, best.t.z) || 1; U.pra.value.set([best.p.x, best.p.y, best.p.z, l > 0.3 ? 1 : 0]); U.prb.value.set([best.t.x / l, best.t.z / l, curTrack?.west ? 70 : 20, 1.6]); for (const m of [carMesh, ...bots.map((b) => b.mesh), ...police.units.map((b) => b.mesh), ...life.actors.filter((a) => !a.plain).map((a) => a.mesh)]) this.apply(m); for (const rt of this.old) rt.dispose(); this.old.length = 0; }
  },
  apply(mesh) { if (!mesh || !this.cur) return; mesh.traverse((o) => { if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.isMeshStandardMaterial) { if (!m.defines.LOCAL_PROBE) { m.defines.LOCAL_PROBE = 1; m.needsUpdate = true; } m.envMap = this.cur.rt.texture; } }); },
  shoot(p) {
    if (!this.cam) { this.crt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }); this.cam = new THREE.CubeCamera(1, 9000, this.crt); }
    // one side of the cube per frame, so taking the pictures never holds up the race
    if (this.job !== p) { this.job = p; this.face = 0; this.cam.position.copy(p.p); this.cam.updateMatrixWorld(); if (this.cam.coordinateSystem !== renderer.coordinateSystem) { this.cam.coordinateSystem = renderer.coordinateSystem; this.cam.updateCoordinateSystem(); } this.cam.updateMatrixWorld(true); }
    if (this.face < 6) {
      const hide = [carMesh, ghostMesh, ...bots.map((b) => b.mesh), ...police.units.map((b) => b.mesh), ...traffic.mesh, traffic.glow, guide.o, ...(folk.mesh || []).flat(), ...city.small()].filter((m) => m?.visible); hide.forEach((m) => (m.visible = false)); const au = env.near.shadow.autoUpdate; env.near.shadow.autoUpdate = false;
      city.around(true); renderer.setRenderTarget(this.crt, this.face); renderer.clear(); renderer.render(scene, this.cam.children[this.face]); renderer.setRenderTarget(null); this.face++; city.around(false); env.near.shadow.autoUpdate = au; hide.forEach((m) => (m.visible = true)); return;
    }
    this.job = null;
    p.rt = even(env.pmrem.fromCubemap(this.crt.texture));
  },
};

// ---------- track handling ----------
const outland = new Outlands(scene, city, PHONE), lawn = new Lawn(scene, city, PHONE), _look = new THREE.Vector3(), west = (on) => { outland.show(on); world.land = on ? Land : null; }; // the hills beyond the old city: free roam and the gangs' races
const app = { outland, west, scene, camera, renderer, world, city, store, $, esc, fmt, profile };
let path = null, trackGroup = null, curTrack = null, curMats = null;
function disposeGroup(g) { if (!g) return; scene.remove(g); g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
function loadTrack(track, opts = {}) {
  disposeGroup(trackGroup);
  const mats = curMats = trackMaterials(track.theme);
  path = buildPath(track, { runoff: opts.runoff }); curTrack = track;
  trackGroup = buildTrackMeshes(path, mats, opts); scene.add(trackGroup);
  world.path = path; if (track.west) outland.ready(path.samples[0].p.x, path.samples[0].p.z); path.stands = track.west ? [] : planStands(path); world.setBuildings(city.cull(path)); show3d.build(path, world, track.theme || { a: '#ff7b00', b: '#00e5ff' }); rings.build(path, track.theme || { a: '#ff7b00', b: '#00e5ff' }); env.coverTrack(path); probes.reset();
  drawMiniBase();
  return path;
}
// a road that was prepared elsewhere takes the place of the old one
function mount(o, later) { const g = mounting(o, later); while (!g.next().done); }
function * mounting({ track, path: p, group, mats, solid }, later = false) { // later: the city around it is still being changed, its shadows follow at the end
  disposeGroup(trackGroup); path = p; curTrack = track; curMats = mats; trackGroup = group; scene.add(group); useLanes(p); world.path = p; for (const b of bots) b.path = p; world.setBuildings(solid); yield; const th = track.theme || { a: '#ff7b00', b: '#00e5ff' }; show3d.build(p, world, th); yield; rings.build(p, th); yield;
  if (!later) env.coverTrack({ samples: [{ p: new THREE.Vector3(-1100, 0, -1100) }, ...Array(7).fill(0), { p: new THREE.Vector3(1100, 0, 1100) }] }); probes.reset();
  if (race?.roam) { race.track = track; race.order = [...p.cps, p.finish]; race.next = 0; race.idx = race.lastCp = p.start; race.plan = planSpeeds(p, liveSpec(), 0.93 * roadGrip(), racingLine(p)); lineWas = p; rewind.clear(); replay.clear(); highlightGate(); }
}
app.loadTrack = loadTrack; app.getPath = () => path;

// recordings and split times made on an older layout of a track no longer fit the road
if ((profile.layout || 0) < 2) { for (const id of ['harbor', 'skyline', 'loops', 'insane', 'grandprix', 'descent', 'rooftops', 'gravity']) store.set('ghost.' + id, null); store.set('splits', {}); profile.layout = 2; saveProfile(); }
if (profile.layout < 3) { // Wall Climb and Skyline Ascent were moved into the city: the ghosts of the best runs move along, and a drive that was left half way on one of them is let go
  for (const [id, x, z] of [['wall', -1400, -700], ['skyline', -300, 0]]) { const g = store.get('ghost.' + id, null); if (Array.isArray(g)) { for (let i = 0; i + 6 < g.length; i += 7) { g[i] += x; g[i + 2] += z; } store.set('ghost.' + id, g); } for (const S of ['localStorage', 'sessionStorage']) try { if (window[S].getItem('skyrush.place')?.includes(`"${id}"`)) window[S].removeItem('skyrush.place'); } catch { } }
  profile.layout = 3; saveProfile(); }

// ---------- car ----------
if (!profile.name) profile.name = 'Driver ' + (100 + Math.floor(Math.random() * 900));
if (!profile.realCar && !career.on) { profile.car = 'vortex'; if (/^#race-/.test(location.hash)) { const any = (l) => l[Math.floor(Math.random() * l.length)]; profile.car = any(WEB ? ['brute', 'ridge'] : ['vortex', 'comet', 'brute', 'wasp', 'ridge']); (profile.custom ||= {})[profile.car] = { ...profile.custom[profile.car], color: any(['#0b5cff', '#f2b705', '#12a150', '#e8ecf2', '#ff6a1f', '#7a2cff']) }; } profile.realCar = 1; // a friend arriving by link starts in a car of their own look
  try { localStorage.setItem('skyrush.profile', JSON.stringify(profile)); } catch { } }
let carSpec = CARS.find((c) => c.id === profile.car) || CARS[0];
let duty = null; // the police car the player drives in a pursuit, in place of their own
const custom = (c = carSpec) => (duty && c === duty ? { ...DEFAULT_CUSTOM, ...coat(c) } : career.on || shop.on && shop.car === c ? { ...paid(c), ...(shop.on && shop.car === c && shop.trial) } : { ...DEFAULT_CUSTOM, ...(c.paint && { color: c.paint }), ...(profile.custom[c.id] || {}) }), ownCar = () => CARS.find((c) => c.id === profile.car) || CARS[0];
const roadGrip = () => tune().grip * (1 - WET * world.wet); world.ground = (x, y, z) => lawn.under(x, y, z); Object.defineProperty(world, 'wet', { get: () => env.p?.wet || 0 });
const tune = () => ({ ...DEFAULT_TUNE, ...((!duty && !career.on && profile.tune[carSpec.id]) || {}) });
const liveSpec = () => fitted(career.on && !duty ? stock(carSpec) : carSpec, career.ups(profile.car)); // the car with its bought parts; a police car is prepared to the same level
const car = new Car(liveSpec(), tune()); car.pro = 1;
let carMesh = null;
function rebuildCar() {
  if (carMesh) { scene.remove(carMesh); if (!carMesh.userData.shared) carMesh.traverse((o) => o.geometry?.dispose()); }
  carMesh = buildCarMesh(carSpec, custom()); scene.add(carMesh); if (typeof probes === 'object') probes.cur = null;
  if (duty) carMesh.userData.kit = policeKit(carMesh, carSpec, fx.glow); car.configure(liveSpec(), tune());
}
function setDuty(id) { const c = id ? unit(id) : null; if (c === duty) return; duty = c; carSpec = c || ownCar(); const go = () => { if (carSpec === (c || ownCar())) { rebuildCar(); hero = null; } }; go(); if (!modelReady(carSpec)) loadLite(carSpec).then(() => carMesh.userData.shared || go()).catch(() => {}); ensureModel(carSpec); }
const loaded = (k, text) => { const b = $('ldBar'); if (b) { b.style.transform = `scaleX(${k})`; if (text) $('ldText').textContent = text; } }; loaded(0.35);
const paid = (c) => { const l = { ...DEFAULT_CUSTOM, ...(c.paint && { color: c.paint }), neonOn: false, ...career.d.mod?.[c.id], pipes: ownParts(career.ups(c.id)) }; return { ...l, tint: tintOf(c, l) }; }; // the look of a car in the career: only what was bought for it
const ready = installed() ? loadCarModel(carSpec).catch(() => {}) : null; await loadLite(carSpec).catch(() => loadLite(CARS[0])).catch(() => {}); // a light copy of the chosen car first, it is small; the installed app has the full one at hand
loaded(0.45, 'Building the city');
rebuildCar();
// the full car models are large: the chosen one loads in the background and takes the place of its light copy
function ensureModel(c) {
  if (!c.model) return;
  const full = () => carSpec !== c || (carMesh.userData.shared && !carMesh.userData.lite);
  loadCarModel(c).then(() => (full() || !up ? 0 : Bot.prepare(buildCarMesh(c, custom())))).then(() => {
    if (full()) return;
    rebuildCar(); if (mode === 'garage') (shop.on ? showShop : renderGarage)(); else syncCarMesh(carMesh, car);
  }).catch((e) => { console.warn('car model failed to load, using coded body', e); if (carSpec === c && mode === 'garage') $('carCredit').textContent = 'The detailed 3D model could not load, showing the simple body.'; });
}
let up = false; // the menu is there
{ const get = (n) => loadFleet().catch(() => n && setTimeout(() => get(n - 1), 6000)); setTimeout(() => get(5), 1500); } // the real shapes of the everyday cars
{ const get = (n) => folk.load().catch(() => n && setTimeout(() => get(n - 1), 8000)); setTimeout(() => get(5), 2400); } // the people in the streets
const mover = (c, l) => ({ x: c.pos.x, y: c.pos.y, z: c.pos.z, vx: c.vel.x, vz: c.vel.z, h: Math.atan2(c.fw(_fw).x, _fw.z), l: l.l / 2, w: l.w / 2 });
const moving = () => profile.mob !== false && profile.quality === 'high' && !lite; // the blur of real movement is on
function streetLife(dt) { // who walks where, and who has to jump
  const low = profile.quality === 'low'; if (mode === 'garage' && showroom.ready) { for (const q of folk.mesh || []) for (const m of q) m.visible = false; return; } camera.updateMatrixWorld();
  folk.update(mode === 'paused' || mode === 'photo' ? 0 : dt, camera.position, camera, mode === 'race' ? [mover(car, carSpec.look), ...[...bots, ...police.units].filter((b) => b.car && !b.gone).map((b) => mover(b.car, b.car.spec?.look || carSpec.look))] : [], low ? 8 : undefined, low ? 60 : undefined);
}
// the ghost of the best time, in the shape of whatever set it
let ghostMesh = new THREE.Group(); ghostMesh.visible = false; scene.add(ghostMesh); const ghostM = new THREE.MeshStandardMaterial({ name: 'Ghost', color: '#9fe8ff', emissive: '#1c6f8c', emissiveIntensity: 0.35, roughness: 0.4, transparent: true, opacity: 0.26, depthWrite: false });
function ghostOf(id) {
  const c = CARS.find((q) => q.id === id) || CARS[0]; if (ghostMesh.userData.of === c.id) return; loadLite(c).then(() => { const g = buildCarMesh(c, { ...DEFAULT_CUSTOM, neonOn: false }); carLevel(g, 99); if (g.userData.bike) rideGhost(g, 0); g.traverse((o) => { if (o.isMesh && o.material.name !== 'Cast') { o.material = ghostM; o.castShadow = false; } }); g.visible = false; g.userData.of = c.id; scene.remove(ghostMesh); ghostMesh = g; scene.add(g); }).catch(() => {});
}

// ---------- input ----------
const keys = {}; const touch = {};
// gears by hand (Settings): E or RB up, Q or X down, two buttons on a phone. In the air these keys turn the car instead
const gear = (n) => { if (profile.manual && car.contacts > 0 && race && !race.done && race.count <= 0 && car.shift(n)) buzz(12, 0.35); };
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input,textarea,select')) return;
  if (mayPress(e)) keys[e.code] = true;
  if (mode === 'race') {
    if (race?.intro > 0) { skipIntro(); return; }
    if (e.code === 'KeyR') respawn();
    if (e.code === 'KeyZ' || e.code === 'Backspace') startRewind();
    if (e.code === 'KeyF') useNow(); if (race?.roam && ['KeyG', 'Tab'].includes(e.code)) { e.preventDefault(); openMap(true); }
    if (e.code === 'KeyC') cycleCam(); if (!e.repeat && (e.code === 'KeyE' || e.code === 'KeyQ')) gear(e.code === 'KeyE' ? 1 : -1);
    if (e.code === 'KeyM') { profile.sound = !profile.sound; saveProfile(); audio?.volumes(profile.fx, profile.sound ? profile.mus : 0); }
    if (e.code === 'Escape' || e.code === 'KeyP') pause(true);
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  } else if (shop.on && e.code === 'Escape') shop.x.close(); else if (mode === 'garage' && ['Escape', 'KeyP'].includes(e.code)) hold(!held);
  else if (mode === 'paused' && ['Escape', 'KeyG', 'Tab'].includes(e.code)) { e.preventDefault(); if ($('map').classList.contains('on')) openMap(false); else if (e.code === 'Escape') pause(false); }
});
addEventListener('keyup', (e) => (keys[e.code] = false));
onKeysLost(() => { for (const k in keys) keys[k] = false; }); canvas.addEventListener('pointerdown', () => { if (keysLost()) window.focus(); });
document.querySelectorAll('#touch button').forEach((b) => {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { } touch[k] = true; b.classList.add('down'); if (k === 'reset') respawn(); if (k === 'cam') cycleCam(); if (k === 'gUp') gear(1); if (k === 'gDn') gear(-1); if (k === 'rew') startRewind(); if (k === 'use') useNow(); if (k === 'map') { touch[k] = false; b.classList.remove('down'); openMap(true); } if (k === 'pause') { touch[k] = false; b.classList.remove('down'); pause(true); } });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { touch[k] = false; b.classList.remove('down'); });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
});
{ // arrow buttons: one touch area, so a thumb can roll from one arrow to the other without lifting
  const pad = $('steerPad'), L = $('tL'), R = $('tR'); let id = null;
  const set = (e) => { const r = pad.getBoundingClientRect(); const left = e.clientX < r.left + r.width / 2; touch.steer = left ? 1 : -1; L.classList.toggle('down', left); R.classList.toggle('down', !left); };
  pad.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; pad.setPointerCapture?.(id); touch.steering = true; set(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, (e) => { if (e.pointerId !== id) return; id = null; touch.steering = false; touch.steer = 0; L.classList.remove('down'); R.classList.remove('down'); });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
}
// iPhones zoom the page on a quick double tap, whatever the style sheet says, and with the driving buttons over the whole screen there is
// then no way to pinch back out. So on the driving buttons and the picture no touch reaches the browser's own gestures, and in the menus
// the second tap of a quick pair is turned into a plain click.
{ let last = 0, lx = 0, ly = 0, start = null; const stop = { passive: false };
  const driving = (el) => el === canvas || el.id === 'wpad' || !!el.closest?.('#touch') || mode === 'race' && !el.closest?.('button,a,input,select,label');
  addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; start = [t.clientX, t.clientY]; if (e.cancelable && driving(e.target)) e.preventDefault(); }, stop);
  addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], now = performance.now(), quick = now - last < 400 && Math.hypot(t.clientX - lx, t.clientY - ly) < 60, still = start && Math.hypot(t.clientX - start[0], t.clientY - start[1]) < 10; last = now; lx = t.clientX; ly = t.clientY;
    if (!e.cancelable) return; if (driving(e.target)) e.preventDefault(); else if (quick && still && !e.target.closest('input,select,textarea,label')) { e.preventDefault(); e.target.closest('button,a')?.click(); }
  }, stop);
  for (const ev of ['gesturestart', 'gesturechange']) addEventListener(ev, (e) => { if (mode === 'race') e.preventDefault(); }, stop); // two thumbs on the buttons are not a pinch
  addEventListener('dblclick', (e) => e.preventDefault());
  const view = document.querySelector('meta[name=viewport]'), fit = view?.content; // a page that is zoomed already goes back to its own size
  window.visualViewport?.addEventListener('resize', () => { if (window.visualViewport.scale > 1.02 && view && view.content === fit) { view.content = fit + ', minimum-scale=1, user-scalable=no'; setTimeout(() => (view.content = fit), 400); } });
}
if (matchMedia('(pointer:coarse)').matches) { $('touch').classList.add('on'); document.body.classList.add('touchmode'); }
let padPrev = {}, rear = false; // rear: the right stick is pressed in, the view is out of the back
// the controller in the menus, see ui.js. The window with all cars has its own handling
const padMenu = (app.padMenu = new PadMenu({
  block: () => !up || !!app.picker?.on, driving: () => mode === 'race', took() { walk.padB = stroll.padB = true; },
  start() { if ($('modal').classList.contains('on')) return; if (mode === 'race') pause(true); else if (mode === 'paused') { if ($('map').classList.contains('on')) openMap(false); else pause(false); } else if (mode === 'replay') $('rpPlay').click(); else if (mode === 'photo') $('phDone').click(); else if (shop.on) shop.x.close(); else hold(!held); },
  back() { if (shop.on) shop.x.close(); else if (mode === 'paused') pause(false); },
  map: (x, y, z, dt) => bigMap.stick(x, y, z, dt),
}));
const padLook = (v) => (Math.abs(v) < 0.14 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.14) / 0.86) ** 1.4);
const wheel = new Wheel();
function readInput(dt = 1 / 60) {
  if (keysLost()) for (const k in keys) keys[k] = false;
  const k = (...c) => c.some((x) => keys[x]);
  const inp = {
    throttle: k('KeyW', 'ArrowUp') || touch.gas ? 1 : 0, brake: k('KeyS', 'ArrowDown') || touch.brake ? 1 : 0,
    steer: touch.steering ? touch.steer : (k('KeyA', 'ArrowLeft') ? 1 : 0) - (k('KeyD', 'ArrowRight') ? 1 : 0),
    handbrake: k('Space') || !!touch.hb, nitro: k('ShiftLeft', 'ShiftRight', 'KeyN') || !!touch.nitro, yaw: (k('KeyQ') ? 1 : 0) - (k('KeyE') ? 1 : 0), fwd: 0,
  };
  // on a motorcycle the rider's weight: Q back, E forward (they change gear in a manual box, then I and K or the number pad), or the left stick
  const moto = !!carSpec.bike, my = !profile.manual; if (moto) { inp.fwd = (k('KeyI', 'Numpad8') || my && k('KeyE') || touch.lnF ? 1 : 0) - (k('KeyK', 'Numpad5', 'Numpad2') || my && k('KeyQ') || touch.lnB ? 1 : 0); if (my) inp.yaw = 0; }
  const gp = navigator.getGamepads?.()[0]; rear = false;
  if (gp) {
    const P = (i) => !!gp.buttons[i]?.pressed && !padMenu.eaten(i);
    const ax = gp.axes[0] || 0; if (Math.abs(ax) > 0.12) { inp.steer = -ax; inp.analog = true; }
    const rt = gp.buttons[7]?.value || 0, lt = gp.buttons[6]?.value || 0;
    inp.throttle = Math.max(inp.throttle, rt); inp.brake = Math.max(inp.brake, lt); if (P(0) || P(5) && !profile.manual) inp.nitro = true; // A (or RB, unless it changes gear): boost
    if (P(5) && !padPrev.rb) gear(1); if (P(2) && !padPrev.x) gear(-1);
    if (P(1)) inp.handbrake = true; // B: handbrake
    const ay = gp.axes[1] || 0; if (moto) { if (Math.abs(ay) > 0.25) inp.fwd = -Math.sign(ay) * Math.min(1, (Math.abs(ay) - 0.25) / 0.6); } else if (Math.abs(ay) > 0.3 && car.contacts === 0) { inp.throttle = Math.max(0, -ay); inp.brake = Math.max(0, ay); }
    if (P(3) && !padPrev.y) respawn(); if (P(4) && !padPrev.lb) (chase.on ? chase.use() : startRewind());
    if (!race.menu) { rear = P(11); if (!rear) look.stick(padLook(gp.axes[2] || 0), padLook(gp.axes[3] || 0), dt); } // right stick: look around, pressed in: the view behind
    padPrev = { on: gp.buttons.some((b) => b.pressed) || Math.abs(ax) > 0.12 || padPrev.on, lb: P(4), rb: P(5), x: P(2), y: P(3) };
  }
  // buttons and keys are on/off, so the wheel eases in and out. The game never steers or brakes for the player
  if (!inp.analog) inp.steer = wheel.turn(inp.steer, car.vel.length(), car.dd !== 0, dt, ...(moto ? BARS : [])); else wheel.set(inp.steer);
  if (race && !race.done) { readRoad(car, path, race.idx, _v); if (profile.autoGas && race.count <= 0 && car.contacts > 0 && !inp.brake) inp.throttle = 1; }
  return inp;
}

// ---------- audio ----------
let audio = null, songN = Math.floor(Math.random() * 4);
function initAudio() { if (audio) { audio.ctx.resume?.(); return; } try { audio = new Sound(); audio.volumes(profile.fx, profile.sound ? profile.mus : 0); audio.setCar(carSpec.id); audio.music.play(songN, 0.12); } catch (e) { console.warn('no sound', e); audio = null; } }
document.addEventListener('visibilitychange', () => { if (!audio) return; if (document.hidden) audio.ctx.suspend(); else if (!held) audio.ctx.resume(); });
const ear = { p: new THREE.Vector3(), r: new THREE.Vector3() }, world3 = { listener: ear };
function updateAudio(inp, dt = 1 / 60) {
  if (!audio) return; const racing = mode === 'race' && !(race?.intro > 0) || mode === 'replay' && !replay.paused || leave.on && leave.t > 0.25; ear.p.copy(camera.position); ear.r.setFromMatrixColumn(camera.matrixWorld, 0); const M = audio.music, w = world3;
  if (mode === 'race') { const s = path.samples[race.idx], half = path.W / 2, lat = Math.abs(_v.subVectors(car.pos, s.p).dot(s.R)); w.pipe = !!s.pipe; w.echo = env.p.night > 0.2 && car.pos.y < 25; w.wet = env.p.wet; w.kerb = car.contacts > 1 && !s.pipe && lat > half - 1.5 && lat < half + 0.4; const near = Math.min(...[0, ...path.cps].map((i) => path.samples[i].p.distanceTo(car.pos))); w.crowd = race.count > 0 || race.done ? 1 : Math.max(0, 1 - near / 110) * 0.7; w.siren = chase.on && !race.done ? chase.siren() : police.units.length && !race.done ? Math.max(0, 1 - (police.close ?? 200) / 260) : life.siren();
    M.energy += ((race.count > 0 ? 0.3 : race.done ? 0.35 : Math.min(1, 0.5 + car.speed / 160 + (skills.s.mult > 2 ? 0.12 : 0) + (car.nitroOn ? 0.1 : 0))) - M.energy) * Math.min(1, dt * 0.8); M.muffle = race.rew > 0; } else { M.muffle = mode === 'paused'; M.energy += ((mode === 'garage' ? 0.24 : 0.14) - M.energy) * Math.min(1, dt); }
  if (mode === 'replay') { _v.subVectors(car.pos, camera.position); const d = Math.max(1, _v.length()); w.near = Math.max(0.12, 1 / (1 + (d / 26) ** 1.4)); w.dop = 1 / (1 + Math.max(-0.35, Math.min(0.35, _v.dot(car.vel) / d / 343))); } else { w.near = stroll.on ? 0.001 : leave.on ? leave.loud : 1; w.dop = 1; }
  w.rush = rush(car.speed); audio.update(profile.sound && racing, car, inp, w, dt);
}
const cue = (...a) => { if (audio && profile.sound) audio.tone(...a); };

// ---------- screens ----------
let mode = 'menu', held = false, heldAt = 0;
const screens = ['map', 'offer', 'menu', 'mp', 'tracks', 'career', 'photo', 'garage', 'shop', 'walk', 'leave', 'settings', 'hud', 'pause', 'results', 'replay', 'ed'];
function show(name) { if (name !== 'garage') app.picker?.close(); if (name !== 'hud') document.body.classList.remove('cine'); if (name !== 'garage' && name !== 'walk' && name !== 'shop') showroom.show(null, false); if (name !== 'walk') walk.stop(); screens.forEach((s) => $(s).classList.toggle('on', s === name)); if (app.stroll?.on) { const stroll = app.stroll; stroll.held = name !== 'hud'; if (name === 'hud') $('walk').classList.add('on'); else if (/^(menu|garage|tracks|results)$/.test(name)) stroll.drop(); } }
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { if (b.closest('#menu') && b.dataset.go !== 'settings') setCareer(b.dataset.go === 'career'); go(b.dataset.go); })); // the main menu decides whether one plays the career or the free game
function go(where) {
  if (up && ['race', 'paused', 'photo', 'results', 'replay'].includes(mode)) place.clear(); hold(false); initAudio();
  chase.stop(); if (/^(mp|tracks|editor)$/.test(where)) setCareer(false); if (where !== 'mp') setDuty(null); if (where === 'garage') endLoan(); if (where !== 'garage') $('gNext').style.display = 'none'; else audio?.setCar(carSpec.id);
  clearBots(); traffic.stop(); police.stop(); guide.o.visible = false; west(false); if (where === 'mp') { mode = 'menu'; show('mp'); menuTrack(); net.connect(); renderMp(); }
  $('gLobby').style.display = net.code && where === 'garage' ? '' : 'none'; if (where === 'garage') { const n = net.code ? net.mates().length - 1 : 0; $('gFree').querySelector('small').textContent = n > 0 ? `With ${n === 1 ? 'your friend' : 'your ' + n + ' friends'} from the lobby` : 'Drive this car around the city'; } if (where === 'career' || where === 'tracks') profile.lastPick = where;
  crew.stop(); drifts.close(); clips.stop(); if (roam.on) { roam.close(); curTrack = null; } $('gGoOn').style.display = 'none'; if (where !== 'garage') { pendingTrack = null; }
  if (where === 'career') { mode = 'menu'; setCareer(true); show('career'); careerPage(); }
  if (where === 'menu') { mode = 'menu'; show('menu'); $('mWallet').innerHTML = badge(career); { $('mNext').textContent = turf.d.me ? `${turf.d.me.name}: ${turf.areas} of ${turf.total} areas, ${turf.bosses.length} of 8 bosses` : 'Start your gang and take over the city'; const l = place.left; $('mGoOn').style.display = l ? '' : 'none'; if (l) $('mGoOn').querySelector('small').textContent = l.name; } ghostMesh.visible = false; menuTrack(); }
  if (where === 'tracks') { mode = 'menu'; show('tracks'); renderTrackList(); }
  renderTimes(); renderDiff(); if (where === 'garage') { mode = 'garage'; show('garage'); renderGarage(); beside(); }
  if (where === 'settings') { mode = 'menu'; show('settings'); }
  if (where === 'editor') { mode = 'editor'; show('ed'); editor.enter(); }
}
app.go = go; app.show = show; app.setMode = (m) => (mode = m);
function menuTrack() { if (!curTrack || !path) loadTrack(PRESETS[2]); heroPose(); }
// behind the main menu the chosen car stands on the start line of the last track, engine running, with the city around it
let hero = null;
function heroPose() { car.harm = null; const i = Math.min(path.samples.length - 2, 34); placeAt(i, 0, 0.6); for (let k = 0; k < 200; k++) { car.step(DT, HOLD, world); car.park(); } car.steer = 0.32; hero = { p: car.pos.clone(), f: car.fw(new THREE.Vector3()), path, wheels: car.wheels }; } // a car set up anew has new wheels, hanging down: it settles again
function heroCam(dt) {
  if (hero?.path !== path || hero.wheels !== car.wheels) heroPose(); carMesh.visible = true; car.hit = null; syncCarMesh(carMesh, car); fx.dress(carMesh, carSpec); chase.blink(camera.position, carMesh.userData.kit); const tall = camera.aspect < 0.9, a = Math.atan2(hero.f.x, hero.f.z) + 0.62 + 0.34 * Math.sin(menuT * 0.16), d = (tall ? 9.6 : 6.4) + 0.5 * Math.sin(menuT * 0.11);
  camera.up.set(0, 1, 0); camera.fov = tall ? 52 : 38; camera.position.set(hero.p.x + Math.sin(a) * d, hero.p.y + 0.62 + 0.25 * Math.sin(menuT * 0.13), hero.p.z + Math.cos(a) * d); camera.lookAt(hero.p.x, hero.p.y + 0.25, hero.p.z);
  const r = $(mode === 'garage' ? (shop.on ? 'shop' : 'garage') : $('mp').classList.contains('on') ? 'mp' : 'menu').querySelector(mode === 'garage' ? '.side' : '.panel').getBoundingClientRect(); if (tall) camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight / 2 - Math.max(innerHeight * 0.13, r.top * 0.62), innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - (r.right + innerWidth) / 2, 0, innerWidth, innerHeight);
  car.fw(_fw); car.up(_up); fx.car(car, carMesh, { throttle: 0, brake: 1 }, dt, 'p', false); for (const b of carMesh.userData.fx?.beam || []) b.visible = false; if (env.p.night > 0.2) { const H = U.head.value; H[3] = 1; _d.copy(car.pos).addScaledVector(_fw, carSpec.look.l / 2 + 0.1); H[0] = _d.x; H[1] = _d.y; H[2] = _d.z; _d.copy(_fw).addScaledVector(_up, -0.045).normalize(); U.headDir.value.set([_d.x, _d.y, _d.z]); } env.follow(car.pos); fx.update(dt, renderer.domElement.height, sunTint);
}

// track list
const userTracks = () => store.get('tracks', []);
app.userTracks = userTracks; app.saveUserTracks = (l) => store.set('tracks', l);
const careerCtx = { career, esc, presets: PRESETS, pick: (ev) => pickEvent(ev), about: (t) => (t == null ? '' : ` ${['Basic', 'Everyday', 'Sport', 'Super'][t]} cars race here.`) };
const turf = (app.turf = new Turf(store)), turfCtx = { turf, esc, pick: (e) => pickEvent(e) };
// ---------- the career ----------
function setCareer(on) { // changes between the free game and the career, each with its own car, garage and racer
  if (career.on === !!on) return; endLoan(); career.on = !!on; if (on) { career.d.who ||= profile.who === 'eva' ? 'eva' : null; if (!career.owns(career.d.ride)) career.d.ride = career.d.own[0]; } career.save(); setDuty(null); carSpec = ownCar(); const c = carSpec, go = () => { if (carSpec === c) { rebuildCar(); hero = null; if (mode === 'garage') renderGarage(); } };
  go(); if (!modelReady(c) && !liteReady(c)) loadLite(c).then(go).catch(() => {}); ensureModel(c); audio?.setCar(c.id); if (walk.man && !walk.on) bring(profile.who);
}
app.setCareer = setCareer;
function useCar(id) { career.d.ride = id; career.d.bays = null; career.save(); if (!career.on) return; carSpec = ownCar(); const c = carSpec; rebuildCar(); hero = null; if (!modelReady(c)) loadLite(c).then(() => carSpec === c && (rebuildCar(), hero = null)).catch(() => {}); ensureModel(c); audio?.setCar(c.id); }
function tuneCar(id) { if (openShop(id)) return; news('Your garage is still loading. Try again in a moment', ''); openHouse(); }
function careerPage(k = profile.careerTab || 'turf') { // your gang and the next step on top; below it the areas of the gangs, the races on the tracks, or the cars
  const body = $('careerBody'), top = $('careerTop'), panel = body.parentElement; if (typeof k !== 'string' || !['turf', 'events', 'cars', 'edit'].includes(k)) k = 'turf'; const edit = k === 'edit' || !turf.d.me || !racers(turf).some((p) => p.id === career.d.who); $('careerTabs').style.display = edit ? 'none' : ''; top.innerHTML = ''; panel.scrollTop = 0;
  if (edit) { renderFound(body, { turf, career, esc, who: career.d.who, cancel: () => careerPage(), save({ who, ...me }) { career.d.who = who; career.save(); const first = !turf.d.me; turf.d.me = me; turf.save(); cue([523, 659, 784, 1047], 0.4, 0.16, 0.08); careerPage(first && !turf.areas ? 'events' : undefined); }, reset() { const who = career.d.who; store.set('career', null); career.d = new Career(store).d; career.d.who = who; career.on = true; career.save(); turf.d = { won: {}, boss: {}, threat: null, n: 0 }; turf.save(); useCar(career.d.ride); careerPage(); } }); return; }
  profile.careerTab = k; saveProfile(); renderHead(top, { turf, career, esc, badge: badge(career), who: career.d.who, spec: carSpec, live: liveSpec(), edit: () => careerPage('edit'), pick: pickEvent, tab: careerPage, garage: () => go('garage'), tune: tuneCar });
  seg($('careerTabs'), [['turf', 'Take over'], ['events', 'Races'], ['cars', 'Cars']], k, careerPage); if (k === 'turf') renderTurf(body, turfCtx); else if (k === 'events') renderCareer(body, careerCtx);
  else renderCars(body, { career, esc, tune: tuneCar, ride(id) { useCar(id); careerPage('cars'); }, buy(id) { if (career.owns(id) || !career.spend(priceOf(id))) return; career.gain(id); useCar(id); cue([523, 659, 784, 1047], 0.5, 0.18, 0.09); buzz(80); careerPage('cars'); news(`${CARS.find((c) => c.id === id).name} is yours`, ''); } }); }
function pickEvent(ev) { setCareer(true); if (ev.daily) ev.tier = tierOf(carSpec.id); if (ev.turf) { const t = trackOf(ev); app.setTime(ev.time); offer(t, turfOpts(ev)); return; } const t = PRESETS.find((p) => p.id === ev.track), o = { type: ev.type, ev, laps: ev.laps, oncoming: ev.oncoming, traffic: ev.traffic, bots: { race: 3, traffic: 3, knockout: 3, duel: 1, wreck: 5, patrol: 3 }[ev.type] || 0 }; app.setTime(ev.time); offer(t, o); }
const slowOf = (ev) => (career.on && ev ? SLOW[tierFor(ev)] : 1), tierFor = (ev) => ev.tier ?? (GANGS[ev.gang]?.small ? 1 : 2);
function offer(t, o, head = '') { // the garage step before a race: what it is, what it takes to win, and the car
  if (o.type === 'patrol') { fillScreen(WEB && profile.full !== false); startRace(t, o); return; } // the police car is chosen with the event
  const b = buildPath(t), laps = b.closed ? Math.max(1, (o.laps || t.laps) | 0) : 1, ev = o.ev, T = targets(o.type, b, laps, o.bots, slowOf(ev));
  pickCarFor(t, `${head}<div class="evpic"${pic(t)}><div class="k" style="display:flex;gap:6px;align-items:center;color:var(--cy);font-weight:600">${icon(o.type)}${TYPES[o.type].name}</div><h3 style="font-size:24px">${esc(ev ? ev.name : t.name)}</h3><div class="muted" style="font-size:14px">${ev ? esc(t.name) + '. ' : ''}${TYPES[o.type].desc}</div></div>${goalsHtml(T, ev ? career.d.stars[ev.id] || 0 : 0, fmt)}`, 'Start', o);
}
const quick = () => { const type = TYPES[profile.qType] && !TYPES[profile.qType].hide ? profile.qType : 'race'; return { type, bots: type === 'duel' ? 1 : type === 'knockout' ? Math.max(2, profile.grid) : type === 'wreck' ? 5 : type === 'patrol' ? 3 : type === 'race' || type === 'traffic' ? profile.grid : 0 }; };
const seg = (el, opts, cur, on) => { el.innerHTML = opts.map(([k, n]) => `<button class="${k === cur ? 'sel' : ''}" aria-pressed="${k === cur}" data-k="${k}">${n}</button>`).join(''); el.querySelectorAll('button').forEach((b, i) => (b.onclick = () => on(opts[i][0]))); };
function renderDiff() { document.querySelectorAll('.diff').forEach((e) => seg(e, [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['expert', 'Expert']], profile.diff, (k) => { profile.diff = k; saveProfile(); renderDiff(); })); }
const copCars = (el, then) => seg(el, Police.cars().map((c) => [c.id, esc(c.name)]), unit(profile.copCar).id, (k) => { profile.copCar = k; saveProfile(); then(); }); // which police car to drive
function renderTrackList() {
  const q = quick(); seg($('qType'), Object.entries(TYPES).filter(([, v]) => !v.hide).map(([k, v]) => [k, icon(k) + v.name]), q.type, (k) => { profile.qType = k; saveProfile(); const x = $('qType').scrollLeft; renderTrackList(); $('qType').scrollLeft = x; }); $('qDesc').textContent = TYPES[q.type].desc;
  $('qCopRow').style.display = q.type === 'patrol' ? '' : 'none'; copCars($('qCop'), renderTrackList); $('qGridRow').style.display = ['race', 'traffic', 'knockout'].includes(q.type) ? '' : 'none'; seg($('qGrid'), [1, 2, 3, 4, 5].map((n) => [n, n]), profile.grid, (n) => { profile.grid = n; saveProfile(); renderTrackList(); }); $('qCarsRow').style.display = ['race', 'knockout'].includes(q.type) ? '' : 'none'; seg($('qCars'), [[true, 'On'], [false, 'Off']], profile.traffic !== false, (k) => { profile.traffic = k; saveProfile(); renderTrackList(); }); renderDiff();
  const roads = !['traffic', 'getaway'].includes(q.type) ? null : (t) => { const p = buildPath(t), o = openRoad(p); return o.filter((x) => x > 130).length / o.length > 0.4; }; // traffic and police need ordinary road
  const all = [...PRESETS.map((t) => ({ t, user: false })), ...userTracks().map((t) => ({ t, user: true }))].filter(({ t }) => !roads || roads(t));
  renderTracks($('trackList'), { list: all, best: store.get('best', {}), fmt, esc, act(a, t, user) {
    if (a === 'race') offer(t, quick());
    if (a === 'edit') { mode = 'editor'; show('ed'); editor.enter(user ? t : { ...structuredClone(t), id: 'custom-' + Date.now().toString(36), name: t.name + ' (copy)', kind: 'Custom' }); }
    if (a === 'del') { app.saveUserTracks(userTracks().filter((x) => x.id !== t.id)); renderTrackList(); }
  } });
}
$('importBtn').addEventListener('click', () => modal({ title: 'Import a shared track', text: 'Paste a track code that someone shared with you (from Share / export in the track builder).', value: '', ok: 'Import',
  onOk: (v) => { const t = parseTrack(v); if (!t) return 'That does not look like a track code.'; const l = userTracks().filter((x) => x.id !== t.id); l.push(t); app.saveUserTracks(l); renderTrackList(); } }));
function parseTrack(v) {
  try { const t = JSON.parse(v.trim()); if (!Array.isArray(t.pieces) || !t.start) return null;
    t.id = t.id && String(t.id).startsWith('custom-') ? t.id : 'custom-' + Date.now().toString(36); t.kind = 'Custom'; t.name = String(t.name || 'Imported track').slice(0, 60); return t; } catch { return null; }
}
app.parseTrack = parseTrack;

// modal
let modalCfg = null;
function modal(cfg) {
  modalCfg = cfg; $('mTitle').textContent = cfg.title; $('mText').textContent = cfg.text || ''; $('mArea').value = cfg.value || ''; $('mNote').textContent = '';
  $('mArea').readOnly = !cfg.onOk; $('mOk').style.display = cfg.onOk ? '' : 'none'; $('mOk').textContent = cfg.ok || 'OK'; $('modal').classList.add('on');
}
app.modal = modal;
$('mCancel').onclick = () => $('modal').classList.remove('on');
$('mOk').onclick = () => { const err = modalCfg.onOk($('mArea').value); if (err) $('mNote').textContent = err; else $('modal').classList.remove('on'); };
$('mCopy').onclick = async () => { try { await navigator.clipboard.writeText($('mArea').value); $('mNote').textContent = 'Copied.'; } catch { $('mArea').select(); $('mNote').textContent = 'Press Ctrl+C to copy.'; } };

// ---------- garage ----------
const garagePos = new THREE.Vector3(2600, 0.5, 2600);
const showroom = new House(scene, env, garagePos);
function openHouse(n = 0) { // fetches the garage; when that fails it tries again, sooner first and then once a minute
  showroom.prepare().catch(() => { $('gWalk').querySelector('.w').textContent = n < 2 ? 'Your garage is loading again' : 'Your garage could not load yet. It keeps trying'; setTimeout(openHouse, [1500, 6000, 15000][n] || 60000, n + 1); });
}
showroom.onready = () => { $('gWalk').classList.remove('wait'); if (mode === 'garage') renderGarage(); }; $('gWalk').classList.add('wait');
// the cars on display: five places in the garage, three on the roof, and five in the row along the far wall on the left (added last, so saved garages keep their order). '' stays empty; a place that was never chosen gets one of the first cars that is not shown yet
const PLACES = ['Left, at the back', 'Left, middle', 'Left, at the front', 'Right, middle', 'Right, at the front', 'Rooftop, left', 'Rooftop, middle', 'Rooftop, right', ...[1, 2, 3, 4, 5].map((n) => `Far row, place ${n}`)];
function parked() {
  const was = profile.bays || [], used = new Set([carSpec.id]), l = PLACES.map((_, i) => { const id = was[i]; if (id === '') return ''; if (!id || used.has(id) || !fleet().some((c) => c.id === id)) return null; used.add(id); return id; });
  const more = ['toro', 'vortex', 'monarch', 'fiamma', 'hammer', 'brio', 'comet', 'regent', 'argent', 'kurier', 'baron', 'kanzler', 'falke', ...CARS.map((c) => c.id)].filter((id) => !used.has(id) && (!career.on || career.owns(id))); return l.map((id) => (id === null ? more.find((q) => !used.has(q) && used.add(q)) || '' : id));
}
showroom.repark = () => showroom.park(parked(), custom);
function setPlace(i, id) { const l = parked(), j = id ? l.indexOf(id) : -1; if (j >= 0 && j !== i) l[j] = l[i]; l[i] = id; profile.bays = l; saveProfile(); showroom.repark(); cue([420, 640], 0.12, 0.1, 0.07); walk.near = '-'; return placesNow(); }
function paintCar(id, patch) { if (career.on) return; const c = CARS.find((q) => q.id === id); profile.custom[id] = { ...custom(c), ...patch }; saveProfile(); showroom.repark(); if (id === carSpec.id) rebuildCar(); }
const placesNow = () => parked().map((id, i) => ({ name: PLACES[i], id })).filter((_, i) => i < 5 || i > 7 || showroom.plan?.roof);
function showCars(go, box = 'wCarsB') { bays($(box), { places: placesNow(), cars: fleet(), mine: carSpec.id, esc, set: setPlace, go, drive: driveNow, main: (i) => { swapCar(i); showCars(i, box); }, look: (id) => { const c = CARS.find((c) => c.id === id), l = custom(c); return { ...l, tint: tintOf(c, l) }; }, paint: career.on ? null : paintCar, paints: PAINTS, finishes: FINISHES }); if (box === 'wCarsB') { $('wDecor').classList.remove('on'); $('wFloors').classList.remove('on'); $('wCars').classList.add('on'); $('wCars').scrollTop = 0; } }
// ---------- on foot in the house ----------
const carLine = (c) => { const r = rating(fitted(career.on ? stock(c) : c, career.ups(c.id))); return `Class ${r.c} ${r.n}`; };
const walk = new Walk({ camera, house: showroom, el: $('walk'), step: (out) => audio && profile.sound && audio.step(out), spots: () => {
  const up = showroom.level, L = showroom.byLift(0, 1.0), ride = { x: L.x, z: L.z, r: 2.4, key: 'lift' + up, name: 'Lift', info: ['Bar, kitchen, lounge and bedroom upstairs' + (showroom.plan.roof ? ', and the rooftop above' : ''), '', ''][up], acts: rides() };
  const place = (i, x, z) => { const s = showroom.side[i], c = CARS.find((q) => q.id === s?.id); return c ? { x, z, r: 4.4, key: i + c.id, name: c.name, info: carLine(c), acts: [[c.bike ? 'Ride this bike' : 'Drive this car', () => driveNow(i)], [c.bike ? 'Make it the main bike' : 'Make it the main car', () => swapCar(i)], ...(career.on ? [] : [['Paint it', () => showCars(i)]]), ['Change the car', () => { showCars(i); $('wCarsB').querySelector('h4.put')?.scrollIntoView({ block: 'start' }); }]] } : { x, z, r: 4.4, key: 'empty' + i, name: 'Empty place', acts: [['Choose a car for it', () => showCars(i)]] }; };
  const change = (x, z, r) => ({ x, z, r, key: 'wear', name: 'Wardrobe', acts: [['Change clothes', closet]] }); if (up) { const M = showroom.here.marks, D = walk.drink, G = D?.held, l = [ride]; if (up === 1 && walk.man) { l.push(change(-8.8, 7.75, 2.3)); const s = safe.offer(); if (s) { if (safe.open) s.info = `${career.d.credits.toLocaleString('en-US')} credits in your account`; l.push(s); } } if (up === 2) walk.swim.offers(l); if (up === 2) M.cars.forEach((p, i) => l.push(place(i + 5, p[0], p[1]))); if (walk.man) for (const p of M.bar) l.push({ x: p[0] + 0.3, z: p[1], r: 1.5, key: 'bar' + p[1] + !!G + (G && D.full < 0.75), name: 'Bar', info: G ? '' : 'Whisky on ice', acts: G ? [...(D.full < 0.75 ? [['Fill the glass', () => { D.level(1); audio && profile.sound && audio.glass('clink'); walk.near = '-'; }]] : [['Take a sip', () => D.drink()]]), ['Put the glass down', () => { walk.act = new Pour(D, p, 1); }]] : [['Pour a drink', () => { walk.act = new Pour(D, p); }]] }); return l; }
  const B = showroom.bays, l = [ride, { x: 0, z: 0, r: 4.6, key: 'me' + carSpec.id, name: carSpec.name, info: carLine(carSpec), acts: [[carSpec.bike ? 'Ride into the city' : 'Drive into the city', () => getIn(true)], ['Go to a race', () => getIn()], ['Paint and tuning', () => go('garage')]] }];
  B.forEach((b, i) => l.push(i < 5 ? place(i, b[0], b[1]) : { ...place(i + 3, b[0], b[1]), r: 4.2 }));
  { const q = (showroom.up3 || []).slice().sort((a, b) => Math.abs((a.a + a.b) / 2 - walk.x) - Math.abs((b.a + b.b) / 2 - walk.x))[0]; if (q) l.push({ x: Math.max(q.a + 1, Math.min(q.b - 1, walk.x)), z: 10.6, r: 2.3, key: 'gates' + !!showroom.keep, name: 'Garage doors', info: showroom.keep ? '' : 'A door goes up when you walk to it', acts: [[showroom.keep ? 'Close the doors' : 'Open all three', () => { showroom.keep = !showroom.keep; walk.near = '-'; cue([196, 262], 0.25, 0.1, 0.08); }]] }); }
  walk.swim.offers(l); if (walk.man && walk.z < -12 && !walk.swim.in) l.push({ x: Math.max(-10.5, Math.min(10.5, walk.x)), z: -17.2, r: 2.6, key: 'swim' + wearing(), name: swim.name, info: swim.info, acts: swim.acts() });
  return l;
} });
const shadow = new Cast(); // of the person
walk.piano = new Piano(walk, () => (profile.sound ? audio : null));
walk.swim = new Swim(walk, (k, v) => audio && profile.sound && audio.water(k, v));
const safe = new Safe(walk, (k) => audio && profile.sound && audio.safe(k)); // behind the desk upstairs
walk.drink = new Drink(walk, (k) => audio && profile.sound && audio.glass(k));
const FLOOR_NAMES = ['Garage', 'Living rooms', 'Rooftop'], floors = () => (showroom.plan?.roof ? [0, 1, 2] : [0, 1]);
const rides = (r) => floors().filter((n) => n !== showroom.level).map((n) => [n === 1 ? 'To the living rooms' : n ? 'To the rooftop' : 'Down to the garage', () => lift(n)]);
function lift(n) { // the ride from floor to floor, see lift.js
  if (lift.busy || !walk.on || walk.act?.frame || n === showroom.level) return; lift.busy = 1; $('wFloors').classList.remove('on'); $('wDecor').classList.remove('on'); $('wCars').classList.remove('on'); walk.piano?.stop(); const fade = (on) => $('fade').classList.toggle('on', on), go = () => {
    walk.act = new Ride(walk, { ready: n > 1 ? showroom.prepareTop() : n ? showroom.prepareUp() : Promise.resolve(), swap: () => floor(n), fade, sound: (k) => audio && profile.sound && audio.lift(k), missed() { walk.hint.textContent = 'That floor could not load. Check the connection and try again'; walk.hint.classList.remove('off'); walk.gone = 2; } }); const end = walk.act.finish; walk.act.finish = function () { end.call(this); lift.busy = 0; };
  }, p = showroom.byLift(0.5, 1.7), d = Math.hypot(p.x - walk.x, p.z - walk.z); if (d < 2.6 && !walk.seat) return go(); fade(true); setTimeout(() => { if (!walk.on) { lift.busy = 0; fade(false); return; } walk.move(p.x, p.z, showroom.stop.yaw + Math.PI); go(); setTimeout(() => fade(false), 120); }, 340);
}
function floor(n) { // while you are upstairs your car waits on the driveway, to be seen from the front balcony
  showroom.setLevel(n); if (n > 1) showroom.repark(); else if (n) setTimeout(() => walk.on && showroom.prepareTop().catch(() => {}), 2500); staticPose(); syncCarMesh(carMesh, car); if (!n) { showroom.dressCar(carMesh); return; }
  carMesh.position.z += 19; showroom.dressCar(carMesh, showroom.outEnv); showroom.beam(5, 0, 0.62, 19 + carSpec.look.l / 2, 0, -0.09, 1, 0);
}
function getIn(city) { // on foot: round to the door and in; then the car drives out, into free roam or to the choice of a race
  if (city) estates.want(homeId()); const then = city ? fromHome : () => go('tracks'); $('gNext').style.display = 'none'; const E = walk.man && carMesh.userData.shared ? new (carSpec.bike ? Mount : Enter)(walk, carMesh, carSpec, () => leaveHome(then, () => E.leave()), (k) => { if (audio && profile.sound) audio.door(k); }) : null; if (E?.ok) { walk.act = E; walk.seat = null; } else leaveHome(then);
}
function swapCar(i, quiet) { profile.loan = null; const ids = parked(), id = ids[i], c = CARS.find((q) => q.id === id); if (!c) return; ids[i] = carSpec.id; profile.bays = ids; carSpec = c; profile.car = c.id; saveProfile(); rebuildCar(); if (!quiet) renderGarage(); ensureModel(c); if (quiet) return; audio?.setCar(c.id); cue([420, 640], 0.12, 0.1, 0.07); }
// straight off in a car that stands at the side: the main car keeps its place in the middle and is back there when the player comes home
function driveNow(i) {
  if (driveNow.busy || lift.busy || walk.act?.frame || !fleet().some((c) => c.id === parked()[i])) return; driveNow.busy = true; walk.piano?.stop(); for (const id of ['wCars', 'wDecor', 'wFloors']) $(id).classList.remove('on'); $('fade').classList.add('on');
  setTimeout(() => { driveNow.busy = false; const main = carSpec.id; if (showroom.level) floor(0); swapCar(i); profile.loan = { main, i }; saveProfile(); estates.want(homeId()); $('gNext').style.display = 'none'; leave.seen = true; leaveHome(fromHome); if (leave.on) setTimeout(() => $('fade').classList.remove('on'), 120); }, 340);
}
function endLoan() { const L = profile.loan; if (!L) return; profile.loan = null; if (parked()[L.i] === L.main && L.main !== carSpec.id) swapCar(L.i, true); else saveProfile(); }
function goWalk() { if (!showroom.ready) return; mode = 'garage'; lift.busy = 0; showroom.riding = false; showroom.lift = 0; $('wFloors').classList.remove('on'); floor(0); show('walk'); $('wCars').classList.remove('on'); setTimeout(() => walk.on && showroom.prepareUp().catch(() => {}), 1500); $('wDecor').classList.remove('on'); walk.start(3.4, 6.4, Math.PI + 0.5); return bring(profile.who); }
async function bring(id, fit = profile.fits?.[id]) { // the person, dressed; without them it stays in first person
  const w = PEOPLE.find((p) => p.id === id) || PEOPLE[0], f = fit || w.fit, M = walk.man, same = M?.who.id === w.id; if (same && M.fit === f) return; const n = (bring.n = (bring.n || 0) + 1);
  try { if (same) { const o = await loadFit(f, hue(f)); if (n === bring.n && walk.man === M) M.wear(o); return; } const m = await loadPerson(w.id, f, hue(f), profile.build?.[w.id], busy()); if (n !== bring.n) return m.dispose(); walk.put(m); } catch (e) { console.warn('person', e.message); }
}
const hue = (f) => profile.hue?.[f] || 0, swims = (f) => !!FITS.find((q) => q.id === f)?.swim, wearing = () => profile.fits?.[me()] || PEOPLE.find((p) => p.id === me()).fit, me = () => (PEOPLE.find((p) => p.id === profile.who) || PEOPLE[0]).id;
function dress(id, fit) { profile.who = id; if (fit) { const old = wearing(); if (swims(fit)) { if (!swims(old) && FITS.find((q) => q.id === old)?.g === fit[0]) profile.dry = { ...profile.dry, [id]: old }; profile.wet = { ...profile.wet, [id]: fit }; } profile.fits = { ...profile.fits, [id]: fit }; } saveProfile(); return bring(id); }
const castNow = () => (career.on ? racers(turf) : PEOPLE), closet = (part) => { if (part === 'swim' || part === 'body') Closet.tab = part; if (!walk.man || walk.act?.frame || lift.busy) return; if (walk.seat) { walk.stand(); return; } $('wDecor').classList.remove('on'); $('wCars').classList.remove('on'); walk.view(true); walk.act = new Closet(walk, $('wWear'), { who: me, cast: castNow(), fit: wearing, wear: dress, hue, tint: (f, k) => { profile.hue = { ...profile.hue, [f]: k }; saveProfile(); walk.man?.tint(k); }, build: () => profile.build?.[me()], mold: (S, keep) => { walk.man?.shape(S); if (keep) { profile.build = { ...profile.build, [me()]: S }; saveProfile(); } } }); $('wFace').textContent = 'Face'; }, inSwim = () => swims(wearing());
$('wWho').onclick = closet; $('wWearX').onclick = () => walk.act?.close?.(); $('wFace').onclick = () => { const c = walk.act; if (!c || c.face === undefined) return; c.face = c.face ? 0 : 1; $('wFace').textContent = c.face ? 'Whole body' : 'Face'; };
const swim = { name: 'Pool', info: 'Walk down the steps or jump in', acts: () => [...(showroom.water.here ? [['Jump in', () => walk.swim.jump()]] : []), [inSwim() ? 'Put your clothes back on' : 'Put on swimwear', () => { const id = me(); $('fade').classList.add('on'); setTimeout(async () => { await dress(id, inSwim() ? profile.dry?.[id] || PEOPLE.find((p) => p.id === id).fit : profile.wet?.[id] || PEOPLE.find((p) => p.id === id).g + '_swim'); walk.near = '-'; $('fade').classList.remove('on'); }, 280); }], ['Choose swimwear', () => closet('swim')]] };
walk.onview = (third) => { profile.eyes = !third; saveProfile(); $('wView').textContent = third ? 'First person' : 'Third person'; }; walk.view(!profile.eyes); $('wView').onclick = () => walk.view();
walk.onplace = (at) => { if (at === walk.wasAt) return; walk.wasAt = at; const b = $('wPool'); b.style.display = at < 0 ? 'none' : ''; b.textContent = ['Pool', showroom.shore.mesh ? 'Lagoon' : 'Inside', 'Inside'][Math.max(0, at)]; }; $('wPool').onclick = () => { if (lift.busy || walk.act?.frame || showroom.level) return; const n = showroom.shore.out || walk.swim.away ? 0 : walk.z < -10.7 ? (showroom.shore.mesh ? 2 : 0) : 1; $('fade').classList.add('on'); setTimeout(() => { if (walk.on) walk.move(...[[-4.5, -8.7, 0.35], [-4.5, -12.1, Math.PI + 0.2], [-15.5, -27.4, Math.PI - 0.12]][n]); setTimeout(() => $('fade').classList.remove('on'), 120); }, 320); };
$('gWalk').onclick = goWalk; $('wLift').onclick = () => { const F = $('wFloors'); F.innerHTML = floors().map((n) => `<button data-n="${n}"${n === showroom.level ? ' disabled' : ''}>${FLOOR_NAMES[n]}</button>`).join(''); F.querySelectorAll('button').forEach((b) => (b.onclick = () => lift(+b.dataset.n))); F.classList.toggle('on'); }; $('wBack').onclick = () => { walk.drink.gone(); floor(0); show('garage'); renderGarage(); };
const setLook = (l) => { profile.look = l; saveProfile(); showroom.setLook(l); }; if (profile.look) showroom.look = { ...showroom.look, ...profile.look };
$('wLook').onclick = () => { const e = $('wDecor'), on = e.classList.toggle('on'); $('wCars').classList.remove('on'); if (on) decor($('wDecorB'), profile.look, setLook); }; $('wShow').onclick = () => ($('wCars').classList.contains('on') ? $('wCars').classList.remove('on') : showCars()); $('wCarsX').onclick = () => $('wCars').classList.remove('on'); $('gBays').ontoggle = () => { if ($('gBays').open) showCars(0, 'gBaysB'); };
$('wDecorX').onclick = () => $('wDecor').classList.remove('on');
$('gDecor').ontoggle = () => { if ($('gDecor').open) decor($('gDecorB'), profile.look, setLook); };
const leave = new Depart({ camera, canvas, house: showroom, fade: (k) => $('fade').classList.toggle('on', !!k) });
function leaveHome(then, out = () => {}) { // the car drives out of the house before the race; a tap skips it
  const city = then === fromHome; if (mode !== 'garage' || !showroom.ready || !showroom.group.visible || profile.intro === false || app.quick) { out(); return then(); } walk.stop(); screens.forEach((n) => $(n).classList.toggle('on', n === 'leave')); audio?.setCar(carSpec.id); if (city) { initAudio(); sharpen(); estates.want(homeId()); } leave.start(car, carMesh, () => { out(); then(); }, city ? new Trip(roaming(null, null, { rolls: true })) : null, city && estates.stands(homeId())); leave.out = out;
}
$('leave').onclick = () => leave.end();
function staticPose() { // car resting on the platform with static sag
  const rest = car.wheels[0].rest, sag = (car.mass * 9.81 / 4) / car.wheels[0].k;
  const ground = car.wheels[0].local.y - (rest - sag) - car.spec.wheelR;
  car.harm = null; car.pos.copy(garagePos).y -= ground; car.q.identity(); car.steer = 0; car.bk = null;
  car.wheels.forEach((w) => (w.len = rest - sag));
}
const TUNES = [
  ['power', 'Engine power', 0.7, 1.25, 0.01, 'More power, harder to put down in corners.'],
  ['stiff', 'Spring stiffness', 0.5, 2, 0.05, 'Stiff: sharp and flat. Soft: absorbs landings and bumps.'],
  ['damp', 'Damping', 0.5, 2, 0.05, 'How quickly bounces settle after jumps.'],
  ['reb', 'Rebound', 0.5, 2, 0.05, 'How slowly the springs push the body back up. More: calmer over bumps and crests.'],
  ['arb', 'Anti-roll bars', 0, 2, 0.05, 'Stiff: the body stays flat in bends. Soft: it leans more and each wheel rides bumps by itself.'],
  ['height', 'Ride height (m)', -0.1, 0.2, 0.01, 'Higher clears big drops; lower is more stable.'],
  ['downforce', 'Downforce', 0, 2.5, 0.05, 'Presses the car into banks and loops at speed. Costs nothing here.'],
  ['grip', 'Tyre grip', 0.8, 1.2, 0.01, 'Lower makes the car slide and drift.'],
  ['steer', 'Steering', 0.6, 1.4, 0.05, 'Steering lock and response.'],
];
function renderGarage() {
  $('carAll').textContent = career.on ? 'See all cars' : `See all ${CARS.filter((c) => !c.bike === !carSpec.bike).length} ${carSpec.bike ? 'motorcycles' : 'cars'}`; if (!renderGarage.pics) renderGarage.pics = setTimeout(pictures, 2500); // the pictures are there before the page is opened
  staticPose(); syncCarMesh(carMesh, car); fx.dress(carMesh, carSpec); showroom.show(carMesh, true, carSpec.look); showroom.repark();
  (profile.kind ||= {})[carSpec.bike ? 'bike' : 'car'] = carSpec.id; $('carKind').querySelectorAll('button').forEach((b) => { const on = (b.dataset.kind === 'bike') === !!carSpec.bike; b.classList.toggle('sel', on); b.ariaPressed = on; });
  $('carName').textContent = carSpec.name; const ls = liveSpec(), rt = rating(ls); $('carRate').innerHTML = `<span class="rate"><b class="${rt.c}">${rt.c}</b><span>${rt.n}</span></span>`; $('gCr').textContent = career.d.credits.toLocaleString('en') + ' cr'; $('garage').classList.toggle('career', career.on); if (career.on) { $('partsBody').innerHTML = '<button class="pri" style="width:100%">Upgrade this car</button>'; $('partsBody').firstChild.onclick = () => openShop(carSpec.id, () => go('garage')); } else renderParts($('partsBody'), { career, spec: carSpec, buy(k) { if (career.buy(carSpec.id, k)) { cue([660, 880, 1320], 0.18, 0.16, 0.06); car.configure(liveSpec(), tune()); renderGarage(); } } }); $('carBlurb').textContent = carSpec.blurb;
  $('carCredit').textContent = carSpec.model ? (carMesh.userData.shared ? carSpec.model.credit : 'Loading the detailed 3D model…') : '';
  const st = [['Power', ls.power / 780], ['Grip', (ls.grip - 0.9) / 0.72], ['Downforce', ls.downforce / 3.1], ['Lightness', carSpec.bike ? 1.12 - ls.mass / 9000 : 1.25 - ls.mass / 1900], ['Brakes', (ls.brake - 0.7) / 0.9]];
  $('carStats').innerHTML = st.map(([n, v]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${Math.round(Math.min(1, v) * 100)}%"></i></div></div>`).join('');
  const c = custom();
  $('paints').innerHTML = PAINTS.map((p) => `<button class="sw${p === c.color ? ' sel' : ''}" style="background:${p}" data-p="${p}" aria-label="Paint ${p}"></button>`).join('');
  $('paints').querySelectorAll('button').forEach((b) => (b.onclick = () => setCustom({ color: b.dataset.p })));
  $('pColor').value = c.color; $('pAccent').value = c.accent; $('pRims').value = c.rims; $('pNeonC').value = c.neon;
  $('pFinish').innerHTML = Object.entries(FINISHES).map(([k, v]) => `<option value="${k}"${k === c.finish ? ' selected' : ''}>${v}</option>`).join('');
  $('pTintRow').style.display = carSpec.bike ? 'none' : ''; $('pTint').value = Math.round(tintOf(carSpec, c) * 100); tintLine();
  $('pSpoiler').checked = c.spoiler; $('pNeon').checked = c.neonOn;
  const t = tune();
  $('tuning').innerHTML = TUNES.map(([k, n, a, b, s, d]) => `<div class="tune"><label for="t_${k}">${n}</label><input type="range" id="t_${k}" min="${a}" max="${b}" step="${s}" value="${t[k]}"><span id="tv_${k}">${(+t[k]).toFixed(2)}</span><small>${d}</small></div>`).join('');
  TUNES.forEach(([k]) => ($(`t_${k}`).oninput = (e) => { const v = +e.target.value; $(`tv_${k}`).textContent = v.toFixed(2); profile.tune[carSpec.id] = { ...tune(), [k]: v }; saveProfile(); car.configure(liveSpec(), tune()); staticPose(); syncCarMesh(carMesh, car); showroom.show(carMesh, true); }));
}
function setCustom(patch) { if (career.on) return; profile.custom[carSpec.id] = { ...custom(), ...patch }; saveProfile(); rebuildCar(); renderGarage(); }
const tintWord = (v) => (v >= 97 ? 'Black' : v <= 3 ? 'Clear' : v + '%'), tintLine = () => { $('pTintV').textContent = tintWord(+$('pTint').value); };
$('pTint').oninput = (e) => { profile.custom[carSpec.id] = { ...custom(), tint: +e.target.value / 100 }; setTint(carMesh, +e.target.value / 100); tintLine(); }; $('pTint').onchange = () => saveProfile();
$('pColor').oninput = (e) => setCustom({ color: e.target.value });
$('pAccent').oninput = (e) => setCustom({ accent: e.target.value });
$('pRims').oninput = (e) => setCustom({ rims: e.target.value });
$('pNeonC').oninput = (e) => setCustom({ neon: e.target.value });
$('pFinish').onchange = (e) => setCustom({ finish: e.target.value });
$('pSpoiler').onchange = (e) => setCustom({ spoiler: e.target.checked });
$('pNeon').onchange = (e) => setCustom({ neonOn: e.target.checked });
$('carKind').onclick = (e) => { const k = e.target.closest('button')?.dataset.kind; if (!k || (k === 'bike') === !!(wanted || carSpec).bike) return; const l = fleet().filter((c) => !c.bike === (k !== 'bike')); pickCar(l.find((c) => c.id === profile.kind?.[k]) || l[0]); };
$('tuneReset').onclick = () => { delete profile.tune[carSpec.id]; saveProfile(); car.configure(liveSpec(), tune()); renderGarage(); };
// ---------- the parts shop of the career: the car stands in the garage and wears what is tried on ----------
const VIEWS = { body: [0.72, 1.25, 1], kit: [0.72, 1.0, 0.95], wing: [2.55, 1.6, 1], wheels: [1.25, 0.6, 0.72], wheel: [1.25, 0.6, 0.72], power: [2.6, 1.1, 0.95], exhaust: [2.75, 0.7, 0.72], paint: [0.75, 1.5, 1] };
function showShop() { staticPose(); syncCarMesh(carMesh, car); fx.dress(carMesh, carSpec); showroom.show(carMesh, true, carSpec.look); }
function shopCar(c) { if (carSpec === c && carMesh.userData.shared) return; carSpec = c; rebuildCar(); showShop(); ensureModel(c); }
let shopBack = null;
function openShop(id, back = () => go('career')) { const c = CARS.find((q) => q.id === id); if (!c || !showroom.ready) return false; shopBack = { car: carSpec, back }; (modelReady(c) ? Promise.resolve() : loadLite(c)).catch(() => {}).then(() => { mode = 'garage'; shop.open(c); carSpec = c; rebuildCar(); show('shop'); showShop(); ensureModel(c); audio?.setCar(c.id); }); return true; }
Object.assign(shop.x, { el: $('shopP'), base: (c) => paid(c), paints: PAINTS, finishes: FINISHES, changed() { rebuildCar(); showShop(); }, buzz(ok) { if (ok) { cue([660, 880, 1320], 0.18, 0.16, 0.06); buzz(30); } else cue([220, 180], 0.14, 0.12, 0.08); },
  look(k) { const v = VIEWS[k]; if (v) shop.view = v; }, close() { const b = shopBack; shop.close(); shop.view = null; gcam.hold = 0; carSpec = b.car; rebuildCar(); b.back(); } });
app.openShop = openShop; app.shop = shop;
let wanted = null; const nextCar = (d) => { const c = wanted || carSpec, l = fleet().filter((q) => !q.bike === !c.bike); return l[(l.indexOf(c) + d + l.length) % l.length]; }; // cars and motorcycles each go round on their own
const beside = () => { const c = carSpec; if (!navigator.connection?.saveData) loadCarModel(c).then(() => (carSpec === c ? loadCarModel(nextCar(1)) : 0)).then(() => (carSpec === c ? loadCarModel(nextCar(-1)) : 0)).catch(() => {}); }; // the cars one tap away are fetched ahead
let picking = 0; const pickCar = (d) => { const c = d.id ? d : nextCar(d), n = ++picking; wanted = c; $('carName').textContent = c.name; if (!modelReady(c) && !liteReady(c)) $('carBlurb').textContent = 'Loading…'; (modelReady(c) ? Promise.resolve() : loadLite(c)).catch(() => {}).then(() => { if (n !== picking) return; wanted = null; carSpec = c; profile.car = c.id; saveProfile(); rebuildCar(); renderGarage(); ensureModel(c); audio?.setCar(c.id); beside(); }); };
$('carPrev').onclick = () => pickCar(-1); $('carNext').onclick = () => pickCar(1);
// every car on one page; in the career the ones still for sale are shown below with their price
const picker = (app.picker = new Picker({ el: $('picker'), esc, cars: fleet, more: () => (career.on ? forSale().filter((c) => !career.owns(c.id)).map((c) => ({ c, note: priceOf(c.id).toLocaleString('en') + ' cr' })) : []), now: () => wanted || carSpec, rate: (c) => rating(fitted(career.on ? stock(c) : c, career.ups(c.id))), pick: pickCar, buy() { profile.careerTab = 'cars'; go('career'); } })); $('carAll').onclick = () => picker.show();

// time of day: day, sunset or night, chosen beside the car or in the track list
function renderTimes() { document.querySelectorAll('.times').forEach((e) => { e.innerHTML = Object.entries(SKIES).map(([k, v]) => `<button class="sm${env.key === k ? ' sel' : ''}" data-t="${k}" aria-pressed="${env.key === k}">${v.name}</button>`).join(''); e.querySelectorAll('button').forEach((b) => (b.onclick = () => { app.setTime(b.dataset.t); renderTimes(); })); }); }
// settings
$('sQuality').value = profile.quality; $('sUnits').value = profile.units; $('sGhost').checked = profile.ghost; $('sSound').checked = profile.sound; $('sBuzz').checked = profile.buzz !== false; $('sTags').checked = profile.tags !== false; $('sTurns').checked = profile.turns !== false; $('sFull').checked = profile.full !== false; $('sFull').onchange = (e) => { profile.full = e.target.checked; saveProfile(); };
$('sGear').value = profile.manual ? '1' : '0'; { const f = () => document.body.classList.toggle('manual', !!profile.manual); $('sGear').onchange = (e) => { profile.manual = e.target.value === '1'; saveProfile(); f(); }; f(); }
$('sMob').checked = profile.mob !== false; $('sMob').onchange = (e) => { profile.mob = e.target.checked; saveProfile(); };
$('sFalls').checked = profile.falls !== false; $('sFalls').onchange = (e) => { profile.falls = e.target.checked; saveProfile(); };
$('sTurns').onchange = (e) => { profile.turns = e.target.checked; saveProfile(); };
$('sQuality').onchange = (e) => { profile.quality = e.target.value; saveProfile(); applyQuality(); };
$('sUnits').onchange = (e) => { profile.units = e.target.value; saveProfile(); };
for (const [id, k, num] of [['sLine', 'line', 1], ['sAGas', 'autoGas'], ['sVib', 'vib', 1], ['sRush', 'rush', 1], ['sIntro', 'intro'], ['sFx', 'fx', 1], ['sMus', 'mus', 1]]) { const e = $(id); if (e.type === 'checkbox') e.checked = !!profile[k]; else e.value = profile[k]; e.oninput = () => { profile[k] = num ? +e.value : e.checked; saveProfile(); audio?.volumes(profile.fx, profile.sound ? profile.mus : 0); }; }
$('sGhost').onchange = (e) => { profile.ghost = e.target.checked; saveProfile(); };
$('sBuzz').onchange = (e) => { profile.buzz = e.target.checked; saveProfile(); if (profile.buzz) navigator.vibrate?.(30); }; $('sTags').onchange = (e) => { profile.tags = e.target.checked; saveProfile(); };
$('sSound').onchange = (e) => { profile.sound = e.target.checked; saveProfile(); audio?.volumes(profile.fx, profile.sound ? profile.mus : 0); };

// ---------- race ----------
let race = null, camMode = 0, acc = 0;
// cameras: 0 chase, 1 hood (looking over the bonnet), 2 far chase, 3 bumper
const CAM_NAMES = ['Chase camera', 'Hood camera', 'Far chase camera', 'Bumper camera', 'Inside the car', 'Middle chase camera'], CAM_ORDER = [0, 4, 1, 5, 2, 3];
// ---------- the view from the driver's seat ----------
const cabin = (app.cabin = new Cabin({ scene })); const helmet = (app.helmet = new Helmet({ scene })), mirror = (app.mirror = new Mirror(renderer, city, PHONE)), mirAt = new THREE.Vector3(); let inCab = false, cabWas = false; const inHelmet = () => !rear && carSpec.bike && !car.thrown && (camMode === 3 || camMode === 4) && !!carMesh.userData.bike;
const cabReady = () => camMode === 4 && !carSpec.bike && cabin.prepare(duty ? 'toro' : carSpec.id, custom().color);
function cabInfo() { // what the gauges and the screen show
  const st = race.test ? null : race.roam ? roamStatus() : events.status(race, X), pos = !race.chase && !race.crew && bots.length ? race.place || racePosition() : 0, mph = profile.units === 'mph', b = car.bonus; return { v: Math.round(Math.abs(car.vf || 0) * (mph ? 2.237 : 3.6)), mph, rpm: Math.min(1, car.rpm), gear: car.vf < -0.5 ? 'R' : car.gear, boost: [car.boost > 0 ? 1 : car.nitro, Math.min(1, b), Math.max(0, b - 1)], map: mini, round: race.roam,
    head: race.roam && !race.live ? 'Free roam' : 'Time', time: race.roam && !race.live ? new Date().toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }) : fmt(race.t), a: st ? [st.label, String(st.value || '')] : race.best && race.type === 'time' ? ['Best', fmt(race.best)] : null, b: pos ? ['Position', `${pos} of ${bots.length + 1}`] : race.laps > 1 ? ['Lap', `${race.lap} of ${race.laps}`] : null };
}
function cycleCam() { camMode = CAM_ORDER[(CAM_ORDER.indexOf(camMode) + 1) % CAM_ORDER.length]; if (camMode === 3 && carSpec.bike) camMode = 0; snapCam = true; flash(camMode === 4 && carSpec.bike ? 'Helmet view' : CAM_NAMES[camMode], 0.9); }
const DT = 1 / 240;
function sampleFrameQuat(s) { const left = s.R.clone().negate(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, s.U, s.T)); }
const gridLat = (side) => (path.two && path.W > 24 ? 4.3 + side * 2.15 : side * 3.3); // on a road with two-way traffic everyone starts on their own side
function placeAt(idx, speed, lat = 0) {
  const s = path.samples[Math.max(0, Math.min(path.samples.length - 1, idx))];
  car.reset(s.p.clone().addScaledVector(s.U, 1.1).addScaledVector(s.R, lat), sampleFrameQuat(s), speed);
  camUp.copy(s.U); snapCam = true;
}
// ---------- bots ----------
let bots = [];
const traffic = new Traffic(scene, city.mats.prop, null), kerb = (app.kerb = new Parked(city)), guide = new LineGuide(scene), rewind = new Rewind(), director = new Director(camera);
const skills = new Skills({ car, on: skillPop }), replay = (app.replay = new Replay()), MOMENTS = { Takedown: 9, 'Stuck the landing': 8, Loop: 5, 'Insane drift': 6, 'Huge drift': 5, 'Great drift': 3, Overtake: 3, 'Near miss': 2, 'Paint swap': 3, 'Big air': 4 };
// how hard the rivals drive: pace, where they aim to be around the player (metres), how far the game may speed them up when they are behind, and
// reach: metres behind the player for each full step of help (smaller = closer racing). Nobody in front is slowed down: min 1. canyon: the limit in canyon duels, hold: metres from its own place where a rival stops boosting
const LEVELS = { easy: { skill: 0.9, goal: [-6, -18, -28, -38, -48], min: 1, max: 2.2, reach: 60, canyon: 1.3, hold: 0 }, normal: { skill: 1, goal: [18, 2, -10, -20, -30], min: 1, max: 3, reach: 30, canyon: 1.5 }, hard: { skill: 1.03, goal: [40, 22, 5, -8, -20], min: 1, max: 3.2, reach: 26, canyon: 1.6 }, expert: { skill: 1.06, goal: [75, 50, 28, 8, -8], min: 1, max: 3.4, reach: 22, canyon: 1.75 } };
function clearBots() { bots.forEach((b) => b.dispose()); bots = []; if (race) race.bots = []; }
const FIELDS = [['brute', 'tormenta', 'comet', 'outlaw', 'vortex', 'ridge'], ['fiamma', 'notte', 'hammer', 'aurora', 'wasp', 'comet'], ['monarch', 'brio', 'lynx', 'brute', 'bastion', 'vortex'], ['toro', 'regent', 'ridge', 'coaster', 'summit', 'brute'], ['argent', 'kurier', 'falke', 'baron', 'kanzler', 'comet']]; // each track has its own line-up of rivals
const BIKES = CARS.filter((c) => c.bike && c.id !== 'sentinel').map((c) => c.id); // on a motorcycle you race motorcycles
const turnBy = (l, k) => l.map((_, i) => l[(i + k) % l.length]), rivalCars = (track, ev = race?.ev) => (career.on && fieldOf(ev, track)) || (carSpec.bike && !(track?.west && race?.ev?.boss) ? turnBy(BIKES, Math.max(0, PRESETS.findIndex((t) => t.id === track?.id))): track?.west ? ((g) => (path.samples.length && race?.ev?.boss ? [g.bossCar] : g.cars))(GANGS[race?.ev?.gang] || GANGS.heirs) : FIELDS[Math.max(0, PRESETS.findIndex((t) => t.id === track?.id)) % FIELDS.length]).filter((id) => id !== carSpec.id || race?.ev?.boss).map((id) => CARS.find((c) => c.id === id));
function fieldOf(ev, track) { // who races against you in the career
  if (!ev || ev.type === 'patrol') return null; const G = GANGS[ev.gang], t = tierFor(ev); if (ev.boss) return [bossSpec(G)]; const l = G ? G.cars : turnBy(FIELD[t], Math.max(0, PRESETS.findIndex((q) => q.id === track?.id))); return l.filter((id) => id !== carSpec.id || l.length < 4 || t === 0).map((id) => rival(id, t)); }
function spawnBots(n, gridIdx, duel) {
  const D = LEVELS[profile.diff] || LEVELS.normal;
  const pool = rivalCars(path.track);
  const slots = [[gridIdx, gridLat(1)], [gridIdx - 12, gridLat(-1)], [gridIdx - 12, gridLat(1)], [gridIdx - 24, gridLat(-1)], [gridIdx - 24, gridLat(1)]];
  for (let i = 0; i < n; i++) {
    const b = new Bot(pool[i % pool.length], i, path, world, scene, ([1.0, 0.96, 0.92, 0.9, 0.88][i] ?? 0.88) * D.skill * (duel ? 1.03 : 1)); b.goal = D.goal[i] + (duel ? 14 : 0); b.levels = D; if (duel && CARS.length) b.name = duel; const G = GANGS[race.ev?.gang]; if (G) { b.name = race.ev.boss ? G.boss : [...G.crew, 'Finch', 'Marlow'][i]; b.custom.color = [G.color, '#15171c', '#e9ebf0', G.color, '#15171c'][i % 5]; b.car.paint = b.custom.color; if (race.ev.boss) Object.assign(b.custom, BOSS[race.ev.gang], { wrap: race.ev.gang, neonOn: true, tint: 0.85 }); else if (career.on) Object.assign(b.custom, kitFor(Math.min(2, tierFor(race.ev)), i + race.ev.name.length)); b.remesh(); if (race.type === 'canyon') { b.goal = race.opts.run === 2 ? -32 : 20; b.levels = { min: 0.7, max: D.canyon }; } } else if (career.on && race.ev && !race.mp) { const t = tierFor(race.ev); if (t) { Object.assign(b.custom, kitFor(t - 1, i + race.ev.name.length)); b.remesh(); } }
    b.foe = car; b.wait = b.way.react * (0.7 + Math.random() * 0.6); b.addTag(); b.lane = slots[i][1] * 0.25; b.place(Math.max(1, slots[i][0]), slots[i][1]); syncCarMesh(b.mesh, b.car); bots.push(b);
  }
  const cars = [car, ...bots.map((b) => b.car)]; for (const b of bots) b.setRivals(cars);
}
function carMaterials(mesh) { // sets the car up for local reflections and lists its textures
  const tex = new Set(); mesh.traverse((o) => { if (o.isMesh) for (const t of [o.material].flat()) { if (t.isMeshStandardMaterial) { if (!t.defines.LOCAL_PROBE) { t.defines.LOCAL_PROBE = 1; t.needsUpdate = true; } if (probes.cur) t.envMap = probes.cur.rt.texture; } for (const k in t) if (t[k]?.isTexture && !t[k].isRenderTargetTexture) tex.add(t[k]); if (t.userData.art?.isTexture) tex.add(t.userData.art); } });
  return tex;
}
const ahead = (what) => { const rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); const done = renderer.compileAsync(what, camera, scene); renderer.setRenderTarget(rt); return done; }; // prepares the programs of something before it is drawn
const driving = () => mode === 'race' && !!race && !race.done && !(race.intro > 0) && !(race.count > 0);
// work that can wait for a pause, a menu or the end of the race, because every bit of it costs pictures on the road
const busy = () => driving() || leave.on; // also while the car leaves the garage
const calm = () => new Promise((r) => { const f = () => (busy() ? setTimeout(f, 500) : r()); f(); });
// The same as ahead(), but on the road one material after the other: many programs at once hold up a phone for as much as a second
async function bit(what) {
  if (!busy()) return ahead(what); const l = new Map(); what.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) { const k = m.uuid + Object.keys(o.geometry.attributes).join() + !!o.isSkinnedMesh + !!o.isInstancedMesh + o.receiveShadow; if (!l.has(k)) l.set(k, o); } });
  for (const o of new Set(l.values())) { await ahead({ traverse: (f) => f(o), traverseVisible() { } }); await new Promise((r) => setTimeout(r, 40)); }
}
Bot.wait = PHONE ? calm : null; // on a phone the rivals keep their light copies until the race is over
// The shape of a detailed car is up to 16 MB. It goes to the graphics chip in portions of about a megabyte, long before the car is seen
const feeder = { sc: new THREE.Scene(), cam: new THREE.PerspectiveCamera(), rt: null, o: null, seen: new WeakSet(),
  draw(g) { const o = (this.o ||= new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#000' }))); this.rt ||= new THREE.WebGLRenderTarget(1, 1); if (!o.parent) { o.frustumCulled = false; this.sc.add(o); } o.geometry = g; const rt = renderer.getRenderTarget(), h = casts.hold; casts.hold = true; renderer.setRenderTarget(this.rt); try { renderer.render(this.sc, this.cam); } finally { casts.hold = h; renderer.setRenderTarget(rt); } } };
async function feed(mesh) {
  const L = new Set(); mesh.traverse((o) => { if (o.isMesh && !feeder.seen.has(o.geometry)) L.add(o.geometry); }); let n = 0; const rest = async (b) => { if ((n += b) > 1e6) { n = 0; await new Promise((r) => setTimeout(r, 40)); } };
  for (const g of L) {
    feeder.seen.add(g); g.boundingSphere || g.computeBoundingSphere();
    for (const [k, a] of Object.entries(g.attributes)) { const t = new THREE.BufferGeometry(); t.setAttribute(k, a); t.boundingSphere = g.boundingSphere; t.setDrawRange(0, 0); feeder.draw(t); await rest((a.data || a).array.byteLength); } // never dispose of t: the buffers belong to g
    feeder.draw(g); await rest(g.index?.array.byteLength || 0);
  }
}
Bot.prepare = async (mesh) => {
  await feed(mesh);
  for (const t of carMaterials(mesh)) { renderer.initTexture(t); await new Promise((r) => setTimeout(r, 30)); }
  await Promise.race([bit(mesh), new Promise((r) => setTimeout(r, busy() ? 30000 : 8000))]); // a graphics chip that loses track must not leave a car out for good
  if (probes.cur) setEnv(mesh, probes.cur.rt.texture);
};
function setEnv(mesh, map) { mesh.traverse((o) => { if (o.isMesh) for (const t of [o.material].flat()) if (t.isMeshStandardMaterial) t.envMap = map; }); }
// build every shader and redraw the city shadows during the countdown, so nothing new has to be prepared at speed
const outdoors = { traverse(f) { for (const c of scene.children) if (c !== showroom.group) c.traverse(f); }, traverseVisible() { } }; // everything but the garage and the cars in it
function warmUp() {
  probes.cur = null; fx.dress(carMesh, carSpec); for (const b of [...bots, ...police.units]) if (b.car && b.mesh) fx.dress(b.mesh, b.car.spec); /* flames and glows are part of what gets built ahead */ const cars = [carMesh, ...bots.map((b) => b.mesh), ...police.units.map((b) => b.mesh)].filter(Boolean); for (const m of cars) carMaterials(m);
  const rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); for (const m of cars) setEnv(m, null); renderer.compile(outdoors, camera, scene); renderer.setRenderTarget(rt);
}
let lineWas = null;
function startRace(track, opts = {}) {
  roam.close(); drifts.close(); west(!!track.west); chase.stop(); const side = opts.type === 'patrol' ? 'cop' : opts.type === 'chase' ? 'run' : null; setDuty(side === 'cop' ? opts.mp?.car || profile.copCar || unit().id : null);
  if (opts.laps) track = { ...track, laps: opts.laps };
  sharpen(); if (PHONE && !opts.mp) rhythm.start(); initAudio(); clearBots(); traffic.stop(); police.stop(); loadTrack(track, { runoff: !opts.fromPiece }); const spec = liveSpec(); car.configure(spec, tune()); car.assist = car.pull = 1;
  const mp = opts.mp || null, nb = mp ? mp.others.length : opts.test ? 0 : (opts.bots | 0), type = opts.test ? 'time' : opts.type || (nb ? 'race' : 'time'), ev = opts.ev || null;
  const startIdx = opts.fromPiece != null ? Math.max(0, path.pieceRange[opts.fromPiece]?.[0] ?? 0) : nb || type === 'getaway' ? 42 : 2;
  const order = [...path.cps.filter((i) => i > startIdx || path.closed && i > 50), path.finish], laps = path.closed ? Math.max(1, track.laps | 0) : 1;
  race = { track, opts, type, ev, chase: !!side, t: 0, lap: 1, laps, order, next: 0, idx: startIdx, lastCp: startIdx, count: opts.test ? 0.6 : 3.2, done: false, test: !!opts.test, mp, T: targets(type, path, laps, nb, mp ? 1 : slowOf(ev)), plan: planSpeeds(path, spec, 0.93 * roadGrip(), racingLine(path)), splits: [], lapTimes: [], rewinds: mp || side ? 0 : rewindsFull(), rew: 0, rate: 1, rev: 0.16, hits: 0, wrong: 0, place: 0,
    intro: profile.intro && !mp && !opts.test && !opts.fromPiece && !app.lite ? INTRO : 0, lapStart: 0, rec: [], recT: 0, offT: 0, flipT: 0, best: store.get('best', {})[track.id], bestSplits: store.get('splits', {})[track.id] || [], ghost: (type === 'time' && !opts.test && profile.ghost) ? store.get('ghost.' + track.id, null) : null, msgT: 0, bots };
  if (opts.fromPiece) race.next = order.findIndex((i) => i > startIdx); if (race.next < 0) race.next = order.length - 1;
  if (side) { const [si, sl] = grid(startIdx, side === 'cop', mp ? mp.slot : 0, mp ? mp.runners : nb); placeAt(si, 0, sl); race.idx = race.lastCp = si; } else if (mp) { const [si, sl] = mpSlot(startIdx, mp.slot); placeAt(si, 0, sl); race.idx = si; } else placeAt(startIdx, opts.fromPiece ? 15 : 0, nb || path.two ? gridLat(-1) : 0); car.lastSample = path.samples[startIdx]; car.nitro = 1;
  if (mp) spawnMates(mp, startIdx); else if (nb) spawnBots(nb, startIdx, type === 'duel' || type === 'canyon' ? (ev?.name || 'Vex') : null); if (type === 'canyon') { const lead = opts.run === 2; bots[0].place(startIdx + (lead ? -14 : 14), 0); placeAt(startIdx, 0, 0); }
  if (side) { if (!mp) bots.forEach((b, i) => { const [si, sl] = grid(startIdx, false, i, nb); b.place(si, sl); b.goal = [75, 45, 110][i % 3]; b.levels = { min: 0.84, max: 1.24 }; b.wait = 0.1; }); chase.start(side, mp?.id || 0); }
  if (type === 'getaway') police.start({ path, world, n: PHONE ? 2 : 3, skill: 1.02 * (LEVELS[profile.diff] || LEVELS.normal).skill, car, idx: startIdx });
  const seed = track.pieces.length + laps; traffic.dress = side || type === 'getaway' ? () => chase.cars() : null; if (side) traffic.start(path, { density: 0, oncoming: !!track.two, seed }); else if (type === 'traffic') traffic.start(path, { density: track.two ? 1.8 : 1.25, oncoming: !!opts.oncoming || !!track.two, seed }); else if (type === 'getaway') traffic.start(path, { density: track.two ? 0.8 : 0.55, blocks: true, oncoming: !!track.two, seed }); else if (opts.traffic || !mp && !opts.test && ['race', 'knockout'].includes(type) && profile.traffic !== false) traffic.start(path, { density: track.two ? 1.2 : opts.traffic ? 0.8 : 0.5, oncoming: !!track.two, calm: !opts.traffic, seed });
  for (const b of bots) b.traffic = traffic;
  if (race.ghost) ghostOf(store.get('ghostcar', {})[track.id]); events.setup(race, X); if (!mp) takedowns.start(side ? [] : bots, car, type === 'wreck' ? (b) => b.place(Math.max(2, race.idx - 45), b.lane > 0 ? 3 : -3, Math.min(62, car.speed + 9)) : null); if (type === 'wreck') bots.forEach((b, i) => { b.goal = [16, 6, -4, -12, -22][i]; b.levels = { min: 0.72, max: 1.75 }; }); car.paint = custom().color; car.wrecked = false; car.harm = null; skills.reset(); skills.only = type === 'drift' ? 'drift' : ''; type === 'drift' ? clips.start(path) : clips.stop(); race.clips = clips.n * laps; car.bonus = 0; rewind.clear(); replay.clear(); kerb.reset(); lineWas = path;
  audio?.setCar(carSpec.id); audio?.setRivals([...bots, ...police.units].map((b) => ({ id: b.spec.id, car: b.car }))); if (audio) audio.music.play(++songN, 0.3);
  warmUp(); fx.clear(); probes.cur = null; $('pops').innerHTML = ''; $('msg').innerHTML = ''; $('chain').className = ''; $('split').className = ''; showroom.show(null, false);
  mode = 'race'; show('hud'); board.key = ''; $('hud').classList.toggle('solo', !nb); $('hud').classList.remove('roam', 'cruise'); $('tMap').style.display = 'none'; $('fin').className = ''; $('hud').classList.toggle('chase', !!side); $('hPos').textContent = '';
  if (opts.run === 2) race.intro = 0; $('hint').textContent = race.test ? 'Esc: back to the builder · R: respawn' : side ? `Shift: boost · F: ${side === 'cop' ? 'road block' : 'oil'} · R: respawn · C: camera · Esc: pause` : 'Shift: boost · Z: rewind · R: respawn · C: camera · Esc: pause'; if (carSpec.bike && !race.test && !side) $('hint').textContent = (profile.manual ? 'K / I' : 'Q / E') + ': weight back / forward · ' + $('hint').textContent; $('tRew').style.display = race.test || mp || side ? 'none' : ''; $('tUse').style.display = side ? '' : 'none';
  $('intro').innerHTML = `<span class="k">${icon(type)}${TYPES[type].name}${laps > 1 ? ` · ${laps} laps` : ''}</span><h2>${esc(ev ? ev.name : track.name)}</h2><p>${ev ? esc(track.name) + '. ' : ''}${TYPES[type].desc}</p>${nb && !mp ? (() => { const r = mainRival(), v = r && career.versus(r.name); return r && v.w + v.l ? `<p class="riv"><i style="background:${r.custom.color}"></i>${esc(r.name)}: ${rivalry(r.name).toLowerCase()}</p>` : ''; })() : ''}${race.test ? '' : goalsHtml(race.T, ev ? career.d.stars[ev.id] || 0 : 0, fmt)}`; cine(race.intro > 0); $('intro').classList.toggle('on', race.intro > 0);
  highlightGate();
}
app.startRace = startRace;
// ---------- free roam ----------
function startRoam(id = null, at = null, how = {}) { const g = roaming(id, at, how); while (!g.next().done); } // id: the first goal, at: the track to start in front of (or the gate of the house), how: { slot } in a row with friends, { by } next to one of them, { rolls } straight on from the drive out of the garage
function * roaming(id, at, how) { // in small steps, so the city can be made ready while the car leaves the house. It says 'go' when only the change itself is left
  const joint = crewWanted(), by = joint && (how.by || (!at && crew.out()[0]?.peer)), near = by && net.of(by), k = joint && mpCfgNow(); if (joint) { app.setTime(SKIES[k.m] ? k.m : profile.time || 'night'); if (near) id = at = TOUR[near.s?.[18]] || near.ci?.d; else if (!id) { id = crew.on ? roam.dest : crew.dest() || k.t; at ||= id; } if (!TOUR.includes(id)) id = TOUR[0]; if (!homeOf(at) && !'%&'.includes(at?.[0])) at = id; }
  chase.stop(); setDuty(null); sharpen(); initAudio(); clearBots(); traffic.stop(); police.stop(); roam.close(); const goal = id || Roam.next(profile.roamed || TOUR.at(-1));
  race = { roam: true, live: false, type: 'time', opts: {}, order: [0], next: 0, idx: 0, lastCp: 0, t: 0, lap: 1, laps: 1, count: 0, intro: 0, done: false, splits: [], lapTimes: [], bestSplits: [], rewinds: rewindsFull(), rew: 0, rate: 1, rev: 0, hits: 0, wrong: 0, place: 0, lapStart: 0, rec: [], recT: 0, offT: 0, flipT: 0, msgT: 0, bots, s: {}, ghost: null, crew: joint };
  yield* roam.opening(goal); let out = null; if (how.rolls) { out = !joint && streetOf(homeId()); yield* rehearse(out || roam.spot(at)); yield 'go'; } cityAt = Date.now(); setTimeout(() => { if (race?.roam && !walk.man) bring(profile.who); }, 7000);
  kerb.reset(); car.configure(liveSpec(), tune()); car.assist = car.pull = 1; car.nitro = 1; takedowns.start([], car, null); car.paint = custom().color; car.wrecked = false; car.harm = null; skills.reset(); skills.only = ''; clips.stop(); drifts.close(); drifts.open(); life.open(); if (!crew.on) car.bonus = 0; race.T = targets('time', path, 1, 0); race.plan ||= planSpeeds(path, liveSpec(), 0.93 * roadGrip(), racingLine(path));
  let w = out || roam.spot(at); if (joint) { crew.start(goal, by); const b = bots.find((q) => q.peer === by), q = b && crew.beside(b); if (q) w = q; else if (!homeOf(at)) { const i = how.slot ?? crew.out().length; const f = 24 - 9 * (i >> 1); w.x += Math.sin(w.h) * f; w.z += Math.cos(w.h) * f; w.side = i % 2 ? 5.4 : 1.9; } } roam.put(w, joint ? 0 : out ? leave.v : w.lot || w.still || at ? 0 : 5); rent(); syncCarMesh(carMesh, car); audio?.setCar(carSpec.id); soundMates(); if (audio) audio.music.play(++songN, 0.3); warmUp(); fx.clear(); probes.cur = null; for (const k of ['pops', 'msg']) $(k).innerHTML = ''; $('chain').className = $('split').className = $('fin').className = ''; showroom.show(null, false); roam.streets.begun = false;
  mode = 'race'; show('hud'); board.key = ''; const H = $('hud').classList; H.add('solo', 'roam'); H.remove('chase', 'down'); $('hint').textContent = ''; $('tUse').style.display = 'none'; $('intro').classList.remove('on'); cine(false); onRun(false); highlightGate();
}
app.startRoam = startRoam;
// the lane in front of the house, where the drive out of the garage ends
function streetOf(id) { const h = homeOf(id), [x, z] = houseOut(h, -13.4, 50); return { x, z, h: h.yaw - Math.PI / 2, still: true }; }
// Before the car comes out into the city, everything there goes to the graphics chip in small portions: the house, the shadow picture of the whole
// city, and each thing that will be in the first picture. All of it out of sight, while the film of the drive runs
const lens = new THREE.PerspectiveCamera(70, 1, 0.3, 14000); let tiny = null; lens.layers.set(7);
function asCity(f) { // the light and the air of the city for a moment, in place of those of the garage
  const F = U.fogP.value, X = U.fx.value, was = [F[2], X[0], X[1], env.near.intensity, showroom.group.visible, carMesh.visible]; F[2] = env.p.night; X[0] = env.p.wet; X[1] = env.p.rain; env.near.intensity = env.p.sunI; showroom.group.visible = carMesh.visible = false;
  try { return f(); } finally { [F[2], X[0], X[1], env.near.intensity, showroom.group.visible, carMesh.visible] = was; }
}
function small(hold) { asCity(() => { const rt = renderer.getRenderTarget(); casts.hold = hold; renderer.setRenderTarget(tiny); try { renderer.render(scene, lens); } finally { casts.hold = false; renderer.setRenderTarget(rt); } }); }
// the programs of everything in the city that has none yet, one after the other; the graphics chip works on them beside the game
function * programs() {
  const seen = new Set(), l = [], I = renderer.info, one = (what) => asCity(() => { const rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); renderer.compile(what, camera, scene); renderer.setRenderTarget(rt); });
  { const E = new Map(); carMesh.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) if (m.isMeshStandardMaterial) E.set(m, m.envMap); }); const L = []; carMesh.traverse((o) => { if (o.isMesh) L.push(o); }); for (const o of L) { const n = I.programs.length; for (const m of E.keys()) m.envMap = null; try { one({ traverse: (f) => f(o), traverseVisible() { } }); } finally { for (const [m, e] of E) m.envMap = e; } if (I.programs.length > n) yield 'wait'; } } // the car, in the light of the city
  yield; for (const c of scene.children) if (c !== showroom.group && c !== carMesh) c.traverse((o) => { if (!o.material) return; for (const m of [o.material].flat()) { const k = m.uuid + Object.keys(o.geometry.attributes).join() + !!o.isInstancedMesh + !!o.instanceColor + o.receiveShadow; if (!seen.has(k)) { seen.add(k); l.push(o); } } });
  let k = 0; for (const o of new Set(l)) { const n = I.programs.length; one({ traverse: (f) => f(o), traverseVisible() { } }); if (I.programs.length > n && ++k % 2 === 0) yield 'wait'; else yield; }
  const t0 = Date.now(); while (Date.now() - t0 < 9000 && I.programs.some((p) => !p.isReady())) yield 'wait';
}
function * rehearse(w) {
  yield* outland.readying(w.x, w.z); const t0 = Date.now(), side = w.lot ? 0 : w.side ?? 2.2, P = new THREE.Vector3(w.x - Math.cos(w.h) * side, 0.6, w.z + Math.sin(w.h) * side), A = new THREE.Vector3(Math.sin(w.h), 0, Math.cos(w.h)), far = env.far.shadow; life.build(); yield;
  while (!estates.stands(homeId()) && Date.now() - t0 < 25000) yield 'wait';
  lens.aspect = camera.aspect; lens.fov = 74; lens.position.copy(P).addScaledVector(A, -8.6).setY(3); lens.up.set(0, 1, 0); lens.lookAt(P.x + A.x * 20, 1, P.z + A.z * 20); lens.updateProjectionMatrix(); lens.updateMatrixWorld(true);
  const set = (all) => asCity(() => { estates.x.camera = lens; env.follow(P, A); env.near.updateMatrixWorld(); env.near.target.updateMatrixWorld(); city.wide = !all; far.needsUpdate = all; estates.frame(0, P, env.p.night); city.glance(lens); city.sight.light(env.sun, env.near.target.position, env.span); city.update(0, lens.position, lens); outland.update(lens.position, lens, 0); lawn.frame(lens.position, A, true); far.needsUpdate = false; estates.x.camera = camera; });
  const shown = (f) => { const l = []; asCity(() => scene.traverseVisible((o) => { if ((o.isMesh || o.isPoints || o.isLine) && f(o)) l.push(o); })); return l; };
  set(true); yield; drifts.open(); drifts.close(); yield; yield* programs(); env.pmrem.compileCubemapShader(); yield;
  casts.length = 0; casts.blank = true; casts.push(...shown((o) => o.castShadow && o.isMesh)); for (const t = Date.now(); casts.length && Date.now() - t < 8000;) yield 'wait'; const all = !casts.length && !casts.blank; casts.length = 0; casts.blank = false; // the shadows, see `casts`
  set(false); yield; tiny ||= new THREE.WebGLRenderTarget(48, 48, { type: THREE.HalfFloatType }); const l = shown(() => true); scene.traverse((o) => { if (o.isLight) o.layers.enable(7); });
  while (l.length) { const bits = []; let n = 0; do { const o = l.shift(); bits.push(o); n += weight(o); } while (l.length && bits.length < 6 && n < 12e4); for (const o of bits) o.layers.enable(7);
    small(true); for (const o of bits) o.layers.disable(7); yield; }
  set(false); lens.layers.set(0); small(false); lens.layers.set(7); yield; /* once as a whole, with the sharp shadows */ if (!all) far.needsUpdate = true; // no pictures were drawn meanwhile: the shadows all at once after all
}
// What free roam needs the first time (the land around the city, where the gangs race) and the first road there: made while the player looks round the menu or the garage
async function sketchCity() {
  const rest = (ms) => new Promise((r) => setTimeout(r, ms)), l = [outland.building(), findSpots(), findLines()];
  for (;;) {
    await rest(28); const road = driving() && race.roam && l.length; if (busy() && !road || held) { await rest(400); continue; } const t0 = performance.now(), ms = road ? 2 : 5;
    if (l.length) { while (l.length && performance.now() - t0 < ms) if (l[0].next().done) l.shift(); continue; }
    if (mode !== 'garage' || !showroom.ready || crewWanted()) { await rest(600); continue; }
    const goal = Roam.next(profile.roamed || TOUR.at(-1)); let done = false; while (!done && performance.now() - t0 < ms) done = roam.sketch(goal); if (done) await rest(1200);
  }
}
function onRun(on, t) { $('hud').classList.toggle('cruise', !on); $('tRew').style.display = on ? '' : 'none'; $('tMap').style.display = on ? 'none' : ''; $('chain').className = ''; if (on && !race.crew && profile.traffic !== false) traffic.start(path, { density: t.two ? 1.2 : 0.5, oncoming: !!t.two, calm: true, seed: t.pieces.length + 1 }); else traffic.stop(); if (on) { snapGate(); flash('Go', 0.9, t.name); cue([660, 990, 1320], 0.25, 0.16, 0.05); audio?.whoosh(0.7, true); } highlightGate(); }
const snapGate = () => { race.prevAlong = null; };
// ---------- the houses ----------
const owned = (id) => !homeOf(id)?.price || (profile.homes ||= []).includes(id), homeId = () => (homeOf(profile.home) && owned(profile.home) ? profile.home : 'vista');
const estates = (app.estates = new Estates({ scene, renderer, camera, city, owned, homeId, prepare: (g) => Promise.race([bit(g), new Promise((r) => setTimeout(r, 30000))]), cast: (o) => casts.push(o) })); career.has = owned; void estates.prepare();
function moveIn(id) { // which house you are in: each keeps its own furnishing
  const was = homeId(), L = (profile.looks ||= {}); if (profile.look) L[was] = profile.look; profile.home = id; profile.look = L[id] || { ...STYLES[homeOf(id).look] }; delete profile.look.name; saveProfile(); showroom.setLook(profile.look); $('gHouse').textContent = homeOf(id).name;
}
$('gHouse').textContent = homeOf(homeId()).name;
function goHome(id) { cue([523, 784], 0.3, 0.12, 0.1); setTimeout(() => { $('fade').classList.add('on'); setTimeout(() => { if (id !== homeId() || !profile.home) moveIn(id); go('garage'); $('fade').classList.remove('on'); }, 420); }, id ? 700 : 0); }
function saleCard(id) { // the card at the gate of a house that is for sale
  const h = homeOf(id), n = career.d.credits, ok = n >= h.price; mode = 'paused'; show('offer'); cue([392, 523], 0.25, 0.12, 0.1);
  $('ofB').innerHTML = `<img src="./models/homes/${h.id}.jpg" alt=""><div class="ofT"><span class="k">${esc(h.kind)}, for sale</span><h2>${esc(h.name)}</h2><p>${esc(h.text)}</p><p class="ofP">${esc(h.perk)}</p><div class="ofC"><b>${h.price.toLocaleString('en')}</b> credits<span>You have ${n.toLocaleString('en')}${ok ? '' : `, ${(h.price - n).toLocaleString('en')} more to go`}</span></div><div class="row"><button class="pri" id="ofYes"${ok ? '' : ' disabled'}>${ok ? 'Buy this house' : 'Not enough credits yet'}</button><button id="ofNo">Drive on</button></div></div>`;
  const shut = () => { mode = 'race'; show('hud'); acc = 0; }; $('ofNo').onclick = shut; $('ofYes').onclick = () => { if (!career.spend(h.price)) return; (profile.homes ||= []).push(h.id); saveProfile(); shut(); cue([523, 659, 784, 1047], 0.5, 0.18, 0.09); if (audio && profile.sound) audio.music.sting(true); buzz(160); show3d.celebrate(car.pos, car.fw(_v), 10); flash(h.name + ' is yours', 2.6, 'Drive in, the gate is open'); };
}
const TURF_BOTS = { race: 3, knockout: 3, wreck: 5, duel: 1, canyon: 1 }, turfOpts = (e) => ({ type: e.type, ev: e, laps: e.laps, bots: TURF_BOTS[e.type] || 0 });
function turfRace(e) { $('fade').classList.add('on'); setTimeout(() => { setCareer(true); startRace(trackOf(e), { ...turfOpts(e), back: '!' + e.id }); $('fade').classList.remove('on'); }, 420); } // from the street into the race, and afterwards back to the same place
function turfCard(e) { // the gang waits at the start
  const G = GANGS[e.gang], z = e.zone; mode = 'paused'; show('offer'); cue([392, 523], 0.25, 0.12, 0.1);
  $('ofB').innerHTML = `${e.boss ? `<img data-pic="b:${e.gang}" alt="">` : ''}<div class="ofT"><span class="k" style="color:${G.color}">${esc(G.name)}, ${esc(z ? z.name : e.district.name)}</span><h2>${esc(e.boss ? `Boss: ${G.boss}` : e.name)}</h2>${e.boss ? `<p>“${esc(G.says)}”</p>` : ''}<p>${esc(TYPES[e.type].name)}, ${(sizeOf(e) / 1000 * (e.laps || 1)).toFixed(1)} km. ${Turf.need(e)}.</p><p class="ofP">${z ? (turf.mine(z) ? 'You hold this area.' : `${turf.wins(z)} of 2 wins to take ${esc(z.name)}.`) : `Win and ${e.boss === 1 ? 'the canyon duel comes next' : `the ${esc(CARS.find((c) => c.id === G.bossCar).name)} is yours`}.`}</p>${career.on ? '' : `<p>This counts for your career, so you drive your career car: ${esc(CARS.find((c) => c.id === career.d.ride).name)}.</p>`}<div class="row"><button class="pri" id="ofYes">Race</button><button id="ofNo">Drive on</button></div></div>`;
  fillPics($('ofB')); $('ofNo').onclick = () => { mode = 'race'; show('hud'); acc = 0; }; $('ofYes').onclick = () => turfRace(e); }
function rent() { if (!owned('glasswater')) return; const d = Math.floor(Date.now() / 864e5); if (profile.rent === d) return; profile.rent = d; saveProfile(); career.spend(-1000); flash('+1,000 credits', 2, 'Glasswater, today'); }
const rewindsFull = () => (owned('palmera') ? 4 : 3);
kerb.near = (p) => world.near(p);
const roam = (app.roam = new Roam({ entered: (name) => pop(name, 'You are here'), car, city, fuel, west, landAt: (x, z) => outland.ready(x, z), land: () => outland.building(), scene, store, mount, mounting, flash: (...a) => flash(...a), get path() { return path; }, get race() { return race; }, goal: () => (crew.on && !crew.alone && crew.at ? crew.goal : null), skills, goHome, duel: { turf, open: (e) => turf.open(e) && !race?.crew, ask: turfCard, go: turfRace }, get life() { return life; }, offer: saleCard, owned, homeId, estates, onRun, snap() { snapCam = true; acc = 0; wheel.set(0); }, place(i, v, back = 0) { placeAt(i, v); if (back) car.pos.addScaledVector(path.samples[i].T, -back); race.idx = i; car.lastSample = path.samples[i]; acc = 0; }, shadows() { env.far.shadow.needsUpdate = true; probes.reset(); },
  onFinish({ id, t, m, isBest, old, next }) {
    skills.bank(); const pay = career.award({ ev: null, medal: m, skill: skills.s.total, clean: race.hits === 0, downs: 0, beaten: 0, roam: true }), F = $('fin'); skills.reset(); profile.roamed = roam.dest === next.id ? TOUR[(TOUR.indexOf(next.id) + TOUR.length - 1) % TOUR.length] : profile.roamed; saveProfile(); if (env.p.night > 0.2 && m) show3d.celebrate(car.pos, car.fw(_v), 8); if (audio && profile.sound) audio.music.sting(m > 0); buzz(120);
    const vs = crew.on ? crew.done(id, t) : ''; F.style.setProperty('--m', ['#dfe6f5', '#d08a55', '#cfd6e2', '#ffc53d'][m]); F.innerHTML = `<b>${['Finished', 'Bronze', 'Silver', 'Gold'][m]} <i>${fmt(t)}</i></b><span>${isBest && old ? 'New best time. ' : ''}+${pay.total.toLocaleString('en')} credits</span>${vs ? `<span>${esc(vs)}</span>` : ''}<span>Next: ${esc(next.name)}</span>`; F.classList.add('on'); clearTimeout(F._t); F._t = setTimeout(() => F.classList.remove('on'), 5200);
  } }));
roam.streets.wall = (c) => kerb.wall(c); roam.streets.body = traffic.body = kerb;
const clips = (app.clips = new Clips(scene)), drifts = (app.drifts = new Drifts({ scene, car, skills, store, flash: (...a) => flash(...a), cue: (...a) => cue(...a), guide: (l) => roam.guide(l), get race() { if (roam.home === '%' + drifts.live?.g.z.id) roam.home = false; return race; },
  done(z, v, m, old) { const F = $('fin'), best = v > 0 && (!old || v > old.s), pay = v < 1 ? { total: 0 } : career.award({ ev: null, medal: m, skill: v, clean: false, downs: 0, beaten: 0, roam: true }); if (audio && profile.sound) audio.music.sting(m > 0); buzz(110); if (m === 3 && env.p.night > 0.2) show3d.celebrate(car.pos, car.fw(_v), 8);
    F.style.setProperty('--m', ['#dfe6f5', '#d08a55', '#cfd6e2', '#ffc53d'][m]); F.innerHTML = `<b>${['No medal', 'Bronze', 'Silver', 'Gold'][m]} <i>${v.toLocaleString('en')}</i></b><span>${esc(z.name)}. ${best && old ? 'New best score. ' : old ? `Best ${Math.max(v, old.s).toLocaleString('en')}. ` : ''}</span>${v ? `<span>+${pay.total.toLocaleString('en')} credits</span>` : '<span>Slide between the signs to score</span>'}`; F.classList.add('on'); clearTimeout(F._t); F._t = setTimeout(() => F.classList.remove('on'), 5200); } }));
// what goes on in the streets: scenes, police chases, gang racers, see life.js
const life = (app.life = new Life({ turf, scene, car, city, skills, folk, get glow() { return fx.glow; }, streets: roam.streets, prepare: (m) => Bot.prepare(m), get kerb() { return app.kerb; }, get roam() { return roam; }, get race() { return race; }, mates: () => bots.filter((b) => !b.gone && !b.parked).map((b) => b.car), time: () => (race?.crew ? net.time() : Date.now()) / 1000, flash: (...a) => flash(...a), pop: (...a) => pop(...a), cue: (...a) => cue(...a), buzz: (...a) => buzz(...a), hit: (...a) => hitTraffic(...a),
  pay(n, title, line) { career.spend(-n); flash(title, 2.6, line); if (audio && profile.sound) audio.music.sting(true); buzz(120); }, party() { if (env.p.night > 0.2) show3d.celebrate(car.pos, car.fw(_v), 7); },
  fade(f) { $('fade').classList.add('on'); setTimeout(() => { if (mode === 'race' && race?.roam) f(); $('fade').classList.remove('on'); }, 420); }, start() { race.count = 3.2; race.beep = race.shown = null; race.rev = 0.16; race.t = 0; } }));
useLife((id) => life.find(id));
// on foot in the city, see stroll.js
const stroll = (app.stroll = new Stroll({ scene, camera, el: $('walk'), car, world, env, home: walk, folk, get spec() { return carSpec; }, get mesh() { return carMesh; }, cars() { const L = [car, ...bots.filter((b) => !b.gone && !b.ghost).map((b) => b.car), ...roam.streets.list, ...life.bodies()]; if (stroll.on || stroll.busy || mode === 'race') kerb.round({ x: stroll.wx, z: stroll.wz }, 14, (c) => { if (!c.off) L.push(c); }); return L; },
  fade: (on) => $('fade').classList.toggle('on', on), sound: (k) => { if (audio && profile.sound) audio.door(k); }, step: (out) => audio && profile.sound && audio.step(out), flash: (...a) => flash(...a), async person() { if (!walk.man) { flash('One moment', 1.2); await bring(profile.who); } return walk.man; },
  onout() { stroll.race = race; stroll.car0 = car.pos.clone(); car.ridden = false; document.body.classList.add('onfoot'); $('msg').innerHTML = ''; $('wHint').classList.remove('off'); show('hud'); }, onin() { car.ridden = true; roam.streets.foot = null; document.body.classList.remove('onfoot'); $('walk').classList.remove('on'); snapCam = true; } }));
const act = () => (stroll.on || car.thrown ? null : life.act() || roam.act() || (!race.live && !life.duel && stroll.still > 0.4 && stroll.can ? { name: carSpec.bike ? 'GET OFF' : 'GET OUT', go: () => stroll.leaveCar() } : null));
function onFoot(dt) { // the picture while the player walks; the car stands where it was left
  if (race !== stroll.race || car.pos.distanceToSquared(stroll.car0) > 64) { stroll.drop(); chaseCam(dt); return; } stroll.walkFrame(dt); if (!stroll.on) { chaseCam(dt); return; } roam.streets.foot = stroll.body_; fx.eye = camera.position;
}
const useNow = () => { if (chase.on) { chase.use(); return; } if (mode !== 'race' || !race?.roam || race.count > 0) return; const a = act(); if (a) { cue([523, 784], 0.3, 0.12, 0.1); a.go(); } };
const bigMap = app.bigMap = new Map2($('map'), { roam, life, car, esc, fmt, drifts, parks: city.lots, fw: () => car.fw(new THREE.Vector3()), owned, turf, race(e) { if (roam.live) roam.stop(''); turfRace(e); }, crew: () => crew, go(id, jump, all) { if (id[0] === '~') { openMap(false); jumpTo(null, null, { by: id.slice(1) }); return; } if (crew.on) { if (all) crew.lead(id); else if (!jump) crew.alone = true; } const home = id[0] === '@' ? homeOf(id.slice(1)) : id[0] === '!' ? turfSpot(id) : id[0] === '%' ? driftSpot(id) : id[0] === '#' ? DOWNTOWN : id[0] === '&' ? life.find(id) : null; if (id[0] === '&' && !home) return; if (roam.live) roam.stop(''); if (jump && home && id[0] === '@' && owned(home.id)) { openMap(false); goHome(home.id); return; } if (jump) { openMap(false); jumpTo(home ? null : id, home ? home.id : id); return; } roam.aim(home ? null : id, home ? home.id : false); openMap(false); flash(home ? home.name : PRESETS.find((t) => t.id === id).name, 1.4, 'Follow the blue line'); } });
function jumpTo(id, at, how) { $('fade').classList.add('on'); setTimeout(() => { startRoam(id, at, how); $('fade').classList.remove('on'); }, 420); }
function openMap(on) { if (on) { if (!race?.roam || mode !== 'race' && mode !== 'paused') return; mode = 'paused'; show('map'); bigMap.open(); } else if (mode === 'paused') { mode = 'race'; show('hud'); } }
$('mapX').onclick = () => openMap(false); $('pzMap').onclick = () => openMap(true); $('pzStop').onclick = () => { pause(false); roam.stop(); }; $('pzHome').onclick = () => { pause(false); roam.stop(''); goHome(homeId()); }; $('mRoam').onclick = () => { setCareer(false); toStreets(); }; const toStreets = () => { initAudio(); fillScreen(WEB && profile.full !== false); estates.want(homeId()); if (profile.intro === false || !showroom.ready) fromHome(); else { go('garage'); leaveHome(fromHome); } };
function fromHome() { // the drive in front of the house is shown once the house stands there
  const t0 = performance.now(), F = $('fade').classList; F.add('on'); const wait = () => { if (estates.stands(homeId()) || performance.now() - t0 > 9000 || app.quick) { startRoam(); setTimeout(() => F.remove('on'), 120); } else setTimeout(wait, 80); }; setTimeout(wait, 260);
}
// the next corner on the blue line, on the same sign that warns of bends
function roamSign(dt) { if ((signT -= dt) > 0) return; signT = 0.1; const E = $('turn'), I = roam.info(), t = I.turn; if (!t) { if (signOn) { signOn = 0; E.classList.remove('on', 'hot'); } return; } const key = `${t.side > 0 ? 'L' : 'R'}1`; if (E._k !== key) { E._k = key; E.firstElementChild.firstElementChild.setAttribute('d', SIGNS[1]); E.firstElementChild.style.transform = t.side > 0 ? 'scaleX(-1)' : ''; } set(E.children[1], Math.max(10, Math.round(t.d / 10) * 10) + ' m'); signOn = 1; E.className = (t.side > 0 ? 'l' : 'r') + (t.d < 45 ? ' on hot' : ' on'); }
function cine(on) { document.body.classList.toggle('cine', on); $('bars').classList.toggle('on', on); }
function skipIntro() { if (race?.intro > 0) { race.intro = 0.001; } }
addEventListener('pointerdown', () => { if (mode === 'race' && race?.intro > 0 && race.intro < INTRO - 0.4) skipIntro(); });
// what the event rules may see and do
const X = { car, skills, police: null, get bots() { return bots; }, get path() { return path; }, get idx() { return race.idx; }, fmt, cue: (...a) => cue(...a), flash: (...a) => flash(...a), progress: () => playerProgress(), finish: () => finish(), split: (h) => split(h), fail: (why, place) => finish(why, place), trap(v, par) { pop(`${profile.units === 'mph' ? Math.round(v / 1.609) + ' mph' : v + ' km/h'}`, v >= par ? 'Flying' : 'Trap'); cue([880, 1320], 0.2, 0.18); } };
function respawn() {
  if (mode !== 'race' || !race || race.done || race.count > 0 || stroll.on) return; skills.lose(); if (race.roam && !race.live) { roam.rescue(); return; } if (chase.on && chase.role === 'cop' && Math.abs(chase.away) > 120 && chase.close()) return;
  placeAt(race.lastCp, race.lastCp > 45 ? 22 : 0); race.idx = race.lastCp; car.lastSample = path.samples[race.lastCp]; flash('Respawned', 0.8);
}
// ---------- rewind ----------
const W = { car, get bots() { return [...bots, ...police.units]; }, get race() { return race; }, extra: () => ({ pk: kerb.save(), sk: { ...skills.s, count: { ...skills.s.count } }, tr: traffic.on ? traffic.save() : null, po: police.units.length ? police.save() : null, s: structuredClone(race.s), hits: race.hits }), restore(e) { kerb.load(e.pk); skills.s = { ...e.sk, count: { ...e.sk.count } }; if (e.tr) traffic.load(e.tr); if (e.po) police.load(e.po); race.s = structuredClone(e.s); race.hits = e.hits; }, done(e) { traffic.done(e.tr); } };
function startRewind() {
  if (mode !== 'race' || !race || race.done || race.roam && !race.live || race.test || race.count > 0 || race.rew > 0 || race.rewinds < 1 || rewind.seconds < 1) return; race.rewinds--; race.rew = 1.1; $('rwd').classList.add('on'); $('msg').innerHTML = ''; audio?.whoosh(0.7);
}
function rewindStep(dt) { // at least a second of tape, and on for as long as the button is held
  const more = rewind.back(dt * 2.4, W); replay.rewound(dt * 2.4); race.rew -= dt; if ((keys.KeyZ || keys.Backspace || touch.rew) && more) race.rew = Math.max(race.rew, 0.06); if (race.rew <= 0 || !more) { race.rew = 0; race.soft = 0.7; snapCam = true; acc = 0; wheel.set(0); $('rwd').classList.remove('on'); highlightGate(); audio?.whoosh(0.6, true); }
  for (const b of W.bots) syncCarMesh(b.mesh, b.car); race.idx = findIdx(race.idx, 400);
}
function findIdx(from, span = 40) { const S = path.samples, n = S.length; let best = from, bd = 1e12; for (let k = -span; k <= span; k++) { let i = from + k; if (path.closed) i = ((i % n) + n) % n; else if (i < 0 || i >= n) continue; const d = S[i].p.distanceToSquared(car.pos); if (d < bd) { bd = d; best = i; } } return best; }
function flash(text, t = 1.4, sub = '') { if (race?.intro > 0) return; $('msg').innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : ''); $('hud').classList.remove('down'); race && (race.msgT = t); }
function highlightGate() {
  if (!path.cpMeshes) return; const nextIdx = duty || race.roam && !race.live ? -1 : race.order[race.next]; // the police have no gates to pass
  path.cpMeshes.forEach((g, i) => { const nx = path.cps[i] === nextIdx; setGateMat(g, nx ? curMats.cpNext : g.userData.mat); if (g.userData.beam) g.userData.beam.visible = nx; });
  if (path.finishMesh?.userData.beam) path.finishMesh.userData.beam.visible = nextIdx === path.finish;
  if (path.startMesh) { const on = !!race?.roam && !race.live && !roam.home; setGateMat(path.startMesh, on ? curMats.cpNext : path.startMesh.userData.mat); path.startMesh.userData.beam.visible = on; }
}
function pause(on) {
  if (race?.mp && mode === 'race') { on = on && !race.menu; race.menu = on; show(on ? 'pause' : 'hud'); for (const id of ['pzRestart', 'pzPhoto']) $(id).style.display = 'none'; $('pzExit').textContent = 'Leave the race'; return; } // the others do not wait
  for (const id of ['pzRestart', 'pzPhoto']) $(id).style.display = ''; $('pzExit').textContent = race?.opts.lobby || race?.crew ? 'Back to the lobby' : 'Quit to menu';
  { const R = !!race?.roam; $('pzRestart').style.display = R ? 'none' : ''; $('pzMap').style.display = $('pzHome').style.display = R ? '' : 'none'; $('pzCall').style.display = R && WEB ? '' : 'none'; if (R) $('pzPhoto').style.display = race.crew ? 'none' : ''; $('pzStop').style.display = R && race.live ? '' : 'none'; }
  if (on && mode === 'race') { mode = 'paused'; show('pause'); }
  else if (!on && mode === 'paused') { initAudio(); mode = 'race'; show('hud'); }
}
function hold(on) { // the same at home: on foot, in the lift, on the way out or at the garage menu, everything stands still
  if (on === held || on && mode !== 'garage') return; held = on; heldAt = 0; walk.held = on; walk.keys = {}; $('halt').classList.toggle('on', on); if (on) audio?.ctx.suspend(); else initAudio();
}
$('haGo').onclick = () => hold(false); $('haExit').onclick = () => { hold(false); leave.drop(); go('menu'); }; $('wPause').onclick = $('gPause').onclick = () => hold(true);
// ---------- leaving the app and coming back, see place.js ----------
const place = (app.place = new Place({ get mode() { return mode; }, get race() { return race; }, get path() { return path; }, get W() { return W; }, get roam() { return roam; }, get carId() { return carSpec.id; }, get inCareer() { return career.on; }, get cam() { return camMode; }, get leaving() { return leave.on; }, walk, house: showroom, skills, get chase() { return chase; },
  preset: (id) => { const e = turfRaces.find((q) => q.id === id); return e ? trackOf(e) : PRESETS.find((t) => t.id === id); }, event: (id) => allEvents.find((e) => e.id === id) || turfRaces.find((e) => e.id === id), free: (v) => !net.code || !net.invited || !!v.crew,
  halt() { if (mode === 'race' && !race.mp && !race.done) pause(true); else if (mode === 'replay') { replay.paused = true; $('rpPlay').textContent = 'Play'; } else hold(true); },
  take(v) { setCareer(!!v.career); camMode = v.cam | 0; }, startRace: (t, o) => startRace(t, o), menu: () => go('menu'), garage() { openHouse(); go('garage'); }, houseReady: () => showroom.prepare().catch(() => {}),
  startRoam(id, at) { const c = net.code; startRoam(id, at); return c; },
  crew() { if (net.code && !race.crew) { race.crew = true; race.rewinds = 0; crew.start(roam.dest); } },
  settle() { cine(false); $('intro').classList.toggle('on', race.intro > 0); race.msgT = 0; $('msg').innerHTML = ''; highlightGate(); for (const b of [...bots, ...police.units]) if (b.mesh) syncCarMesh(b.mesh, b.car); syncCarMesh(carMesh, car); carMesh.visible = true; snapCam = true; if (race.intro > 0) director.intro(INTRO - race.intro, path, race.idx, car); else chaseCam(1 / 60); env.follow(car.pos, car.fw(_d)); drawHud(0); pause(true); },
  async stand(v) { // on foot at the same spot, with the glass in hand or in the same seat
    const man = goWalk(); if (v.lv) { await (v.lv > 1 ? showroom.prepareTop() : showroom.prepareUp()); floor(v.lv); } walk.move(v.x, v.z, v.yaw); walk.lookY = v.lookY; walk.lookP = v.lookP; showroom.keep = v.keep; await Promise.race([man, new Promise((r) => setTimeout(r, 12000))]);
    if (v.glass && walk.man) { walk.drink.hold(walk.man); walk.drink.level(v.glass); } if (v.seat) { const s = walk.seats().find((q) => Math.hypot(q[0] - v.seat[0], q[2] - v.seat[2]) < 0.05); if (s) walk.sit(s); } for (let i = 0; i < (v.seat ? 90 : 3); i++) walk.frame(0.05); showroom.update(0.05, camera); syncCarMesh(carMesh, car);
  } }));
$('gGoOn').onclick = $('mGoOn').onclick = () => { initAudio(); fillScreen(WEB && profile.full !== false); $('mGoOn').style.display = 'none'; place.resume(); };
$('pzResume').onclick = () => pause(false);
const again = () => startRace(race.track, race.opts.run ? { ...race.opts, run: 0, score: 0 } : race.opts); // a duel starts over with its first run
$('pzRestart').onclick = again;
$('pzExit').onclick = () => { if (race.opts.lobby || race.crew) go('mp'); else if (race.mp) { if (!race.done) net.put({ f: -1 }); go('mp'); } else if (race.test) { mode = 'editor'; show('ed'); editor.resume(); } else go('menu'); };
// ---------- replay ----------
function openReplay() { mode = 'replay'; show('replay'); replay.start(false); $('rpSeek').max = replay.length.toFixed(2); $('rpCam').textContent = 'Auto'; $('rpPlay').textContent = 'Pause'; $('rpSlow').classList.remove('sel'); canvas.style.filter = ''; }
function closeReplay() { mode = 'results'; show('results'); replay.start(true); }
function replayBar() { if (document.activeElement !== $('rpSeek') || !replayBar.held) $('rpSeek').value = replay.t; set($('rpTime'), fmt(replay.t)); set($('rpSpd'), `${Math.round(car.speed * (profile.units === 'mph' ? 2.237 : 3.6))} ${profile.units === 'mph' ? 'mph' : 'km/h'}`); }
$('rReplay').onclick = openReplay; $('rpDone').onclick = closeReplay;
$('rpPlay').onclick = () => { replay.paused = !replay.paused; $('rpPlay').textContent = replay.paused ? 'Play' : 'Pause'; };
$('rpSlow').onclick = () => { replay.rate = replay.rate < 1 ? 1 : 0.3; $('rpSlow').classList.toggle('sel', replay.rate < 1); };
$('rpCam').onclick = () => { replay.pin = replay.pin >= 4 ? -1 : replay.pin + 1; replay.shot = null; $('rpCam').textContent = ['Auto', 'Trackside', 'Drone', 'Wheel', 'Nose', 'Chase'][replay.pin + 1]; };
$('rpSeek').oninput = (e) => { replayBar.held = true; replay.seek(+e.target.value); }; $('rpSeek').onchange = () => { replayBar.held = false; $('rpSeek').blur(); };
$('rRetry').onclick = again;
$('rNext').onclick = () => { if (race.mp || race.opts.lobby) { go('mp'); return; } if (race.type === 'patrol' && !race.ev) { go('tracks'); return; } // always back to the garage, with the next event ready to go
  const o = race.opts, t = race.track; if (o.ev?.turf) { if (o.back) { startRoam(null, o.back); return; } go('career'); return; } if (o.ev) { go('career'); } else offer(PRESETS.find((p) => p.id === t.id) || t, { ...o, type: race.type });
};
$('pzPhoto').onclick = () => { mode = 'photo'; show('photo'); director.dist = 6.5; };
$('phDone').onclick = () => { mode = 'paused'; show('pause'); };
$('phSave').onclick = () => { composer.render(0); canvas.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'skyrush.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/jpeg', 0.94); };
let pendingTrack = null, pendingOpts = {};
function pickCarFor(track, html, label, opts = {}) { // garage step before every race
  pendingTrack = track; pendingOpts = opts; $('gRes').innerHTML = html; $('gRace').textContent = label; $('gNext').style.display = ''; const pt = track; go('garage'); pendingTrack = pt;
  if (opts.type === 'getaway') Police.cars().reduce((p, c) => p.then(() => loadCarModel(c)).catch(() => {}), Promise.resolve());
  if (opts.bots) rivalCars(track, opts.ev).slice(0, opts.bots).reduce((p, c) => p.then(() => loadCarModel(c)).catch(() => {}), Promise.resolve()); // fetch the opponents' cars while the player is choosing
}
// ---------- racing with friends ----------
/* the website where nobody needs an account; empty while there is none */ const SITE = 'https://jithub1111.github.io/skyrush/', LINK = WEB ? location.origin + location.pathname : SITE; let mpBoardT = 0, mpPrep = null;
setupApp({ web: WEB, site: SITE, profile, lobby: () => (WEB && net.code ? invite() : null) });
const net = new Net((what) => { mpMet(); if (what !== 'peers' || $('mp').classList.contains('on')) renderMp(); mpWatch(); });
let from = '', mpAt = 0; // who sent the invite we came with, and when we came
const invite = () => { const n = clean(profile.name); return `${LINK}#race-${net.code}${n === 'Driver' ? '' : '-' + encodeURIComponent(n)}`; };
// The lobby stays open while its owner looks around or drives alone, and it is still theirs after the phone has thrown the page away in the background.
const lobby = { save() { if (!net.code || net.invited) return; const v = { code: net.code, at: Date.now(), k: net.me.k }; try { sessionStorage.setItem('skyrush.lobby', JSON.stringify(v)); } catch { } if (installed()) store.set('lobby', v); }, drop() { try { sessionStorage.removeItem('skyrush.lobby'); } catch { } store.set('lobby', null); },
  mine(app) { let v = null; try { v = app ? store.get('lobby', null) : JSON.parse(sessionStorage.getItem('skyrush.lobby')); } catch { } return v && CODE.test(v.code) && Date.now() - v.at < (app ? 6e5 : 36e5) ? v : null; } };
const mpHere = () => mode === 'garage' || !!race?.mp && (mode === 'race' || mode === 'results') || (mode === 'menu' && $('mp').classList.contains('on')); // in the lobby or in its race, not driving alone somewhere else
const met = new Map(); function mpMet() { // tell the player who came in, wherever they are in the game
  if (!net.code) { met.clear(); return; } const now = Date.now(); for (const p of net.mates()) { if (p.sameTab) continue; const m = met.get(p.peer), d = net.data(p), here = !d.o, back = !m || (here && !m.here) || now - m.at > 20000, ci = !!d.ci; met.set(p.peer, { at: now, here, ci }); if (ci && !m?.ci && !crew.on && mode !== 'race') { news(`${clean(d.n)} is driving around the city`, 'Drive along', () => toCity({ by: p.peer })); if (PHONE) navigator.vibrate?.([40, 60, 40]); continue; } if (!back || !here || (race?.mp && mode === 'race')) continue; const on = mode === 'menu' && $('mp').classList.contains('on'); if (crew.on && now - cityAt < 15000) { met.delete(p.peer); continue; } if (crew.on) news(`${clean(d.n)} is in the lobby and can join you from there`, ''); else news(`${clean(d.n)} is in the lobby`, on ? '' : 'Go to the lobby', () => go('mp')); if (PHONE) navigator.vibrate?.([40, 60, 40]); }
}
function news(text, act, f) { const e = $('news'), b = e.querySelector('button'); e.querySelector('span').textContent = text; b.textContent = act; b.style.display = act ? '' : 'none'; b.onclick = () => { e.className = ''; f(); }; e.className = 'on'; clearTimeout(news.t); news.t = setTimeout(() => (e.className = ''), act ? 12000 : 4000); }
let lit = null, litting = false; async function stayLit(on) { // the screen stays on while the lobby is open: a phone that locks itself would stop the game
  if (!on) { const l = lit; lit = null; l?.release().catch(() => {}); return; } if (lit || litting || document.hidden || !navigator.wakeLock) return; litting = true; try { const l = (lit = await navigator.wakeLock.request('screen')); l.addEventListener('release', () => { if (lit === l) lit = null; }); } catch { /* the phone does not want to, for example with a low battery */ } litting = false; }
const mpSlot = (start, i) => [Math.max(1, start - Math.floor(i / 2) * 11), i % 2 ? 3.3 : -3.3];
function mpMe() { const c = ownCar(); net.put({ n: clean(profile.name), c: c.id, u: skin(custom(c)), pc: unit(profile.copCar).id }); }
function mpJoin(code, first) { mpMe(); net.invited = !first; mpAt = Date.now(); net.join(code, first); net.first = null; mpPrep = null; if (first) { from = ''; mpCfg({}); } if (!location.hash.startsWith('#race-' + code)) try { history.replaceState(null, '', '#race-' + code); } catch { location.hash = 'race-' + code; } }
function mpLeave() { net.leave(); mpPrep = null; mpTag(); lobby.drop(); stayLit(false); from = ''; $('news').className = ''; try { history.replaceState(null, '', '#'); } catch { } }
const mpCfgNow = () => { const k = net.host() && net.data(net.host()).k; return k && typeof k === 'object' ? k : {}; };
function mpCfg(p) { net.put({ k: { t: 'harbor', m: profile.time || 'night', l: 1, ...mpCfgNow(), ...p } }); lobby.save(); renderMp(); }
function mpTrack(k) { if (k.w === 'roam') return PRESETS.find((t) => t.id === (TOUR.includes(k.t) ? k.t : TOUR[0])); if (k.d) { const t = parseTrack(JSON.stringify(k.d)); if (t) return t; } return PRESETS.find((t) => t.id === k.t) || PRESETS[0]; }
// host: press start -> everyone loads the track -> once all have it, one shared start time
const mpSides = (ms = net.mates()) => sides(ms, (p) => net.data(p).ro);
function mpStart() { if (!net.isHost) return; if (mpCfgNow().w === 'roam') { net.put({ g: { id: (net.me.g?.id | 0) + 1, at: Math.round(net.time()) || 1, roam: 1, who: net.mates().filter((p) => p.sameTab || !net.data(p).o).map((p) => p.peer) } }); mpWatch(); return; } // everybody who waits in the lobby goes along, the others come in when they like
  const ms = net.mates().filter((p) => p.sameTab || !net.data(p).o), k = mpCfgNow(), hunt = k.w === 'chase', s = hunt ? mpSides(ms) : []; if (hunt && ms.length < 2) { app.setTime(SKIES[k.m] ? k.m : 'night'); startRace(mpTrack(k), { type: s[0] === 'cop' ? 'patrol' : 'getaway', bots: s[0] === 'cop' ? 3 : 0, laps: Math.max(1, Math.min(5, k.l | 0 || 1)), lobby: true }); return; } // alone in the room: against the computer
  const id = (net.me.g?.id | 0) + 1; net.put({ g: { id, at: 0, who: ms.map((p) => p.peer), ...(hunt && { cops: ms.filter((p, i) => s[i] === 'cop').map((p) => p.peer) }) } }); mpPrep = { id, t: net.now() }; mpWatch(); }
function mpWatch() {
  if (!net.code) return; const h = net.host(), g = h && net.data(h).g; if (!g || typeof g.id !== 'number') { if (net.first == null && h) net.first = 0; return; }
  if (net.first == null) net.first = g.at ? g.id : g.id - 1; // came in while a race was on: wait for the next one
  if (g.id > net.first && net.ran !== g.id + net.code) { net.ran = g.id + net.code; const k = mpCfgNow(), who = Array.isArray(g.who) ? g.who : [], me = who.indexOf(net.self()); if (me < 0) return; if (g.roam) { toCity({ slot: me }); return; } app.setTime(SKIES[k.m] ? k.m : 'night'); net.put({ f: null, s: null, a: null, h: null, b: null, x: null }); const cops = Array.isArray(g.cops) ? who.filter((p) => g.cops.includes(p)) : [], run = who.filter((p) => !cops.includes(p)), at = (p) => (!cops.length ? who.indexOf(p) : cops.includes(p) ? cops.indexOf(p) : run.indexOf(p)), cop = cops.includes(net.self());
    startRace(mpTrack(k), { type: !cops.length ? 'race' : cop ? 'patrol' : 'chase', laps: Math.max(1, Math.min(5, k.l | 0 || 1)), mp: { id: g.id, at: 0, slot: at(net.self()), cops, runners: run.length, car: unit(net.me.pc).id, others: who.filter((p) => p !== net.self()).map((p) => [p, at(p)]) } }); race.count = 9; net.put({ l: g.id }); }
  if (race?.mp && race.mp.id === g.id && g.at && !race.mp.at) race.mp.at = g.at;
  if (net.isHost && mpPrep && mpPrep.id === g.id && !g.at) { const rest = net.mates().filter((p) => g.who.includes(p.peer)); if (rest.every((p) => net.data(p).l === g.id) || net.now() - mpPrep.t > 20000) { mpPrep = null; net.put({ g: { ...g, at: Math.round(net.time() + 4300) } }); if (race?.mp) race.mp.at = net.me.g.at; } }
}
function mpCount() { mpWatch(); const a = race.mp.at; return a ? Math.max(-0.001, (a - net.time()) / 1000) : 9; }
function spawnMates(mp, start) { for (const [peer, i] of mp.others) { const p = net.all().find((x) => x.peer === peer); if (!p) continue; const cop = mp.cops.includes(peer), b = new NetCar(net, p, path, world, scene, Object.keys(FINISHES), cop), [si, sl] = mp.cops.length ? grid(start, cop, i, mp.runners) : mpSlot(start, i); b.place(si, sl); syncCarMesh(b.mesh, b.car); bots.push(b); } }
function mpStandings() { // everyone in finishing order, then by distance
  const l = [{ n: 'You', me: 1, t: race.done && race.place ? race.t : 0, p: 1e9, c: custom().color, out: false }, ...bots.map((b) => ({ n: b.name, t: b.done && !b.gone ? b.finishT : 0, p: b.prog, c: b.custom.color, out: b.gone }))]; return l.sort((a, b) => (a.out - b.out) || ((a.t || 1e6) - (b.t || 1e6)) || b.p - a.p);
}
function chaseBoard() { // a pursuit: who got away, who was caught and by whom
  const me = { n: `${clean(profile.name)} (you)`, cop: race.type === 'patrol', c: race.type === 'patrol' ? '#5aa2ff' : custom().color, t: race.t, done: race.done, busted: race.bustedT != null, id: net.self(), by: race.bustedBy }, l = [me, ...bots.map((b) => ({ n: b.name, cop: b.cop, c: b.cop ? '#5aa2ff' : b.custom.color, t: b.finishT, at: b.bustT, done: b.done, busted: b.busted, out: b.gone && !b.busted, id: b.peer, by: b.by }))], got = (id) => l.filter((e) => e.busted && e.by === id).length, name = (id) => l.find((e) => e.id === id)?.n.replace(' (you)', '');
  const row = (e) => `<li class="${e === me ? 'me' : ''}"><i style="background:${e.c}"></i><span>${esc(e.n)}${e.busted && name(e.by) ? `<small>by ${esc(name(e.by))}</small>` : ''}</span><em>${e.out ? 'Left' : e.cop ? `${got(e.id)} caught` : e.busted ? 'Caught' : e.done ? `Got away ${fmt(e.t)}` : 'On the run'}</em></li>`;
  return `<h3>Runners</h3><ol class="mates vs">${l.filter((e) => !e.cop).map(row).join('')}</ol><h3>Police</h3><ol class="mates vs">${l.filter((e) => e.cop).map(row).join('')}</ol>`;
}
function mpBoard(dt) { if (!race?.mp || (mpBoardT -= dt) > 0) return; mpBoardT = 0.4; for (const b of bots) b.read(); if (race.chase) { $('rMates').innerHTML = chaseBoard(); return; } $('rMates').innerHTML = '<h3>Race result</h3><ol class="mates">' + mpStandings().map((e, i) => `<li class="${e.me ? 'me' : ''}"><b>${i + 1}</b><i style="background:${e.c}"></i><span>${esc(e.n)}</span><em>${e.out ? 'Left' : e.t ? fmt(e.t) : 'Still racing'}</em></li>`).join('') + '</ol>'; }
function renderMp() {
  const box = $('mpBody'); if (!box || !$('mp').classList.contains('on')) return; const st = net.state, inRoom = !!net.code, live = st === 'on' || st === 'lost';
  $('mpName').value !== (profile.name || '') && document.activeElement !== $('mpName') && ($('mpName').value = profile.name || '');
  let h = ''; if (st === 'wait' || st === 'off') h = '<p class="muted">Connecting…</p>';
  else if (!WEB && SITE && !inRoom) h = `<p>Racing with friends happens on the Skyrush website. Nobody needs an account there: you send a link, they tap it, you race.</p><a class="btn pri" id="mpSite" target="_blank" rel="noopener" href="${SITE}#me=${packMe()}">Open the website</a><p class="muted">Your cars, credits and medals come along.</p>`;
  else if (!live && !WEB) h = `<p><b>Live racing is not available in this view.</b></p><p class="muted">To race live, open the game's claude.ai link signed in to a Claude account that the owner of this game has invited. The owner does that once for each friend: Share, then add their email.</p>`;
  else if (!live) h = '<p><b>Live racing did not start.</b></p><p class="muted">Check your internet connection and reload the page.</p>';
  else if (!inRoom) { const o = net.open(); h = `<button class="pri" id="mpNew">${net.link ? 'Open a lobby' : 'Start a room'}</button>${o.length ? '<h3>Open rooms</h3>' + o.map((r) => `<button class="roomb" data-c="${r.code}"><b>${esc(r.name)}'s room</b><span>${r.n} ${r.n === 1 ? 'driver' : 'drivers'} · Join</span></button>`).join('') : `<p class="muted">${net.link ? 'Open a lobby and send the link. Your friends tap it and they are in. They need no account.' : 'No open rooms right now. Start one and send the link.'}</p>`}${net.link ? '<div class="row"><input id="mpCode" maxlength="8" placeholder="Lobby code" aria-label="Lobby code" autocomplete="off" autocapitalize="none" spellcheck="false" style="flex:1;min-width:0"><button id="mpCodeGo">Join</button></div><p class="muted" id="mpCodeNo" aria-live="polite">Did a friend tell you a code? Type it here.</p>' : ''}`; }
  else { const k = mpCfgNow(), t = mpTrack(k), host = net.isHost, ms = net.mates(), hn = clean(net.host() && net.data(net.host()).n), g = net.data(net.host() || { presence: {} }).g, busy = g?.at && !g.roam && net.time() - g.at < 420000 && ms.some((p) => !p.sameTab && typeof net.data(p).f !== 'number' && net.data(p).l === g.id && Array.isArray(net.data(p).s));
    const wait = net.link && net.invited && ms.length < 2, who = from || 'Your friend', slow = Date.now() - mpAt > 9000, hunt = k.w === 'chase', city = k.w === 'roam', out = crew.out(), side = hunt ? mpSides(ms) : [], mine = side[ms.findIndex((p) => p.sameTab)]; setDuty(mine === 'cop' ? unit(profile.copCar).id : null); if (hunt) Police.cars().reduce((p, c) => p.then(() => loadCarModel(c)).catch(() => {}), Promise.resolve());
    h = `${wait ? `<p><b>${slow ? `${esc(who)} is not in the game right now.` : `Connecting you with ${esc(who)}…`}</b></p><p>${slow ? 'You are in the right lobby. The moment they look at Skyrush again, you are together. Keep this page open, or send them a message that you are here.' : 'This takes a few seconds.'}</p>` : ''}${host && !wait ? `<div class="seg wide" role="group" aria-label="What to play"><button data-w="race" class="${hunt || city ? '' : 'sel'}" aria-pressed="${!hunt && !city}">Race</button><button data-w="chase" class="${hunt ? 'sel' : ''}" aria-pressed="${hunt}">Pursuit</button><button data-w="roam" class="${city ? 'sel' : ''}" aria-pressed="${city}">Free roam</button></div>` : ''}<ol class="mates">${ms.map((p, i) => { const d = net.data(p), cop = side[i] === 'cop', c = cop ? '#3a86ff' : Array.isArray(d.u) && /^#[0-9a-f]{6}$/i.test(d.u[0]) ? d.u[0] : '#888', s = cop ? unit(d.pc) : CARS.find((x) => x.id === d.c); return `<li class="${p.sameTab ? 'me' : ''}"><i style="background:${c}"></i><span>${esc(clean(d.n))}${p.sameTab ? ' (you)' : ''}${hunt ? `<small class="${cop ? 'cop' : 'run'}">${cop ? 'Police' : 'Runner'}</small>` : ''}</span><em>${!p.sameTab && d.ci ? 'In the city' : !p.sameTab && d.o ? 'Driving alone' : s ? esc(s.name) : ''}${i === 0 && !wait ? ' · Host' : ''}</em></li>`; }).join('')}</ol>
      ${hunt ? `<div class="seg wide" role="group" aria-label="Your side"><button data-ro="cop" class="${mine === 'cop' ? 'sel' : ''}" aria-pressed="${mine === 'cop'}">Drive a police car</button><button data-ro="run" class="${mine === 'run' ? 'sel' : ''}" aria-pressed="${mine === 'run'}">Run from them</button></div>${mine === 'cop' ? `<div class="opts"><div><label>Your police car</label><div class="seg">${Police.cars().map((c) => `<button data-pc="${c.id}" class="${c === carSpec ? 'sel' : ''}">${esc(c.name)}</button>`).join('')}</div></div></div>` : ''}<p class="muted">${ms.length < 2 ? (mine === 'cop' ? 'On your own you hunt three computer drivers. With friends in the room you hunt each other.' : 'On your own the computer drives the police. With friends in the room you hunt each other.') : net.me.ro && net.me.ro !== mine ? 'There has to be somebody on each side, so you got the other one.' : mine === 'cop' ? 'Ram the runners, box them in and call road blocks before they reach the finish.' : 'Reach the finish. You start three and a half seconds ahead, and you can drop oil.'}</p>` : ''}
      ${out.length ? `<button class="pri" id="mpCity" style="font-size:20px">Drive with ${esc(crew.names(out))}</button><p class="muted">They are in the city right now. You start next to them.</p>` : ''}
      <div class="row"><button id="mpLink" class="${ms.length < 2 && !wait ? 'pri' : ''}" style="flex:1">${net.link && navigator.share ? 'Send invite link' : 'Copy invite link'}</button><button data-mp="car">Change car</button></div><p class="muted" id="mpNote" aria-live="polite">${wait ? '' : ms.length < 2 ? (net.link ? 'Send the link to your friends. They tap it and they are in, with no account. You can drive on your own while you wait: the lobby stays open and you get a message when somebody comes in.' : 'Send the link to a friend. Friends need a Claude account that you have invited once with Share on this page.') : ''}</p>
      ${net.link ? `<p class="muted">Lobby code: <b style="letter-spacing:.12em;color:#fff">${net.code}</b></p>` : ''}${wait ? '' : host ? `<div class="opts"><div><label for="mpT">${city ? 'Where to first' : 'Track'}</label><select id="mpT">${[...(city ? TOUR.map((i) => PRESETS.find((x) => x.id === i)) : PRESETS), ...(city ? [] : userTracks()).filter((u) => JSON.stringify(u).length < 2200)].map((x) => `<option value="${esc(x.id)}"${x.id === t.id || (k.d && k.d.id === x.id) ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div><div><label for="mpM">Time of day</label><select id="mpM">${Object.entries(SKIES).map(([a, v]) => `<option value="${a}"${a === k.m ? ' selected' : ''}>${v.name}</option>`).join('')}</select></div><div${city ? ' style="display:none"' : ''}><label for="mpL">Laps on circuits</label><select id="mpL">${[1, 2, 3, 5].map((n) => `<option${n === k.l ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div>${city && out.length ? '' : `<button class="pri" id="mpGo" style="font-size:20px">${city ? (ms.length < 2 ? 'Drive into the city' : 'Drive into the city together') : ms.length < 2 ? 'Start alone' : hunt ? 'Start the pursuit' : 'Start the race'}</button>`}${city && ms.length < 2 ? '<p class="muted">You can go ahead. A friend who taps your link can join you in the city at any time.</p>' : ''}` : `<div class="nextrace"><b>${esc(t.name)}</b><span>${city ? 'Free roam · ' : hunt ? 'Pursuit · ' : ''}${SKIES[k.m]?.name || 'Night'}${!city && t.kind !== 'Stunt' && (k.l | 0) > 1 ? ` · ${k.l | 0} laps` : ''}</span></div><p class="muted">${busy ? 'A race is on. You are in the next one.' : city ? (out.length ? 'The city is open. Come in when you like.' : `Waiting for ${esc(hn)} to open the city.`) : `Waiting for ${esc(hn)} to start the ${hunt ? 'pursuit' : 'race'}.`}</p>`}
      ${wait || out.length || host && city ? '' : `<button id="mpFree" class="big2 fr"><span>Free roam ${ms.length > 1 ? 'together' : 'while you wait'}<small>${host && ms.length > 1 ? 'Everyone in the lobby comes along into the city' : ms.length > 1 ? 'You go ahead, the others get a message and can join you' : 'Friends who tap your link can join you there'}</small></span></button>`}
      ${wait ? '<button class="pri" data-mp="solo" style="font-size:20px">Drive on my own while I wait</button><p class="muted">You get a message as soon as they are here.</p>' : ''}<button data-mp="leave" class="sm">Leave the lobby</button>`; }
  if (st === 'lost') h = '<p class="warn">Connection lost. Trying again…</p>' + h; if (box._h === h || (box.contains(document.activeElement) && /SELECT|INPUT/.test(document.activeElement.tagName))) return; box._h = h; box.innerHTML = h; const on = (id, f, e = 'onclick') => { const x = $(id); if (x) x[e] = f; };
  on('mpNew', () => mpJoin(newCode(), true)); const byCode = () => { const c = $('mpCode').value.trim().toLowerCase(); if (CODE.test(c)) { $('mpCode').blur(); from = ''; mpJoin(c); renderMp(); } else $('mpCodeNo').textContent = 'A code has four to eight letters and numbers.'; }; on('mpCodeGo', byCode); on('mpCode', (e) => e.key === 'Enter' && byCode(), 'onkeydown'); box.querySelectorAll('.roomb').forEach((b) => (b.onclick = () => CODE.test(b.dataset.c) && mpJoin(b.dataset.c)));
  on('mpLink', () => sendInvite((s) => ($('mpNote').textContent = s))); on('mpGo', mpStart); on('mpCity', () => toCity()); on('mpFree', () => { if (!net.isHost) return toCity({ alone: true }); mpCfg({ w: 'roam' }); mpStart(); });
  on('mpT', (e) => { const u = userTracks().find((x) => x.id === e.target.value); e.target.blur(); mpCfg({ t: e.target.value, d: u || null }); }, 'onchange'); on('mpM', (e) => { e.target.blur(); mpCfg({ m: e.target.value }); }, 'onchange'); on('mpL', (e) => { e.target.blur(); mpCfg({ l: +e.target.value }); }, 'onchange');
  box.querySelectorAll('[data-w]').forEach((b) => (b.onclick = () => { const k = mpCfgNow(), to = b.dataset.w; mpCfg({ w: to, l: to === 'chase' && k.w !== to ? Math.max(2, k.l | 0) : k.l }); })); box.querySelectorAll('[data-ro]').forEach((b) => (b.onclick = () => { net.put({ ro: b.dataset.ro }); renderMp(); })); box.querySelectorAll('[data-pc]').forEach((b) => (b.onclick = () => { profile.copCar = b.dataset.pc; saveProfile(); mpMe(); renderMp(); }));
  box.querySelectorAll('[data-mp]').forEach((b) => (b.onclick = () => (b.dataset.mp === 'car' ? go('garage') : b.dataset.mp === 'solo' ? go('menu') : (mpLeave(), renderMp()))));
}
$('mpName').oninput = (e) => { profile.name = clean(e.target.value); saveProfile(); mpMe(); }; $('gLobby').onclick = () => { mpMe(); go('mp'); }; $('gFree').onclick = () => { if (net.code) setCareer(false); mpMe(); toStreets(); }; $('gPick').onclick = () => { $('gNext').style.display = 'none'; pendingTrack = null; go(career.on || profile.lastPick === 'career' ? 'career' : 'tracks'); };
// the cars, credits and medals of the claude.ai version travel to the website inside the link itself, after the #
function packMe() { const o = {}; for (const k of ['profile', 'career', 'best', 'tracks', 'turf']) { const v = store.get(k, null); if (v != null) o[k] = v; } let s = JSON.stringify(o); if (s.length > 40000) { delete o.tracks; s = JSON.stringify(o); } return btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
const mpHash = () => { // opened by an invite link; or our own lobby, after the phone closed the page or the app in the background
  const m = /^#race-([a-z0-9]{4,8})(?:-(.{1,120}))?$/.exec(location.hash), old = lobby.mine(!m && installed()); if (!m && !(old && installed())) return; const own = old && (!m || m[1] === old.code), code = own ? old.code : m[1]; if (net.code === code) return;
  if (net.code) mpLeave(); go('mp'); mpJoin(code, own); if (own) mpCfg(old.k || {}); else { let n = ''; try { n = clean(decodeURIComponent(m[2] || '')); } catch { } from = n && n !== 'Driver' ? n : ''; } renderMp();
};
addEventListener('hashchange', mpHash);
// ---------- free roam with friends ----------
const crew = (app.crew = new Crew({ net, roam, car, world, scene, finishes: Object.keys(FINISHES), fmt, news: (s) => news(s, ''), far: (d) => metres(d), bots: () => bots, sounds: () => soundMates(), redraw() { if ($('map').classList.contains('on')) bigMap.draw(); }, get path() { return path; }, get race() { return race; } }));
const crewWanted = () => !!net.code && (crew.on || net.mates().length > 1 || mpCfgNow().w === 'roam' || crew.out().length > 0);
function soundMates() { audio?.setRivals(bots.map((b) => ({ id: b.spec.id, car: b.car }))); }
let cityAt = 0; // when we drove into the city: whoever comes along needs no message
function toCity(how) { initAudio(); fillScreen(WEB && profile.full !== false); from = ''; const F = $('fade').classList; F.add('on'); setTimeout(() => { startRoam(null, null, how); F.remove('on'); }, 260); }
async function sendInvite(say = (s) => news(s, '')) { const l = net.link ? invite() : `${LINK}#race-${net.code}`; if (net.link && navigator.share) { try { await navigator.share({ title: 'Skyrush', text: `${mpCfgNow().w === 'roam' ? 'Drive around the city with me' : 'Race me'} in Skyrush. Tap the link and you are in my lobby.`, url: l }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(l); say('Link copied. Send it to your friend.'); } catch { say(l); } }
$('pzCall').onclick = async () => { // from driving alone to driving with friends, without leaving the city
  if (!net.code) { await net.connect(); if (net.state !== 'on' || !race?.roam) { news('There is no connection right now', ''); return; } mpJoin(newCode(), true); } if (net.isHost && mpCfgNow().w !== 'roam') mpCfg({ w: 'roam', t: roam.dest, m: env.key }); if (!race.crew) { race.crew = true; race.rewinds = 0; crew.start(roam.dest); } await sendInvite();
};
function mpFrame(dt) { if (!net.code) return; const city = crew.on && race?.crew && (mode === 'race' || mode === 'paused'), still = mode !== 'race'; if (city) crew.frame(dt, still); const racing = race?.mp && (mode === 'race' || mode === 'results'); net.tick(racing && race.mp.id ? pack(car, net.time(), race.idx, race.lap, playerProgress() % 1e9) : city ? crew.state(still) : null); if (mode === 'results') mpBoard(dt); else if ((mpRt = (mpRt || 0) - dt) < 0) { mpRt = 1; const o = mpHere() ? null : 1; if ((net.me.o || null) !== o) net.put({ o }); stayLit(true); if (mode === 'menu') { renderMp(); mpWatch(); mpTag(); } lobby.save(); } }
const mpTag = () => { const n = net.code ? net.mates().length - 1 : -1, t = n < 0 ? 'Send a link. Race, chase or drive around the city' : n ? `Your lobby is open. ${n === 1 ? 'One friend is' : n + ' friends are'} in it` : 'Your lobby is open. Nobody has come in yet'; if (mpTag.t !== t) $('mMates').textContent = mpTag.t = t; };
let mpRt = 0;
$('gRace').onclick = () => { fillScreen(WEB && profile.full !== false); $('gNext').style.display = 'none'; const t = pendingTrack, o = pendingOpts; leaveHome(() => startRace(t, o)); };
$('gTracks').onclick = () => { const c = pendingOpts.ev; $('gNext').style.display = 'none'; go(c ? 'career' : 'tracks'); };

function raceStep(dt, inp) {
  if (race.intro > 0) { race.intro -= dt; if (race.intro <= 0) { race.intro = 0; cine(false); $('intro').classList.remove('on'); snapCam = true; } for (const b of [...bots, ...police.units]) b.hold(4, DT); for (let i = 0; i < 4; i++) { car.step(DT, HOLD, world); car.park(); } return; }
  if (race.rew > 0) { rewindStep(dt); return; }
  // slow motion for the last metres and after a rewind
  race.soft = Math.max(0, (race.soft || 0) - dt); race.rate = race.done ? Math.min(1, race.rate + dt * 0.45) : race.soft > 0 ? 1 - race.soft * 0.9 : 1; dt *= race.rate;
  if (race.count > 0) {
    if (race.mp) { race.count = mpCount(dt); if (race.count > 3.2) { for (const b of bots) b.hold(4, DT); for (let i = 0; i < 4; i++) { car.step(DT, HOLD, world); car.park(); } $('msg').innerHTML = `<small>${race.mp.at ? 'Get ready' : 'Waiting for everyone to load'}</small>`; return; } }
    race.count -= race.mp ? 0 : dt; const n = Math.ceil(race.count); if (n !== race.beep) { race.beep = n; cue([n > 0 ? 440 : 880], n > 0 ? 0.16 : 0.5, 0.2); }
    race.rev = Math.max(0.16, Math.min(1, race.rev + (inp.throttle > 0.3 ? 0.5 : -0.9) * dt)); if (race.rev >= 1) race.rev = 0.93; // hold the revs in the green until the lights go out
    if (n !== race.shown) { race.shown = n; const tip = career.d.races < 4 && !race.test && n > 0 ? `<small>${PHONE ? 'Hold GAS: needle' : 'Hold the gas so the needle is'} in the green at GO</small>` : ''; $('msg').innerHTML = n > 3 ? '' : `<span class="lights${n > 0 ? '' : ' go'}">${[3, 2, 1].map((k) => `<i class="${n <= k ? 'on' : ''}"></i>`).join('')}</span><b class="n">${n > 0 ? n : 'GO!'}</b>${tip}`; } // three red lamps, then green
    if (race.count <= 0) { race.msgT = 0.8; if (env.p.night > 0.2) show3d.celebrate(car.pos, car.fw(_v)); const q = race.rev; if (!race.test) { if (q > 0.62 && q < 0.86) { car.boost = 0.75; skills.add('Perfect start', 150, 1); } else if (q >= 0.86) race.spin = 0.8; else if (q > 0.48) { car.boost = 0.3; pop('Good start'); } } }
    inp = HOLD;
  } else if (!race.done) race.t = race.mp ? Math.max(race.t, (net.time() - race.mp.at) / 1000) : race.t + dt;
  if (race.count <= 0 && chase.held(race.t)) { inp = { ...HOLD, throttle: 0 }; const n = Math.ceil(HEAD - race.t); if (race.holdN !== n) { race.holdN = n; $('msg').innerHTML = `<small>The runners are away. You go in</small><b class="n">${n}</b>`; race.msgT = 1.2; cue([440], 0.12, 0.12); } }
  if (race.spin > 0) { race.spin -= dt; inp = { ...inp, throttle: inp.throttle * 0.45 }; for (const w of car.wheels) if (w.driven && w.contact) w.slide = 0.7; if (race.spin <= 0) race.spin = 0; }
  if (race.done) inp = afterFinish(); else if (race.menu) inp = { throttle: 0, brake: 0.3, steer: 0, handbrake: false, yaw: 0 };
  // physics
  car.manual = !!profile.manual && !race.done && !race.menu; car.safe = true; flight(car, path, race.idx, dt); acc += dt; let steps = 0;
  while (acc >= DT && steps < 14) { car.step(DT, inp, world); if (race.count > 0) car.park(); acc -= DT; steps++; }
  if (steps >= 14) acc = 0; offBike(dt, inp); if (race.count > 0) car.rpm = race.rev;
  if (race.done && car.speed > 2) car.vel.multiplyScalar(Math.max(0, 1 - (path.closed ? 0.12 : 0.62) * dt));
  race.idx = findIdx(race.idx); const units = police.units, all = [car, ...bots.filter((b) => !b.gone).map((b) => b.car), ...units.map((b) => b.car)];
  for (const b of units) { if (race.count > 0) { b.hold(steps, DT); continue; } b.catchUp(playerProgress() % 1e8, dt); if (race.done) b.done = true; b.step(dt, steps, DT); }
  if (race.count <= 0 && !race.done && !race.mp && bots[0]?.levels?.reach) pull(car, playerProgress(), bots, dt); // behind the leader: the player gets faster too
  for (const b of bots) {
    if (race.count > 0) { b.hold(steps, DT); continue; }
    if (!race.done) b.catchUp(playerProgress(), dt); const r0 = b.car.speed; b.step(dt, steps, DT); if (b.done && !path.closed && r0 > 2) b.car.vel.multiplyScalar(Math.max(0, 1 - 0.55 * dt));
    if (b.live) { if (b.done && !b.told) { b.told = true; if (!race.done && !b.gone && !b.cop) flash(!race.chase ? `${b.name} finished` : b.busted ? `${b.name} was caught` : `${b.name} got away`, 1.2); } continue; }
    if (!b.done && !b.gone && (path.closed ? b.lap > race.laps : b.idx >= path.finish - 2)) { b.done = true; b.finishT = race.t; if (!race.done) flash(race.chase ? `${b.name} got away` : `${b.name} finished`, 1); }
  }
  if (race.count <= 0 && !race.mp && !race.roam) replay.record(steps * DT, cast(), traffic, kerb); if (all.length > 1) collideCars(race.crew ? all.filter((c) => !c.ghost) : all, bump); if (race.count <= 0) kerb.update(dt, all, car, hitTraffic); if (race.roam) { if (race.crew) roam.streets.clock = net.time() / 1000 % 22; if (car.pos.y < 30 || Land.at(car.pos.x, car.pos.z) || !race.live) roam.streets.update(dt, 0, all, car, hitTraffic); if (traffic.on) traffic.update(dt, race.idx, all, car, hitTraffic); } else traffic.update(race.count > 0 ? 0 : dt, race.idx, all, car, hitTraffic);
  if (!race.mp) takedowns.step(dt, path.samples); for (const b of [...bots, ...units]) b.car.wrecked = b.out > 0;
  if (race.done || race.count > 0) return;
  if (car.hit && car.hit.v > 5 && !(race.hitT > race.t)) { race.hits++; race.hitT = race.t + 0.5; }
  if (race.mp && race.t > 420) { finish(race.chase ? '' : 'Out of time'); return; }
  if (!race.test) events.step(race, X, dt); if (race.done) return;
  if (!stroll.on && fuel.visit(car, city.westOn)) { car.harm = null; car.rub = null; cue([523, 659, 784, 1047], 0.22, 0.12, 0.07); buzz(30, 0.5); pop('Car repaired', BRANDS[fuel.was.b].name + ' gas station'); } // battered into a gas station, new out of it
  if (duty) { beat(dt, inp); return; }
  if (race.roam) { life.quiet = stroll.on; life.step(dt); if (race.live) { drifts.step(dt, true); roam.work(dt); } else { roam.step(dt, inp); if (mode === 'race') drifts.step(dt, race.live || !!life.duel); return; } }
  rewind.record(dt, W);
  // checkpoints
  const S = path.samples, tgt = S[race.order[race.next]];
  const rad = (tgt.pipe ? path.PR : path.W / 2) + 4;
  const c = tgt.p.clone().addScaledVector(tgt.U, 2);
  const minTime = race.order[race.next] === path.finish && path.closed ? 8 : 0;
  // passed when the car crosses the gate plane inside the arch, or comes close to its centre
  const rel = car.pos.clone().sub(c), along = rel.dot(tgt.T), hi = rel.dot(tgt.U), flown = car.contacts === 0 && hi > 0 && hi < 70 && Math.abs(race.idx - race.order[race.next]) < 45, across = flown ? Math.abs(rel.dot(tgt.R)) : rel.addScaledVector(tgt.T, -along).length(); // flying over the gate counts too
  const crossed = race.prevAlong != null && race.prevAlong < 0 && along >= 0 && across < rad + 2;
  race.prevAlong = across < rad + 30 ? along : null;
  const past = (race.idx - race.order[race.next] + (path.closed ? S.length : 0)) % S.length, beyond = car.contacts > 2 && past >= 4 && past < (tgt.brk ? 330 : 90); // back on the road beyond the gate: it was passed, however the car got there
  // a jump that ends beyond the gate passes it, and every other gate it flew over
  const N = S.length, ahead = (i) => (path.closed ? (i - race.lift + N) % N : i - race.lift); race.lift ??= race.idx; const landed = ahead(race.idx), over = ahead(race.order[race.next]), jumped = car.contacts > 2 && landed > 0 && landed < 900 && over >= 0 && over <= landed; if (car.contacts > 2 && !jumped) race.lift = race.idx;
  if ((crossed || beyond || jumped || car.pos.distanceTo(c) < rad) && race.t - race.lapStart > minTime) {
    race.prevAlong = null; const k = race.splits.length; race.splits.push(+race.t.toFixed(2)); const ref = race.bestSplits[k], d = ref ? race.t - ref : null, sub = d == null ? '' : `<em class="${d <= 0 ? 'f' : 's'}">${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}</em>`;
    if (race.order[race.next] !== path.finish) { race.lastCp = race.order[race.next]; race.next++; cue([660, 990]); split(fmt(race.t) + sub); highlightGate(); }
    else { race.lapTimes.push(race.t - race.lapStart); if (race.lap < race.laps) { race.lap++; race.next = 0; race.lastCp = path.finish + 2; flash(race.lap === race.laps ? 'Final lap' : `Lap ${race.lap}`, 1.3, fmt(race.t - race.lapStart)); cue([660, 880, 1100], 0.2, 0.16); race.lapStart = race.t; highlightGate(); } else finish(); }
  }
  if (race.done) return; if (race.roam) { roam.missed(); if (!race.live) return; }
  // off-track / stuck detection
  const ls = S[race.lastCp], here = S[race.idx];
  const offTrack = car.contacts > 0 && car.pos.y < 3 && ls.p.y > 12 && !(car.lastSample && car.lastSample.p.y < 3);
  const fell = car.pos.y < ls.p.y - 40 && car.contacts === 0 && !car.land; // a long jump down is no fall while there is road to land on
  race.offT = offTrack || fell ? race.offT + dt : 0;
  const upY = car.up(_v).dot(car.wheels[0].n);
  race.flipT = (car.speed < 2.5 && (upY < 0.2 || car.contacts < 2)) ? race.flipT + dt : 0;
  race.stuckT = (car.speed < 1 && inp.throttle > 0.5) ? (race.stuckT || 0) + dt : 0; // wedged against a rail or wall
  race.wrong = car.contacts > 2 && car.speed > 6 && car.vel.dot(here.T) < -4 && here.p.distanceTo(car.pos) < 14 ? race.wrong + dt : 0; if (race.wrong > 1.2 && race.msgT <= 0) flash('Wrong way', 0.6);
  $('tRew').classList.toggle('pulse', race.rewinds > 0 && (race.offT > 0.3 || race.flipT > 0.6 || car.shock > 0.6 && car.speed < 12));
  if (race.stuckT > 3) { flash('Stuck: back to the last checkpoint', 1.2); respawn(); race.stuckT = 0; }
  if (car.contacts > 2 && !race.test && car.pos.distanceTo(here.p) > path.W * 2.2) race.offT = Math.max(race.offT, (race.away = (race.away || 0) + dt) > 1.6 ? 1.31 : 0); else race.away = 0; // down in the streets beside the track
  if (race.offT > 1.3 || race.flipT > 2.4) { const off = race.offT > 1.3; respawn(); if (off) flash('Off the track', 1, race.rewinds > 0 ? 'Rewind can bring you back' : ''); race.offT = race.flipT = 0; }
  // loop failure message
  if (car.contacts === 0 && car.airTime > 0.35 && car.lastSample && path.track.pieces[car.lastSample.piece]?.type === 'loop' && race.msgT <= 0) flash('Too slow for the loop', 1.4, 'Hit the boost pads and carry more speed');
  // ghost recording
  race.recT += dt; if (race.recT >= 0.05) { race.recT -= 0.05; race.rec.push(+car.pos.x.toFixed(2), +car.pos.y.toFixed(2), +car.pos.z.toFixed(2), +car.q.x.toFixed(3), +car.q.y.toFixed(3), +car.q.z.toFixed(3), +car.q.w.toFixed(3)); }
}
// ---------- thrown off a motorcycle ----------
// The rider tumbles (Fall in lean.js) and the bike slides on. Once they lie still, or sooner with the gas held, the picture goes dark for a moment and they sit on the bike again
let downed = false;
function offBike(dt, inp) {
  if (!carSpec.bike) return; car.canFall = profile.falls !== false && race.count <= 0 && !race.done && !race.menu && !race.test; const F = car.thrown;
  if (!F) { if (downed) { downed = false; $('fade').classList.remove('on'); } return; }
  if (!downed) { downed = true; skills.lose(); wheel.set(0); buzz(150, 1); if (race.msgT <= 0 || !race.msgT) flash('Thrown off', 1.4, (profile.fallTips = (profile.fallTips || 0) + 1) < 4 ? 'Hold the gas to get back on sooner' : ''); saveProfile(); }
  if (F.hard > 3.5 && F.t > (F.thud || 0.1)) { F.thud = F.t + 0.22; audio?.hit(Math.min(6, F.hard * 0.6)); buzz(30, 0.6); }
  if (F.up == null) { if (F.t > 2.4 && F.fast < 0.8 || F.t > 4.6 || F.t > 1.3 && F.fast < 4 && inp.throttle > 0.5 || race.done) { F.up = 0; $('fade').classList.add('on'); } return; }
  if ((F.up += dt) < 0.32) return; const s = path.samples[race.idx], near = s && !s.pipe && s.U.y > 0.6 && !s.brk && s.p.distanceTo(car.pos) < path.W * 0.75 && !(race.roam && !race.live);
  if (near) placeAt(race.idx, 0, Math.max(-path.W / 2 + 2, Math.min(path.W / 2 - 2, _v.subVectors(car.pos, s.p).dot(s.R)))); else { car.fw(_v); const a = Math.atan2(_v.x, _v.z); car.reset(car.pos.clone().setY(car.pos.y + 0.12), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), 0); snapCam = true; }
  downed = false; $('fade').classList.remove('on'); syncCarMesh(carMesh, car);
}
function beat(dt, inp) { // a player in a police car goes wherever the chase goes: no gates, and always a way back into it
  const S = path.samples, n = S.length, i = race.idx, was = race.was ?? i, here = S[i]; race.was = i; if (path.closed) { if (was > n * 0.8 && i < n * 0.2) race.lap++; else if (was < n * 0.2 && i > n * 0.8) race.lap--; }
  if (car.contacts > 2 && here.U.y > 0.9 && !here.pipe) race.lastCp = i; const up = car.up(_v).dot(car.wheels[0].n), dist = car.pos.distanceTo(here.p);
  race.offT = car.pos.y < here.p.y - 25 && !(car.contacts === 0 && car.land) || car.contacts > 0 && dist > path.W * 2.2 ? race.offT + dt : 0; race.flipT = car.speed < 2.5 && (up < 0.2 || car.contacts < 2) ? race.flipT + dt : 0; race.stuckT = car.speed < 1 && inp.throttle > 0.5 ? (race.stuckT || 0) + dt : 0;
  if (race.offT > 1.3 || race.flipT > 2.2 || race.stuckT > 3 || !path.closed && i > path.finish + 12) { race.offT = race.flipT = race.stuckT = 0; if (!chase.close()) { placeAt(Math.max(2, Math.min(race.lastCp - 20, path.closed ? n : path.finish - 60)), 12); race.idx = findIdx(race.lastCp, 120); } }
}
const HOLD = { throttle: 0, brake: 0, steer: 0, handbrake: true, yaw: 0 };
function bump(a, b, v, n) { // paint is traded: sound, sparks, and police units that can be knocked out
  const me = a === car || b === car; if (me) { const h = car.hit || (car.hit = { p: new THREE.Vector3(), n: new THREE.Vector3(), v: 0, scrape: 0 }); h.p.copy(a.pos).add(b.pos).multiplyScalar(0.5); h.n.copy(n); h.scrape = Math.max(h.scrape, 7); audio?.hit(v * 0.9); if (v > 9) fx.glass(h.p, n, car.vel, Math.min(14, v)); }
  if (race && !race.done && chase.on) { chase.hit(a, b, v, n); return; } if (!race || race.done || race.mp || race.crew) return; const t = police.units.length && police.hit(a, b, v); if (t) { const u = police.units.find((q) => q.car === a || q.car === b); u.car.hit = { p: a.pos.clone().add(b.pos).multiplyScalar(0.5), n: n.clone(), v: 18, scrape: 40 }; knockout(u, t); } else if (me) takedowns.hit(a, b, v, n);
}
function knockout(b, how) { // a rival or a police unit has been wrecked by the player
  race.s.downs = (race.s.downs || 0) + 1; if (!b.hunt) (race.s.who ||= {})[b.name] = (race.s.who[b.name] || 0) + 1; skills.add('Takedown', 400, 1); race.soft = 0.72; buzz(140); flash('Takedown', 1.4); $('msg').innerHTML = `<span class="td">Takedown</span><small>${b.hunt ? 'Police unit wrecked' : `<b style="color:${b.custom.color}">${esc(b.name)}</b>${how}`}</small>`; $('hud').classList.add('down'); audio?.crash?.();
  const c = b.car, i = replay.actors.findIndex((x) => x.car === c); if (i >= 0) replay.ev.push({ t: replay.now, i, p: c.hit.p.clone(), n: c.hit.n.clone(), v: 18, s: 40 });
}
const takedowns = (app.takedowns = new Takedowns(knockout));
// a race out of free roam has both: the cars of the streets and the traffic on its track. Whatever can be hit has to be drawn
function drawCars(night) { if (race?.roam) roam.streets.draw(camera.position, night); traffic.draw(camera.position, night); }
const slip = []; function slipstream() { slip.length = 0; for (const b of bots) if (!b.gone) slip.push(b.car); for (const c of traffic.list) if (c.dir > 0 && !c.hit) slip.push(c); return slip; } // whoever the player can follow closely
function hitTraffic(c, t, v, n) { if (c !== car) return; if (v > 1.5) { const h = car.hit || (car.hit = { p: new THREE.Vector3(), n: new THREE.Vector3(), v: 0, scrape: 0 }); h.p.copy(car.pos).addScaledVector(n, 1.2); h.n.copy(n).negate(); h.v = Math.max(h.v, v * 0.8); h.scrape = Math.max(h.scrape, 12); } if (v > 4) { fx.debris.burst(c, { p: _hp.copy(t.pos).addScaledVector(n, -1), n }, Math.min(20, Math.round(v * 0.75)), t.s?.mat ? '#' + _hc.fromArray(t.s.col, t.i * 3).getHexString() : t.c); if (v > 7) fx.glass(_hp, n, c.vel, Math.min(26, v * 1.2)); if (v > 6 && t.s?.mat) audio?.alarm(t.pos.distanceTo(car.pos)); } }
const _hp = new THREE.Vector3(), _hc = new THREE.Color();
// everyone in the race, in a fixed order, for the replay
function cast() { if (cast.race !== race) { cast.race = race; cast.l = [{ car, mesh: carMesh, id: 'p' }, ...[...bots, ...police.units].map((b) => ({ car: b.car, mesh: b.mesh, id: b.name, b }))]; } for (const a of cast.l) { const b = a.b; a.inp = b ? b.inp : lastInp; a.idx = b ? b.idx : race.idx; a.gone = !!b?.gone; a.out = !!b?.out; } return cast.l; }
function replayFrame(dt) { // one picture of the replay: cars, effects, camera
  const go = replay.step(dt, path, traffic, kerb); for (const a of replay.actors) { a.mesh.visible = a.showing; a.mesh.userData.hid = false; syncCarMesh(a.mesh, a.car); }
  replay.view(dt, path, director); for (const a of replay.actors) if (a.showing && a.mesh !== carMesh) clearView(a.mesh, a.b?.spec?.id || a.id); // the lens is never inside a rival
  if (replay.cut) { fx.trails.clear(); const f = $('cut'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  const p = env.p; sunTint.set(...p.haze).multiplyScalar(0.9).addScalar(p.night > 0.9 ? 0.03 : 0.25); for (const a of replay.actors) carLevel(a.mesh, Math.min(a.mesh === carMesh ? 17 : 1e9, a.mesh.position.distanceTo(camera.position) * grain())); if (go > 0) for (const a of replay.actors) if (a.showing) fx.car(a.car, a.mesh, a.view, go, a.id, a.car.pos.distanceToSquared(camera.position) < 14000); fx.update(go, renderer.domElement.height, sunTint);
  police.blink(camera.position); chase.blink(camera.position, carMesh.userData.kit); traffic.draw(camera.position, p.night); env.follow(car.pos, car.speed > 3 ? _d.copy(car.vel).normalize() : car.fw(_d)); headlights(); lastInp = replay.actors[0].view;
}
// after the line the car drives itself to a stop (or keeps lapping on a circuit)
let pilot = null;
function afterFinish() {
  if (!path.closed) return car.speed > 3 ? { throttle: 0, brake: 1, steer: Math.max(-1, Math.min(1, -(car.vel.dot(path.samples[race.idx].R)) * 0.15)), handbrake: false, yaw: 0 } : HOLD;
  if (pilot?.path !== path || pilot.race !== race) pilot = autopilot(); if ((pilot.f = (pilot.f || 0) + 1) % 2) pilot.think(); const i = pilot.inp; if (car.speed > 34) i.throttle = 0; i.nitro = false; return i;
}
function autopilot(skill = 0.95) { const b = Object.create(Bot.prototype); Object.assign(b, { spec: car.spec, path, skill, car, idx: race.idx, lap: 1, lane: 0, race, inp: { throttle: 0, brake: 0, steer: 0, handbrake: false, yaw: 0 }, behind: 0 }); return b; }
function split(html) { const e = $('split'); e.innerHTML = html; e.classList.add('on'); clearTimeout(split.t); split.t = setTimeout(() => e.classList.remove('on'), 1900); }
const _v = new THREE.Vector3();
function playerProgress() { let d = path.samples[race.idx].dist; if (path.closed && race.next === race.order.length - 1 && d < path.length * 0.3) d += path.length; else if (path.closed && race.next === 0 && race.lap > 1 && d > path.length * 0.8) d -= path.length; return (race.lap - 1) * path.length + d + (race.done ? 1e9 : 0); }
function racePosition() {
  if (!bots.length) return 0;
  const me = playerProgress(); let p = 1;
  for (const b of bots) if (b.gone) continue; else if (b.done ? (!race.done || b.finishT < race.t) : b.progress() > me) p++;
  return p;
}
function rivalry(name) { const v = career.versus(name); return v.w === v.l ? (v.w ? `Level at ${v.w} each` : 'First meeting') : v.w > v.l ? `You lead ${v.w} to ${v.l}` : `Leads you ${v.l} to ${v.w}`; }
function standingsHtml(l, t) { return '<h3>Rivals</h3><ol class="mates vs">' + l.map((e, i) => `<li class="${e.me ? 'me' : ''}${e.out ? ' out' : ''}"><b>${i + 1}</b><i style="background:${e.c}"></i><span>${esc(e.n)}${e.me ? '' : `<small>${rivalry(e.n)}${e.downs ? ` · taken down${e.downs > 1 ? ` ${e.downs} times` : ''}` : ''}</small>`}</span><em>${e.me ? fmt(t) : e.out ? 'Out' : `${e.t < t ? '−' : '+'}${Math.abs(e.t - t).toFixed(1)}`}</em></li>`).join('') + '</ol>'; }
function mainRival() { // the one with the closest or the longest score against you
  return bots.map((b) => ({ b, v: career.versus(b.name) })).sort((a, b) => (b.v.w + b.v.l - Math.abs(b.v.w - b.v.l)) - (a.v.w + a.v.l - Math.abs(a.v.w - a.v.l)) || b.v.l - a.v.l)[0]?.b; }
// a sign for bends that need a lower speed: which way, how sharp, and the speed to aim for. It only tells, it never brakes or steers.
const SIGNS = ['M20 50V34C20 22 30 16 42 16M34 8l9 8-9 8', 'M20 50V18H42M34 9l9 9-9 9', 'M16 50V24a12 12 0 0 1 24 0v18M31 34l9 9 9-9']; let signT = 0, signOn = 0;
function turnSign(dt) {
  if ((signT -= dt) > 0) return; signT = 0.08; const E = $('turn'), off = () => { if (signOn) { signOn = 0; E.classList.remove('on', 'hot'); } }; if (profile.turns === false || race.done || race.count > 0 || race.rew > 0 || !race.plan || car.contacts < 2 || car.dd) return off();
  const S = path.samples, n = S.length, v = car.speed, M = race.plan.max; let need = 0, at = -1; for (let k = 4; k < Math.min(260, v * v / 9 + v * 0.7 + 12); k += 2) { let i = race.idx + k; if (path.closed) i %= n; else if (i >= n) break; if (S[i].brk) break; const m = M[i]; if (S[i].pipe || !(m < v * 0.93)) continue; const a = (v * v - m * m) / (2 * Math.max(3, k - v * 0.45)); if (a > need) { need = a; at = i; } }
  if (need < (signOn ? 2.6 : 5)) return off(); let j = at, turn = 0; for (let k = 0; k < 90; k += 6) { const a = S[(j + k) % n], b = S[(j + k + 6) % n]; if (!path.closed && j + k + 6 >= n) break; const d = _v.crossVectors(a.T, b.T).dot(a.U); if (k && d * turn < 0) break; turn += d; } for (let k = 0; k < 60; k += 6) { const a = S[(j - k - 6 + n) % n], b = S[(j - k + n) % n], d = _v.crossVectors(a.T, b.T).dot(a.U); if (d * turn < 0) break; turn += d; } if (Math.abs(turn) < 0.25) return off();
  const sharp = Math.abs(turn) > 2.05 ? 2 : Math.abs(turn) > 1.05 ? 1 : 0, key = `${turn > 0 ? 'L' : 'R'}${sharp}`; if (E._k !== key) { E._k = key; E.firstElementChild.firstElementChild.setAttribute('d', SIGNS[sharp]); E.firstElementChild.style.transform = turn > 0 ? 'scaleX(-1)' : ''; } set(E.children[1], Math.round(M[at] * (profile.units === 'mph' ? 2.237 : 3.6) / 5) * 5); const hot = need > (signOn === 2 ? 8 : 9.5); if (hot && signOn !== 2) cue([880], 0.05, 0.05); signOn = hot ? 2 : 1; E.className = (turn > 0 ? 'l' : 'r') + (hot ? ' on hot' : ' on');
}
function prize(land) { // the car of a beaten boss, with everything on it
  const g = land.boss, G = GANGS[g], id = G.bossCar, L = BOSS[g], up = (career.d.up[id] ||= {}), P = bossParts(G); for (const k in P) up[k] = Math.max(up[k] || 0, P[k]); up.exhaust = 3; (career.d.mod ||= {})[id] = { ...career.d.mod?.[id], ...L, wrap: g, neonOn: true, have: [...new Set([...(career.d.mod?.[id]?.have || []), ...(L.kit ? ['kit:' + L.kit, 'wing:' + L.wing] : []), 'wheel:' + L.wheel, 'neon:' + L.neon])] }; career.gain(id);
  land.line += ` The ${CARS.find((c) => c.id === id).name} is yours.${turf.champion ? ' That was the last boss: the city is yours, and you can play as any of the ten racers now.' : ''}`; }
function finish(failed = '', place = 0) {
  if (race.roam) { if (race.live) roam.finish(); return; }
  if (race.done) return; if (race.type === 'canyon' && race.opts.run !== 2 && !failed) { const o = { ...race.opts, run: 2, score: Math.round(race.s.score || 0) }, t = race.track; race.done = true; flash('First run over', 2, `${o.score.toLocaleString('en')} points. Now you lead.`); cue([660, 880], 0.3, 0.15, 0.1); const mine = race; setTimeout(() => { $('fade').classList.add('on'); setTimeout(() => { if (race === mine && (mode === 'race' || mode === 'paused')) startRace(t, o); $('fade').classList.remove('on'); }, 380); }, app.quick ? 0 : 1900); return; }
  place ||= racePosition(); skills.bank(); race.place = place; race.done = true; if (race.type === 'chase' && failed) race.bustedT = race.t; if (race.mp) net.put({ f: !failed || race.type === 'patrol' ? Math.round(race.t * 1000) : race.type === 'chase' ? -2 : -1 }); race.rate = failed ? 0.5 : 0.3; const t = race.t;
  const T = race.T, value = events.result(race, X), m = failed && race.type !== 'knockout' ? 0 : medal(T, value), good = m > 0; race.medal = m;
  if (env.p.night > 0.2 && good) show3d.celebrate(car.pos, car.fw(_v), 8); if (audio && profile.sound) audio.music.sting(good); audio?.whoosh(0.8, true);
  if (bots.length && !race.mp && !race.test && T.kind === 'place') { const me = playerProgress() % 1e9, sp = Math.max(18, path.length * race.laps / Math.max(20, t)); // who came where, and how that leaves the score with each rival
    race.table = [{ me: 1, n: 'You', c: custom().color, t, k: failed ? 1e6 : t }, ...bots.map((b) => { const d = b.done && !b.gone ? b.finishT : t + Math.max(0.05, (me - b.progress()) / sp); return { n: b.name, c: b.custom.color, t: d, out: b.gone, k: b.gone ? 2e6 : d, downs: race.s.who?.[b.name] || 0 }; })].sort((a, b) => a.k - b.k); const mi = race.table.findIndex((e) => e.me); race.table.forEach((e, i) => { if (!e.me) e.beaten = i > mi; }); career.met(race.table.filter((e) => !e.me).map((e) => ({ name: e.n, beaten: e.beaten, downs: e.downs }))); }
  const best = store.get('best', {}), comparable = !failed && !race.mp && !race.test && !race.opts.laps && !race.chase, isBest = comparable && (!best[race.track.id] || t < best[race.track.id]);
  if (isBest) { best[race.track.id] = t; store.set('best', best); store.set('ghost.' + race.track.id, race.rec); { const by = store.get('ghostcar', {}); by[race.track.id] = carSpec.id; store.set('ghostcar', by); } const sp = store.get('splits', {}); sp[race.track.id] = race.splits; store.set('splits', sp); }
  const clean = !failed && race.hits === 0, beaten = bots.length && !race.chase ? bots.length + 1 - place : 0, pay = race.test ? null : career.award({ ev: race.ev, medal: m, skill: skills.s.total, clean, downs: race.s.downs || 0, caught: race.type === 'patrol', beaten: failed && race.type !== 'knockout' ? 0 : beaten });
  const land = race.ev?.turf ? (race.land = turf.result(race.ev, m)) : null; if (land?.credits) { career.d.credits += land.credits; pay.lines.push([land.big ? (land.boss ? 'Boss beaten' : 'Area taken') : 'Area held', land.credits]); pay.total += land.credits; career.save(); } if (land?.boss) prize(land);
  $('msg').innerHTML = ''; const head = land && !failed ? land.title : !race.chase ? '' : race.type === 'chase' ? (failed ? 'Busted' : 'You got away') : failed || (value >= chase.all ? 'All caught' : `${value} of ${chase.all} caught`); flash(head || failed || 'Finish', 2.2, failed && !head || race.type === 'patrol' ? '' : fmt(t)); director.startOrbit(); setTimeout(() => cine(mode === 'race'), 500); const mine = race;
  setTimeout(() => {
    if (mode !== 'race' || race !== mine) return; cine(false);
    if (race.test) { mode = 'editor'; show('ed'); editor.resume(); return; }
    const nth = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'], kind = T.kind, big = race.type === 'chase' ? fmt(t) : race.type === 'patrol' ? `${value} of ${chase.all} caught` : failed ? (race.type === 'knockout' ? `${nth[place]} of ${bots.length + 1}` : 'No medal') : kind === 'place' ? `${nth[place]} of ${bots.length + 1}` : kind === 'time' ? fmt(t) : kind === 'speed' ? `${race.s.sum} km/h` : kind === 'count' ? `${value} takedown${value === 1 ? '' : 's'}` : `${value.toLocaleString('en')} pts`, rows = [];
    if (kind !== 'time' && !failed) rows.push(['Time', fmt(t), isBest]); if (kind === 'time' && !race.chase && !race.opts.laps && best[race.track.id]) rows.push(['Best', fmt(best[race.track.id]), isBest]); if (race.lapTimes.length > 1) rows.push(['Best lap', fmt(Math.min(...race.lapTimes))]);
    if (kind !== 'score') rows.push(['Skill points', skills.s.total.toLocaleString('en')]); if (skills.s.best) rows.push(['Best chain', skills.s.best.toLocaleString('en')]); const nm = skills.s.count['Near miss'] || 0; if (nm) rows.push(['Near misses', nm]); if (race.type === 'drift') rows.push(...(race.clips ? [['Clipping points', `${race.s.clips || 0} of ${race.clips}`, race.s.clips >= race.clips]] : []), ['Biggest angle', Math.round(skills.s.top * 57.3) + '°'], ['Longest drift', `${Math.round(skills.s.longest)} m`]); if (police.s.wrecks && race.type === 'getaway') rows.push(['Police wrecked', police.s.wrecks]); rows.push(['Knocks', race.hits, race.hits === 0]);
    if (m < 3 && !race.mp) rows.push([`For ${['bronze', 'silver', 'gold'][m]}`, goalText(T, m, fmt)]);
    renderResults($('rBody'), { title: head || failed || (isBest ? 'New best time' : ['Finished', 'Bronze', 'Silver', 'Gold'][m]), medal: m, big, rows, pay, note: race.land && esc(race.land.line), level: career.level, xp: career.progress }, { fmt }); mode = 'results'; show('results'); if (!race.mp && replay.ready) { replay.start(true); if (failed) replay.parts = replay.parts.slice(-1); } $('rReplay').style.display = replay.on ? '' : 'none'; $('rRetry').style.display = race.mp ? 'none' : ''; $('rNext').textContent = race.mp || race.opts.lobby ? 'Back to the lobby' : race.opts.back ? 'Back to the streets' : 'Continue'; $('rMates').innerHTML = race.table ? standingsHtml(race.table, t) : ''; mpBoardT = 0;
  }, failed ? 2300 : 3000);
}

// ---------- HUD ----------
const mini = $('mini'), mctx = mini.getContext('2d'); let miniBase = null, miniTf = null;
function drawMiniBase() {
  const S = path.samples; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const s of S) { x0 = Math.min(x0, s.p.x); x1 = Math.max(x1, s.p.x); z0 = Math.min(z0, s.p.z); z1 = Math.max(z1, s.p.z); }
  const sz = mini.width, sc2 = (sz - 40) / Math.max(x1 - x0, z1 - z0, 1);
  miniTf = (p) => [sz - 20 - (p.x - x0) * sc2 - ((sz - 40) - (x1 - x0) * sc2) / 2, 20 + (p.z - z0) * sc2 + ((sz - 40) - (z1 - z0) * sc2) / 2];
  const c = document.createElement('canvas'); c.width = c.height = sz; const g = c.getContext('2d');
  g.lineCap = g.lineJoin = 'round'; let maxY = 1; for (const s of S) maxY = Math.max(maxY, s.p.y);
  g.strokeStyle = 'rgba(5,8,18,.72)'; g.lineWidth = 19; g.beginPath(); S.forEach((s, i) => { const p = miniTf(s.p); i && !s.brk ? g.lineTo(...p) : g.moveTo(...p); }); if (path.closed) g.closePath(); g.stroke();
  for (let i = 1; i < S.length; i++) {
    if (S[i].brk) continue; const a = miniTf(S[i - 1].p), b = miniTf(S[i].p);
    g.strokeStyle = S[i].pipe ? '#00f5d4' : `hsl(${30 - S[i].p.y / maxY * 30},100%,${55 + S[i].p.y / maxY * 20}%)`; g.lineWidth = 7;
    g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
  }
  miniBase = c;
}
const board = { t: 0, key: '' };
const set = (el, v) => { if (el._v !== v) { el._v = v; el.textContent = v; } };
function drawHud(dt) {
  const v = Math.abs(car.vf || 0) * (profile.units === 'mph' ? 2.237 : 3.6);
  set($('spd'), Math.round(v)); set($('unit'), profile.units === 'mph' ? 'mph' : 'km/h');
  set($('gear'), car.vf < -0.5 ? 'R' : car.gear); $('revs').style.strokeDashoffset = (100 - car.rpm * 100).toFixed(1); $('revs').classList.toggle('red', car.rpm > 0.93); $('hud').classList.toggle('grid', race.count > 0 && !race.test);
  if (chase.on) { const u = chase.button(), B = $('tUse'); set(B, u.name); B.style.setProperty('--fill', `${Math.round(Math.max(0, Math.min(1, u.fill)) * 100)}%`); B.classList.toggle('none', !u.ready); B.classList.toggle('jump', u.go === 'jump'); }
  if (race.roam) { stroll.still = car.speed < 0.6 ? stroll.still + dt : 0; const a = race.count > 0 ? null : act(), B = $('tUse'), on = a ? '' : 'none'; if (B.style.display !== on) B.style.display = on; if (a) { set(B, a.name); B.style.setProperty('--fill', '100%'); B.classList.remove('none'); B.classList.toggle('jump', !!a.hot); } }
  set($('hTime'), fmt(race.t)); set($('rewN'), race.rewinds); $('tRew').classList.toggle('none', race.rewinds < 1);
  const pos = race.chase || race.crew ? 0 : race.place || racePosition(), P = $('hPos'), key = pos ? pos + '/' + (bots.length + 1) : ''; if (P._v !== key) { const up = P._v && parseInt(P._v) > pos && race.count <= 0 && !race.done; P._v = key; P.innerHTML = pos ? `${pos}<i>/${bots.length + 1}</i>` : ''; if (up) { P.classList.remove('up'); void P.offsetWidth; P.classList.add('up'); if (race.t > 4 && race.t > (race.passT || 0)) { race.passT = race.t + 6; skills.add('Overtake', 120); } } }
  set($('hLap'), race.laps > 1 ? `Lap ${race.lap}/${race.laps}` : `${Math.min(100, Math.round(100 * race.idx / Math.max(1, path.closed ? path.samples.length : path.finish)))}%`);
  set($('hBest'), race.best && race.type === 'time' ? 'Best ' + fmt(race.best) : '');
  { const b = car.bonus, own = car.boost > 0 || car.nitroOn && car.nitro > 0.02, X = $('tNitro').querySelectorAll('.xb i'); [['boostarc', car.boost > 0 ? 1 : car.nitro, own], ['boost2', Math.min(1, b), car.nitroOn && !own && b <= 1], ['boost3', Math.max(0, b - 1), car.nitroOn && !own && b > 1]].forEach(([id, k, on], i) => { const B = $(id); B.style.strokeDashoffset = (100 - k * 100).toFixed(1); B.classList.toggle('on', on || i > 0 && k > 0.999); if (i) { X[i - 1].style.setProperty('--f', (k * 100).toFixed(0) + '%'); X[i - 1].classList.toggle('full', k > 0.999); } }); }
  $('tNitro').style.setProperty('--fill', (car.nitro * 100).toFixed(0) + '%'); $('tNitro').classList.toggle('empty', car.nitro < 0.05 && car.bonus < 0.05); $('draft').classList.toggle('on', car.draft > 0.3);
  if (race.msgT > 0) { race.msgT -= dt; if (race.msgT <= 0 && race.count <= 0) { $('msg').innerHTML = ''; $('hud').classList.remove('down'); } }
  // the running order, with gaps in seconds
  if (bots.length && !race.crew && (board.t -= dt) <= 0) { board.t = 0.25; const me = playerProgress() % 1e9, sp = Math.max(14, car.speed), l = [{ n: 'You', me: 1, p: race.done ? 1e8 : me, c: duty ? '#5aa2ff' : custom().color }, ...bots.map((b) => ({ n: b.name, p: b.gone || b.busted ? -1e9 : b.done ? 1e7 - b.finishT : b.progress(), out: b.gone || b.busted, c: b.mark || b.custom.color }))].sort((a, b) => b.p - a.p), mi = l.findIndex((e) => e.me), lo = Math.max(0, Math.min(mi - 1, l.length - 3)); // phones show only the cars around the player
    $('board').innerHTML = l.map((e, i) => `<li class="${e.me ? 'me' : ''}${e.out ? ' out' : ''}${i < lo || i > lo + 2 ? ' far' : ''}" style="--c:${e.c}"><b>${i + 1}</b>${esc(e.n)}<span>${e.me || e.out ? '' : e.p > 5e6 ? 'Done' : (e.p > me ? '+' : '−') + Math.min(99, Math.abs(e.p - me) / sp).toFixed(1)}</span></li>`).join(''); }
  airHints(dt); race.roam && !race.live ? roamSign(dt) : turnSign(dt);
  // the event's own read-out
  const st = race.test ? null : race.roam ? roamStatus() : events.status(race, X), E = $('evt'); E.classList.toggle('on', !!st && race.count <= 0); if (st) { const [l, vv, b, su] = E.children; set(l, st.label); set(vv, st.value || ''); set(su, st.sub || ''); b.firstElementChild.style.width = Math.max(0, Math.min(100, st.bar * 100)).toFixed(0) + '%'; E.classList.toggle('hot', !!st.hot); }
  // skill chain
  const s = skills.s, live = skills.live, C = $('chain'); if (live > 30) { C.className = 'on'; set(C.children[0], live.toLocaleString('en')); const m = `×${s.mult.toFixed(1).replace('.0', '')}`, u = C.children[1]; if (u._v !== m) { set(u, m); u.classList.remove('bump'); void u.offsetWidth; u.classList.add('bump'); } C.children[2].style.transform = `scaleX(${Math.max(0, Math.min(1, s.t / 3.2)).toFixed(2)})`; chainT = 0; } else if (C.classList.contains('on') && (chainT += dt) > 1.1) C.classList.remove('on');
  if (race.roam) { if ((miniN = !miniN)) smallMap(mctx, mini.width, roam, stroll.on ? stroll.body_ : car, stroll.on ? _fw.set(Math.sin(stroll.yaw), 0, Math.cos(stroll.yaw)) : car.fw(_fw), roam.streets.list, city.lots, crew.list(), life.spots()); } else if (miniBase) {
    mctx.clearRect(0, 0, mini.width, mini.height); mctx.drawImage(miniBase, 0, 0); const dot = (p, col, rr) => { const [x, y] = miniTf(p); mctx.fillStyle = col; mctx.beginPath(); mctx.arc(x, y, rr, 0, 7); mctx.fill(); };
    if (race.traps) for (const i of race.traps) dot(path.samples[i].p, '#ffc53d', 7); if (!duty) dot(path.samples[race.order[race.next]].p, '#3df59a', 9); const flick = performance.now() / 160 | 0; if (chase.on) for (const o of chase.things) dot(path.samples[o.i].p, o.kind === 1 ? '#ffc53d' : '#b18cff', 8);
    bots.forEach((b, i) => { if (!b.gone && !b.parked) dot(b.car.pos, b.cop ? (flick % 2 === i % 2 ? '#ff3344' : '#3a86ff') : b.mark || b.custom.color, b === chase.target ? 11 : 8); }); police.units.forEach((b, i) => dot(b.car.pos, (performance.now() / 160 | 0) % 2 === i % 2 ? '#ff3344' : '#3a86ff', 9));
    const [x, y] = miniTf(car.pos); car.fw(_fw); mctx.save(); mctx.translate(x, y); mctx.rotate(Math.atan2(-_fw.x, -_fw.z)); mctx.fillStyle = '#fff'; mctx.strokeStyle = '#05080f'; mctx.lineWidth = 4; mctx.beginPath(); mctx.moveTo(0, -17); mctx.lineTo(12, 13); mctx.lineTo(0, 7); mctx.lineTo(-12, 13); mctx.closePath(); mctx.stroke(); mctx.fill(); mctx.restore();
  }
}
let chainT = 0, miniN = false;
const metres = (d) => (profile.units === 'mph' ? (d < 160 ? Math.round(d * 3.28 / 10) * 10 + ' ft' : (d / 1609).toFixed(1) + ' mi') : d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m');
function roamStatus() { const Z = drifts.status() || life.status(); if (Z) return Z; if (race.live) { const r = crew.on && crew.rival(); return r ? { label: r.b.name, value: `${Math.abs(Math.round(r.g))} m`, sub: r.g > 0 ? 'ahead of you' : 'behind you', bar: 0 } : null; } const I = roam.info(), d = I.dist; return { label: I.gate ? `${I.name}: start ahead` : I.name, value: d == null ? '' : profile.units === 'mph' ? (d / 1609).toFixed(1) + ' mi' : d > 950 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m', bar: 0, sub: '' }; }
// in the air the pedals turn the car over, so the buttons say so
const airBtns = [['tGas', 'GAS', 'BACK<br>FLIP'], ['tBrake', 'BRAKE', 'FRONT<br>FLIP'], ['tDrift', 'HAND<br>BRAKE', 'SPIN']]; let airUi = false;
let slideUi = 0, tipTill = 0, motoUi = null, rideT = 0;
function motoTips(dt) { // the two buttons for the rider's weight, and what they do, the first few times
  const on = !!carSpec.bike; if (on !== motoUi) { motoUi = on; document.body.classList.toggle('moto', on); } if (!on || race.test || race.done || race.count > 0 || race.intro > 0) return;
  if ((rideT += dt) < 6 || rideT > 1e6 || car.speed < 8 || race.msgT > 0 || car.thrown) return; rideT = 2e6; if ((profile.motoTips || 0) >= 3) return; profile.motoTips = (profile.motoTips || 0) + 1; saveProfile();
  flash('Your weight', 3.4, PHONE ? 'WHEELIE + GAS: front wheel up. LEAN FWD + BRAKE: back wheel up' : profile.manual ? 'K + gas: wheelie. I + brake: stoppie' : 'Q + gas: wheelie. E + brake: stoppie');
}
function airHints(dt = 1 / 60) {
  if (mode === 'race' && race) motoTips(dt);
  if (!car.dd) slideUi = tipTill = 0; else if (!slideUi && mode === 'race' && !race.done && car.driftT > 0.35) { slideUi = 1; if ((profile.slideTips || 0) < 4 && !race.test) { tipTill = car.driftT + 2; profile.slideTips = (profile.slideTips || 0) + 1; saveProfile(); flash('Drifting', 1.9, 'Let go of the arrows to drive straight on. Hold the handbrake to turn in harder, but not too long'); } }
  const on = mode === 'race' && !race.done && car.contacts === 0 && car.airTime > 0.16 && car.airTime + car.landT > 0.9; if (on === airUi) return; airUi = on;
  for (const [id, a, b] of airBtns) $(id).innerHTML = on ? b : a; $('touch').classList.toggle('air', on);
  if (on && (profile.airTips || 0) < 4 && !race.test) { profile.airTips = (profile.airTips || 0) + 1; saveProfile(); flash('Trick time', 1.9, PHONE ? 'Press again in the air: GAS or BRAKE flips, arrows roll, SPIN spins' : 'Press again in the air: up or down flips, left or right rolls, Space spins'); }
}
function skillPop(kind, name, pts) {
  if (kind === 'add' && race) replay.mark(name, MOMENTS[name] || (/air|flip|roll|spin/i.test(name) ? 6 : 0.5));
  if (kind === 'add') { pop(name, pts ? '+' + pts : ''); audio?.tone([520 + skills.s.mult * 90, 780 + skills.s.mult * 130], 0.1, 0.09, 0.05); return; }
  const C = $('chain'); C.className = 'on ' + kind; set(C.children[0], (kind === 'bank' ? '+' : '') + pts.toLocaleString('en')); chainT = 0; if (kind === 'bank') audio?.tone([784, 988, 1175], 0.16, 0.1, 0.06); else audio?.tone([330, 220], 0.2, 0.12, 0.1);
}

// ---------- camera ----------
const camUp = new THREE.Vector3(0, 1, 0), camPos = new THREE.Vector3(), camLook = new THREE.Vector3(); let snapCam = true, shown = [];
const _fw = new THREE.Vector3(), _up = new THREE.Vector3(), _d = new THREE.Vector3(), _side = new THREE.Vector3(); let revCam = 0, shake = 0, shT = 0;
// a thumb across the screen looks around: chaseCam0 places the camera as ever, and this turns it from there
const look = (app.look = helmet.eyes = new Look({ canvas, gas: $('tGas'), may: () => mode === 'race' && !!race && !stroll.on && !race.done && !(race.intro > 0) })), lookMid = new THREE.Vector3();
function lookAround() { if (rear || inHelmet()) return; if (inCab || camMode === 1 || camMode === 3 || camMode === 4) look.head(camera); else look.orbit(camera, lookMid.copy(camPt).addScaledVector(camUp, 1), camUp, (a, b) => stroll.sight(a, b)); }
function chaseCam(dt) {
  if (snapCam) look.reset(); look.step(dt, car.speed, inHelmet() ? 1.5 : camMode === 4 ? 1.9 : 0); chaseCam0(dt); lookAround(); shT += dt; shake = Math.max(0, shake - dt * 3.2); // one short, small nudge for a hard knock or landing; nothing at speed or in turns
  const k = shake * shake * 0.007;
  if (k > 0.0001) { camera.rotateX(Math.sin(shT * 38) * k); camera.rotateZ(Math.sin(shT * 31 + 1) * k * 0.6); }
  // the road felt through the car: a trembling of a pixel or less, stronger where the springs work and on rough ground. Settings can turn it off
  let work = 0, soft = 0; for (const w of car.wheels) { if (w.contact) { work += Math.abs(w.len - (w.len0 ?? w.len)) / 4; if (w.ground) soft += 0.25; } w.len0 = w.len; }
  camHum += ((car.contacts > 1 && dt > 0 ? Math.min(1, car.speed / 60) * (0.2 + 0.7 * soft) + Math.min(0.8, work / Math.max(dt, 0.008) * 0.5) : 0) - camHum) * ease(7, dt); const q = camHum * 0.0012 * (profile.vib ?? 1);
  if (q > 0.00004) { camera.rotateX((Math.sin(shT * 107) + Math.sin(shT * 141 + 2)) * 0.5 * q); camera.rotateZ(Math.sin(shT * 123 + 1) * q * 0.5); }
}
const camPt = new THREE.Vector3(), camDir = new THREE.Vector3(0, 0, 1), camF = new THREE.Vector3(0, 0, 1), camU = new THREE.Vector3(0, 1, 0), camAim = new THREE.Vector3(0, 0, 1), camSoft = new THREE.Vector3(0, 0, 1); let camPull = 0, camPush = 0, camVf = 0, camAcc = 0, camSteer = 0, camAir = 0, camSlide = 0, camSlid = 0, camRoll = 0, camHum = 0, camApex = 0, camRush = 0;
// How fast it feels: 0 standing, half way at 100 km/h, 0.8 at 200. It rises early, since most driving is done below 150. Setting "Feeling of speed", 0 = calm, as it was before
const rush = (v) => (profile.rush ?? 1) * (1 - Math.exp(-Math.max(0, v - 8) / 28));
// The view opens up with speed. The camera does not fall back at the same time (camPull), so the car keeps its size and the sides rush past
const wider = (v) => { const calm = Math.min(6, v * 0.18) + Math.min(17, Math.max(0, v - 33.3) * 0.34); return Math.max(calm, calm + (profile.rush ?? 1) * (25 * (1 - Math.exp(-Math.max(0, v - 5) / 34)) - calm)); };
const ease = (r, dt) => 1 - Math.exp(-dt * r);
function chaseCam0(dt) {
  car.fw(_fw); car.up(_up); const off = car.thrown, at = off ? off.at : car.pos, going = off ? off.vel : car.vel; if (off) { _fw.copy(camDir); if (camUp.y > 0.5) _up.set(0, 1, 0); } // it stays with the rider who was thrown off, not with the bike
  const desiredUp = car.contacts > 0 ? _up : _d.set(0, 1, 0);
  if (snapCam) { camUp.copy(desiredUp); camPt.copy(car.pos); camDir.copy(_fw); camAim.copy(_fw); camSoft.copy(_fw); camVf = car.vel.dot(_fw); camAcc = camPush = camLift = camApex = 0; camF.copy(_fw); camU.copy(_up); camRush = rush(car.speed); camPull = Math.min(2.2, car.speed * 0.03) - camRush * 2.1; snapCam = false; }
  camUp.lerp(desiredUp, ease(car.contacts > 0 ? 5 : 1.5, dt)).normalize();
  // the point the camera follows moves with the car's velocity and settles gently, so bumps and knocks do not reach the view
  camPt.addScaledVector(going, dt); camPt.lerp(at, ease(7, dt)); if (camPt.distanceToSquared(at) > 1.4) camPt.sub(at).setLength(1.18).add(at);
  const vf = car.vel.dot(_fw), fly = !off && car.contacts === 0 && car.airTime > 0.12 && car.speed > 10; camAir += ((fly && (car.landT > 0.35 || car.tricking) && car.airTime + car.landT > 1.1 ? 1 : 0) - camAir) * ease(fly ? 2.6 : 4, dt);
  _d.copy(_fw); if (fly) _d.copy(car.vel).normalize(); else if (vf > 4 && !off) _d.lerp(_v.copy(car.vel).normalize(), (car.dd ? 0.78 : 0.6) * Math.min(1, (vf - 4) / 8)).normalize();
  // round the car the camera swings after it with a soft delay (twice eased, so it neither starts nor stops with a jerk); up and down it follows closely, for ramps and loops
  { const w = (car.bk ? 7.5 : 6.4) * (1 - 0.3 * Math.min(1, car.shock * 3)); camAim.lerp(_d, ease(w, dt)).normalize(); camSoft.lerp(camAim, ease(w, dt)).normalize(); }
  camDir.lerp(_d, ease(car.shock > 0 ? 4.5 : 8, dt)).normalize(); const dir = _d.copy(camDir), rise = dir.dot(camUp);
  if (Math.abs(rise) < 0.9) {
    _side.copy(dir).addScaledVector(camUp, -rise).normalize(); const soft = camLook.copy(camSoft).addScaledVector(camUp, -camSoft.dot(camUp)), flat = soft.length();
    if (flat > 0.3) { soft.divideScalar(flat); const far = Math.acos(Math.min(1, Math.max(-1, soft.dot(_side)))), MOST = 0.75; if (far > 0.01) soft.lerp(_side, 1 - MOST * Math.tanh(far / MOST) / far).normalize(); dir.copy(soft).multiplyScalar(Math.sqrt(1 - rise * rise)).addScaledVector(camUp, rise).normalize(); }
  }
  // reversing: the chase camera swings smoothly round to look out of the back
  const revT = off ? 0 : car.contacts > 0 && vf < -1.5 ? 1 : vf > -0.3 || car.contacts === 0 ? 0 : revCam;
  revCam += (revT - revCam) * (1 - Math.exp(-dt * 2.5));
  const back = rear ? 1 : revCam; // the right stick pressed in shows the same view at once
  if (back > 0.001) { const th = Math.PI * (back * back * (3 - 2 * back)); _side.crossVectors(camUp, dir).normalize(); dir.multiplyScalar(Math.cos(th)).addScaledVector(_side, Math.sin(th)).normalize(); }
  const tallScreen = camera.aspect < 0.8, [dist, hgt] = camMode === 2 ? [13, 4.5] : camMode === 5 ? (tallScreen ? [10.8, 3.5] : [9.2, 2.9]) : carSpec.bike?.size && !tallScreen ? [3.3 + Math.min(0.7, car.speed * 0.01), 1.2] : carSpec.bike ? (tallScreen ? [6.2, 2.1] : [3.9 + Math.min(0.7, car.speed * 0.01), 1.4]) : tallScreen ? [8.6, 2.5] : [5.5 + Math.min(0.7, car.speed * 0.01), 1.55];
  // a tall car must not hide the road: the camera always stays clear above its roof, more so the taller and boxier it is
  const over = carSpec.bike ? 0 : (carSpec.model?.roof || carSpec.look?.roof || 1.2) - (carSpec.model?.wheelY || 0.34), tall = Math.max(0, over - 1.12), high = carSpec.bike ? hgt : Math.max(hgt, over + 0.55 + tall * 0.7);
  camera.near = 0.3;
  if (camMode === 4 && !carSpec.bike && back < 0.5 && cabReady()) { inCab = true; const wy = carSpec.model?.wheelY || 0.34, roof = carSpec.model?.roof || carSpec.look?.cab?.roof || 1.2; camF.copy(_fw); camU.copy(_up); cabin.frame(dt, { car, mesh: carMesh, camera, env, high: roof - wy - 0.2, info: cabInfo(), boost: car.boost > 0 || car.nitroOn, rush: rush(car.speed) }); return; }
  if (inHelmet()) { inCab = true; camF.copy(_fw); camU.copy(_up); helmet.frame(dt, { car, mesh: carMesh, camera, env, id: carSpec.id, info: cabInfo(), boost: car.boost > 0 || car.nitroOn, rush: rush(car.speed) }); return; } // out of the helmet, over the bars
  if (!off && (camMode === 1 || camMode === 3 || camMode === 4)) {
    camF.lerp(_fw, ease(18, dt)).normalize(); camU.lerp(_up, ease(12, dt)).normalize(); const rev = back > 0.5 ? -1 : 1, hood = camMode === 1 || camMode === 4;
    const roof = carSpec.model?.roof || carSpec.look?.cab?.roof || 1.2, wy = carSpec.model?.wheelY || 0.34;
    if (hood) camera.position.copy(car.pos).addScaledVector(camU, roof - wy + 0.05).addScaledVector(camF, rev > 0 ? 0.75 : -0.6);
    else camera.position.copy(car.pos).addScaledVector(camU, 0.85).addScaledVector(camF, rev > 0 ? 0.3 : 0.3 - (carSpec.look?.l || 4.4) / 2); // backwards from the tail, with the car itself not drawn
    camera.up.copy(camU); camera.lookAt(camLook.copy(camera.position).addScaledVector(camF, 25 * rev).addScaledVector(camU, hood ? -1.6 : -0.25));
    camera.fov = THREE.MathUtils.lerp(camera.fov, 70 + wider(car.speed) * 0.65 + (car.boost > 0 || car.nitroOn ? 5 : 0), 1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix(); return;
  }
  // the car pulls away from the camera when it accelerates and comes back to it under the brakes; knocks do not count
  { const a = dt > 0 && car.shock <= 0 && car.contacts > 0 ? Math.max(-22, Math.min(16, (vf - camVf) / Math.max(dt, 0.008))) : 0; camVf = vf; camAcc += (a - camAcc) * ease(4, dt); camPush += (Math.max(-0.95, Math.min(1.15, camAcc * (camAcc > 0 ? 0.095 : 0.05))) - camPush) * ease(3.2, dt); }
  camLift += (liftTo - camLift) * ease(liftTo > camLift ? 5 : 1.5, dt);
  camPull += (Math.min(2.2, car.speed * 0.03) - rush(car.speed) * 2.1 - camPull) * ease(2.5, dt); camRush += (rush(car.speed) - camRush) * ease(2.5, dt); /* eased, so a knock does not make the view jump */ camSteer += (car.steer - camSteer) * ease(3, dt); camApex += ((car.contacts > 2 && !car.dd ? Math.max(-2, Math.min(2, car.w.dot(_up) * vf / 9.81)) : 0) - camApex) * ease(2, dt); // in a bend the view moves towards the inside, where the road goes on
  camSlid += ((car.dd ? -car.driftA : 0) - camSlid) * ease(6, dt); camSlide += (camSlid - camSlide) * ease(6, dt); _side.crossVectors(camUp, dir); // off to the outside in a slide, further back and higher in a big jump
  camera.position.copy(camPt).addScaledVector(dir, -dist - camPull - camPush - camAir * 3.2).addScaledVector(camUp, Math.max(high - camRush * 0.42, carSpec.bike ? 0 : over + 0.3 + tall * 0.7) + camLift + camAir * 1.5).addScaledVector(_side, -camSlide * 1.5 + camApex * 0.16); camera.up.copy(camUp); if (car.bk) camera.up.addScaledVector(_side, camRoll += (car.bk.lean * 0.13 - camRoll) * ease(3.5, dt)); // the picture leans a little with the bike
  camera.lookAt(camLook.copy(camPt).addScaledVector(camUp, 1.0 + (high - hgt) * 0.35).addScaledVector(dir, 4).addScaledVector(_side.crossVectors(camUp, dir), camSteer * 1.8 + camApex * 0.42 + camSlide * 1.4));
  camera.fov = THREE.MathUtils.lerp(camera.fov, 60 + wider(car.speed) + (car.boost > 0 || car.nitroOn ? 6 + 3 * (profile.rush ?? 1) : 0) + (car.kick > 0 ? 4 : 0) + punch * 7 + camAir * 5, 1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix();
}

// ---------- effects ----------
const storm = new Storm(scene); storm.onThunder = (d) => audio?.thunder(d);
// what the tyres stand on, away from the race track and the streets: 0 asphalt or paving, 1 gravel, 2 grass
function groundAt(x, z, c) {
  const s = c.lastSample; if (s) { const dx = x - s.p.x, dz = z - s.p.z, dy = c.pos.y - s.p.y; if (dx * dx + dy * dy + dz * dz < (s.W || path?.W || 14) ** 2 * 0.5 + 40) return 0; } if (c.pos.y > Land.height(x, z, null, c.pos.y) + 2.5) return 0;
  const L = Land.at(x, z); if (L) { if (L.id === 'bay') return 0; const [a, b] = L.turn.out(x, z); if (L.paved(a, b)) return 0; const g = L.toGrid(a, b), n = L.nearCanyon(a, b, 30), e = L.nearStreet(...g), D = L.DIST, town = g[0] > D.i0 * 100 && g[0] < D.i1 * 100 && g[1] > D.j0 * 100 && g[1] < D.j1 * 100; if (n && n.d < 7.5 || e.kind && e.e < 2.6) return 0; if (L.desert(a, b) > 0.4 || n && n.d < 13) return 1; return lawn.spot(x, z)[1] > 0 ? 2 : town || e.kind && e.e < 9.5 ? 0 : 1; } // yards in town are paved
  return lawn.spot(x, z)[1] > 0 ? 2 : 0;
}
const rain = new Rain(scene, PHONE ? 520 : 900), fx = Object.assign(new Effects(scene), { ground: groundAt, puddle: CITYMATS.puddle }), streaks = new Streaks(scene), BOT_GLOW = ['#ff2fb0', '#7a5cff', '#38ff9a', '#ffb020', '#ff3b3b'], sunTint = ((fx.eye = camera.position), new THREE.Vector3(1, 1, 1)), police = (X.police = new Police(scene, fx.glow));
const chase = (X.chase = new Chase({ car, scene, traffic, net, glow: fx.glow, get path() { return path; }, get idx() { return race.idx; }, get bots() { return bots; }, flash, pop, buzz, cue: (...a) => cue(...a),
  place(i, speed) { placeAt(i, speed); race.idx = race.lastCp = i; car.lastSample = path.samples[i]; const b = chase.target; if (b && path.closed) race.lap = b.lap + (i > b.idx + path.samples.length / 2 ? -1 : 0); race.was = i; race.offT = race.flipT = race.stuckT = 0; },
  busted(name) { race.bustedBy = chase.by?.peer; finish('Busted'); if (name) flash('Busted', 2.2, `by ${name}`); }, over() { finish(chase.caught ? '' : 'They got away'); },
  arrested(b, mine) { if (!mine) { flash(`${b.name} was caught`, 1.3); return; } skills.add('Arrest', 500, 1); if (!race.mp) race.soft = 0.6; buzz(160); cue([523, 784, 1046], 0.2, 0.16, 0.07); flash('Caught', 1.5); $('msg').innerHTML = `<span class="td cop">Caught</span><small>${esc(b.name)}</small>`; $('hud').classList.add('down'); } }));
const blues = (k = 0) => ((performance.now() / 227 + k | 0) % 2 ? '#ff2233' : '#2456ff'); // the light of a police car on the road under it
// a tap in the hand on phones and gamepads: nothing on screen moves
let buzzT = 0, punch = 0, boostWas = 0, stageWas = 0;
function buzz(ms, k = 0.6) { if (profile.buzz === false || mode !== 'race') return; if (PHONE) navigator.vibrate?.(ms); const a = padPrev.on && navigator.getGamepads?.()[0]?.vibrationActuator; a?.playEffect?.('dual-rumble', { duration: Array.isArray(ms) ? ms[0] * 2 : Math.max(40, ms * 1.6), strongMagnitude: k, weakMagnitude: k * 0.7 }).catch(() => {}); }
function feel(dt) {
  buzzT -= dt; punch = Math.max(0, punch - dt * 1.7); const live = !race.done && race.count <= 0 && !(race.rew > 0), s = path.samples[race.idx], half = path.W / 2;
  if (live && car.boost > boostWas + 0.2) { punch = Math.max(punch, Math.min(1, car.boost / 1.4)); buzz(55, 0.9); audio?.whoosh(0.9, true); } boostWas = car.boost; // boost pad or a perfect start
  if (car.burst) { const n = car.burst; car.burst = 0; if (live) { punch = Math.max(punch, 0.3 + n * 0.25); buzz(20 + n * 25, 0.4 + n * 0.2); audio?.whoosh(0.4 + n * 0.2, true); const M = $('dmeter'); M.className = 'fire s' + n; clearTimeout(M._t); M._t = setTimeout(() => (M.className = ''), 420); replay.mark?.('Drift boost', 0.5); } }
  const st = car.dd ? Math.floor(car.charge) : 0; if (live && st > stageWas) { buzz(14 + st * 6, 0.35); cue([440 + st * 180, 660 + st * 220], 0.07, 0.07, 0.03); } stageWas = st;
  if (live && car.hit) { if (car.hit.v > 5) { buzz(Math.min(120, 30 + car.hit.v * 5), 1); buzzT = 0.2; } else if (car.hit.scrape > 5 && buzzT <= 0) { buzz(16, 0.4); buzzT = 0.11; } }
  if (live && car.justLanded > 0.3) buzz(25 + 50 * Math.min(1, car.justLanded), 0.8);
  if (live && buzzT <= 0 && car.contacts > 1 && car.speed > 12 && !s.pipe) { const lat = Math.abs(_v.subVectors(car.pos, s.p).dot(s.R)); if (lat > half - 1.5 && lat < half + 0.4) { buzz(11, 0.3); buzzT = 0.085; } } // ribs of the kerb
  if (rings.update(dt, live ? car : null, camera.position)) { skills.add('Ring', 90, 0.5); punch = Math.max(punch, 0.6); buzz(30, 0.7); cue([880, 1175, 1568], 0.12, 0.11, 0.05); audio?.whoosh(0.6, true); }
  streaks.set(car.vel, Math.min(0.3, Math.max(0, car.speed - 52) / 150 + rush(car.speed) * 0.1 * Math.min(1, Math.max(0, car.speed - 22) / 12) + (car.speed > 30 && (car.boost > 0 || car.nitroOn) ? 0.08 : 0) + punch * 0.08) * (0.4 + 0.6 * env.p.night));
  const A = $('dang'); if (live && car.dd && car.driftT > Math.max(0.25, tipTill) && !car.spun) { const a = -car.driftA * 57.3, [arc, hold, pin, num] = A._e ||= ['.a', '.h', '.p', 'b'].map((q) => A.querySelector(q)); A.className = 'on' + (car.hb > 0.6 ? ' hot' : ''); set(num, Math.round(Math.abs(a)) + '°'); pin.setAttribute('transform', `rotate(${(-Math.max(-80, Math.min(80, a))).toFixed(1)} 60 62)`); arc.style.strokeDashoffset = (100 - Math.min(1, Math.abs(a) / 80) * 100).toFixed(0); arc.setAttribute('transform', a > 0 ? 'translate(120 0) scale(-1 1)' : ''); hold.style.strokeDashoffset = (100 - Math.min(1, car.hb) * 100).toFixed(0); if (car.hb > 0.72 && buzzT <= 0) { buzz(18, 0.6); buzzT = 0.12; } } else if (A.className) A.className = '';
  const M = $('dmeter'), on = live && car.dd && car.driftT > 0.25; if (on) { camera.updateMatrixWorld(); _v.copy(car.pos).addScaledVector(car.up(_up), 1.15).project(camera); M.style.transform = `translate(${((_v.x * 0.5 + 0.5) * innerWidth - $('hud').offsetLeft).toFixed(1)}px,${((0.5 - _v.y * 0.5) * innerHeight - 24 - $('hud').offsetTop).toFixed(1)}px)`; A.style.transform = M.style.transform; if (!M.className.startsWith('fire')) M.className = 'on s' + st; [...M.children].forEach((e, i) => e.style.setProperty('--f', Math.max(0, Math.min(1, car.charge - i)).toFixed(2))); } else if (M.className.startsWith('on')) M.className = '';
}
function tags() { // rivals' names, fading out with distance
  const live = mode === 'race' && race && !race.done && race.count <= 0 && !(race.rew > 0) && !document.body.classList.contains('cine') && profile.tags !== false;
  const px = 2 * Math.tan(camera.fov * Math.PI / 360) / innerHeight; // the same size on every screen, upright or on its side
  for (const b of bots) if (b.tag) { const h = (b.live ? 34 : 29) * px; b.tag.scale.set(h * 4, h, 1); }
  for (const b of bots) if (b.tag && !b.live) { const d = b.car.pos.distanceTo(car.pos), far = chase.on ? 420 : 110, a = live && !b.gone && !b.parked ? Math.min(1, Math.max(0, (d - 4) / 5)) * Math.min(1, Math.max(0, (far - d) / 40)) : 0; b.tag.visible = a > 0.02; if (a > 0.02) { b.tag.material.opacity = a * 0.92; b.tag.position.copy(b.car.pos); b.tag.position.y += 1.75; } }
}
// A rival right behind sits under the chase camera. It stays in the picture, as it can push you: for a high one the camera goes up a little, and only a car
// that the camera is really inside of is not drawn
const ROOF = new Map(); function roofOf(m, id) { // metres above the middle of the car, looked up once per kind
  let y = ROOF.get(id); if (y != null) return y; y = 0.6; const b = new THREE.Box3(), q = new THREE.Matrix4().copy(m.matrixWorld).invert(), k = new THREE.Matrix4(); m.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes.position) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(k.multiplyMatrices(q, o.matrixWorld)); if (b.max.y > y && b.max.y < 3) y = b.max.y; }); ROOF.set(id, y); return y;
}
let camLift = 0, liftTo = 0;
function clearView(m, id) {
  _v.copy(camera.position); m.updateMatrixWorld(); m.worldToLocal(_v); const over = Math.abs(_v.x) < 1.35 && Math.abs(_v.z) < 3.3 && _v.y > -1 && _v.y < 3, top = over ? roofOf(m, id) : 0; if (over) liftTo = Math.max(liftTo, Math.min(1.2, top + 0.45 - _v.y + camLift));
  const near = over && _v.y < top + 0.1 && Math.abs(_v.z) < 2.7 && Math.abs(_v.x) < 1.15; if (near && m.visible) { m.visible = false; m.userData.hid = true; } else if (!near && m.userData.hid) { m.visible = true; m.userData.hid = false; }
}
// How coarse the dots of this screen are next to a large monitor: a car on a phone may change to its lighter form earlier, by the same share of a dot.
const grain = () => Math.max(1, Math.min(1.8, 850 / (renderer.domElement.height / 2 / Math.tan(camera.fov * Math.PI / 360))));
function effects(dt) {
  feel(dt);
  carMesh.userData.glowC = career.on ? (custom().neonOn ? custom().neon : null) : custom().neonOn === false && profile.custom[carSpec.id]?.neonOn === false ? null : custom().neon; bots.forEach((b, i) => (b.mesh.userData.glowC = b.cop ? blues(i + 1) : b.custom.wrap ? b.custom.neon : BOT_GLOW[i % 5])); if (duty) carMesh.userData.glowC = blues(); chase.blink(camera.position, carMesh.userData.kit);
  carLevel(carMesh, Math.min(17, carMesh.position.distanceTo(camera.position) * grain())); fx.car(car, carMesh, lastInp, dt, 'p', true); liftTo = 0; for (const b of [...bots.filter((b) => !b.gone), ...police.units]) carLevel(b.mesh, b.mesh.position.distanceTo(camera.position) * grain()), clearView(b.mesh, b.spec?.id || b.name), fx.car(b.car, b.mesh, b.inp, dt, b.name, b.car.pos.distanceToSquared(car.pos) < 14000);
  const p = env.p; sunTint.set(...p.haze).multiplyScalar(0.9).addScalar(p.night > 0.9 ? 0.03 : 0.25); fx.update(dt, renderer.domElement.height, sunTint); life.draw(dt, camera.position, p.night, renderer.domElement.height, sunTint);
  if (car.hit) { if (car.hit.v > 4) shake = Math.max(shake, Math.min(1, car.hit.v * 0.06)); } if (car.justLanded) shake = Math.max(shake, car.justLanded * 0.7);
  car.hit = null; car.justLanded = 0; for (const b of [...bots, ...police.units]) { b.car.hit = null; b.car.justLanded = 0; } drawCars(p.night);
  headlights();
}
function headlights() {
  const p = env.p, H = U.head.value; H[3] = p.night > 0.2 ? Math.min(1, p.night * 1.1) : 0; if (H[3]) { car.fw(_fw); car.up(_up); _d.copy(car.pos).addScaledVector(_fw, carSpec.look.l / 2 + 0.1).addScaledVector(_up, 0.12); H[0] = _d.x; H[1] = _d.y; H[2] = _d.z; _d.copy(_fw).addScaledVector(_up, -0.045).normalize(); U.headDir.value.set([_d.x, _d.y, _d.z]); }
}

// ---------- skills ----------
function pop(text, sub) { const e = $('pops'), d = document.createElement('div'); d.innerHTML = `<b>${esc(text)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`; e.prepend(d); while (e.children.length > 3) e.lastChild.remove(); setTimeout(() => d.remove(), 2100); }
let spinsWas = null, fullWas = null, gapT = 0, gap = 9; const _tail = new THREE.Vector3(), _out = new THREE.Vector3(), _pt = new THREE.Vector3();
function tailGap() { // in a slide: how many metres lie between the tail and a wall, a rail or a house. 9: nothing near
  if (!car.dd || car.contacts < 3 || Math.abs(car.driftA) < 0.16) return (gap = 9); if (++gapT % 3) return gap; car.fw(_out); _tail.copy(car.pos).addScaledVector(_out, -carSpec.look.l / 2 + 0.2).addScaledVector(car.up(_pt), 0.35); _out.cross(_pt).multiplyScalar(car.dd); // the side the tail hangs out to
  gap = 9; for (const o of [0.4, 0.9, 1.5]) { world.contacts(_pt.copy(_tail).addScaledVector(_out, carSpec.look.w / 2 + o), (n) => { if (Math.abs(n.y) < 0.5) gap = Math.min(gap, o); }); if (gap < 9) break; } return gap;
}
function styleStep(dt) {
  if (race.done || race.count > 0 || race.rew > 0 || race.intro > 0) return; skills.step(dt * race.rate, { rivals: slipstream(), near: roam.on && !traffic.on ? roam.streets.near : traffic.near, piece: path.track.pieces[car.lastSample?.piece]?.type, wall: tailGap() });
  clips.step(dt * race.rate, car, race.lap, (k) => { race.s.clips = (race.s.clips || 0) + 1; skills.extra('Clipping point', Math.round(80 + 170 * k)); cue([990, 1480], 0.08, 0.1, 0.04); buzz(22, 0.5); });
  if (car.spins !== spinsWas) { if (spinsWas != null && car.spun) { race.hits += race.roam ? 0 : 1; flash('Spun out', 1.2, (profile.spinTips = (profile.spinTips || 0) + 1) < 5 ? 'Let go of the handbrake a little sooner' : ''); saveProfile(); buzz(130, 1); cue([240, 180], 0.3, 0.12, 0.12); } spinsWas = car.spins; }
  const full = Math.floor(car.bonus + 0.001); if (full > (fullWas ?? full)) { pop('Boost bar full'); cue([660, 880, 1320], 0.12, 0.12, 0.05); buzz(35, 0.5); $('tNitro').classList.add('won'); setTimeout(() => $('tNitro').classList.remove('won'), 700); } fullWas = full;
}

// ---------- ghost ----------
function ghostUpdate() {
  const g = race?.ghost; if (!g || race.count > 0 || race.done || mode !== 'race') { ghostMesh.visible = false; return; }
  const f = race.t / 0.05, i = Math.floor(f) * 7; if (i + 13 >= g.length) { ghostMesh.visible = false; return; }
  const a = f - Math.floor(f); ghostMesh.visible = true;
  ghostMesh.position.set(g[i] + (g[i + 7] - g[i]) * a, g[i + 1] + (g[i + 8] - g[i + 1]) * a, g[i + 2] + (g[i + 9] - g[i + 2]) * a);
  ghostMesh.quaternion.set(g[i + 3], g[i + 4], g[i + 5], g[i + 6]).normalize();
  if (ghostMesh.userData.bike && i > 13 && i + 20 < g.length) { const ax = g[i + 14] - 2 * g[i] + g[i - 14], ay = g[i + 15] - 2 * g[i + 1] + g[i - 13], az = g[i + 16] - 2 * g[i + 2] + g[i - 12]; _d.set(ax, ay, az).multiplyScalar(100); _d.y += 9.81; _side.set(1, 0, 0).applyQuaternion(ghostMesh.quaternion); _up.set(0, 1, 0).applyQuaternion(ghostMesh.quaternion); const l = Math.max(-1, Math.min(1, Math.atan2(_d.dot(_side), Math.max(5, _d.dot(_up))))); rideGhost(ghostMesh, (ghostMesh.userData.lean || 0) + (l - (ghostMesh.userData.lean || 0)) * 0.12); }
}

// ---------- garage camera ----------
// slow moves past the car, one after another; a drag on the picture turns the view by hand
const MOVES = [[0.75, 0.35, 1.5, 1.2, 1, 1], [0.12, 0.42, 0.5, 0.75, 0.86, 0.8], [1.35, 1.9, 0.8, 0.9, 0.95, 0.95], [2.5, 3.5, 1.35, 1.05, 0.98, 0.95], [-1.1, -0.55, 1.9, 1.5, 1.02, 0.95]], gcam = { a: 0.75, h: 1.5, d: 1, i: 0, t: 0, hold: 0, da: 0 };
function showCam(dt) {
  const G = gcam; if (shop.on && shop.view) { if (!G.drag && G.hold <= 0.01) { const V = shop.view, k = 1 - Math.exp(-dt * 4), d = Math.atan2(Math.sin(V[0] - G.a), Math.cos(V[0] - G.a)); G.a += d * k; G.h += (V[1] - G.h) * k; G.d += (V[2] - G.d) * k; } else { G.a += G.da; G.da *= Math.exp(-dt * (G.drag ? 30 : 4)); G.h = Math.max(0.35, Math.min(3.4, G.h)); if (!G.drag) G.hold -= dt; } return G; } G.hold = Math.max(0, G.hold - dt); if (G.drag || G.hold > 0) { G.a += G.da; G.da *= Math.exp(-dt * (G.drag ? 30 : 4)); G.h = Math.max(0.35, Math.min(3.4, G.h)); return G; }
  G.t += dt; if (G.t > 9) { G.t = 0; G.i = (G.i + 1) % MOVES.length; } const m = MOVES[G.i], k = G.t / 9, e = 1 - Math.exp(-dt * 1.6), near = (x) => x + Math.PI * 2 * Math.round((G.a - x) / (Math.PI * 2)); G.a += (near(m[0] + (m[1] - m[0]) * k) - G.a) * e; G.h += (m[2] + (m[3] - m[2]) * k - G.h) * e; G.d += (m[4] + (m[5] - m[4]) * k - G.d) * e; return G;
}
{ let at = null; canvas.addEventListener('pointerdown', (e) => { if (mode === 'garage') { at = [e.clientX, e.clientY]; gcam.drag = true; } }); addEventListener('pointermove', (e) => { if (!at || mode !== 'garage') return; gcam.da = -(e.clientX - at[0]) * 0.009; gcam.h += (e.clientY - at[1]) * 0.008; at = [e.clientX, e.clientY]; }); const up = () => { at = null; if (gcam.drag) { gcam.drag = false; gcam.hold = 5; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up); }

// ---------- main loop ----------
const editor = new Editor(app);
let last = performance.now(), menuT = 0, lastInp = { throttle: 0, brake: 0 };
// What is behind, for the mirrors seen from inside the car and out of the helmet: a small picture every third frame on phones, every second elsewhere, less often where the game already struggles.
// Left out: the car itself, rain, grass, people and everything made of glow and smoke
function mirrors() {
  if (!mirror.due((PHONE ? 3 : 2) + (lite || profile.quality !== 'high' ? 2 : 0))) return; const keep = [env.dome, traffic.glow, roam.streets?.glow];
  mirror.draw(scene, [carMesh, ghostMesh, cabin.g, lawn.mesh, ...bots.map((b) => b.tag), ...(folk.mesh || []).flat(), ...scene.children.filter((o) => (o.isMesh || o.isPoints || o.isLine) && !o.material.isMeshStandardMaterial && !keep.includes(o))]); for (const u of [cabin.u, helmet.pane.uniforms]) if (u) { u.uRear.value = mirror.texture; u.uSeen.value = 1; }
}
function stillLife() { if (showroom.ready) showroom.alone(() => { shadow.draw(renderer, walk.on ? walk.man : null, walk.man?.keyK || 0); showroom.reflect(renderer, camera, walk.on && walk.swim?.in ? walk.man : null); composer.render(0); }); else composer.render(0); }
function frame(now) {
  renderer.info.reset();
  requestAnimationFrame(frame);
  home.go(mode === 'garage' && showroom.ready && !leave.on && walk.on ? (walk.act instanceof Closet ? 2 : 1) : 0); if (!sized) resize();
  const rawMs = now - last, dt = Math.max(0, Math.min(0.05, rawMs / 1000)); last = now; picker.pad(mode === 'garage' && !held && $('garage').classList.contains('on'), now); if (rhythm.idle(rawMs)) return;
  padMenu.frame(dt); if (held) { mpFrame(dt); if (now - heldAt < 500) return; heldAt = now; stillLife(); return; } // paused at home: the picture is only kept alive
  if (mode === 'results' && camera.aspect < 0.8) { const h = $('results').querySelector('.side').getBoundingClientRect().top; camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.5 - h * 0.56, innerWidth, innerHeight); } else if (mode === 'results') { const r = $('results').querySelector('.side').getBoundingClientRect(); camera.setViewOffset(innerWidth, innerHeight, innerWidth / 2 - (r.right + innerWidth) / 2, 0, innerWidth, innerHeight); } else if (mode !== 'garage' && !(mode === 'menu' && ($('menu').classList.contains('on') || $('mp').classList.contains('on'))) && camera.view?.enabled) camera.clearViewOffset();
  inCab = false;
  if (mode === 'race') {
    const inp = stroll.on ? HOLD : app.auto ? app.auto() : readInput(dt); lastInp = inp;
    raceStep(dt, inp); styleStep(dt); const rolling = [...bots, ...police.units]; shown = race.rew > 0 || race.intro > 0 ? [] : [car, ...rolling.map((b) => b.car)]; const al = Math.min(1, acc / DT); shown.forEach((c) => c.showAt(al)); for (const b of rolling) if (!b.parked && !b.gone) syncCarMesh(b.mesh, b.car); syncCarMesh(carMesh, car);
    if (race.intro > 0) director.intro(INTRO - race.intro, path, race.idx, car); else if (race.done) director.orbit(dt, car, path.samples[race.idx], path.W); else if (stroll.on) onFoot(dt); else chaseCam(dt * race.rate);
    guide.update(path, race.plan, race.idx, car.speed, race.done || race.intro > 0 || race.roam && !race.live || path.samples[race.idx].pipe ? 0 : profile.line, env.p.night, camMode === 1 || camMode === 3 || camMode === 4 ? 2 : 9);
    if (race.roam) roam.line.frame(dt, roam.gps ? roam.gps[roam.at].d : 0, env.p.night);
    drawHud(dt); updateAudio(race.done ? lastInp : inp, dt); effects(dt * race.rate); ghostUpdate();
    { const B = carMesh.userData.bike, out = stroll.on || camMode !== 3 && !inCab || race.done || race.intro > 0; carMesh.visible = out || !!B; if (B) B.eyes = !out; }
    if (stroll.on) env.follow(stroll.pos || car.pos); else env.follow(car.pos, car.speed > 3 ? _d.copy(car.vel).normalize() : car.fw(_d));
    if (curMats) { const pz = 0.5 + 0.5 * Math.sin(now / 160); curMats.cpNext.emissiveIntensity = 1.6 + pz * 1.2; curMats.lbeam.uniforms.k.value = 0.1 + pz * 0.06; }
  } else if (mode === 'replay') { replayFrame(dt); replayBar();
  } else if (mode === 'results' && replay.on) { replayFrame(dt); // the best moments run behind the results
  } else if (mode === 'results') { // the car stays on show behind the results
    director.orbit(dt * 0.6, car, path.samples[race.idx], path.W); syncCarMesh(carMesh, car); carMesh.visible = true; env.follow(car.pos); drawCars(env.p.night);
  } else if (mode === 'photo') { director.photo(car); carMesh.visible = true; env.follow(car.pos); drawCars(env.p.night);
  } else if (mode === 'garage' && leave.on) {
    leave.frame(dt); carMesh.visible = true; syncCarMesh(carMesh, car); fx.dress(carMesh, carSpec); fx.car(car, carMesh, { throttle: leave.th, brake: leave.t < 1.7 ? 1 : 0 }, dt, 'p', false); fx.update(dt, renderer.domElement.height, sunTint); env.follow(garagePos); showroom.update(dt, camera);
  } else if (mode === 'garage' && !showroom.ready) { // until the house has arrived the car waits outside in the city
    menuT += dt; if (hero && car.pos.distanceToSquared(hero.p) > 9) hero = null; if (path) heroCam(dt); else menuTrack();
  } else if (mode === 'garage') {
    menuT += dt; carMesh.visible = true;
    { const u = fx.dress(carMesh, carSpec).under, c = custom(); u.visible = c.neonOn !== false && !!c.neon; if (u.visible) { u.position.y = garagePos.y + 0.012 - carMesh.position.y; u.material.color.set(c.neon).multiplyScalar(0.34); } } // the underglow shows on the polished floor
    if (walk.on) walk.frame(dt); else {
    const A = showCam(dt); camera.up.set(0, 1, 0);
    // frame the car in the part of the screen the garage panel does not cover
    const W = innerWidth, H = innerHeight, r = $(shop.on ? 'shop' : 'garage').querySelector('.side').getBoundingClientRect();
    const tall = H > W, B = garagePos.y, dx = tall ? 0 : W / 2 - (r.right + W) / 2, dy = tall ? H / 2 - r.top / 2 : 0;
    const dist = (tall ? 8.6 + 5 * Math.max(0, 1 - r.top / H * 2) : 6.9) * (A.d + (tall ? 0.42 : 0.1) * Math.abs(Math.sin(A.a))) * (carSpec.bike ? carSpec.bike.size ? 0.46 : 0.62 : 1) * (tall && shop.on ? 0.74 : 1);
    camera.position.set(garagePos.x + Math.sin(A.a) * dist, B + A.h * (carSpec.bike ? 0.8 : 1), garagePos.z + Math.cos(A.a) * dist); camera.lookAt(garagePos.x, B + (carSpec.bike?.size ? 0.36 : 0.55), garagePos.z);
    camera.fov = tall ? (shop.on ? 60 : 46) : 40; camera.setViewOffset(W, H, dx, dy, W, H); camera.updateProjectionMatrix(); } env.follow(garagePos);
    if (app.view) { const v = app.view; camera.clearViewOffset(); camera.position.set(v[0], v[1], v[2]).add(garagePos); camera.lookAt(_d.set(v[3], v[4], v[5]).add(garagePos)); camera.fov = v[6] || 60; camera.updateProjectionMatrix(); } showroom.update(dt, camera);
  } else if (mode === 'editor') {
    editor.update(dt); carMesh.visible = false; env.follow(editor.focus());
  } else if (mode === 'menu') {
    menuT += dt; carMesh.visible = false;
    if (path && ($('menu').classList.contains('on') || $('mp').classList.contains('on'))) heroCam(dt);
    else if (path) {
      const S = path.samples, i = Math.floor((menuT * 30) % S.length), s = S[i];
      const c = s.p, a = menuT * 0.08;
      camera.up.set(0, 1, 0); camera.fov = 60; camera.updateProjectionMatrix();
      camera.position.lerp(_d.set(c.x + Math.sin(a) * 140, Math.max(40, c.y + 60), c.z + Math.cos(a) * 140), 0.02);
      camera.lookAt(c); env.follow(c);
    }
  }
  const cabNow = inCab && !carSpec.bike; if (cabin.on && !cabNow) cabin.hide(); if (helmet.on && !(inCab && carSpec.bike)) helmet.hide(); if (inCab !== cabWas) { cabWas = inCab; $('hud').classList.toggle('cab', inCab); }
  tags(); if (mode !== 'race') { streaks.set(car.vel, 0); if ($('dmeter').className) $('dmeter').className = ''; }
  mpFrame(dt); if (mode !== 'race') updateAudio(mode === 'replay' ? lastInp : { throttle: leave.on ? leave.th : 0 }, dt);
  if (cabin.on) mirror.aim(mirAt.set(0, 0.06, 0.3).applyQuaternion(cabin.g.quaternion).add(cabin.g.position), cabin.g.quaternion); else if (helmet.on && helmet.panes) mirror.aim(mirAt.set(0, 0.85, 0.3).applyQuaternion(carMesh.quaternion).add(carMesh.position), carMesh.quaternion); else mirror.off();
  const away = leave.on && leave.trip; /* the city is being made ready out of sight */ if (!away) city.wide = mode === 'race' && probes.list.some((q) => !q.rt); if (mode !== 'garage') city.glance(camera); estates.frame(dt, race?.roam && mode !== 'garage' ? car.pos : null, env.p.night); if (!away) { city.sight.light(env.sun, env.near.target.position, env.span); city.update(dt, camera.position, camera); outland.update(camera.position, camera); lawn.frame(camera.position, camera.getWorldDirection(_look), !!world.land && mode !== 'garage'); } streetLife(dt); env.time(now / 1000); probes.update(); for (const c of shown) c.showDone(); shown = [];
  const gar = mode === 'garage' && (showroom.ready || leave.on); U.fogP.value[2] = leave.on && leave.t > 0.4 ? 0.9 : gar ? 0 : env.p.night; U.fx.value[0] = gar ? 0 : env.p.wet; U.fx.value[1] = gar ? 0 : env.p.rain; // the hall is indoors
  wetPass.enabled = profile.quality === 'high' && !lite && !gar; show3d.update(dt, camera.position, gar ? null : camera.getWorldDirection(_v), renderer.domElement.height, city.wide || gar ? null : city.sight); bloom.strength = gar ? 0.26 : env.p.bloom * 1.15; rain.update(dt, camera.position, mode === 'race' ? car.vel : _d.set(0, 0, 0), !gar && camera.position.y > 0);
  const fu = finalPass.uniforms; fu.lift.value.fromArray(gar ? [0, 0, 0] : env.p.lift); fu.gain.value.fromArray(gar ? [1, 1, 1] : env.p.gain); fu.wetLens.value = env.p.rain && mode === 'race' ? 0.85 : 0; fu.sat.value = gar ? 1.14 : env.p.sat || 1.14; fu.con.value = gar ? 0.22 : env.p.con ?? 0.26; fu.px.value.set(0.75 / (innerWidth * renderer.getPixelRatio()), 0.75 / (innerHeight * renderer.getPixelRatio()));
  { camera.updateMatrixWorld(); _v.copy(env.sun).transformDirection(camera.matrixWorldInverse.copy(camera.matrixWorld).invert()); const f = -_v.z; const S = fu.sunP.value; if (gar || !env.p.shafts || f < 0.1 || profile.quality !== 'high') S.z = 0; else { const pm = camera.projectionMatrix.elements; S.set(0.5 + 0.5 * pm[0] * _v.x / f, 0.5 + 0.5 * pm[5] * _v.y / f, env.p.shafts * Math.min(1, (f - 0.1) * 3)); } }
  fu.time.value = (now / 1000) % 100; const fl = storm.update(dt, !gar && !!env.p.storm && mode !== 'paused', camera.position, camera.getWorldDirection(_v)); { const g = env.dome.material.uniforms.glow.value; if (env.p.glow) g.fromArray(env.p.glow).addScalar(fl * 0.55); }
  fu.exposure.value = gar ? 0.78 : env.exposure * (1 + fl * 0.35); env.near.intensity = gar ? 0 : env.p.sunI + fl * 3.2; if (gar || mode === 'editor' || (mode === 'menu' && !carMesh.visible)) U.head.value[3] = 0;
  fu.blur.value += ((mode === 'race' ? Math.min(1, Math.max(0, car.speed - 22) / 70) * (moving() ? 0.022 : 0.075) + (car.boost > 0 || car.nitroOn ? 0.045 : 0) + punch * 0.06 : 0) - fu.blur.value) * Math.min(1, dt * (punch > 0.5 ? 12 : 5));
  if (!app.skip) { if (gar) { showroom.low = profile.quality !== 'high' || lite; showroom.alone(() => { shadow.draw(renderer, walk.on ? walk.man : null, walk.man?.keyK || 0); showroom.reflect(renderer, camera, walk.on && walk.swim?.in ? walk.man : null); composer.render(dt); }); } else { if (stroll.on) shadow.draw(renderer, stroll.man, stroll.man?.keyK || 0); still.step(camera, dt, moving() && (mode === 'race' || mode === 'replay') && !(race?.rew > 0), [[carMesh, carSpec.look], ...[...bots, ...police.units].filter((b) => b.mesh && !b.gone).sort((a, b) => a.mesh.position.distanceToSquared(camera.position) - b.mesh.position.distanceToSquared(camera.position)).map((b) => [b.mesh, b.car?.spec?.look || carSpec.look])], rush(car.speed) / 220); composer.render(dt); mirrors(); } } autoResolution(rawMs); home.frame(rawMs); leave.after();
}
applyQuality();
if (!profile.look2) { profile.look2 = 1; profile.time = 'night'; saveProfile(); } // the wet night city shows the new lighting best
env.set(profile.time && SKIES[profile.time] ? profile.time : 'day');
loadTrack(PRESETS[2]);
camera.position.set(0, 120, -500);
{ // everything the first picture needs is prepared while the bar moves: the sky, the car and all programs of the graphics chip, side by side
  const rest = (ms) => new Promise((r) => setTimeout(r, ms)), paint = () => new Promise((r) => { const t = setTimeout(r, 400); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); });
  // the game opens on the garage, so the house is fetched right away; an invite goes to the lobby and lets it come later
  const home1 = !globalThis.__toMp && !/^#race-/.test(location.hash); if (home1) openHouse();
  loaded(0.6, 'Lighting the streets'); await Promise.all([Promise.race([new Promise((r) => (env.lit ? r() : (env.onLit = r))), rest(4000)]), ready && Promise.race([ready, rest(9000)])]); if (modelReady(carSpec) && carMesh.userData.lite) rebuildCar();
  go('menu'); mpHash(); if (globalThis.__toMp) go('mp'); resize(); await place.back(); loaded(0.75, 'Warming up'); await paint();
  const done = ahead({ traverse: (f) => scene.traverseVisible(f), traverseVisible() { } }); loaded(0.9); await Promise.race([done, rest(8000)]);
  loaded(1); await paint(); { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.castShadow = true; m.frustumCulled = false; m.position.y = -60; scene.add(m); frame(performance.now()); scene.remove(m); m.geometry.dispose(); m.material.dispose(); } /* with it the program for the shadows of things with two sides, the cars and houses */ // the first picture, the city, is drawn behind the curtain
  const atMenu = () => home1 && !net.code && mode === 'menu' && $('menu').classList.contains('on');
  if (atMenu()) { loaded(1, 'Opening your garage'); if (!showroom.ready) await Promise.race([showroom.prepare().catch(() => {}), rest(12000)]); if (atMenu()) { go('garage'); const l = place.left; $('gGoOn').style.display = l ? '' : 'none'; if (l) $('gGoOn').querySelector('small').textContent = l.name; await paint(); await paint(); } } // a house that is slow or missing: the car waits in the city, with the same menu
  up = true;
  requestAnimationFrame(() => { $('loading').remove(); rhythm.start(); });
}
// Everything else comes one after the other, once the garage is there: first the full model of the chosen car, then the other cars.
setTimeout(() => { ensureModel(carSpec); Promise.resolve(loadCarModel(carSpec)).catch(() => {}).then(() => ahead(scene)).then(() => { if (!showroom.ready && !showroom.job) openHouse(); return CARS.reduce((p, c) => p.then(() => loadLite(c)).catch(() => {}), new Promise((r) => setTimeout(r, 1200))); }).then(() => { void sketchCity(); return readyRivals(); }); }, 300);
director.bindPhoto(canvas, () => mode === 'photo');
// the light cars of the rivals, dressed once in the quiet of the menu, so a race starts without a pause
async function readyRivals() { for (const c of CARS) { if (!liteReady(c) || modelReady(c)) continue; await calm(); await Bot.prepare(buildCarMesh(c, { ...DEFAULT_CUSTOM })).catch(() => {}); await new Promise((r) => setTimeout(r, 120)); } }
window.__app = app; app.world = world; app.rivals = () => bots; app.fx = fx; app.fuel = fuel; app.fuelAll = () => fuel.all(true).slice(city.fuel.length); app.car = car; app.lvl = () => [carMesh, ...bots.map((b) => b.mesh)].map((m) => (m.userData.lite ? 'lite' : m.userData.level + ':' + m.position.distanceTo(camera.position).toFixed(1) + 'x' + grain().toFixed(2))); app.env = env; app.setTime = (t) => { profile.time = t; saveProfile(); env.set(t); probes.reset(); };
// test hooks (used by the screenshot script)
Object.defineProperty(app, 'carMesh', { get: () => carMesh }); app.casts = casts; app.presets = PRESETS; app.composer = composer; app.gcam = gcam; app.showroom = showroom; app.walk = walk; app.leave = leave; app.goWalk = goWalk; app.lift = lift; app.floor = floor; app.bring = bring; app.leaveHome = leaveHome; Object.assign(app, { chase, setDuty, net, mpStart, mpJoin, mpCfg, storm, career, allEvents, traffic, police, skills, rewind, guide, events, X, pickEvent, startRewind, autopilot, getRace: () => race, getBots: () => bots, keys, audio: () => audio, getMode: () => mode });
renderer.info.autoReset = false; app.stats = () => { const i = renderer.info; i.reset(); if (mode === 'garage') { stillLife(); return [i.render.calls, i.render.triangles]; } composer.render(0); return [i.render.calls, i.render.triangles]; };
app.folk = folk; app.cam = camera;
app.pickCar = (id) => pickCar(CARS.find((c) => c.id === id)); app.debug = (j) => {
  if (j.keys) j.keys.forEach((k) => (keys[k] = true)); if (j.up) j.up.forEach((k) => (keys[k] = false)); if (j.keep) return;
  race.count = 0; race.intro = 0; cine(false); $('intro').classList.remove('on'); race.msgT = 0; $('msg').innerHTML = ''; if (j.cam != null) camMode = j.cam;
  if (j.idx != null) { placeAt(j.idx, j.speed || 0, j.lat || 0); car.lastSample = path.samples[j.idx]; race.idx = j.idx; }
  if (j.gas) keys.KeyW = true; if (j.hideHud) $('hud').style.display = 'none';
};
app.freeCam = (f) => { camera.position.set(...f.p); camera.up.set(0, 1, 0); camera.lookAt(...f.l); camera.fov = f.fov || 60; camera.updateProjectionMatrix(); env.follow(new THREE.Vector3(...(f.s || f.l))); city.update(0, camera.position); outland.update(camera.position, null, 1e9); lawn.frame(camera.position, camera.getWorldDirection(_look), !!world.land); streetLife(0); composer.render(0.01); };
