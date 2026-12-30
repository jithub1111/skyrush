// Lighting and atmosphere: baked HDR-ish skies, sun, two-level shadows, aerial haze, street-level
// ambient occlusion and night street lighting. The shader-chunk patches below apply to every built-in
// material, so this module must be imported before any material is compiled.
import * as THREE from 'three';

// ---------- presets ----------
const dirOf = (el, az) => { el *= Math.PI / 180; az *= Math.PI / 180; return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); };
// rays: how much of the sunlight hangs in the air of the streets.
// sky: file, HDR range it was encoded with, tint. sun: elevation, azimuth (+z = 0, +x = 90), colour, strength.
export const SKIES = {
  day: { name: 'Day', file: 'day', range: 4.2, tint: [1, 1, 1], el: 47.86, az: 205, sun: '#ffecd0', sunI: 5.4, env: 1.0, ground: [0.23, 0.22, 0.2],
    haze: [0.42, 0.56, 0.74], hazeSun: [0.75, 0.74, 0.68], density: 0.00006, night: 0, exposure: 0.84, disk: 60, wet: 0, rain: 0, bloom: 0.16, rays: 0.12, shafts: 0.25, lift: [0.0, 0.0, 0.004], gain: [1.02, 1.0, 0.97] },
  dawn: { name: 'Dawn', file: 'dawn', range: 3, tint: [1.1, 1.1, 1.1], el: 9, az: 20, sun: '#ffc2a0', sunI: 4.6, env: 1.35, ground: [0.1, 0.1, 0.12],
    haze: [0.46, 0.49, 0.62], hazeSun: [1.55, 1.02, 0.80], density: 0.00034, night: 0.42, exposure: 0.96, disk: 0, wet: 0.45, rain: 0, bloom: 0.24, rays: 1.2, shafts: 0.3, sat: 1.22, con: 0.44, lift: [0.0, 0.004, 0.016], gain: [1.0, 0.99, 1.0] },
  sunset: { name: 'Sunset', file: 'set', range: 5, tint: [1, 1, 1], el: 9, az: 20, sun: '#ffa65c', sunI: 6.4, env: 1.3, ground: [0.12, 0.1, 0.1],
    haze: [0.44, 0.4, 0.42], hazeSun: [2.0, 1.02, 0.42], density: 0.00008, night: 0.3, exposure: 0.92, disk: 0, wet: 0.7, rain: 0, bloom: 0.20, rays: 1.1, shafts: 0.28, sat: 1.3, con: 0.5, lift: [0.0, 0.0, 0.012], gain: [1.05, 0.99, 0.93] },
  night: { name: 'Night', file: 'nt', range: 0.7, gam: 3, tint: [1, 1, 1], el: 47.86, az: 20, sun: '#9fbcff', sunI: 0.34, env: 3.2, ground: [0.02, 0.018, 0.018],
    haze: [0.052, 0.046, 0.092], hazeSun: [0.085, 0.055, 0.11], density: 0.00026, night: 1, exposure: 1.32, disk: 0, glow: [0.105, 0.060, 0.115], wet: 1, rain: 1, bloom: 0.34, shafts: 0, sat: 1.16, con: 0.36, lift: [0.0, 0.004, 0.014], gain: [1.03, 0.99, 1.0] },
  storm: { name: 'Storm', file: 'storm', range: 0.35, gam: 3, tint: [1, 1, 1], el: 48, az: 20, sun: '#a9c4ff', sunI: 0.30, env: 3.0, ground: [0.016, 0.02, 0.022],
    haze: [0.034, 0.050, 0.066], hazeSun: [0.045, 0.062, 0.080], density: 0.00072, night: 1, exposure: 1.34, disk: 0, glow: [0.050, 0.085, 0.105], wet: 1, rain: 2, storm: 1, bloom: 0.36, shafts: 0, sat: 1.12, con: 0.40, lift: [0.0, 0.006, 0.012], gain: [0.98, 1.0, 1.03] },
};

