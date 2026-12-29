/** Corps du héros dans le froid : buée devant la bouche, neige et suie sur les manches. Pure image, rien à hauteur du viseur. */
import * as THREE from 'three';
import type { GameEvents } from '../core/events';
import { clamp, damp } from '../core/math';
import { WEATHER } from '../core/weather';
import type { FxKit } from './kit';
import { NOISE } from './weapon';
import { M } from './recipes';

/** Part de la manche couverte au plus ; secondes pour s'en couvrir, pour fondre à l'abri ; durée de la suie. */
export const SLEEVE = { snow: 0.5, gather: 45, melt: 14, soot: 0.6, fade: 100 };
/** Ce que chaque pièce portée aux mains change sur les bras : métal cuivré, gants noircis, fil enroulé au poignet. */
export const WORN: Readonly<Record<string, readonly [copper: number, soot: number, thread: number]>> = { brassard_cuivre: [1, 0, 0], gants_suie: [0, 1, 0], fil_argent: [0, 0, 1] };
const PLAIN = [0, 0, 0] as const;
const VERT = /* glsl */`
#include <begin_vertex>
vBody = position;`;
const HEAD = /* glsl */`
#include <common>
varying vec3 vBody; uniform float uSnow; uniform float uSoot; uniform vec3 uWorn;${NOISE}`;
const COLOR = /* glsl */`
#include <color_fragment>
float bdN = fxN(vBody * 70.0) * 0.45 + fxN(vBody * 230.0 + 3.0) * 0.33 + fxN(vBody * 700.0 + 9.0) * 0.22;
// La suie marque partout, la neige ne tient que sur ce qui regarde le ciel.
float bdS = smoothstep(0.95 - uSoot, 1.35 - uSoot, bdN + 0.12) * step(0.004, uSoot);
diffuseColor.rgb *= 1.0 - 0.78 * bdS;
float bdUp = inverseTransformDirection(normalize(vNormal), viewMatrix).y;
float bdW = smoothstep(0.92 - uSnow * 0.6, 1.14 - uSnow * 0.6, bdN * 0.65 + clamp(bdUp, 0.0, 1.0) * 0.45) * step(0.01, uSnow) * smoothstep(0.2, 0.7, bdUp);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.67, 0.74), bdW * 0.9);`;
const ROUGH = /* glsl */`
#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.9, max(bdW, bdS));`;
const METAL = /* glsl */`
#include <metalnessmap_fragment>
metalnessFactor *= 1.0 - max(bdW, bdS * 0.7);
// Bras tendu vers -Z au repos : le poignet est vers -0.38, les doigts au-delà.
float bdL = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
float bdC = uWorn.x * smoothstep(0.35, 0.75, metalnessFactor);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.4, 0.58, 0.29) * (bdL * 1.25 + 0.05), bdC);
float bdG = uWorn.y * smoothstep(-0.36, -0.4, vBody.z) * (0.75 + 0.25 * bdN);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.016, 0.015) + bdL * 0.12, bdG); roughnessFactor = mix(roughnessFactor, 0.95, bdG);
float bdT = uWorn.z * smoothstep(-0.402, -0.399, vBody.z) * smoothstep(-0.366, -0.369, vBody.z) * smoothstep(0.42, 0.2, abs(fract(vBody.z * 260.0 + vBody.x * 14.0) - 0.5)) * (1.0 - bdW);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.66, 0.68, 0.72), bdT); metalnessFactor = mix(metalnessFactor, 0.95, bdT); roughnessFactor = mix(roughnessFactor, 0.28, bdT);`;
const was = new THREE.Vector3(), vel = new THREE.Vector3();

export class BodyFx {
  private readonly u = { snow: { value: 0 }, soot: { value: 0 }, worn: { value: new THREE.Vector3() } };
  private arms: THREE.Object3D | null = null;
  private readonly worn = new Map<THREE.Material, THREE.Material>();
  private seek = 0; private known = false;
  constructor(private readonly kit: FxKit) {}

