// What you see from the house: a city at dusk by the sea, made and lit in Blender (tools/view), as a picture round the horizon.
// Over it the things that move: cars on the streets and the freeway, red lamps on the towers, a turning wheel on the pier, planes.
import * as THREE from 'three';
const DIR = './textures/view/', PHONE = matchMedia('(pointer: coarse)').matches, R = 800;
// the pictures hold light, not colours: value = c / (c + 0.8), then the usual curve
const HEAD = `vec3 dec(vec3 v){ v = pow(v, vec3(2.2)); return 0.8 * v / max(1.0 - v, 0.03); } float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }`;
export class View {
  constructor(ready) { // ready(): a picture has come, the reflections in the house want to see it
    const pic = (n) => { const t = new THREE.TextureLoader().load(DIR + n + '.webp', () => ready?.()); t.colorSpace = THREE.NoColorSpace; t.anisotropy = PHONE ? 4 : 8; t.wrapS = n === 'sky' ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; return t; }, s = PHONE ? '_s' : '';
    this.u = { B: { value: pic('back' + s) }, F: { value: pic('front' + s) }, S: { value: pic('sky') }, t: { value: 0 } };
    this.group = new THREE.Group(); const o = (this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform sampler2D B, F, S; uniform float t; varying vec3 w; ${HEAD}
      float turn(vec3 d, vec3 v){ return (d.x * v.z - d.z * v.x) / max(d.x * d.x + d.z * d.z, 1e-4); } float lift(vec3 d, vec3 v){ float l = max(length(d.xz), 1e-3); return v.y * l - d.y * dot(d.xz, v.xz) / l; }
      void main(){ vec3 d = normalize(w), dx = dFdx(d), dy = dFdy(d); float yaw = degrees(atan(d.x, -d.z)), el = degrees(asin(clamp(d.y, -1.0, 1.0))); vec2 gx = degrees(vec2(turn(d, dx), lift(d, dx))), gy = degrees(vec2(turn(d, dy), lift(d, dy)));
        float q = sqrt(clamp(el, 1.2, 90.0) / 90.0); vec3 c = dec(textureLod(S, vec2(yaw / 360.0 + 0.5, q), 0.0).rgb); vec2 st = vec2(yaw * 1.5, el * 2.1), i = floor(st); c += vec3(0.7, 0.8, 1.0) * 0.6 * step(0.988, hs(i)) * smoothstep(0.22, 0.0, length(fract(st) - 0.5)) * smoothstep(14.0, 55.0, el);
        bool back = abs(yaw) < 100.0; vec2 lo = back ? vec2(-100.0, -38.0) : vec2(100.0, -25.0), sz = back ? vec2(200.0, 50.0) : vec2(160.0, 50.0), uv = (vec2(back ? yaw : mod(yaw, 360.0), el) - lo) / sz; float under = smoothstep(0.0, -0.35, uv.y); vec2 a = clamp(uv, vec2(0.0004), vec2(0.9996, 0.998)); gx /= sz; gy /= sz;
        vec4 g = back ? textureGrad(B, a, gx, gy) : textureGrad(F, a, gx, gy); vec3 k = dec(min(g.rgb, 0.985)); k = k * 1.45 + 0.010 * vec3(0.55, 0.6, 1.0); float l = max(k.r, max(k.g, k.b)), n = hs(floor(uv * vec2(1400.0, 420.0))); k *= 1.0 + smoothstep(0.5, 1.6, l) * (0.30 * sin(t * (1.5 + 5.0 * n) + n * 40.0) * step(0.6, n)); // lamps far away twinkle
        c = mix(c, k, uv.y > 0.998 ? 0.0 : g.a); c *= mix(1.0, 0.35, under); c += (hs(gl_FragCoord.xy) - 0.5) / 420.0; gl_FragColor = vec4(max(c, 0.0), 1.0); }` })));
    o.renderOrder = -10; o.frustumCulled = false; this.group.add(o); this.t = 0; this.sky();
    fetch(DIR + 'view.json').then((r) => r.json()).then((j) => this.lights(j)).catch(() => {});
  }
  points(n, attrs, uniforms, vertex, fragment) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(a, s));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: this.u.t, h: (this.uh ||= { value: 900 }), ...uniforms }, vertexShader: `uniform float t, h; varying vec3 c; vec4 at(float yaw, float el){ return projectionMatrix * modelViewMatrix * vec4(sin(yaw) * cos(el) * ${R}.0, sin(el) * ${R}.0, -cos(yaw) * cos(el) * ${R}.0, 1.0); } ${vertex}`, fragmentShader: fragment || 'varying vec3 c; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(c * (exp(-r * r * 5.0) - 0.0067), 1.0); }' }));
    m.frustumCulled = false; m.renderOrder = -9; this.group.add(m); return m;
  }
  lights(j) {
    const raw = atob(j.p), b = Uint8Array.from(raw, (c) => c.charCodeAt(0)), I = new Int16Array(b.buffer), K = j.k, N = j.lanes.length, f = new Float32Array(K * N * 4), A = [], P = []; for (let i = 0; i < K * N; i++) f.set([I[i * 3] / 1e4, I[i * 3 + 1] / 2e4, I[i * 3 + 2], 1], i * 4);
    const T = new THREE.DataTexture(f, K, N, THREE.RGBAFormat, THREE.FloatType); T.needsUpdate = true; let q = 0.37; const rnd = () => (q = (q * 9301.7 + 0.2113) % 1);
    j.lanes.forEach(([kind, len], n) => { const fast = kind === 'fw', c = Math.round(len / (fast ? 62 : 74)); for (let i = 0; i < c; i++) A.push(n, (i + rnd() * 0.8) / c, (fast ? 27 + rnd() * 7 : 12 + (n % 3)) / len, rnd()); }); // lane, where on it, speed, which car
    const n = A.length / 4; this.points(n, { a: [new Float32Array(A), 4] }, { L: { value: T } }, `uniform sampler2D L; attribute vec4 a; void main(){ float x = fract(a.y + t * a.z) * ${K - 1}.0, i = floor(x); int r = int(a.x); vec4 p = texelFetch(L, ivec2(int(i), r), 0), q = texelFetch(L, ivec2(min(int(i) + 1, ${K - 1}), r), 0); float f = x - i; vec3 m = mix(p.xyz, q.xyz, f); bool on = p.z > 0.5 && q.z > 0.5;
      float d = m.z, to = q.z - p.z; gl_Position = on ? at(m.x, m.y) : vec4(2.0, 2.0, 2.0, 1.0); float s = h * (1.9 / d + 0.0011); gl_PointSize = clamp(s * 2.0, 1.5, 16.0); float k = to < 0.0 ? 5.0 : 2.2; c = (to < 0.0 ? mix(vec3(1.0, 0.86, 0.66), vec3(0.86, 0.93, 1.0), step(0.6, a.w)) : vec3(1.0, 0.07, 0.03)) * k * min(1.0, 900.0 / d + 0.12) * min(1.0, s * 2.0 / 1.5); }`);
    j.red.forEach(([y, e, d], i) => P.push(y, e, d, i * 0.37 % 1)); this.points(j.red.length, { a: [new Float32Array(P), 4] }, {}, 'attribute vec4 a; void main(){ gl_Position = at(a.x, a.y); gl_PointSize = clamp(h * 0.009, 3.0, 12.0); c = vec3(1.0, 0.06, 0.04) * (0.25 + 2.6 * pow(0.5 + 0.5 * sin(t * 2.1 + a.w * 1.6), 6.0)); }');
    const [wy, we, wr, squash] = j.wheel, W = []; for (let i = 0; i < 72; i++) W.push(i < 48 ? i / 48 : (i - 48) / 24, i < 48 ? 1 : 0.55, i % 6 / 6, i); this.points(72, { a: [new Float32Array(W), 4] }, { w: { value: new THREE.Vector4(wy, we, wr, squash) } }, 'attribute vec4 a; uniform vec4 w; void main(){ float r = (a.x + t * 0.012) * 6.28318; gl_Position = at(w.x + cos(r) * w.z * a.y * w.w, w.y + sin(r) * w.z * a.y); gl_PointSize = clamp(h * 0.0042, 1.5, 6.0); float k = fract(a.z + floor(t * 0.7) / 6.0); c = (k < 0.34 ? vec3(1.0, 0.2, 0.55) : k < 0.67 ? vec3(0.2, 0.75, 1.0) : vec3(1.0, 0.75, 0.3)) * 1.7; }');
  }
  sky() { // three planes: a steady white lamp that comes nearer, a red one that blinks, a double flash
    const A = []; for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) A.push(i, k, [0.0021, -0.0016, 0.0028][i], [0.2, 0.62, 0.45][i]); this.points(9, { a: [new Float32Array(A), 4] }, {}, `attribute vec4 a; void main(){ float s = fract(a.w + t * a.z * 0.5), yaw = mix(-1.9, 1.9, s), el = 0.10 + 0.07 * a.x + 0.05 * sin(s * 3.1); gl_Position = at(yaw + (a.y - 1.0) * 0.0022, el); float f = fract(t * 0.85 + a.x * 0.3); gl_PointSize = clamp(h * 0.0055, 2.0, 7.0); c = a.y < 0.5 ? vec3(1.0, 0.05, 0.04) * 1.4 * step(0.5, fract(t * 0.6 + a.x * 0.4)) : a.y < 1.5 ? vec3(1.0) * 4.0 * (step(f, 0.05) + step(abs(f - 0.14), 0.025)) : vec3(0.2, 1.0, 0.5) * 0.8; c *= smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.95, s); }`);
  }
  update(dt, height) { this.t = (this.t + dt) % 3600; this.u.t.value = this.t; if (this.uh) this.uh.value = height; }
}