// ---------- shared uniforms ----------
// Float32Arrays are passed to every material by reference (three only clones its own types), so one write updates all shaders.
export const U = {
  sunDir: { value: new Float32Array([0, 1, 0]) }, haze: { value: new Float32Array(3) }, hazeSun: { value: new Float32Array(3) },
  head: { value: new Float32Array([0, -999, 0, 0]) }, headDir: { value: new Float32Array([0, 0, 1]) }, // headlights: position + strength, direction
  fx: { value: new Float32Array([0, 0, 2, 2]) }, // wetness, rain, traffic lights for the streets along x and along z (2 green, 1 amber, 0 red)
  fogP: { value: new Float32Array([0.0001, 1 / 420, 0, 0]) }, // density, height falloff, night amount, time
  pra: { value: new Float32Array([0, 0, 0, 0]) }, prb: { value: new Float32Array([0, 1, 20, 1.6]) }, // the photograph the cars reflect: where it was taken and 1 while it slides past; the way of the road, metres to the walls, height over the road
};
const occTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); occTex.needsUpdate = true; occTex.clone = () => occTex;
export const OCC_SIZE = 3600; // metres covered by the street-occlusion map
U.occ = { value: occTex };
export function setOcclusion(data, n) { // data: per cell RG = sky visibility, local building height / 255
  occTex.dispose(); occTex.image = { data, width: n, height: n }; occTex.magFilter = occTex.minFilter = THREE.LinearFilter; occTex.needsUpdate = true;
}
for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u.fogColor) Object.assign(u, { uSunDir: U.sunDir, uHaze: U.haze, uHazeSun: U.hazeSun, uFogP: U.fogP, uOcc: U.occ, uHead: U.head, uHeadD: U.headDir, uFx: U.fx, uPrA: U.pra, uPrB: U.prb }); }

// A shader can produce a value that is not a number. Blurred by the glow it would black out the whole picture, so it is dropped first.
export const SOUND = 'vec3 sound(vec3 c) { c = mix(c, vec3(0.0), equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))); return clamp(c, 0.0, 200.0); }';
const C = THREE.ShaderChunk;
// three.js draws a see-through surface with two sides twice, and sorts out its program anew each time. Ours glow or let light pass, one go looks the same.
Object.defineProperty(THREE.Material.prototype, 'forceSinglePass', { configurable: true, get() { return true; }, set() { } });
// Reflection pictures come in two sizes. The shader asks the picture for its size, so both can share one program (see even()).
C.cube_uv_reflection_fragment = C.cube_uv_reflection_fragment.replace(/CUBEUV_TEXEL_WIDTH/g, '(1.0 / float(textureSize(envMap, 0).x))').replace(/CUBEUV_TEXEL_HEIGHT/g, '(1.0 / float(textureSize(envMap, 0).y))').replace(/CUBEUV_MAX_MIP/g, '(floor(log2(float(textureSize(envMap, 0).y)) + 0.5) - 2.0)');
// One broken dot (not a number) in a photograph would spread over the whole reflection and turn every car black. They are taken out before the picture is blurred.
export function clean(pmrem) { pmrem.compileCubemapShader(); const m = pmrem._cubemapMaterial, a = 'gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );'; if (!m.fragmentShader.includes(a)) console.warn('reflections are not cleaned');
  m.fragmentShader = m.fragmentShader.replace('precision mediump float;', 'precision highp float;').replace('void main()', SOUND + '\nvoid main()').replace(a, a + ' gl_FragColor.rgb = sound(gl_FragColor.rgb);'); m.needsUpdate = true; return pmrem; }
