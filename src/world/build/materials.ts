/** Matériaux du décor : MeshStandardMaterial enrichi (anti-répétition, neige sur les dessus, lueur chaude précalculée). */
import * as THREE from 'three';
import { HURRY, type Pacer } from '../../core/pace';
import { noiseTexture, type SurfaceId, type SurfaceTex } from '../tex/surfaces';

export interface MatOptions {
  /** Projection monde sur trois axes : roche, falaises. */ tri?: boolean;
  /** Mélange deux échantillons décalés : matières sans direction. */ mixTile?: boolean;
  /** Neige sur les faces tournées vers le ciel, 0 à 1. */ snow?: number;
  /** Sol : l'attribut aSnow décide de la couverture. */ ground?: boolean;
  color?: number; metalness?: number; roughness?: number; bump?: number; side?: THREE.Side;
}
/** Uniformes communs à tous les matériaux d'un lieu. */
export interface Shared {
  uNoise: { value: THREE.Texture }; uSnowMap: { value: THREE.Texture }; uSnowNormal: { value: THREE.Texture };
  /** Zone couverte (minX, minZ, maxX, maxZ) sans neige, et sa hauteur. */ uRoof: { value: THREE.Vector4 }; uRoofTop: { value: number };
  /** Galeries de passage : ni neige ni lueur, le même sol des deux côtés. */ uCave: { value: readonly THREE.Vector4[] }; uCaveTop: { value: THREE.Vector2 };
  uGlow: { value: THREE.Texture }; uGlowBox: { value: THREE.Vector3 }; uGlowK: { value: number };
}

