/** Taches de sang et de suie : plans instanciés, éclairés et humides, qui s'étalent, sèchent et foncent. Un appel de dessin. */
import * as THREE from 'three';

const CAP = 480;
/** Les plus anciennes s'effacent avant d'être remplacées : aucune tache ne disparaît d'un coup. */
const AHEAD = 10, FADE = 2.5;
/** Places réservées à la suie, prises sur la limite : ni l'une ni l'autre ne chasse jamais l'autre. */
export const SOOT = 10;

const VERT_HEAD = /* glsl */`
attribute vec4 aInfo; // tuile, naissance, durée d'étalement, début d'effacement
attribute vec4 aLook; // humidité, séchage (s), opacité, nature (0 : sang, 1 : suie)
varying vec2 vSt; varying vec4 vInfoS; varying vec4 vLookS; varying vec3 vTanS; varying vec3 vBitS;
#include <common>`;
const VERT_BODY = /* glsl */`
#include <begin_vertex>
vSt = uv; vInfoS = aInfo; vLookS = aLook;
vTanS = normalize(normalMatrix * (mat3(instanceMatrix) * vec3(1.0, 0.0, 0.0)));
vBitS = normalize(normalMatrix * (mat3(instanceMatrix) * vec3(0.0, 1.0, 0.0)));`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D uStain; uniform float uClock;
varying vec2 vSt; varying vec4 vInfoS; varying vec4 vLookS; varying vec3 vTanS; varying vec3 vBitS;
#include <common>`;
const FRAG_COLOR = /* glsl */`
#include <color_fragment>
float stAge = uClock - vInfoS.y;
if (stAge < 0.0) discard;
float stTile = floor(vInfoS.x + 0.5);
vec2 stCell = vec2(mod(stTile, 4.0), floor(stTile / 4.0));
vec4 stTex = texture2D(uStain, (stCell + clamp(vSt, 0.004, 0.996)) * vec2(0.25, 0.5));
float stGrow = 1.0 - pow(1.0 - clamp(stAge / max(vInfoS.z, 0.01), 0.0, 1.0), 2.2);
float stCut = mix(0.97, 0.36, stGrow);
float stMask = smoothstep(stCut - 0.03, stCut + 0.07, stTex.a);
float stDry = clamp(stAge / vLookS.y, 0.0, 1.0); stDry = stDry * (2.0 - stDry);
float stThick = smoothstep(stCut, stCut + 0.4, stTex.a);
// Le bord sèche le premier et laisse un liseré plus sombre.
float stRim = 1.0 - smoothstep(0.02, 0.16, stTex.a - stCut);
float stLocal = clamp(stDry + stRim * stDry * 0.7, 0.0, 1.0);
vec3 stFresh = mix(vec3(0.34, 0.012, 0.009), vec3(0.13, 0.004, 0.004), stThick);
vec3 stOld = mix(vec3(0.085, 0.017, 0.010), vec3(0.036, 0.008, 0.006), max(stThick, stRim * 0.8));
stFresh *= mix(1.45, 1.0, vLookS.x); // absorbé par la neige : plus clair, plus rouge
diffuseColor.rgb = mix(stFresh, stOld, stLocal) * (0.86 + 0.28 * stTex.b);
float stFade = vInfoS.w > 0.0 ? 1.0 - clamp((uClock - vInfoS.w) / ${FADE.toFixed(1)}, 0.0, 1.0) : 1.0;
diffuseColor.a = stMask * vLookS.z * stFade * mix(0.8, 0.97, stThick);
float stWet = vLookS.x * (1.0 - stLocal);
vec3 stEmber = vec3(0.0);
if (vLookS.w > 0.5) {
  // Suie : cœur dense, bord soufflé en rayons, grain tiré du même atlas. Quelques tisons s'y éteignent.
  vec2 stP = vSt - 0.5; float stR = length(stP) * 2.0, stA = atan(stP.y, stP.x);
  vec2 stS = vec2(vInfoS.y * 0.37, vInfoS.y * 0.71);
  #define SOOT_N(q) texture2D(uStain, (vec2(1.0, 0.0) + fract(q) * 0.9 + 0.05) * vec2(0.25, 0.5), -2.0).b
  float stN = SOOT_N(stP * 0.16 + stS) * 0.6 + SOOT_N(stP * 0.5 + stS) * 0.4;
  float stRay = SOOT_N(vec2(0.5 + 0.09 * cos(stA), 0.5 + 0.09 * sin(stA)) + stS) * 0.6 + SOOT_N(vec2(0.5 + 0.28 * cos(stA), 0.5 + 0.28 * sin(stA)) + stS) * 0.4;
  float stE = stR + (stN - 0.5) * 0.45 + (stRay - 0.5) * 0.6 * smoothstep(0.25, 0.8, stR);
  float stK = (1.0 - smoothstep(0.45, 1.0, stE)) * (1.0 - smoothstep(0.86, 1.0, stR));
  float stFine = SOOT_N(stP * 1.4 + stS);
  diffuseColor.rgb = mix(vec3(0.03, 0.024, 0.02), vec3(0.008, 0.007, 0.007), stK) * (0.7 + 0.6 * stFine);
  diffuseColor.a = clamp(stK * 1.7, 0.0, 0.95) * (0.8 + 0.2 * stFine) * vLookS.z * stFade * smoothstep(0.0, 0.18, stAge);
  stEmber = vec3(2.6, 0.5, 0.05) * smoothstep(0.78, 0.92, SOOT_N(stP * 1.9 + stS.yx)) * stK * exp(-stAge * 1.1);
  stWet = 0.0;
}
if (diffuseColor.a < 0.01) discard;`;
const FRAG_ROUGH = /* glsl */`
float roughnessFactor = vLookS.w > 0.5 ? 0.96 : mix(0.82, 0.4, stWet) + (stTex.b - 0.5) * 0.12 * (1.0 - stWet);`;
/** Un reflet large blanchirait toute la tache face au soleil : le sang frais ne renvoie qu'une part de la lumière. */
const FRAG_SHEEN = /* glsl */`
#include <lights_physical_fragment>
float stSheen = mix(1.0, 0.12, stWet); material.specularColor *= stSheen; material.specularF90 *= stSheen;`;
const FRAG_NORMAL = /* glsl */`
vec2 stB = vLookS.w > 0.5 ? vec2(0.0) : (stTex.rg * 2.0 - 1.0) * mix(0.35, 1.0, stWet);
normal = normalize(normal + normalize(vTanS) * stB.x + normalize(vBitS) * stB.y);`;

