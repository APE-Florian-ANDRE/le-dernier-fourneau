/** Ciel, astre, ambiance et brouillard d'un lieu, avec passage continu d'un état à l'autre (nuit → aube). */
import * as THREE from 'three';
import type { Ctx } from '../../core/types';
import type { SkyState } from '../../core/sky';
import { WEATHER, type Air } from '../../core/weather';
import type { Mountains } from '../build/terrain';
import type { WorldQuality } from '../quality';

export type { SkyState };
const SKY_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }';
const SKY_F = `varying vec3 vD; uniform vec3 uZen, uHor, uGlow, uSun, uDisc; uniform float uStars, uCloud, uTime, uMoon, uAurora;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.07+3.1; a*=.5; } return s; }
// Un rideau : bord net en bas, qui ondule, et des rais qui montent en s'éteignant. Au nord seulement, sans couture.
vec3 curtain(float az, float y, float base, float seed){
  float w = az * 2.6 + seed, t = uTime * .035;
  float low = base + .16 * (n2(vec2(w * .8 + t, seed)) - .5) + .05 * (n2(vec2(w * 3.1 - t * 1.7, seed + 5.)) - .5);
  float up = y - low, ray = .35 + .65 * n2(vec2(az * 34. + 5. * n2(vec2(w, t)), uTime * .11 + seed));
  float body = smoothstep(-.012, .02, up) * exp(-max(up, 0.) * (6.5 - 3. * ray)) * ray * smoothstep(.12, .6, n2(vec2(w * .7 - t * .8, seed + 9.)));
  return mix(vec3(.10, .85, .42), vec3(.42, .22, .78), smoothstep(.04, .34, up)) * body;
}
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.);
  vec3 c = mix(uHor, uZen, pow(y, .55));
  float s = max(dot(d, uSun), 0.);
  c += uGlow * (pow(s, 6.) * .35 + pow(s, 48.) * .5) * (1. - .4*y);
  float m = 0.;
  if (uStars > .01 && d.y > 0.) {
    vec2 q = vec2(atan(d.x, d.z) * 95., asin(d.y) * 130.); vec2 id = floor(q), f = fract(q) - .5; float r = h(id);
    float on = step(.955, r) * smoothstep(.0, .2, d.y);
    vec2 o = vec2(h(id + 7.) - .5, h(id + 13.) - .5) * .6;
    float tw = .75 + .25 * sin(uTime * (1. + r * 3.) + r * 90.);
    c += vec3(.8,.88,1.) * on * smoothstep(.16, .0, length((f - o) * vec2(max(cos(asin(d.y)),.3), 1.))) * uStars * tw * (.25 + 1.6 * h(id + 3.));
  }
  if (uAurora > .01 && d.y > .02) {
    float az = atan(d.x, -d.z), side = smoothstep(1.9, .9, abs(az));
    if (side > 0.) c += (curtain(az, d.y, .24, 2.) + .6 * curtain(az, d.y, .42, 17.)) * side * uAurora * (.45 + .55 * n2(vec2(uTime * .03, 4.)));
  }
  float a = acos(clamp(dot(d, uSun), -1., 1.));
  if (uMoon > .01 && a < .06) {
    vec3 t = normalize(cross(uSun, vec3(0,1,0))), b = cross(t, uSun); vec2 u = vec2(dot(d,t), dot(d,b)) / .036;
    float r2 = dot(u,u); m = smoothstep(1., .94, r2);
    float seas = fb(u * 1.7 + 4.); float lit = smoothstep(-.35, .5, dot(vec3(u, sqrt(max(1. - r2, 0.))), normalize(vec3(-.55,.35,.7))));
    c = mix(c, uDisc * (.55 + .6 * seas) * (.05 + lit), m * uMoon);
  } else c += uDisc * (1. - uMoon) * smoothstep(.034, .026, a) * 4.;
  if (uCloud > .01 && d.y > .015) {
    vec2 p = d.xz / (d.y + .18) * 1.3 + uTime * .006; float k = smoothstep(.46, .82, fb(p + fb(p * 1.9) * .5));
    vec3 cc = mix(uHor * 1.15, uZen * 1.3 + uHor * .3, .35) + uGlow * pow(s, 3.) * .7;
    c = mix(c, cc, k * uCloud * smoothstep(.015, .16, d.y) * (1. - .6 * m));
  }
  gl_FragColor = vec4(c, 1.);
}`;
const cA = new THREE.Color(), cB = new THREE.Color(), tmp = new THREE.Vector3(), eye = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
/** La neige qui vole, de nuit. */ const PALE = 0x7c89a8;
const HEX = ['zenith', 'horizon', 'glow', 'sunColor', 'hemiSky', 'hemiGround', 'fog', 'rim', 'haze'] as const;
const NUM = ['stars', 'clouds', 'disc', 'sunPower', 'hemiPower', 'env', 'density', 'rimPower'] as const;
/** Ciel intermédiaire entre deux états qui ont le même astre, écrit dans `out`. */
export function mixSky(a: SkyState, b: SkyState, k: number, out: SkyState): SkyState {
  for (const h of HEX) out[h] = cA.setHex(a[h]).lerp(cB.setHex(b[h]), k).getHex();
  for (const n of NUM) out[n] = a[n] + (b[n] - a[n]) * k;
  for (let i = 0; i < 3; i++) out.sun[i] = a.sun[i]! + (b.sun[i]! - a.sun[i]!) * k;
  return out;
}
/** Clarté des aurores : au-dessous des feux et des avertissements, qui doivent toujours se lire d'abord. */
export const AURORA = 0.42;
/** Secondes pour passer d'une lumière à l'autre : moins que le temps de sortir de la galerie. */
const GLIDE = 2;
const shine = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const blend = (out: THREE.Color, a: number, b: number, k: number) => out.copy(cA.setHex(a)).lerp(cB.setHex(b), k);