export function even(rt) { rt.texture.image = { width: 768, height: 1024, depth: 1 }; return rt; } // three.js makes one program per height it reads here
// Reflections that slide along the bodywork as the car drives. One photograph serves a long piece of road; what it shows is laid on the road and on walls
// beside it, and the car looks at that from where it stands. After SLIDE metres it starts over, and the two views are faded into each other.
C.envmap_physical_pars_fragment = C.envmap_physical_pars_fragment.replace('#ifdef USE_ENVMAP', `#ifdef USE_ENVMAP
#if defined( USE_FOG ) && defined( LOCAL_PROBE )
  vec4 roomLight(sampler2D m, vec3 r, float rough); // see fog_pars_fragment below: it needs the place of the dot
#else
  #define roomLight textureCubeUV
#endif`).replace(/textureCubeUV\( envMap, envMapRotation \* reflectVec, roughness \)/, 'roomLight( envMap, envMapRotation * reflectVec, roughness )');
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogW;\n #ifdef LOCAL_PROBE\n varying vec3 vDropP;\n #endif\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogW = mvPosition.xyz * mat3(viewMatrix);\n #ifdef LOCAL_PROBE\n vDropP = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));\n #endif\n#endif';
C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 uSunDir, uHaze, uHazeSun; uniform vec4 uFogP, uHead, uFx; uniform vec3 uHeadD; uniform sampler2D uOcc; varying vec3 vFogW;
  #ifdef LOCAL_PROBE
  varying vec3 vDropP;
  #ifdef ENVMAP_TYPE_CUBE_UV
  uniform vec4 uPrA, uPrB;
  vec3 slideTo(vec3 r, float s) { vec3 n = vec3(uPrB.y, 0.0, -uPrB.x); float a = abs(dot(r, n)), t = min(uPrB.z / max(a, 0.02), r.y < 0.0 ? uPrB.w / max(-r.y, 0.02) : 220.0); return normalize(r * min(t, 220.0) + vec3(uPrB.x, 0.0, uPrB.y) * s); }
  vec4 roomLight(sampler2D m, vec3 r, float rough) {
    if (uPrA.w < 0.5 || rough > 0.3) return textureCubeUV(m, r, rough);
    vec3 d = vFogW + cameraPosition - uPrA.xyz; float L = 26.0, f = fract(dot(d.xz, uPrB.xy) / L), k = smoothstep(0.32, 0.68, abs(f - 0.5) * 2.0); r = normalize(r);
    vec4 a = textureCubeUV(m, slideTo(r, (f - 0.5) * L), rough); if (k < 0.004) return a; return mix(a, textureCubeUV(m, slideTo(r, (f < 0.5 ? f : f - 1.0) * L), rough), k); }
  #endif
  #endif
  vec2 cityOcc(vec3 p) { // x: how much sky this point sees, y: raw map value
    vec2 uv = p.xz / ${OCC_SIZE.toFixed(1)} + 0.5; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec2(1.0);
    vec4 o = texture2D(uOcc, uv); return vec2(mix(o.r, 1.0, smoothstep(0.0, 1.0, p.y / max(6.0, o.g * 255.0))), o.r);
  }
  vec3 headGlow(vec3 p, vec3 n) { // two dipped beams with a sharp upper cut-off
    vec3 d = p - uHead.xyz; float l = length(d); if (uHead.w < 0.01 || l > 110.0) return vec3(0.0); d /= l; float c = dot(d, uHeadD); if (c < 0.6) return vec3(0.0);
    float beam = smoothstep(0.80, 0.985, c) * 0.55 + smoothstep(0.965, 0.998, c); return vec3(1.0, 0.95, 0.86) * beam * uHead.w * max(dot(n, -d) + 0.05, 0.0) * 900.0 / (l * l + 55.0) * smoothstep(110.0, 50.0, l);
  }
  vec3 neonHue(float h) { return h < 0.25 ? vec3(1.0, 0.10, 0.42) : h < 0.5 ? vec3(0.08, 0.62, 1.0) : h < 0.7 ? vec3(0.62, 0.16, 1.0) : h < 0.85 ? vec3(0.10, 1.0, 0.72) : vec3(1.0, 0.45, 0.08); }
  vec3 neonGlow(vec3 p) { // coloured spill from the signs on the walls, strongest on the pavements
    vec2 g = abs(fract(p.xz / 100.0 + 0.5) - 0.5) * 100.0; float e = min(abs(g.x - 14.0), abs(g.y - 14.0)); vec2 q = p.xz / 27.0, i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
    #define NH(o) neonHue(fract(sin(dot(i + o, vec2(12.7, 78.2))) * 437.5))
    vec3 c = mix(mix(NH(vec2(0.0)), NH(vec2(1.0, 0.0)), f.x), mix(NH(vec2(0.0, 1.0)), NH(vec2(1.0)), f.x), f.y); return c * (0.25 + 1.5 * exp(-e * 0.22)) * smoothstep(26.0, 3.0, p.y);
  }
  vec3 streetGlow(vec3 p, vec3 n) { // warm pools under the street lamps (one lamp every 25 m on both kerbs of the 100 m grid)
    if (uFogP.z < 0.05 || p.y > 14.0 || max(abs(p.x), abs(p.z)) > 1600.0) return vec3(0.0);
    vec2 g = abs(fract(p.xz / 100.0 + 0.5) - 0.5) * 100.0; // distance to nearest street centre lines
    vec2 c = abs(fract(p.zx / 25.0) - 0.5) * 25.0;
    vec2 d2 = (g - 7.5) * (g - 7.5) + c * c; float h = 7.6 - p.y; vec2 r2 = d2 + h * h;
    vec2 e = (0.35 + 0.65 * abs(n.y)) * 52.0 / r2 * exp(-d2 * 0.012);
    return (vec3(1.0, 0.72, 0.46) * (e.x + e.y) * (1.15 - 0.4 * uFx.x) + neonGlow(p) * 0.26 * uFx.x) * uFogP.z * smoothstep(14.0, 8.0, p.y);
  }
