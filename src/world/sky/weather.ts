/** Neige qui tombe et nappes de brume : tout se déplace dans le shader. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import { WEATHER, type Air } from '../../core/weather';
import { NO_CAVES, type Caves } from '../build/materials';

const SNOW_V = `attribute vec3 aSeed; uniform float uTime, uPx, uFall, uFlake; uniform vec2 uDrift; uniform vec4 uRoof, uCave[2]; uniform vec2 uCaveTop; uniform vec3 uBox; varying float vA;
void main(){
  vec3 c = cameraPosition; float sp = 0.75 + aSeed.y * 0.7;
  vec3 p = position * uBox; p.y -= uFall * sp; p.x += uDrift.x * (.8 + .4 * aSeed.z) + sin(uTime * .6 + aSeed.x * 40.) * .55; p.z += uDrift.y * (.8 + .4 * aSeed.z) + cos(uTime * .5 + aSeed.z * 40.) * .45;
  p = mod(p - c + uBox * .5, uBox) - uBox * .5 + c;
  vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z;
  bool under = p.x > uRoof.x && p.z > uRoof.y && p.x < uRoof.z && p.z < uRoof.w && p.y < 18.;
  for (int i = 0; i < 2; i++) under = under || (p.x > uCave[i].x && p.z > uCave[i].y && p.x < uCave[i].z && p.z < uCave[i].w && p.y < (i == 0 ? uCaveTop.x : uCaveTop.y));
  vec3 r = abs(p - c) / (uBox * .5);
  vA = under ? 0. : smoothstep(.5, 1.6, d) * (1. - smoothstep(.75, 1., max(r.x, max(r.y, r.z)))) * (.4 + .5 * aSeed.x);
  gl_Position = under ? vec4(2., 2., 2., 1.) : projectionMatrix * v;
  gl_PointSize = clamp((.018 + .022 * aSeed.z) * uFlake * uPx / max(d, .3), 1., 14.);
}`;
const SNOW_F = `uniform vec3 uCol; varying float vA; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uCol, vA * smoothstep(1., .35, r)); }`;
const MIST_V = `attribute vec4 aAt; attribute float aSeed; uniform float uDrift; uniform vec2 uWrap, uOrigin; varying vec2 vUv; varying vec3 vWp; varying float vS, vFade;
void main(){
  vec3 o = aAt.xyz; o.x = mod(o.x + uDrift * (.4 + aSeed * .45) + uWrap.x, uWrap.x * 2.) - uWrap.x;
  vec4 v = viewMatrix * vec4(o.x + uOrigin.x, o.y, o.z + uOrigin.y, 1.); float d = -v.z;
  v.xy += position.xy * aAt.w * vec2(1., .34); vUv = uv; vS = aSeed; vWp = cameraPosition + transpose(mat3(viewMatrix)) * v.xyz;
  vFade = smoothstep(3., 11., d) * (1. - smoothstep(uWrap.x * .8, uWrap.x, abs(o.x)));
  gl_Position = projectionMatrix * v; }`;
const MIST_F = `uniform vec3 uCol; uniform float uTime, uK; uniform sampler2D uNoise; uniform vec4 uCave[2]; uniform vec2 uCaveTop; varying vec2 vUv; varying vec3 vWp; varying float vS, vFade;
float cave(vec4 r, float top){ return step(r.x, vWp.x) * step(vWp.x, r.z) * step(r.y, vWp.z) * step(vWp.z, r.w) * step(vWp.y, top); }
void main(){ if (cave(uCave[0], uCaveTop.x) + cave(uCave[1], uCaveTop.y) > 0.) discard; vec2 c = vUv * 2. - 1.; float n = texture2D(uNoise, vUv * vec2(.42,.2) + vec2(vS * 7. + uTime * .006, vS * 3.)).r * .65 + texture2D(uNoise, vUv * .7 - uTime * .009 + vS).g * .35;
  float a = smoothstep(1., .15, length(c)) * smoothstep(.28, .78, n) * vFade * uK; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }`;

export class Weather {
  readonly group = new THREE.Group(); private snow: THREE.ShaderMaterial; private mist: THREE.ShaderMaterial; private fog: THREE.Color | null = null;
  private pts: THREE.Points; private last = -1;
  /** `count` : flocons par temps calme ; on en garde assez pour une forte chute. */
  constructor(private count: number, mist: number, half: number, roof: THREE.Vector4, noise: THREE.Texture, private o: { snow: number; mist: number; keepOut?: (x: number, z: number) => boolean; /** Centre du lieu dans le monde ; `roof` est dans le monde aussi. */ origin?: readonly [number, number]; caves?: Caves }) {
    const caves = o.caves ?? NO_CAVES, uCave = { value: caves.at }, uCaveTop = { value: caves.top };
    count = Math.round(count * WEATHER.neige.snow);
    const r = mulberry32(77), p = new Float32Array(count * 3), s = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) { p[i] = r(); s[i] = r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(s, 3));
    this.snow = new THREE.ShaderMaterial({ vertexShader: SNOW_V, fragmentShader: SNOW_F, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uFall: { value: 0 }, uFlake: { value: 1 }, uDrift: { value: new THREE.Vector2() }, uPx: { value: 900 }, uRoof: { value: roof }, uCave, uCaveTop, uBox: { value: new THREE.Vector3(34, 16, 34) }, uCol: { value: new THREE.Color() } } });
    const pts = this.pts = new THREE.Points(g, this.snow); pts.frustumCulled = false; pts.renderOrder = 6; pts.name = 'neige';
    pts.onBeforeRender = (rr, _s, cam) => { this.snow.uniforms.uPx.value = rr.getDrawingBufferSize(size).y * 0.5 * (cam as THREE.PerspectiveCamera).projectionMatrix.elements[5]; };
    const q = new THREE.PlaneGeometry(1, 1), ig = new THREE.InstancedBufferGeometry(); ig.index = q.index; ig.setAttribute('position', q.attributes.position); ig.setAttribute('uv', q.attributes.uv);
    const at = new Float32Array(mist * 4), sd = new Float32Array(mist);
    for (let i = 0; i < mist; i++) {
      let x = 0, z = 0; for (let t = 0; t < 8; t++) { x = (r() * 2 - 1) * half; z = (r() * 2 - 1) * half; if (!o.keepOut?.(x, z)) break; }
      const w = 14 + r() * 12; at.set([x, 0.4 + r() * 1.3, z, w], i * 4); sd[i] = r();
    }
    ig.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); ig.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 1)); ig.instanceCount = mist;
    this.mist = new THREE.ShaderMaterial({ vertexShader: MIST_V, fragmentShader: MIST_F, transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uDrift: { value: 0 }, uK: { value: o.mist }, uNoise: { value: noise }, uCol: { value: new THREE.Color() }, uWrap: { value: new THREE.Vector2(half * 1.15, 0) }, uOrigin: { value: new THREE.Vector2(...(o.origin ?? [0, 0])) }, uCave, uCaveTop } });
    const mm = new THREE.Mesh(ig, this.mist); mm.frustumCulled = false; mm.renderOrder = 4; mm.name = 'brume';
    this.group.add(pts, mm);
  }
  /** `scene` : tout ce qui porte le brouillard du moment. */
  update(time: number, scene: Pick<THREE.Scene, 'fog'>, air: Readonly<Air>): void {
    const s = this.snow.uniforms, m = this.mist.uniforms, dt = this.last < 0 ? 0 : Math.min(0.1, Math.max(0, time - this.last)); this.last = time;
    s.uTime.value = time; m.uTime.value = time;
    // Vitesses cumulées : quand le vent change, les flocons virent, ils ne sautent pas.
    s.uFlake.value = air.flake; s.uFall.value += dt * air.fall; (s.uDrift.value as THREE.Vector2).x += dt * air.drift; (s.uDrift.value as THREE.Vector2).y += dt * air.drift * 0.36;
    m.uDrift.value += dt * (0.25 + air.drift * 0.45); m.uK.value = Math.min(0.6, this.o.mist * air.mist);
    this.pts.geometry.setDrawRange(0, Math.round(this.count * air.snow));
    this.fog = scene.fog ? (scene.fog as THREE.FogExp2).color : null;
    if (this.fog) { (this.mist.uniforms.uCol.value as THREE.Color).copy(this.fog).multiplyScalar(1.25); (this.snow.uniforms.uCol.value as THREE.Color).copy(this.fog).multiplyScalar(1.6).addScalar(this.o.snow); }
  }
}
const size = new THREE.Vector2();
