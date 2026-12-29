/** Flammes, braises et fumées ambiantes : trois appels de dessin pour tout le lieu. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';

export interface Flame { x: number; y: number; z: number; size: number }
export interface Smoke { x: number; y: number; z: number; size: number; rise: number; warm?: number }
const FLAME_V = `attribute vec4 aAt; attribute float aSeed; varying vec2 vUv; varying float vS, vD;
void main(){ vec4 c = viewMatrix * vec4(aAt.xyz, 1.); vec3 up = (viewMatrix * vec4(0.,1.,0.,0.)).xyz;
  vec3 side = normalize(cross(up, normalize(-c.xyz)));
  c.xyz += side * position.x * aAt.w * 1.15 + up * (position.y + .5) * aAt.w * 1.75 + normalize(-c.xyz) * aAt.w * .2;
  vUv = uv; vS = aSeed; vD = -c.z; gl_Position = projectionMatrix * c; }`;
const FLAME_F = `uniform float uTime, uK; uniform sampler2D uNoise; varying vec2 vUv; varying float vS, vD;
void main(){ float t = uTime * 1.15 + vS * 31.; vec2 u = vUv;
  float w = texture2D(uNoise, vec2(u.x * .35 + vS, u.y * .28 - t * .42)).r - .5, w2 = texture2D(uNoise, vec2(u.x * .8 - vS, u.y * .55 - t * .8)).g - .5;
  float x = (u.x - .5) * 2. + (w * 1.5 + w2 * .5) * smoothstep(.02, .7, u.y);
  float body = 1. - smoothstep(0., mix(.62, .1, pow(u.y, .7)) + .12, abs(x));
  float top = 1. - smoothstep(.3 + w2 * .7, .95 + w * .5, u.y);
  float f = body * top * smoothstep(0., .1, u.y); if (f < .01) discard;
  float core = smoothstep(.35, 1., f) * (1. - u.y * .7);
  vec3 c = mix(vec3(1.3,.16,.02), vec3(3.,.95,.18), smoothstep(.12,.6,f)); c = mix(c, vec3(4.6,2.7,1.05), core * core);
  gl_FragColor = vec4(c * uK, f) * smoothstep(0., .25, f); }`;
const EMBER_V = `attribute vec4 aAt; attribute vec3 aSeed; uniform float uTime, uPx; varying vec3 vC;
void main(){ float life = 2.4 + aSeed.x * 2.6, k = fract(uTime / life + aSeed.y), a = aSeed.z * 6.283 + k * 5.;
  vec3 p = aAt.xyz; float r = aAt.w * (.25 + k * 1.1); p += vec3(cos(a) * r + sin(uTime * 1.7 + aSeed.x * 20.) * .22 * k + k * .7, k * (2.2 + aSeed.x * 2.6) * (.6 + aAt.w * .5), sin(a) * r);
  vec4 v = viewMatrix * vec4(p, 1.); float fl = .6 + .4 * sin(uTime * 21. + aSeed.y * 90.);
  vC = mix(vec3(4.2,1.7,.45), vec3(1.6,.2,.03), k) * fl * smoothstep(1., .7, k);
  gl_Position = projectionMatrix * v; gl_PointSize = clamp(.034 * uPx / max(-v.z, .4), 1., 9.); }`;
const EMBER_F = 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., .2, r), 1.); }';
const SMOKE_V = `attribute vec4 aAt; attribute vec3 aSeed; uniform float uTime, uWind, uPuff; varying vec2 vUv; varying float vK, vS, vW, vF;
void main(){ float k = fract(uTime * .07 + aSeed.x); vec3 p = aAt.xyz; float s = aAt.w * (.7 + k * 3.4) * (.7 + .3 * uPuff);
  // Le vent couche la fumée : elle file plus loin et monte moins haut.
  p += vec3(k * k * aSeed.y * .75 * uWind + sin(k * 7. + aSeed.x * 9.) * .25, k * aSeed.y / (.6 + .4 * uWind), k * k * aSeed.y * .28 * uWind);
  vec4 v = viewMatrix * vec4(p, 1.); float a = aSeed.x * 6.28 + k * .9; mat2 m = mat2(cos(a), -sin(a), sin(a), cos(a)); v.xy += m * position.xy * s;
  vUv = uv; vK = k; vS = aSeed.x; vW = aSeed.z; vF = smoothstep(.8, 3.5, -v.z); gl_Position = projectionMatrix * v; }`;
const SMOKE_F = `uniform vec3 uCol; uniform float uPuff; uniform sampler2D uNoise; varying vec2 vUv; varying float vK, vS, vW, vF;
void main(){ float r = length(vUv - .5) * 2.; float n = texture2D(uNoise, vUv * .5 + vS * 5.).r;
  float a = smoothstep(1., .2, r + (n - .5) * .9) * smoothstep(0., .08, vK) * pow(1. - vK, 1.4) * .38 * uPuff * vF; if (a < .004) discard;
  gl_FragColor = vec4(uCol * (.75 + n * .5) + vec3(1.1,.34,.08) * vW * pow(1. - vK, 5.), a); }`;

function quads(): THREE.InstancedBufferGeometry {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index;
  g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); return g;
}
export class Fires {
  /** Tailles de départ, et le foyer de chaque élément. */ private readonly parts: { at: THREE.InstancedBufferAttribute | THREE.BufferAttribute; base: number[]; of: (n: number) => number }[] = [];
  readonly group = new THREE.Group(); private mats: THREE.ShaderMaterial[] = []; private smokeCol = new THREE.Color(); /** Vent et abondance des fumées ; 1 : comme dessinées. */ private wind = { value: 1 }; private puff = { value: 1 };
  constructor(flames: readonly Flame[], smokes: readonly Smoke[], noise: THREE.Texture, embers = 9) {
    const r = mulberry32(5150), t = { value: 0 }, nz = { value: noise };
    if (flames.length) {
      // Trois langues par foyer, décalées : le feu a du volume de près.
      const n = flames.length * 3, at = new Float32Array(n * 4), s = new Float32Array(n);
      flames.forEach((f, i) => { for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, o = k ? f.size * 0.24 : 0; at.set([f.x + Math.cos(a) * o, f.y - f.size * 0.08, f.z + Math.sin(a) * o, f.size * (k ? 0.72 : 1)], (i * 3 + k) * 4); s[i * 3 + k] = r(); } });
      const g = quads(), ga = new THREE.InstancedBufferAttribute(at, 4), sizes = (l: Float32Array): number[] => Array.from({ length: l.length / 4 }, (_, k) => l[k * 4 + 3]!);
      this.parts.push({ at: ga, base: sizes(at), of: (k) => Math.floor(k / 3) }); g.setAttribute('aAt', ga); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 1)); g.instanceCount = n;
      this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FLAME_V, fragmentShader: FLAME_F, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, uniforms: { uTime: t, uNoise: nz, uK: { value: 1 } } })), 5);
      const m = flames.length * embers, ea = new Float32Array(m * 4), es = new Float32Array(m * 3);
      for (let i = 0; i < m; i++) { const f = flames[i % flames.length]; ea.set([f.x, f.y + f.size * 0.4, f.z, f.size], i * 4); es.set([r(), r(), r()], i * 3); }
      const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3)); const eat = new THREE.BufferAttribute(ea, 4); this.parts.push({ at: eat, base: sizes(ea), of: (k) => k % flames.length }); eg.setAttribute('aAt', eat); eg.setAttribute('aSeed', new THREE.BufferAttribute(es, 3));
      const em = new THREE.ShaderMaterial({ vertexShader: EMBER_V, fragmentShader: EMBER_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: t, uPx: { value: 900 } } });
      const pts = new THREE.Points(eg, em); pts.onBeforeRender = (rr, _s, cam) => { em.uniforms.uPx.value = rr.getDrawingBufferSize(size).y * 0.5 * (cam as THREE.PerspectiveCamera).projectionMatrix.elements[5]; };
      this.put(pts, 7);
    }
    if (smokes.length) {
      const per = 9, n = smokes.length * per, at = new Float32Array(n * 4), s = new Float32Array(n * 3);
      smokes.forEach((k, i) => { for (let j = 0; j < per; j++) { at.set([k.x, k.y, k.z, k.size], (i * per + j) * 4); s.set([(j + r() * 0.5) / per, k.rise, k.warm ?? 0], (i * per + j) * 3); } });
      const g = quads(); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(s, 3)); g.instanceCount = n;
      this.put(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SMOKE_V, fragmentShader: SMOKE_F, transparent: true, depthWrite: false, uniforms: { uTime: t, uNoise: nz, uCol: { value: this.smokeCol }, uWind: this.wind, uPuff: this.puff } })), 3);
    }
  }
  /** Flammes et braises du foyer `i`, de 0 à 1 ; à 0, il ne reste que des braises. */
  strength(i: number, k: number): void {
    for (const p of this.parts) { const v = p.at.array as Float32Array; for (let n = 0; n < p.base.length; n++) if (p.of(n) === i) v[n * 4 + 3] = p.base[n]! * (0.14 + 0.86 * k); p.at.needsUpdate = true; }
  }
  private put(o: THREE.Mesh | THREE.Points, order: number): void { o.frustumCulled = false; o.renderOrder = order; this.group.add(o); this.mats.push(o.material as THREE.ShaderMaterial); }
  update(time: number, smoke: THREE.Color, wind = 1, puff = 1): void { this.wind.value = wind; this.puff.value = puff; for (const m of this.mats) m.uniforms.uTime.value = time; this.smokeCol.copy(smoke); }
}
const size = new THREE.Vector2();

const MOLTEN_V = '#include <fog_pars_vertex>\nvarying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}';
const MOLTEN_F = `#include <fog_pars_fragment>
uniform float uTime; uniform vec2 uFlow; uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vP;
void main(){ vec2 u = vUv * .16; float a = texture2D(uNoise, u + uFlow * uTime * .05).r, b = texture2D(uNoise, u * 2.3 + uFlow * uTime * .085 + a * .16).g;
  float k = a * .55 + b * .55; vec3 c = mix(vec3(.5,.035,.006), vec3(2.6,.55,.06), smoothstep(.32,.52,k)); c = mix(c, vec3(4.4,2.1,.55), smoothstep(.52,.78,k));
  float crust = smoothstep(.36, .27, k); c = mix(c, vec3(.06,.03,.025), crust * .75);
  gl_FragColor = vec4(c, 1.);\n#include <fog_fragment>\n}`;
/** Métal en fusion ; `flow` en mètres par seconde dans les coordonnées de texture. */
export function moltenMaterial(noise: THREE.Texture, flow: [number, number]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: MOLTEN_V, fragmentShader: MOLTEN_F, fog: true, side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uFlow: { value: new THREE.Vector2(...flow) }, uNoise: { value: noise } } });
}
