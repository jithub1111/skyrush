// The shadow of the person: seen once from the light, then every surface can ask whether something stands in the way. Soft where the thing is far off.
import * as THREE from 'three';
const V3 = THREE.Vector3, R = 1.18, FAR = 6;
const U = { uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uKd: { value: new V3(0.3, 0.9, 0.25).normalize() }, uSea: { value: -1e4 }, uSk: { value: 0 } };
export const castU = U;
export const CAST = /* glsl */`uniform sampler2D uSh; uniform mat4 uShM; uniform vec3 uKd; uniform float uSk;
float fall(vec3 p, float bias, float soft) { // 1 where the light arrives
  if (uSk < 0.01) return 1.0; vec4 q = uShM * vec4(p, 1.0); if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z > 1.0) return 1.0; float z = q.z - bias, b = 0.0, n = 0.0, a = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; vec2 e;
  for (int i = 0; i < 6; i++) { float r = sqrt((float(i) + 0.5) / 6.0) * soft, t = a + float(i) * 2.4; e = vec2(cos(t), sin(t)) * r; float d = texture2D(uSh, q.xy + e).r; if (d < z) { b += d; n += 1.0; } }
  if (n < 0.5) return 1.0; float w = clamp((z - b / n) * ${(FAR * 0.30 / (2 * R)).toFixed(3)}, 0.004, soft), s = 0.0; for (int i = 0; i < 24; i++) { float r = sqrt((float(i) + 0.5) / 24.0) * w, t = a + float(i) * 2.4; e = vec2(cos(t), sin(t)) * r; s += step(z, texture2D(uSh, q.xy + e).r); } return s / 24.0;
}`;
export class Cast {
  constructor() {
    const d = new THREE.DepthTexture(512, 512, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.rt = new THREE.WebGLRenderTarget(512, 512, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); U.uSh.value = d;
    this.cam = new THREE.OrthographicCamera(-R, R, R, -R, 0, FAR); this.m = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false });
  }
  draw(renderer, man, k) { // man: the person, k: how strong the light from above is here
    U.uSk.value = man ? k : 0; if (!man) return; const c = this.cam, p = man.root.getWorldPosition(_p); p.y += 0.92; c.position.copy(p).addScaledVector(U.uKd.value, FAR / 2); c.up.set(0, 0, 1); c.lookAt(p); c.updateMatrixWorld(); U.uShM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const P = man.parts, was = P.map((o) => o.material), L = P[0].layers.mask, old = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; man.dark ||= was.map((w) => w.map((m) => (m.transparent ? NONE : m.alphaTest ? new THREE.MeshBasicMaterial({ map: m.map, alphaTest: 0.5, colorWrite: false, side: THREE.DoubleSide, fog: false }) : this.m)));
    P.forEach((o, i) => { o.material = man.dark[i]; o.layers.set(0); }); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(man.rig, c); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = sh; P.forEach((o, i) => { o.material = was[i]; o.layers.mask = L; });
  }
}
const _p = new V3(), NONE = new THREE.MeshBasicMaterial({ visible: false });