#endif`;
C.fog_fragment = `#ifdef USE_FOG
  { float dist = length(vFogW); vec3 dv = vFogW / max(dist, 0.001);
    float k = uFogP.y, fy = dv.y * dist * k, hd = abs(fy) > 0.001 ? (1.0 - exp(-fy)) / fy : 1.0; // haze thins out with height
    float f = 1.0 - exp(-dist * uFogP.x * exp(-max(cameraPosition.y, 0.0) * k) * hd);
    f = max(f, smoothstep(7000.0, 13000.0, dist));
    float s = max(dot(dv, uSunDir), 0.0); vec3 hc = mix(uHaze, uHazeSun, pow(s, 6.0) * 0.8 + pow(s, 48.0) * 0.2);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, hc, f); }
#endif`;
// rain standing in beads on the cars: each bead bends the reflections a little; on steep panels some run down in trails
C.clearcoat_normal_fragment_maps += `
#if defined( USE_FOG ) && defined( LOCAL_PROBE )
  if (uFx.y > 0.01 && dot(vFogW, vFogW) < 330.0) {
    vec3 oN = normalize(cross(dFdx(vDropP), dFdy(vDropP))), aN = abs(oN); vec2 dp = aN.y > aN.x && aN.y > aN.z ? vDropP.xz : aN.x > aN.z ? vDropP.zy : vDropP.xy; float h = 0.0, px = max(length(dFdx(vDropP)), length(dFdy(vDropP))); // beads smaller than a few pixels fade out instead of flickering
    for (int i = 0; i < 2; i++) { vec2 q = dp * (i == 0 ? 26.0 : 58.0) + float(i) * 7.3, c = floor(q), f = fract(q) - 0.5; vec3 r = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)))) * 43758.5); f -= (r.xy - 0.5) * 0.55; float R = 0.16 + 0.20 * r.z; h += (i == 0 ? 1.0 : 0.45) * smoothstep(0.24, 0.09, px * (i == 0 ? 26.0 : 58.0)) * step(0.35, r.z) * sqrt(max(0.0, 1.0 - dot(f, f) / (R * R))) * R; }
    if (aN.y < 0.75) { float cx = floor(dp.x * 14.0), r = fract(sin(cx * 91.7) * 4375.5), y = dp.y * 1.7 + uFogP.w * (0.25 + 0.5 * r) + r * 9.0, w = fract(dp.x * 14.0) - 0.5 + 0.18 * sin(dp.y * 22.0 + r * 30.0); h += 0.5 * smoothstep(0.24, 0.09, px * 14.0) * step(0.62, r) * smoothstep(0.10, 0.0, abs(w)) * smoothstep(0.0, 0.05, fract(y)) * smoothstep(0.75, 0.1, fract(y)); }
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(h), dFdy(h)) * 0.016 * smoothstep(330.0, 60.0, dot(vFogW, vFogW)); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1); vec3 g = sign(dt) * (dh.x * R1 + dh.y * R2);
    vec3 nn = normalize(abs(dt) * normal - g); if (abs(dt) > 1e-12) {
      #ifdef USE_CLEARCOAT
        clearcoatNormal = normalize(clearcoatNormal + (nn - normal));
      #endif
      normal = normalize(mix(normal, nn, 0.7)); }
  }
#endif`;
// ambient light in the streets: buildings hide most of the sky, for diffuse light and for reflections
C.aomap_fragment += `
#if defined( USE_FOG ) && defined( STANDARD )
  { vec3 wP = vFogW + cameraPosition; vec3 wN = inverseTransformDirection(geometryNormal, viewMatrix);
    vec2 oc = cityOcc(wP); float vis = oc.x;
    #ifdef LOCAL_PROBE
    reflectedLight.indirectDiffuse *= mix(0.45, 1.0, vis);
    #else
    reflectedLight.indirectDiffuse *= mix(vec3(vis), vec3(1.0), 0.42) * mix(vec3(1.0), vec3(1.16, 1.03, 0.86), 1.0 - vis);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.44, 0.39, 0.33) * (1.0 - vis) * (1.0 - uFogP.z); // light bounced off sunlit walls across the street
    vec3 rW = reflect(normalize(vFogW), wN); float open = mix(vis * 0.75, 1.0, smoothstep(0.05, 0.75, rW.y + vis * 0.35));
    reflectedLight.indirectSpecular *= open;
    #ifdef USE_CLEARCOAT
      clearcoatSpecularIndirect *= open;
    #endif
    #endif
    if (uFogP.z > 0.05) { vec3 sg = streetGlow(wP, wN) * 2.3;
      #ifndef LOCAL_PROBE
      sg += headGlow(wP, wN);
      #endif
      #ifdef LOCAL_PROBE
      #ifdef CAR_PAINT
      #define FILL 0.7 // lacquer lives from what it mirrors: less even light, so night colours stay deep
      #else
      #define FILL 1.0
      #endif
      sg *= 0.38; { float rf = pow(1.0 - max(dot(-normalize(vFogW), wN), 0.0), 3.0); // fill and rim light so the car always stands out from the road
        reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(vec3(0.05, 0.05, 0.075), vec3(0.32, 0.32, 0.42), pow(clamp(wN.y * 0.5 + 0.5, 0.0, 1.0), 1.9)) * uFogP.z * FILL; reflectedLight.indirectSpecular += vec3(0.42, 0.55, 1.0) * rf * 0.5 * FILL * uFogP.z * smoothstep(-0.2, 0.6, wN.y) * (1.0 - roughnessFactor); }
      reflectedLight.indirectSpecular += material.specularColor * mix(vec3(0.10, 0.10, 0.13), vec3(0.62, 0.64, 0.78), pow(clamp(wN.y * 0.5 + 0.5, 0.0, 1.0), 1.6)) * uFogP.z * 0.18 * FILL; // the glow of the city in the paint itself
      { vec3 cr = reflect(normalize(vFogW), wN); // lights overhead slide along the bodywork as the car passes under them
        if (cr.y > 0.12) { vec2 q = wP.xz + cr.xz * (6.5 / cr.y); vec2 w = (fract(q / vec2(15.0, 11.0)) - 0.5) * vec2(15.0, 11.0); float s = exp(-dot(w, w) * 1.5) + 0.10 * exp(-dot(w, w) * 0.16);
          float fr = 0.10 + 0.9 * pow(1.0 - max(dot(-normalize(vFogW), wN), 0.0), 4.0); reflectedLight.indirectSpecular += mix(vec3(1.0, 0.82, 0.6), neonHue(fract(floor(q.x / 15.0) * 0.37 + floor(q.y / 11.0) * 0.61)), 0.45) * s * fr * 11.0 * uFogP.z * (1.0 - roughnessFactor) * smoothstep(0.12, 0.35, cr.y); } }
      #endif
      reflectedLight.indirectDiffuse += sg * diffuseColor.rgb * 0.32 * (1.0 - metalnessFactor * 0.6); reflectedLight.indirectSpecular += sg * material.specularColor * 0.25; }
  }
#endif`;
// soft shadows that widen with distance from whatever casts them, like real sunlight: sharp under the car, blurred from a tower.
// First looks for blockers to judge how far away the caster is, then averages 12 samples in a disc of that size, turned per pixel.
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('float getShadow(', `
	#if NUM_DIR_LIGHT_SHADOWS > 0
	float softSun( sampler2D map, vec2 size, float bias, vec4 sc ) {
		vec3 c = sc.xyz / sc.w; c.z += bias; float a = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832; mat2 R = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) );
		float sum = 0.0, cnt = 0.0; for ( int i = 0; i < 7; i ++ ) { float f = float( i ) / 6.4, t = float( i ) * 2.39996; float d = unpackRGBAToDepth( texture2D( map, c.xy + R * vec2( cos( t ), sin( t ) ) * sqrt( f ) * 0.0075 ) ); if ( d < c.z ) { sum += d; cnt += 1.0; } }
		if ( cnt < 0.5 ) return 1.0;
		float gap = max( 0.0, c.z - sum / cnt ) * 1399.0, rad = clamp( gap * 0.030 / 124.0, 1.9 / size.x, 0.0075 ), s = 0.0; // metres to the caster, and the width of the half-shadow it throws
		for ( int i = 0; i < 12; i ++ ) { float f = ( float( i ) + 0.5 ) / 12.0, t = float( i ) * 2.39996; s += texture2DCompare( map, c.xy + R * vec2( cos( t ), sin( t ) ) * sqrt( f ) * rad, c.z - rad * 0.02 ); }
		return s / 12.0;
	}
	#endif
	float getShadow(`);