export class Decals {
  readonly mesh: THREE.InstancedMesh;
  private readonly info: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly clock = { value: 0 };
  /** Le sang tourne de SOOT à la limite, la suie dans les premières places. */
  private head = SOOT; private used = SOOT; private sootHead = 0; private sooty = false; private limit = CAP; private dirty = false;

  constructor(texture: THREE.Texture) {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    geo.setAttribute('aInfo', this.info); geo.setAttribute('aLook', this.look);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, metalness: 0, roughness: 0.2, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uStain = { value: texture }; s.uniforms.uClock = this.clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', FRAG_ROUGH).replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <lights_physical_fragment>', FRAG_SHEEN).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += stEmber;');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, CAP);
    // Une place jamais écrite ne dessine rien.
    this.mesh.instanceMatrix.array.fill(0);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.name = 'fx_taches'; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.renderOrder = 1;
  }

  /** n : normale unitaire de la surface ; t : direction de projection (redressée dans le plan). */
  add(tile: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, tx: number, ty: number, tz: number,
    w: number, h: number, wet: number, grow = 0.12, delay = 0, dry = 50, alpha = 1): void {
    let d = tx * nx + ty * ny + tz * nz;
    tx -= nx * d; ty -= ny * d; tz -= nz * d;
    let l = Math.hypot(tx, ty, tz);
    if (l < 1e-3) { // direction perpendiculaire à la surface : n'importe quel axe du plan convient
      if (Math.abs(ny) > 0.9) { tx = 1; ty = 0; tz = 0; } else { tx = nz; ty = 0; tz = -nx; }
      d = tx * nx + ty * ny + tz * nz; tx -= nx * d; ty -= ny * d; tz -= nz * d; l = Math.hypot(tx, ty, tz) || 1;
    }
    tx /= l; ty /= l; tz /= l;
    const i = this.head;
    this.put(i, tile, x, y, z, nx, ny, nz, tx, ty, tz, w, h, wet, grow, delay, dry, alpha, 0);
    this.head = i + 1 < this.limit ? i + 1 : SOOT; this.used = Math.min(this.limit, Math.max(this.used, i + 1));
    if (this.used >= this.limit) this.fadeOut(SOOT + (i - SOOT + AHEAD) % (this.limit - SOOT));
  }
  /** Suie d'un éclatement, à plat sur le sol : `size` est son diamètre. */
  soot(x: number, y: number, z: number, n: THREE.Vector3, size: number, angle: number, alpha = 1): void {
    const c = Math.cos(angle), s = Math.sin(angle), ty = -(c * n.x + s * n.z) / Math.max(0.2, n.y), l = Math.hypot(c, ty, s);
    this.put(this.sootHead, 0, x, y, z, n.x, n.y, n.z, c / l, ty / l, s / l, size, size, 0, 0.2, 0, 60, alpha, 1);
    this.sootHead = (this.sootHead + 1) % SOOT; this.sooty = true;
    // Seules les plus vieilles s'effacent, avant que leur place resserve.
    this.fadeOut(this.sootHead);
  }
  private fadeOut(i: number): void {
    const a = this.info.array, f = i * 4 + 3;
    if (a[f] === 0) a[f] = Math.max(0.001, this.clock.value);
  }
  private put(i: number, tile: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, tx: number, ty: number, tz: number,
    w: number, h: number, wet: number, grow: number, delay: number, dry: number, alpha: number, kind: number): void {
    const m = this.mesh.instanceMatrix.array as Float32Array, o = i * 16;
    m[o] = tx * w; m[o + 1] = ty * w; m[o + 2] = tz * w; m[o + 3] = 0;
    m[o + 4] = (ny * tz - nz * ty) * h; m[o + 5] = (nz * tx - nx * tz) * h; m[o + 6] = (nx * ty - ny * tx) * h; m[o + 7] = 0;
    m[o + 8] = nx; m[o + 9] = ny; m[o + 10] = nz; m[o + 11] = 0;
    // Décalage infime et variable : deux taches superposées ne scintillent pas.
    const lift = 0.014 + (i % 7) * 0.0009;
    m[o + 12] = x + nx * lift; m[o + 13] = y + ny * lift; m[o + 14] = z + nz * lift; m[o + 15] = 1;
    const a = this.info.array, b = this.look.array, k = i * 4;
    a[k] = tile; a[k + 1] = this.clock.value + delay; a[k + 2] = grow; a[k + 3] = 0;
    b[k] = wet; b[k + 1] = dry; b[k + 2] = alpha; b[k + 3] = kind;
    this.dirty = true;
  }
  /** Un plancher s'est ouvert : les taches qu'il portait partent avec lui. */
  settle(ground: (x: number, z: number) => number): void {
    const m = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.used; i++) { const o = i * 16; if (m[o + 15] === 0 || m[o + 9]! < 0.7 || m[o + 13]! - ground(m[o + 12]!, m[o + 14]!) < 0.3) continue; m.fill(0, o, o + 16); this.dirty = true; }
  }
  setLimit(n: number): void {
    const l = Math.min(n, CAP);
    if (l === this.limit) return;
    this.limit = l; this.used = Math.min(this.used, l); if (this.head >= l) this.head = SOOT;
  }
  update(clock: number): void { this.clock.value = clock; }
  flush(): void {
    this.mesh.count = this.used; this.mesh.visible = this.used > SOOT || this.sooty;
    if (!this.dirty) return;
    this.dirty = false;
    this.mesh.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true; this.look.needsUpdate = true;
  }
  /** Ôte le sang ; la suie n'en est pas. */
  clearBlood(): void { this.head = this.used = SOOT; }
  clear(): void {
    this.clearBlood(); this.sootHead = 0; this.sooty = false; this.mesh.visible = false;
    this.mesh.instanceMatrix.array.fill(0, 0, SOOT * 16); this.dirty = true;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