const VARY = 'varying vec3 vWp; varying vec3 vWn;\n#ifdef GROUND\nvarying float vSnow;\n#endif\n';
const VERT = `
  vec4 wPos = vec4(transformed, 1.0); vec3 wNor = objectNormal;
  #ifdef USE_INSTANCING
    wPos = instanceMatrix * wPos; wNor = mat3(instanceMatrix) * wNor;
  #endif
  vWp = (modelMatrix * wPos).xyz; vWn = normalize(mat3(modelMatrix) * wNor);
  #ifdef GROUND
    vSnow = aSnow;
  #endif
`;
const FRAG_HEAD = `uniform sampler2D uNoise, uSnowMap, uSnowNormal, uGlow; uniform vec4 uRoof, uCave[2]; uniform vec2 uCaveTop; uniform float uRoofTop, uSnowK, uTile, uGlowK; uniform vec3 uGlowBox;
float gRough, gSnow, gMix, gCave; vec3 gW, gNor;
`;
const FRAG_MAP = `
  gNor = normalize(vWn) * (gl_FrontFacing ? 1.0 : -1.0);
  vec4 nA = texture2D(uNoise, (vWp.xz + vWp.y * vec2(0.71, 0.43)) * 0.021);
  vec4 nB = texture2D(uNoise, (vWp.zx + vWp.y * vec2(-0.37, 0.83)) * 0.163);
  gMix = smoothstep(0.38, 0.62, nA.g * 0.6 + nB.r * 0.4);
  #ifdef TRI
    gW = pow(abs(gNor), vec3(5.0)); gW /= gW.x + gW.y + gW.z;
    vec3 tp = vWp * uTile;
    vec4 tex = texture2D(map, tp.zy) * gW.x + texture2D(map, tp.xz) * gW.y + texture2D(map, tp.xy) * gW.z;
    tex = mix(tex, texture2D(map, tp.xz * 0.31 + tp.y * 0.23), 0.3);
  #else
    vec4 tex = texture2D(map, vMapUv);
    #ifdef MIXTILE
      tex = mix(tex, texture2D(map, vMapUv.yx * 0.83 + vec2(0.37, 0.71)), gMix);
    #endif
  #endif
  tex.rgb *= mix(0.74, 1.2, nA.r) * mix(0.9, 1.1, nB.b);
  tex.rgb = mix(tex.rgb, tex.rgb * vec3(1.08, 1.0, 0.9), nA.a);
  gRough = tex.a;
  #ifdef GROUND
    gSnow = smoothstep(0.38, 0.62, vSnow + (nB.g - 0.5) * 0.55 + (nA.b - 0.5) * 0.3);
  #else
    gSnow = uSnowK * smoothstep(0.42, 0.78, gNor.y + (nB.g - 0.5) * 0.55);
  #endif
  float covered = step(uRoof.x, vWp.x) * step(vWp.x, uRoof.z) * step(uRoof.y, vWp.z) * step(vWp.z, uRoof.w) * step(vWp.y, uRoofTop);
  gCave = max(step(uCave[0].x, vWp.x) * step(vWp.x, uCave[0].z) * step(uCave[0].y, vWp.z) * step(vWp.z, uCave[0].w) * step(vWp.y, uCaveTop.x),
    step(uCave[1].x, vWp.x) * step(vWp.x, uCave[1].z) * step(uCave[1].y, vWp.z) * step(vWp.z, uCave[1].w) * step(vWp.y, uCaveTop.y));
  gSnow *= 1.0 - max(covered, gCave);
  if (gSnow > 0.003) {
    vec4 sn = mix(texture2D(uSnowMap, vWp.xz * 0.167), texture2D(uSnowMap, vWp.zx * 0.119 + 0.31), 0.5);
    tex = mix(tex, vec4(sn.rgb * mix(0.86, 1.06, nA.r), sn.a), gSnow);
  }
  diffuseColor.rgb *= tex.rgb; gRough = tex.a;
`;
const FRAG_NORMAL = `
  #ifdef TRI
    vec3 np = vWp * uTile;
    vec3 tx = texture2D(normalMap, np.zy).xyz * 2.0 - 1.0, ty = texture2D(normalMap, np.xz).xyz * 2.0 - 1.0, tz = texture2D(normalMap, np.xy).xyz * 2.0 - 1.0;
    float nk = normalScale.x * (1.0 - gSnow * 0.8);
    tx = vec3(tx.xy * nk + gNor.zy, abs(tx.z) * gNor.x); ty = vec3(ty.xy * nk + gNor.xz, abs(ty.z) * gNor.y); tz = vec3(tz.xy * nk + gNor.xy, abs(tz.z) * gNor.z);
    normal = normalize((viewMatrix * vec4(tx.zyx * gW.x + ty.xzy * gW.y + tz.xyz * gW.z, 0.0)).xyz);
  #else
    vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
    #ifdef MIXTILE
      vec3 mapB = texture2D(normalMap, vNormalMapUv.yx * 0.83 + vec2(0.37, 0.71)).xyz * 2.0 - 1.0;
      mapN = mix(mapN, mapB.yxz, gMix);
    #endif
    mapN.xy *= normalScale * (1.0 - gSnow * 0.88);
    #ifdef GROUND
      mapN.xy += (texture2D(uSnowNormal, vWp.xz * vec2(0.167, -0.167)).xy * 2.0 - 1.0) * gSnow * 1.1;
    #endif
    normal = normalize(tbn * mapN);
  #endif
`;
const FRAG_GLOW = `
  vec3 gl = texture2D(uGlow, (vWp.xz - uGlowBox.xy) * uGlowBox.z).rgb;
  totalEmissiveRadiance += diffuseColor.rgb * gl * gl * (3.2 * uGlowK * (1.0 - gCave)) / (1.0 + max(vWp.y - 0.5, 0.0) * max(vWp.y - 0.5, 0.0) * 0.07);
`;

/** Rectangle qui ne couvre rien. */
export const NOWHERE = new THREE.Vector4(1e4, 1e4, -1e4, -1e4);
/** Emprises couvertes par des galeries, dans le monde, et hauteur de leur plafond : deux au plus par lieu. */
export interface Caves { at: readonly [THREE.Vector4, THREE.Vector4]; top: THREE.Vector2 }
export const NO_CAVES: Caves = { at: [NOWHERE, NOWHERE], top: new THREE.Vector2() };