// two shadow maps for one sun: light 0 = sharp map around the car, light 1 = the whole city, baked once per track
C.lights_fragment_begin = C.lights_fragment_begin.replace('IncidentLight directLight;', 'IncidentLight directLight; vec3 sunLit = vec3( 0.0 );').replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, `
		#if UNROLLED_LOOP_INDEX == 0
		if ( receiveShadow ) { vec3 sc0 = vDirectionalShadowCoord[ 0 ].xyz; vec2 ed = abs( sc0.xy - 0.5 ); float inn = smoothstep( 0.5, 0.44, max( ed.x, ed.y ) );
			float sh = 1.0;
			if ( inn > 0.0 ) sh = softSun( directionalShadowMap[ 0 ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, vDirectionalShadowCoord[ 0 ] );
			#if NUM_DIR_LIGHT_SHADOWS > 1
			if ( inn < 1.0 ) sh = mix( getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1.0, directionalLightShadows[ 1 ].shadowBias, 1.0, vDirectionalShadowCoord[ 1 ] ), sh, inn );
			#endif
			directLight.color *= sh; }
		sunLit = directLight.color;
		#else
		directLight.color *= 0.0;
		#endif`);

// ---------- sky dome ----------
const skyFrag = `uniform sampler2D map; uniform float range, disk, ground, gam; uniform vec3 tint, uSunDir, uHaze, uHazeSun, gcol, suncol, glow; varying vec3 vD;
  void main() { vec3 d = normalize(vD); float el = asin(clamp(d.y, -1.0, 1.0)); float s = max(dot(d, uSunDir), 0.0);
    vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, sqrt(max(el, 0.0) / 1.5707963)); uv.y = clamp(uv.y, 0.002, 0.998);
    vec3 c = pow(texture2D(map, uv).rgb, vec3(gam)) * range * tint;
    vec3 hz = mix(uHaze, uHazeSun, pow(s, 6.0) * 0.8 + pow(s, 48.0) * 0.2);
    c = mix(c, hz, smoothstep(0.045, 0.0, el) * 0.92);
    if (ground > 0.5) { c = mix(c, vec3(dot(c, vec3(0.25, 0.6, 0.15))), 0.42) * vec3(1.03, 1.0, 0.96); c = mix(c, gcol, smoothstep(0.0, -0.08, el)); }
    c += glow * (exp(-max(el, 0.0) * 8.0) * (0.65 + 0.35 * sin(atan(d.x, d.z) * 3.0 + 1.0)) + 0.05) * step(0.0, el + 0.02); // city light on the low cloud
    if (disk > 0.0 && ground < 0.5) c += suncol * (disk * smoothstep(0.99990, 0.99996, dot(d, uSunDir)) + 0.9 * pow(s, 900.0) + 0.22 * pow(s, 90.0));
    c += c * (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.02; // no steps in clear air
    gl_FragColor = vec4(c, 1.0); }`;
