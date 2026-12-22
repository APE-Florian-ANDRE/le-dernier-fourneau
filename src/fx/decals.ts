/** Taches de sang : plans instanciés, éclairés et humides, qui s'étalent, sèchent et foncent. Un appel de dessin. */
import * as THREE from 'three';

const CAP = 480;
/** Les plus anciennes s'effacent avant d'être remplacées : aucune tache ne disparaît d'un coup. */
const AHEAD = 10, FADE = 2.5;

const VERT_HEAD = /* glsl */`
attribute vec4 aInfo; // tuile, naissance, durée d'étalement, début d'effacement
attribute vec4 aLook; // humidité, séchage (s), opacité, graine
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
if (diffuseColor.a < 0.01) discard;
float stWet = vLookS.x * (1.0 - stLocal);`;
const FRAG_ROUGH = /* glsl */`
float roughnessFactor = mix(0.82, 0.13, stWet) + (stTex.b - 0.5) * 0.12 * (1.0 - stWet);`;
const FRAG_NORMAL = /* glsl */`
vec2 stN = (stTex.rg * 2.0 - 1.0) * mix(0.35, 1.0, stWet);
normal = normalize(normal + normalize(vTanS) * stN.x + normalize(vBitS) * stN.y);`;

export class Decals {
  readonly mesh: THREE.InstancedMesh;
  private readonly info: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly clock = { value: 0 };
  private head = 0; private used = 0; private limit = CAP; private dirty = false;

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
        .replace('#include <roughnessmap_fragment>', FRAG_ROUGH).replace('#include <normal_fragment_maps>', FRAG_NORMAL);
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, CAP);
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
    const i = this.head, m = this.mesh.instanceMatrix.array as Float32Array, o = i * 16;
    m[o] = tx * w; m[o + 1] = ty * w; m[o + 2] = tz * w; m[o + 3] = 0;
    m[o + 4] = (ny * tz - nz * ty) * h; m[o + 5] = (nz * tx - nx * tz) * h; m[o + 6] = (nx * ty - ny * tx) * h; m[o + 7] = 0;
    m[o + 8] = nx; m[o + 9] = ny; m[o + 10] = nz; m[o + 11] = 0;
    // Décalage infime et variable : deux taches superposées ne scintillent pas.
    const lift = 0.014 + (i % 7) * 0.0009;
    m[o + 12] = x + nx * lift; m[o + 13] = y + ny * lift; m[o + 14] = z + nz * lift; m[o + 15] = 1;
    const a = this.info.array, b = this.look.array, k = i * 4;
    a[k] = tile; a[k + 1] = this.clock.value + delay; a[k + 2] = grow; a[k + 3] = 0;
    b[k] = wet; b[k + 1] = dry; b[k + 2] = alpha; b[k + 3] = 0;
    this.head = (i + 1) % this.limit; this.used = Math.min(this.limit, Math.max(this.used, i + 1));
    if (this.used >= this.limit) {
      const f = ((i + AHEAD) % this.limit) * 4 + 3;
      if (a[f] === 0) a[f] = Math.max(0.001, this.clock.value);
    }
    this.dirty = true;
  }
  setLimit(n: number): void {
    const l = Math.min(n, CAP);
    if (l === this.limit) return;
    this.limit = l; this.used = Math.min(this.used, l); this.head %= l;
  }
  update(clock: number): void { this.clock.value = clock; }
  flush(): void {
    this.mesh.count = this.used; this.mesh.visible = this.used > 0;
    if (!this.dirty) return;
    this.dirty = false;
    this.mesh.instanceMatrix.needsUpdate = true; this.info.needsUpdate = true; this.look.needsUpdate = true;
  }
  clear(): void { this.head = this.used = 0; this.mesh.visible = false; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose(); }
}
