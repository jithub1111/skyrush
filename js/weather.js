// Wet-weather look: screen-space reflections on wet ground, falling rain and halos round lights.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { U, SOUND } from './env.js';

// Reflects what is on screen in every surface that wrote "wetness" to the alpha channel. Rays that leave the screen
// find nothing and keep the reflection of the sky that the material already has.
export class WetPass extends Pass {
  constructor(camera) {
    super(); this.camera = camera;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { STEPS: 22 },
      uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, P: { value: new THREE.Matrix4() }, PI: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, time: { value: 0 }, rain: { value: 0 }, CW: { value: new THREE.Matrix4() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform mat4 P, PI; uniform vec2 px; uniform float time, rain; uniform mat4 CW; varying vec2 vUv;
        vec3 vp(vec2 uv) { uv = (floor(uv / px + 0.001) + 0.5) * px; vec4 p = PI * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
        float vz(vec2 uv) { float d = texture2D(tDepth, uv).r * 2.0 - 1.0; return P[3][2] / (d + P[2][2]); } // distance in front of the camera
        float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        vec2 drops(vec2 w, float T) { vec2 o = vec2(0.0); for (int k = 0; k < 2; k++) { vec2 q = w * (k == 0 ? 2.2 : 3.1) + float(k) * 5.3, i = floor(q), f = fract(q) - 0.5; vec3 h = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(113.5, 271.9)))) * 43758.5); f -= (h.xy - 0.5) * 0.5; float t = fract(T * 1.25 + h.z), l = length(f), r = l - t * 0.42; o += f / max(l, 0.01) * sin(r * 62.0) * smoothstep(0.09, 0.0, abs(r)) * (1.0 - t); } return o; } // rings where raindrops land
        void main() {
          float wet = clamp((1.0 - texture2D(tDiffuse, vUv).a) / 0.95, 0.0, 1.0); gl_FragColor = vec4(0.0); if (wet < 0.03) return;
          vec3 p = vp(vUv); float D = -p.z; if (D > 420.0) return;
          vec3 a = vp(vUv + vec2(px.x, 0.0)) - p, b = p - vp(vUv - vec2(px.x, 0.0)), c = vp(vUv + vec2(0.0, px.y)) - p, d = p - vp(vUv - vec2(0.0, px.y));
          vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)), v = normalize(p);
          float j = ign(gl_FragCoord.xy + fract(time) * 47.0), j2 = ign(gl_FragCoord.yx + 13.7 + fract(time) * 31.0), rough = mix(0.055, 0.004, smoothstep(0.55, 1.0, wet));
          vec3 up = n; n = normalize(n + v * (j2 - 0.5) * rough * 2.0); // rough water film: smears lights towards the viewer
          if (rain > 0.0 && D < 45.0) { vec2 dr = drops((CW * vec4(p, 1.0)).xz, time) * 0.085 * rain * smoothstep(45.0, 12.0, D) * wet; n = normalize(n + (vec4(dr.x, 0.0, dr.y, 0.0) * CW).xyz); }
          float cs = max(dot(-v, up), 0.0), F = 0.10 + 0.90 * pow(1.0 - cs, 3.2); vec3 r = reflect(v, n); if (r.z > 0.35) return;
          float t = 0.0, st = 0.30 * (1.0 + D * 0.03), last = 0.0; vec2 h = vec2(-1.0); float ok = 0.0;
          for (int i = 0; i < STEPS; i++) { last = t; t += st * (i == 0 ? 0.4 + j : 1.0); st *= 1.33; vec3 q = p + r * t; if (q.z > -0.3) break; vec4 s = P * vec4(q, 1.0); vec2 u = s.xy / s.w * 0.5 + 0.5; if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) break;
            float dz = -q.z - vz(u); if (dz > 0.02 * D * 0.1 && dz < (t - last) * 1.6 + 0.4) { float lo = last, hi = t; for (int k = 0; k < 5; k++) { float md = 0.5 * (lo + hi); vec3 w = p + r * md; vec4 e = P * vec4(w, 1.0); vec2 g = e.xy / e.w * 0.5 + 0.5; if (-w.z > vz(g)) hi = md; else lo = md; h = g; } t = hi; ok = 1.0; break; } }
          if (ok < 0.5) return;
          vec2 e = smoothstep(vec2(0.0), vec2(0.10, 0.06), h) * smoothstep(vec2(0.0), vec2(0.10, 0.14), 1.0 - h); float sp = rough * min(t, 40.0) / max(D + t, 1.0) * 1.6; vec3 rc = vec3(0.0); float ws = 0.0;
          for (int i = -2; i <= 2; i++) { float o = float(i) + j - 0.5; vec4 s = texture2D(tDiffuse, h + vec2(0.0, o * sp * 0.5)); float w = 1.0 - abs(float(i)) * 0.28; rc += min(s.rgb, vec3(7.0)) * w; ws += w; }
          rc /= ws; float k = F * e.x * e.y * mix(0.55, 1.0, wet) * smoothstep(420.0, 220.0, D);
          gl_FragColor = vec4(rc * k, k); }` });
    // traced at half size, then softened and laid over the full-size picture
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    // ambient occlusion: darkens creases and contact points (kerbs, doorways, under cars)
    this.aoRt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    // in the same go, in green: how much sunlight hangs in the air on the way to each dot. The way is walked in RAYS steps, and each step asks the shadow map whether a house or a tree stands before the sun
    this.sun = null; this.ao = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { N: 9, RAYS: 10 }, uniforms: { tSun: { value: null }, toSun: { value: new THREE.Matrix4() }, sunV: { value: new THREE.Vector3() }, upV: { value: new THREE.Vector4() }, air: { value: 0 }, tDepth: { value: null }, P: this.m.uniforms.P, PI: this.m.uniforms.PI, px: this.m.uniforms.px }, vertexShader: this.m.vertexShader,
      fragmentShader: `#include <packing>
        uniform sampler2D tDepth, tSun; uniform mat4 P, PI, toSun; uniform vec3 sunV; uniform vec4 upV; uniform float air; uniform vec2 px; varying vec2 vUv;
        vec3 vp(vec2 uv) { uv = (floor(uv / px + 0.001) + 0.5) * px; vec4 p = PI * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
        void main(){ vec3 p = vp(vUv); float D = -p.z; gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); vec2 ip = mod(floor(gl_FragCoord.xy), 4.0); float j = fract(dot(ip, vec2(0.25, 0.0625)) * 1.0 + ip.x * ip.y * 0.19);
          if (air > 0.0) { float l = length(p), m = min(l, 105.0), s = 0.0; vec3 v = p / l; float c = max(dot(v, sunV), 0.0), ph = 0.10 + 0.9 * pow(c, 5.0); if (c > 0.05) { vec3 a = (toSun * vec4(0.0, 0.0, 0.0, 1.0)).xyz, b = mat3(toSun) * v; // a shaft is brightest when you look towards the sun
            for (int i = 0; i < RAYS; i++) { float t = m * (float(i) + j) / float(RAYS); vec3 q = a + b * t; vec2 e = abs(q.xy - 0.5); float in1 = smoothstep(0.5, 0.42, max(e.x, e.y)); if (in1 <= 0.0) continue; float y = dot(upV.xyz, v) * t + upV.w; s += in1 * step(q.z - 0.0006, unpackRGBAToDepth(texture2D(tSun, q.xy))) * exp(-max(y, 0.0) / 75.0); }
            s /= float(RAYS); gl_FragColor.g = sqrt(clamp(s * (1.0 - 0.8 * s) * m / 105.0 * ph, 0.0, 1.0)); } } // out in the open, where nothing breaks the light, the air stays clear
          if (D > 160.0 || D < 0.5) return;
          vec3 a = vp(vUv + vec2(px.x, 0.0)) - p, b = p - vp(vUv - vec2(px.x, 0.0)), c = vp(vUv + vec2(0.0, px.y)) - p, d = p - vp(vUv - vec2(0.0, px.y)); vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
          float R = min(0.45 + 0.06 * D, 3.2); vec2 sc = vec2(P[0][0], P[1][1]) * 0.5 * R / D; float o = 0.0;
          for (int i = 0; i < N; i++) { float f = (float(i) + 0.5 + j * 0.8) / float(N), t = (float(i) + j) * 2.4; vec3 q = vp(vUv + vec2(cos(t), sin(t)) * sc * f) - p; float l2 = dot(q, q); o += max(dot(n, q) - 0.012 * D * 0.35 - 0.02, 0.0) / (l2 + 0.06 * R) * smoothstep(R * R * 2.5, R * R * 0.5, l2) * R; }
          gl_FragColor.r = mix(pow(clamp(1.0 - o * 2.3 / float(N), 0.0, 1.0), 1.25), 1.0, smoothstep(90.0, 160.0, D)); }` });
    this.mix = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tDiffuse: { value: null }, tRef: { value: this.rt.texture }, tAO: { value: this.aoRt.texture }, ray: { value: new THREE.Vector3() }, hp: { value: new THREE.Vector2() } }, vertexShader: this.m.vertexShader,
      fragmentShader: `uniform sampler2D tDiffuse, tRef, tAO; uniform vec3 ray; uniform vec2 hp; varying vec2 vUv; ${SOUND} void main(){ vec4 s = texture2D(tDiffuse, vUv); float wet = clamp((1.0 - s.a) / 0.95, 0.0, 1.0); vec3 c = min(sound(s.rgb), vec3(9.0)); // one blinding pixel must not flood the bloom
        vec2 ac = floor(vUv / hp + 0.5) * hp; vec2 as = 0.25 * (texture2D(tAO, ac - hp).rg + texture2D(tAO, ac + hp * vec2(1.0, -1.0)).rg + texture2D(tAO, ac + hp * vec2(-1.0, 1.0)).rg + texture2D(tAO, ac + hp).rg); float ao = as.x; /* on the grid, so that the 4 x 4 grain cancels out */ c *= mix(1.0, ao, 0.9 * smoothstep(3.0, 0.9, max(c.r, max(c.g, c.b))));
        if (wet > 0.02) { vec4 r = vec4(0.0); float w = 0.0; for (int y = -2; y <= 2; y++) for (int x = -1; x <= 1; x++) { float k = (2.0 - abs(float(x))) * (3.0 - abs(float(y))); vec4 q = texture2D(tRef, vUv + vec2(float(x), float(y)) * hp); r += vec4(sound(q.rgb), q.a < 1.5 ? max(q.a, 0.0) : 0.0) * k; w += k; } r /= w; float m = smoothstep(0.02, 0.2, wet); c = c * (1.0 - 0.75 * r.a * m) + r.rgb * m; }
        c += ray * as.y * as.y; gl_FragColor = vec4(c, 1.0); }` });
    this.q = new FullScreenQuad(this.m); this.q2 = new FullScreenQuad(this.mix); this.q3 = new FullScreenQuad(this.ao);
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.m.uniforms; u.tDiffuse.value = readBuffer.texture; u.tDepth.value = readBuffer.depthTexture; u.P.value.copy(this.camera.projectionMatrix); u.PI.value.copy(this.camera.projectionMatrixInverse); u.px.value.set(1 / readBuffer.width, 1 / readBuffer.height); u.time.value = U.fogP.value[3] % 10; const M = this.mix.uniforms; M.tDiffuse.value = readBuffer.texture; M.hp.value.set(1 / this.rt.width, 1 / this.rt.height); u.rain.value = U.fx.value[1]; u.CW.value.copy(this.camera.matrixWorld);
    { const A = this.ao.uniforms, s = this.sun?.near.shadow, k = s?.map && this.sun.p?.rays || 0; A.air.value = k; M.ray.value.fromArray(U.hazeSun.value).multiplyScalar(k); if (k) { A.tSun.value = s.map.texture; A.toSun.value.multiplyMatrices(s.matrix, this.camera.matrixWorld); const V = this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert(); A.sunV.value.copy(this.sun.sun).transformDirection(V); const e = V.elements; A.upV.value.set(e[4], e[5], e[6], this.camera.position.y); } }
    this.ao.uniforms.tDepth.value = readBuffer.depthTexture; renderer.setRenderTarget(this.aoRt); this.q3.render(renderer);
    renderer.setRenderTarget(this.rt); if (U.fx.value[0] > 0) this.q.render(renderer); else renderer.clear(true, false, false);
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.q2.render(renderer);
  }
  setSize(w, h) { this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.aoRt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
}

// Rain: streaks that live in a box round the camera and wrap, so a few hundred lines fill the whole view
export class Rain {
  constructor(scene, n = 900) {
    this.n = n; n = Math.floor(n * 1.8); const p = new Float32Array(n * 6), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); k[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { cam: { value: new THREE.Vector3() }, off: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, a: { value: 1 } },
      vertexShader: 'attribute float k; uniform vec3 cam, off, vel; varying float vA; void main(){ vec3 B = vec3(26.0, 15.0, 26.0); vec3 q = (fract(position - off / B) - 0.5) * B; float d = length(q.xz); vA = smoothstep(13.0, 5.0, d) * smoothstep(0.8, 2.5, d) * (1.0 - k * 0.8); vec3 w = cam + q - vel * 0.022 * k; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: 'uniform float a; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.62, 0.70, 0.85) * 0.34, vA * a); }' });
    this.o = new THREE.LineSegments(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 8; this.fall = new THREE.Vector3(); scene.add(this.o);
  }
  update(dt, cam, vel, on) {
    this.o.visible = on && U.fx.value[1] > 0.01; if (!this.o.visible) return; const u = this.m.uniforms;
    this.fall.x += 1.5 * dt; this.fall.y -= 17 * dt; u.cam.value.copy(cam); u.off.value.copy(cam).sub(this.fall); u.vel.value.set(1.5 - vel.x, -17 - vel.y, -vel.z); u.a.value = Math.min(1.7, U.fx.value[1]); this.o.geometry.setDrawRange(0, U.fx.value[1] > 1 ? Infinity : Math.floor(this.n / 2) * 2);
  }
}

// Lightning: a jagged, forking bolt somewhere in the distance, a double flash over the whole city, then thunder after the right delay
export class Storm {
  constructor(scene) {
    this.max = 90; this.pos = new Float32Array(this.max * 12); const idx = []; for (let i = 0; i < this.max; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setIndex(idx);
    this.m = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 8.5, 12), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); this.o = new THREE.Mesh(g, this.m); this.o.frustumCulled = false; this.o.visible = false; scene.add(this.o); this.next = 4; this.t = 9; this.flash = 0;
  }
  strike(cam, dir) {
    const a = Math.atan2(dir.x, dir.z) + (Math.random() - 0.5) * 1.5, D = 1100 + Math.random() * 1700, c = new THREE.Vector3(cam.x + Math.sin(a) * D, 0, cam.z + Math.cos(a) * D), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)); let n = 0; this.far = D;
    const seg = (x0, y0, x1, y1, w) => { if (n >= this.max) return; [[x0, y0, -w], [x0, y0, w], [x1, y1, -w], [x1, y1, w]].forEach(([x, y, o], k) => { const i = (n * 4 + k) * 3; this.pos[i] = c.x + side.x * (x + o); this.pos[i + 1] = y; this.pos[i + 2] = c.z + side.z * (x + o); }); n++; };
    const fork = (x, y, w, lean, end) => { while (y > end && n < this.max) { const nx = x + (Math.random() - 0.5) * 70 + lean, ny = y - 18 - Math.random() * 34; seg(x, y, nx, ny, w); if (w > 2 && Math.random() < 0.16) fork(nx, ny, w * 0.4, (Math.random() - 0.5) * 60, ny - 120 - Math.random() * 160); x = nx; y = ny; } }; fork(0, 900, 3.4, 0, 0);
    this.g.setDrawRange(0, n * 6); this.g.attributes.position.needsUpdate = true; this.t = 0;
  }
  update(dt, on, cam, dir) { // returns how bright the flash is now, and calls onThunder(distance) once
    if (!on) { this.o.visible = false; this.flash = 0; this.t = 9; return 0; } this.next -= dt; if (this.next <= 0) { this.next = 5 + Math.random() * 11; this.strike(cam, dir); this.boom = this.far / 800; }
    this.t += dt; const t = this.t; this.flash = t < 0.09 ? 1 : t < 0.15 ? 0.25 : t < 0.24 ? 0.85 : Math.max(0, 0.7 - (t - 0.24) * 2.2); this.o.visible = t < 0.34; this.m.opacity = this.flash; if (this.boom > 0 && (this.boom -= dt) <= 0) this.onThunder?.(this.far); return this.flash;
  }
}