function skyMesh(ground) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: !ground, fog: false, toneMapped: false,
    uniforms: { map: { value: null }, range: { value: 1 }, gam: { value: 2.2 }, disk: { value: 0 }, ground: { value: ground ? 1 : 0 }, tint: { value: new THREE.Vector3(1, 1, 1) }, gcol: { value: new THREE.Vector3() }, suncol: { value: new THREE.Color() }, glow: { value: new THREE.Vector3() }, uSunDir: U.sunDir, uHaze: U.haze, uHazeSun: U.hazeSun },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w * 0.999999; }', fragmentShader: skyFrag });
  const me = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m); me.frustumCulled = false; me.renderOrder = ground ? 0 : 1; return me;
}

// ---------- environment ----------
export class Environment {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer; this.sun = new THREE.Vector3(0, 1, 0); this.tex = {}; this.envs = {}; this.key = null; this.probes = [];
    scene.fog = new THREE.Fog('#9fbbe0', 1, 10000); // switches the haze chunks on; its own numbers are unused
    this.dome = skyMesh(false); scene.add(this.dome);
    this.envScene = new THREE.Scene(); this.envDome = skyMesh(true); this.envScene.add(this.envDome);
    this.pmrem = clean(new THREE.PMREMGenerator(renderer)); this.blank = even(this.pmrem.fromScene(new THREE.Scene(), 0, 1, 10)).texture; scene.environment = this.blank; // a black stand-in until the sky has loaded, so no surface is prepared twice
    const near = this.near = new THREE.DirectionalLight('#fff', 4); near.castShadow = true; scene.add(near, near.target);
    const far = this.far = new THREE.DirectionalLight('#000', 1); far.castShadow = true; far.shadow.autoUpdate = false; scene.add(far, far.target);
    near.shadow.bias = -0.0004; near.shadow.normalBias = 0.05; far.shadow.bias = -0.0012; far.shadow.normalBias = 1.2;
    this.span = 62; this.setShadowSize(4096, 4096);
    this.exposure = 1; this.onReady = null;
  }
  setShadowSize(n, f) {
    for (const [l, s] of [[this.near, n], [this.far, f]]) { l.shadow.mapSize.set(s, s); l.shadow.map?.dispose(); l.shadow.map = null; }
    const c = this.near.shadow.camera, w = this.span; c.left = c.bottom = -w; c.right = c.top = w; c.near = 1; c.far = 1400; c.updateProjectionMatrix();
    this.far.shadow.needsUpdate = true;
  }
  // light the city shadow map must cover: the track's surroundings
  coverTrack(path) {
    const b = new THREE.Box3(); path.samples.forEach((s, i) => i % 8 === 0 && b.expandByPoint(s.p)); b.min.y = 0;
    this.box = b; this.aimFar();
  }
  aimFar() {
    if (!this.box) return; const b = this.box, c = b.getCenter(new THREE.Vector3()); c.y = 0;
    const r = Math.min(1500, Math.max(500, Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 260));
    this.far.target.position.copy(c); this.far.position.copy(c).addScaledVector(this.sun, 5000); this.far.target.updateMatrixWorld(); this.far.updateMatrixWorld();
    const s = this.far.shadow.camera; s.left = s.bottom = -r; s.right = s.top = r; s.near = 1000; s.far = 9000; s.updateProjectionMatrix();
    this.far.shadow.needsUpdate = true;
  }
  set(key, force = false) {
    const p = SKIES[key] || SKIES.day; if (this.key === key && !force) return; this.key = key; this.p = p;
    this.sun.copy(dirOf(p.el, p.az)); U.sunDir.value.set(this.sun.toArray()); U.haze.value.set(p.haze); U.hazeSun.value.set(p.hazeSun);
    U.fogP.value[0] = p.density; U.fogP.value[2] = p.night; U.fx.value[0] = p.wet; U.fx.value[1] = p.rain; this.exposure = p.exposure;
    this.near.color.set(p.sun); this.near.intensity = p.sunI; this.scene.environmentIntensity = p.env;
    for (const m of [this.dome, this.envDome]) { const u = m.material.uniforms; u.range.value = p.range; u.gam.value = p.gam || 2.2; u.disk.value = p.disk; u.tint.value.fromArray(p.tint); u.gcol.value.fromArray(p.ground); u.glow.value.fromArray(p.glow || [0, 0, 0]).multiplyScalar(m === this.dome ? 1 : 0.12); u.suncol.value.set(p.sun); } this.flash = 0;
    this.aimFar();
    const apply = (t) => { if (this.key !== key) return; this.dome.material.uniforms.map.value = this.envDome.material.uniforms.map.value = t; this.buildEnv(key); this.onReady?.(); };
    if (this.tex[key]) return apply(this.tex[key]);
    // 8192 dots all round where the graphics chip can take it, fewer on phones; only the sky in use and the one before stay in memory
    const max = this.renderer.capabilities.maxTextureSize, W = matchMedia('(pointer:coarse)').matches ? Math.min(6144, max) : Math.min(8192, max); fetch(`./textures/sky/${p.file}.webp`).then((r) => { if (!r.ok) throw new Error('sky ' + r.status); return r.blob(); }).then((b) => window.createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none', ...(W < 8192 ? { resizeWidth: W, resizeHeight: W / 4, resizeQuality: 'high' } : {}) })).then((i) => {
      const t = new THREE.Texture(i); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; t.onUpdate = () => { i.close(); t.onUpdate = null; }; for (const k in this.tex) if (this.tex[k] !== this.dome.material.uniforms.map.value) { this.tex[k].dispose(); delete this.tex[k]; } this.tex[key] = t; apply(t); }).catch((e) => console.warn('sky', e.message));
  }
  buildEnv(key) {
    if (!this.envs[key]) this.envs[key] = even(this.pmrem.fromScene(this.envScene, 0, 0.1, 1000)).texture;
    this.scene.environment = this.envs[key]; this.lit = true; this.onLit?.();
  }
  // sharp shadow map follows the focus point, snapped to whole texels so shadow edges do not crawl
  follow(focus, ahead) {
    const l = this.near, s = l.shadow, t = l.target.position.copy(focus); if (ahead) t.addScaledVector(ahead, this.span * 0.55);
    const z = this.sun, x = _x.set(z.z, 0, -z.x).normalize(), y = _y.crossVectors(z, x), px = 2 * this.span / s.mapSize.x;
    const a = t.dot(x), b = t.dot(y); t.addScaledVector(x, Math.round(a / px) * px - a).addScaledVector(y, Math.round(b / px) * px - b);
    l.position.copy(t).addScaledVector(z, 700); 
  }
  time(t) { U.fogP.value[3] = t; }
}
const _x = new THREE.Vector3(), _y = new THREE.Vector3();