  /** Habille les bras sans attendre la première image, pour que le chargement les prépare. */
  dress(): void { this.seek = 0; this.acquire(0); }
  private acquire(dt: number): void {
    if (this.arms?.parent || (this.seek -= dt) > 0) return;
    this.seek = 0.3; this.arms = this.kit.ctx.camera.getObjectByName('hero_arms') ?? null;
    this.arms?.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && !Array.isArray(m.material)) m.material = this.coat(m.material); });
  }
  /** Copies : la bibliothèque partage les siens avec les bras suivants. */
  private coat(src: THREE.Material): THREE.Material {
    if (!(src as THREE.MeshStandardMaterial).isMeshStandardMaterial) return src;
    for (const c of this.worn.values()) if (c === src) return src;
    const kept = this.worn.get(src); if (kept) return kept;
    const c = src.clone(); this.worn.set(src, c);
    src.addEventListener('dispose', () => { this.worn.delete(src); c.dispose(); });
    c.onBeforeCompile = (s) => {
      s.uniforms.uSnow = this.u.snow; s.uniforms.uSoot = this.u.soot; s.uniforms.uWorn = this.u.worn;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBody;').replace('#include <begin_vertex>', VERT);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', COLOR).replace('#include <roughnessmap_fragment>', ROUGH).replace('#include <metalnessmap_fragment>', METAL);
    };
    return c;
  }

  /** Une expiration : sous le regard, emportée vers l'avant, presque rien à la course pour ne pas la traverser. */
  breath(e: GameEvents['player:breath']): void {
    if (!e.out) return;
    const k = this.kit, speed = Math.hypot(vel.x, vel.z), cold = k.ctx.level().id === 'arene' ? 0.45 : 1, a = cold * clamp(1 - speed / 6, 0, 1) * (0.45 + e.force * 0.55);
    if (a < 0.08) return;
    const f = k.forward, q = k.eye, push = 0.5 + e.force * 0.6;
    for (let i = k.n(3 + e.force * 6), n = i; i > 0; i--) {
      const s = k.r(0.75, 1.2) * push;
      k.matter.emit(M.breath, q.x + f.x * 0.42 - k.up.x * 0.24, q.y + f.y * 0.42 - k.up.y * 0.24, q.z + f.z * 0.42 - k.up.z * 0.24,
        f.x * s + vel.x + k.r(-0.1, 0.1), f.y * s - 0.12 + k.r(-0.05, 0.05), f.z * s + vel.z + k.r(-0.1, 0.1), k.r(0.7, 1.2) * (0.8 + e.force * 0.4), k.r(0.8, 1.2), (n - i) * 0.05, a);
    }
  }
  /** Feu tout près : la suie se dépose, la neige fond. */
  scorch(at: THREE.Vector3, reach: number): void {
    const d = Math.hypot(at.x - this.kit.eye.x, at.z - this.kit.eye.z), near = clamp(1.4 - d / Math.max(1, reach), 0, 1);
    this.u.soot.value = Math.min(SLEEVE.soot, this.u.soot.value + near * 0.22); this.u.snow.value *= 1 - near * 0.5;
  }
  /** Un geste vif secoue la neige. */
  shake(k: number): void { this.u.snow.value *= 1 - k; }

  update(dt: number): void {
    this.acquire(dt);
    this.u.worn.value.fromArray(WORN[this.kit.ctx.stats().hands ?? ''] ?? PLAIN);
    if (dt <= 0) return;
    const { ctx, eye } = this.kit, level = ctx.level(), p = ctx.player().position;
    if (this.known) vel.subVectors(p, was).divideScalar(dt); if (!this.known || vel.lengthSq() > 400) vel.set(0, 0, 0);
    was.copy(p); this.known = true;
    const open = level.id !== 'arene' && !level.covered?.(eye.x, eye.z), goal = open ? Math.min(SLEEVE.snow, WEATHER[ctx.weather?.() ?? 'calme'].snow * 0.2) : 0, { snow, soot } = this.u;
    snow.value = damp(snow.value, goal, goal > snow.value ? 1 / SLEEVE.gather : 1 / SLEEVE.melt, dt);
    if (ctx.stats().flaming) soot.value = Math.min(SLEEVE.soot, soot.value + dt * 0.02);
    soot.value *= Math.exp(-dt / SLEEVE.fade);
  }
  clear(): void { this.known = false; this.u.snow.value = this.u.soot.value = 0; }
  dispose(): void { for (const c of this.worn.values()) c.dispose(); this.worn.clear(); }
}