export class Atmosphere {
  readonly group = new THREE.Group();
  readonly sun: THREE.DirectionalLight; private rim: THREE.DirectionalLight; private hemi: THREE.HemisphereLight;
  private fog: THREE.FogExp2; private sky: THREE.ShaderMaterial; private env: THREE.DataTexture; private dir = new THREE.Vector3(); private span: number;
  private sunDirs: [THREE.Vector3, THREE.Vector3]; k = -1; private even = false;
  /** Temps qu'il fait. */ private air: Readonly<Air> = WEATHER.calme;
  /** Scène dont ce ciel règle l'air ; null : lieu endormi. */ private scene: THREE.Scene | null = null; private envPower = 1;
  /** Lumière du lieu quitté, qui s'efface dans la galerie : 1 à l'échange, 0 deux secondes plus tard. */ private from: SkyState | null = null; private left = 0; private last = -1;
  constructor(private ctx: Ctx, private a: SkyState, private b: SkyState, q: WorldQuality, private mountains: Mountains) {
    this.span = q.shadowSpan; this.sunDirs = [new THREE.Vector3(...a.sun).normalize(), new THREE.Vector3(...b.sun).normalize()];
    const color = () => ({ value: new THREE.Color() });
    this.sky = new THREE.ShaderMaterial({
      vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth,
      uniforms: { uZen: color(), uHor: color(), uGlow: color(), uSun: { value: this.dir }, uDisc: color(), uStars: { value: 0 }, uCloud: { value: 0 }, uTime: { value: 0 }, uMoon: { value: 1 }, uAurora: { value: 0 } },
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), this.sky); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'ciel';
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true;
    const s = this.sun.shadow, half = this.span / 2;
    s.mapSize.setScalar(q.shadow); s.camera.left = s.camera.bottom = -half; s.camera.right = s.camera.top = half; s.camera.near = 1; s.camera.far = 150;
    s.bias = -0.0004; s.normalBias = 0.045; s.radius = 2.2;
    this.rim = new THREE.DirectionalLight(0xffffff, 0); this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    this.group.add(dome, this.sun, this.sun.target, this.rim, this.rim.target, this.hemi, mountains.mesh);
    this.fog = new THREE.FogExp2(0x000000, 0.01); this.env = this.makeEnv();
    this.set(0);
  }
  get haze(): THREE.FogExp2 { return this.fog; }
  attach(scene: THREE.Scene): void { this.scene = scene; scene.fog = this.fog; scene.background = null; scene.environment = this.env; scene.environmentIntensity = this.envPower; }
  detach(): void { const s = this.scene; this.scene = null; if (!s) return; if (s.fog === this.fog) s.fog = null; if (s.environment === this.env) s.environment = null; }
  /** Ce que la lumière est à cet instant, temps qu'il fait compris. */
  now(): SkyState {
    const u = this.sky.uniforms, hex = (n: string): number => (u[n]!.value as THREE.Color).getHex(), { a } = this;
    return { ...a, zenith: hex('uZen'), horizon: hex('uHor'), stars: u.uStars.value as number, clouds: u.uCloud.value as number, sun: [this.dir.x, this.dir.y, this.dir.z],
      sunColor: this.sun.color.getHex(), sunPower: this.sun.intensity, hemiSky: this.hemi.color.getHex(), hemiGround: this.hemi.groundColor.getHex(), hemiPower: this.hemi.intensity, env: this.envPower,
      fog: this.fog.color.getHex(), density: this.fog.density, rim: this.rim.color.getHex(), rimPower: this.rim.intensity, haze: (this.mountains.mat.uniforms.uHaze.value as THREE.Color).getHex() };
  }
  /** Part de la lumière d'un autre lieu ; l'astre, lui, prend sa place tout de suite : dans la galerie, on ne le voit pas. */
  glide(from: SkyState | undefined): void { this.from = from ?? null; this.left = from ? 1 : 0; this.last = -1; const { k } = this; this.k = -1; this.set(k, this.even); }
  get drift(): number { return this.left * this.left * (3 - 2 * this.left); }
  private soften(f: SkyState): void {
    const k = this.drift, to = (c: THREE.Color, hex: number): void => { c.lerp(cB.setHex(hex), k); }, l = (a: number, b: number): number => a + (b - a) * k;
    to(this.hemi.color, f.hemiSky); to(this.hemi.groundColor, f.hemiGround); this.hemi.intensity = l(this.hemi.intensity, f.hemiPower); to(this.rim.color, f.rim); this.rim.intensity = l(this.rim.intensity, f.rimPower);
    to(this.fog.color, f.fog); this.fog.density = l(this.fog.density, f.density); this.envPower = l(this.envPower, f.env); to(this.sun.color, f.sunColor); this.sun.intensity = l(this.sun.intensity, f.sunPower);
  }
  /** Reflet du ciel, neutre : un dégradé, une lune diffuse, un horizon plus clair. */
  private makeEnv(): THREE.DataTexture {
    const w = 64, h = 32, d = new Uint16Array(w * h * 4), put = THREE.DataUtils.toHalfFloat, s = this.sunDirs[0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const el = ((j + 0.5) / h - 0.5) * Math.PI, az = ((i + 0.5) / w - 0.5) * Math.PI * 2, y = Math.sin(el), x = Math.cos(el) * Math.cos(az), z = Math.cos(el) * Math.sin(az);
      const sky = y > 0 ? 0.55 + 0.6 * Math.pow(1 - y, 3) : 0.28, m = Math.pow(Math.max(0, x * s.x + y * s.y + z * s.z), 24) * 6, k = (j * w + i) * 4, warm = Math.exp(-Math.abs(y) * 9) * 0.35;
      d[k] = put(sky * 0.72 + m + warm); d[k + 1] = put(sky * 0.85 + m * 0.98 + warm * 0.75); d[k + 2] = put(sky * 1.05 + m * 0.95 + warm * 0.5); d[k + 3] = put(1);
    }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true;
    return t;
  }
  /** Change les deux états entre lesquels passe le ciel. `even` : passage à vitesse égale, pour une horloge qui ne s'arrête pas aux étapes. */
  between(a: SkyState, b: SkyState, k: number, even = false): void {
    this.a = a; this.b = b; this.sunDirs[0].set(...a.sun).normalize(); this.sunDirs[1].set(...b.sun).normalize();
    this.k = -1; this.set(k, even);
  }
  set(k: number, even = false): void {
    k = Math.min(1, Math.max(0, k)); if (k === this.k) return; this.k = k; this.even = even; const { air } = this;
    const { a, b } = this, e = even ? k : k * k * (3 - 2 * k), l = (p: number, r: number) => p + (r - p) * e, u = this.sky.uniforms;
    blend(u.uZen.value as THREE.Color, a.zenith, b.zenith, e); blend(u.uHor.value as THREE.Color, a.horizon, b.horizon, e);
    u.uStars.value = l(a.stars, b.stars); u.uCloud.value = l(a.clouds, b.clouds);
    // Un seul astre porte l'ombre : la lune s'éteint avant que le soleil ne se lève.
    const same = this.sunDirs[0].distanceToSquared(this.sunDirs[1]) < 0.04 || a.stars > 0 === b.stars > 0, first = k < 0.42, w = same ? 1 : first ? 1 - k / 0.42 : (k - 0.42) / 0.58, s = first ? a : b;
    this.dir.copy(same ? tmp.copy(this.sunDirs[0]).lerp(this.sunDirs[1], e).normalize() : this.sunDirs[first ? 0 : 1]);
    if (same) blend(this.sun.color, a.sunColor, b.sunColor, e); else this.sun.color.setHex(s.sunColor);
    this.sun.intensity = same ? l(a.sunPower, b.sunPower) : s.sunPower * w * w * (3 - 2 * w);
    (u.uDisc.value as THREE.Color).copy(this.sun.color).multiplyScalar((same ? l(a.disc, b.disc) : s.disc) * w); u.uMoon.value = s.stars > 0 ? 1 : 0;
    blend(u.uGlow.value as THREE.Color, a.glow, b.glow, e).multiplyScalar(same ? 1 : first ? w : 0.3 + 0.7 * w);
    blend(this.hemi.color, a.hemiSky, b.hemiSky, e); blend(this.hemi.groundColor, a.hemiGround, b.hemiGround, e); this.hemi.intensity = l(a.hemiPower, b.hemiPower);
    blend(this.rim.color, a.rim, b.rim, e); this.rim.intensity = l(a.rimPower, b.rimPower);
    blend(this.fog.color, a.fog, b.fog, e); this.fog.density = l(a.density, b.density); this.envPower = l(a.env, b.env);
    (u.uZen.value as THREE.Color).lerp(cB.copy(u.uHor.value as THREE.Color).multiplyScalar(0.85), air.grey);
    // Seule une vraie nuit les montre : le jour, le crépuscule et la fin de nuit les effacent.
    u.uAurora.value = AURORA * air.aurora * THREE.MathUtils.smoothstep(u.uStars.value as number, 0.3, 0.75);
    u.uStars.value *= air.stars; u.uCloud.value = Math.min(1, Math.max(0, u.uCloud.value + air.clouds)); this.fog.density *= air.fog;
    // Astre voilé : ce qu'il perd revient par le ciel, un corps debout reçoit autant de lumière.
    const lost = this.sun.intensity * air.veil; this.sun.intensity -= lost; this.hemi.intensity += lost * shine(this.sun.color) / Math.max(0.05, shine(this.hemi.color));
    if (u.uMoon.value > 0) (u.uDisc.value as THREE.Color).multiplyScalar(1 - 0.6 * air.veil); else (u.uDisc.value as THREE.Color).multiplyScalar(1 - air.veil);
    const m = this.mountains.mat.uniforms; (m.uSun.value as THREE.Vector3).copy(this.dir); (m.uSunCol.value as THREE.Color).copy(this.sun.color).multiplyScalar(this.sun.intensity);
    (m.uSky.value as THREE.Color).copy(this.hemi.color).multiplyScalar(this.hemi.intensity * 0.32); blend(m.uHaze.value as THREE.Color, a.haze, b.haze, e);
    if (air.white > 0) { this.fog.color.lerp(cB.setHex(PALE), air.white); for (const c of [u.uZen, u.uHor, u.uGlow, m.uHaze]) (c.value as THREE.Color).lerp(this.fog.color, air.white); (u.uDisc.value as THREE.Color).multiplyScalar(1 - air.white); }
    this.mountains.mat.visible = air.white < 0.9;
    if (this.from && this.left > 0) this.soften(this.from);
    if (this.scene) this.scene.environmentIntensity = this.envPower;
  }
  /** L'air a changé : même heure, autre temps. */
  tune(air: Readonly<Air>): void { this.air = air; const { k } = this; this.k = -1; this.set(k, this.even); }
  update(time: number): void {
    this.sky.uniforms.uTime.value = time;
    if (this.left > 0) { this.left = Math.max(0, this.left - (this.last < 0 ? 0 : Math.min(0.1, Math.max(0, time - this.last))) / GLIDE); this.last = time; const { k } = this; this.k = -1; this.set(k, this.even); if (this.left === 0) this.from = null; }
    const cam = this.ctx.camera; cam.getWorldPosition(eye); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    // Ombres centrées devant le regard, calées sur les texels pour ne pas scintiller.
    const c = tmp.copy(eye).addScaledVector(fwd, this.span * 0.27); c.y = 1;
    right.set(0, 1, 0).cross(this.dir).normalize(); up.copy(this.dir).cross(right);
    const t = this.span / this.sun.shadow.mapSize.x, x = Math.round(c.dot(right) / t) * t, y = Math.round(c.dot(up) / t) * t, z = c.dot(this.dir);
    this.sun.target.position.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(this.dir, z);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, 75);
    // Contre-jour discret qui suit le regard : il cerne les silhouettes des Sourds.
    this.rim.target.position.copy(eye); this.rim.position.copy(eye).addScaledVector(fwd, 20); this.rim.position.y += 9;
  }
  dispose(): void {
    this.detach();
    this.env.dispose(); this.sky.dispose(); this.mountains.mat.dispose(); this.sun.dispose(); this.rim.dispose(); this.hemi.dispose();
  }
}