export class Materials {
  readonly shared: Shared; private made = new Map<string, THREE.Material>();
  constructor(private tex: Record<SurfaceId, SurfaceTex>, glow: THREE.Texture, glowBox: THREE.Vector3, roof: THREE.Vector4, roofTop: number, caves: Caves = NO_CAVES) {
    this.shared = {
      uNoise: { value: noiseTexture() }, uSnowMap: { value: tex.neige.map }, uSnowNormal: { value: tex.neige.normalMap },
      uRoof: { value: roof }, uRoofTop: { value: roofTop }, uCave: { value: caves.at }, uCaveTop: { value: caves.top }, uGlow: { value: glow }, uGlowBox: { value: glowBox }, uGlowK: { value: 1 },
    };
  }
  make(key: string, surface: SurfaceId, o: MatOptions = {}): THREE.MeshStandardMaterial {
    const t = this.tex[surface];
    const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, color: o.color ?? 0xffffff, metalness: o.metalness ?? 0, roughness: o.roughness ?? 1, side: o.side ?? THREE.FrontSide });
    m.normalScale.setScalar(o.bump ?? 1); m.name = key;
    if (o.side === THREE.DoubleSide) m.shadowSide = THREE.DoubleSide;
    const flags = (o.tri ? '#define TRI\n' : '') + (o.mixTile ? '#define MIXTILE\n' : '') + (o.ground ? '#define GROUND\n' : '');
    const own = { uSnowK: { value: o.snow ?? 0 }, uTile: { value: 1 / t.metres } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared, own);
      s.vertexShader = flags + VARY + (o.ground ? 'attribute float aSnow;\n' : '') + s.vertexShader.replace('#include <fog_vertex>', VERT + '#include <fog_vertex>');
      s.fragmentShader = flags + VARY + FRAG_HEAD + s.fragmentShader
        .replace('#include <map_fragment>', FRAG_MAP)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * gRough;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1.0 - gSnow);')
        .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
        .replace('#include <emissivemap_fragment>', FRAG_GLOW);
    };
    m.customProgramCacheKey = () => 'fourneau' + flags;
    this.made.set(key, m); return m;
  }
  /** Matériau étranger (émissif, métal en fusion) rangé sous une clé. */
  add<T extends THREE.Material>(key: string, m: T): T { m.name = key; this.made.set(key, m); return m; }
  get(key: string): THREE.Material {
    const m = this.made.get(key); if (!m) throw new Error(`matériau inconnu : ${key}`);
    return m;
  }
  dispose(): void { for (const m of this.made.values()) m.dispose(); this.made.clear(); }
}

export interface GlowSource { x: number; z: number; radius: number; power: number; color?: THREE.Color }
/** Carte de lueur au sol : l'éclairage chaud des feux, gratuit à l'image. */
export async function bakeGlow(half: number, sources: readonly GlowSource[], visible: (x0: number, z0: number, x1: number, z1: number) => boolean, pace: Pacer = HURRY): Promise<THREE.DataTexture> {
  const n = 160, d = new Uint8Array(n * n * 4), warm = new THREE.Color(1, 0.46, 0.17);
  for (let j = 0; j < n; j++) { await pace.rest(); for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * half * 2 - half, z = ((j + 0.5) / n) * half * 2 - half; let r = 0, g = 0, b = 0;
    for (const s of sources) {
      const q = ((x - s.x) ** 2 + (z - s.z) ** 2) / (s.radius * s.radius); if (q >= 1) continue;
      const w = (1 - q) * (1 - q); let e = (s.power * w) / (1 + q * 9);
      if (!visible(s.x, s.z, x, z)) e *= 0.25;
      const c = s.color ?? warm; r += c.r * e; g += c.g * e; b += c.b * e;
    }
    const k = (j * n + i) * 4; d[k] = Math.min(255, Math.sqrt(r) * 200); d[k + 1] = Math.min(255, Math.sqrt(g) * 200); d[k + 2] = Math.min(255, Math.sqrt(b) * 200); d[k + 3] = 255;
  } }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
