/** Arme tenue : sang qui l'éclabousse puis s'estompe, gouttes arrachées par l'élan, flammes et métal chauffé.
 * Le sillage du tranchant est dessiné par le joueur (hero_trail) : il connaît la pose exacte de la lame. */
import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { Blood } from './blood';
import type { FxKit } from './kit';
import { M } from './recipes';

const VERT = /* glsl */`
#include <begin_vertex>
vFxP = (uFxM * vec4(position, 1.0)).xyz;`;
/** Bruit fin commun aux matières habillées. */
export const NOISE = /* glsl */`
float fxH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float fxN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fxH(i), fxH(i + vec3(1,0,0)), f.x), mix(fxH(i + vec3(0,1,0)), fxH(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(fxH(i + vec3(0,0,1)), fxH(i + vec3(1,0,1)), f.x), mix(fxH(i + vec3(0,1,1)), fxH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const HEAD = /* glsl */`
#include <common>
varying vec3 vFxP; uniform float uFxBlood; uniform float uFxDry; uniform float uFxHeat; uniform float uFxTime; uniform vec2 uFxSpan;${NOISE}`;
const COLOR = /* glsl */`
#include <color_fragment>
float fxW = mix(0.45, 1.0, smoothstep(uFxSpan.x, uFxSpan.y, vFxP.y));
// Bruit étiré dans la longueur : le sang file le long de la lame.
float fxB = fxN(vFxP * vec3(34.0, 11.0, 34.0)) * 0.62 + fxN(vFxP * vec3(105.0, 60.0, 105.0) + 7.0) * 0.38;
float fxCut = mix(0.95, 0.34, uFxBlood * fxW);
float fxM = smoothstep(fxCut, fxCut + 0.09, fxB) * step(0.004, uFxBlood);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.3, 0.010, 0.008), vec3(0.07, 0.013, 0.009), uFxDry), fxM * 0.93);`;
const ROUGH = /* glsl */`
#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, mix(0.11, 0.62, uFxDry), fxM);`;
const METAL = /* glsl */`
#include <metalnessmap_fragment>
metalnessFactor *= 1.0 - fxM * 0.95;`;
const GLOW = /* glsl */`
#include <emissivemap_fragment>
if (uFxHeat > 0.0) {
  float fxE = fxN(vFxP * vec3(26.0, 13.0, 26.0) - vec3(0.0, uFxTime * 1.6, 0.0));
  totalEmissiveRadiance += vec3(2.6, 0.62, 0.09) * uFxHeat * smoothstep(0.3, 0.9, fxE) * smoothstep(uFxSpan.x, uFxSpan.y, vFxP.y);
}`;

interface Coat { mesh: THREE.Mesh; original: THREE.Material | THREE.Material[] }
const box = new THREE.Box3(), inv = new THREE.Matrix4();
const tip = new THREE.Vector3(), last = new THREE.Vector3(), base = new THREE.Vector3(), vel = new THREE.Vector3(), p = new THREE.Vector3();

export class WeaponFx {
  private weapon: THREE.Object3D | null = null;
  private off: THREE.Object3D | null = null;
  private coats: Coat[] = [];
  /** Matières déjà habillées. Les refaire à chaque prise en main obligerait la carte graphique à tout recompiler, en plein jeu. */
  private readonly worn = new Map<string, THREE.Material>();
  private seek = 0; private low = 0.2; private high = 1; private swing = 0; private flames = 0; private cinders = 0; private known = false;
  private readonly u = { blood: { value: 0 }, offBlood: { value: 0 }, dry: { value: 0 }, heat: { value: 0 }, time: { value: 0 }, span: { value: new THREE.Vector2(0.15, 0.6) }, offSpan: { value: new THREE.Vector2(-0.4, 0.4) } };
  constructor(private readonly kit: FxKit, private readonly blood: Blood) {}

  /** Habille l'arme sans attendre la première image, pour que le chargement la prépare. */
  dress(): void { this.seek = 0; this.acquire(0); }
  private acquire(dt: number): void {
    if (this.weapon?.parent) return;
    if ((this.seek -= dt) > 0) return;
    this.seek = 0.3;
    const w = this.kit.ctx.camera.getObjectByName('hero_weapon') ?? null;
    if (!w) { if (this.weapon) this.release(); return; }
    this.release();
    this.weapon = w; this.off = this.kit.ctx.camera.getObjectByName('hero_offhand') ?? null;
    this.high = this.coat(w, true); this.low = this.high * 0.25;
    this.u.span.value.set(this.low, this.high * 0.7);
    if (this.off) this.coat(this.off, false);
  }
  /** Matériaux clonés : la bibliothèque partage les siens entre toutes les copies d'un modèle. */
  private coat(root: THREE.Object3D, main: boolean): number {
    let top = 0.3; const u = this.u;
    root.updateWorldMatrix(true, true); inv.copy(root.matrixWorld).invert();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const rel = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), original = m.material;
      m.geometry.computeBoundingBox();
      if (m.geometry.boundingBox) top = Math.max(top, box.copy(m.geometry.boundingBox).applyMatrix4(rel).max.y);
      const wrap = (src: THREE.Material): THREE.Material => {
        if (!(src as THREE.MeshStandardMaterial).isMeshStandardMaterial) return src;
        const key = `${src.uuid} ${main} ${rel.elements.map((x) => Math.round(x * 1e3)).join()}`, kept = this.worn.get(key);
        if (kept) return kept;
        const c = src.clone();
        this.worn.set(key, c);
        // Une parure rendue emporte son habillage.
        src.addEventListener('dispose', () => { if (this.worn.get(key) === c) this.worn.delete(key); c.dispose(); });
        c.onBeforeCompile = (s) => {
          s.uniforms.uFxM = { value: rel }; s.uniforms.uFxBlood = main ? u.blood : u.offBlood; s.uniforms.uFxDry = u.dry;
          s.uniforms.uFxHeat = main ? u.heat : { value: 0 }; s.uniforms.uFxTime = u.time; s.uniforms.uFxSpan = main ? u.span : u.offSpan;
          s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFxP; uniform mat4 uFxM;').replace('#include <begin_vertex>', VERT);
          s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <color_fragment>', COLOR)
            .replace('#include <roughnessmap_fragment>', ROUGH).replace('#include <metalnessmap_fragment>', METAL).replace('#include <emissivemap_fragment>', GLOW);
        };
        return c;
      };
      m.material = Array.isArray(original) ? original.map(wrap) : wrap(original);
      this.coats.push({ mesh: m, original });
    });
    return top;
  }
  private release(): void {
    for (const c of this.coats) c.mesh.material = c.original;
    this.coats.length = 0; this.weapon = this.off = null; this.known = false;
    this.u.blood.value = this.u.offBlood.value = 0;
  }

  /** Un coup de mêlée a porté. */
  stain(amount: number): void {
    const g = this.kit.gore, k = clamp(0.1 + amount * 0.006, 0.1, 0.4) * g;
    if (k <= 0) return;
    this.u.blood.value = Math.min(0.92, this.u.blood.value + k); this.u.offBlood.value = Math.min(0.55, this.u.offBlood.value + k * 0.3);
    this.u.dry.value *= 0.35;
  }
  /** L'élan gagne un palier : une poignée de braises quitte la lame. */
  kindle(tier: number): void { this.cinders = Math.max(this.cinders, 3 + tier * 3); }
  swung(): void { this.swing = 0.6; }

  update(dt: number): void {
    this.acquire(dt);
    const w = this.weapon, k = this.kit, u = this.u;
    u.time.value = k.clock;
    if (k.gore <= 0) u.blood.value = u.offBlood.value = 0;
    const flaming = k.ctx.stats().flaming, tier = flaming ? 0 : k.ctx.player().combo?.tier ?? 0;
    // Sur une lame brûlante, le sang cuit et disparaît plus vite.
    const fade = Math.exp(-dt * (flaming ? 0.16 : 0.055));
    u.blood.value *= fade; u.offBlood.value *= fade;
    if (u.blood.value < 0.02) u.blood.value = 0;
    u.dry.value = Math.min(1, u.dry.value + dt / 14);
    u.heat.value = damp(u.heat.value, flaming ? 1 : tier * 0.06, 4, dt);
    if (u.heat.value < 0.01) u.heat.value = 0;
    this.swing = Math.max(0, this.swing - dt);
    if (!w || dt <= 0 || (!flaming && this.swing <= 0 && !tier && this.cinders < 1)) { this.known = false; return; }
    const item = w.visible || !this.off ? w : this.off, bow = item !== w;
    if (!this.shown(item)) { this.known = false; return; }
    item.updateWorldMatrix(true, false);
    tip.set(0, bow ? 0.55 : this.high, 0).applyMatrix4(item.matrixWorld);
    base.set(0, bow ? -0.55 : this.low, 0).applyMatrix4(item.matrixWorld);
    if (this.known) vel.subVectors(tip, last).divideScalar(dt); else vel.set(0, 0, 0);
    last.copy(tip); this.known = true;
    const speed = vel.length();
    if (speed > 60) { vel.set(0, 0, 0); } // téléportation
    else if (!bow && this.swing > 0 && speed > 5 && u.blood.value > 0.2 && k.r() < dt * 55 * u.blood.value) { vel.multiplyScalar(0.4); this.blood.fling(tip, vel); }
    if (!flaming) {
      this.cinders += dt * tier * 2.2 * k.budget.density;
      for (; this.cinders >= 1; this.cinders--) {
        p.lerpVectors(base, tip, k.r(0.35, 1));
        k.matter.emit(M.ember, p.x, p.y, p.z, k.r(-0.25, 0.25) + vel.x * 0.06, k.r(0.1, 0.5), k.r(-0.25, 0.25) + vel.z * 0.06, 0.28, k.r(0.3, 0.55));
      }
      return;
    }
    this.cinders = 0;
    k.fireGlow(tip.x, tip.y, tip.z, 3.2);
    this.flames = Math.min(6, this.flames + dt * (bow ? 26 : 75) * k.budget.density);
    for (; this.flames >= 1; this.flames--) {
      const t = k.r(); p.lerpVectors(base, tip, t);
      k.matter.emit(M.bladeFlame, p.x, p.y, p.z, vel.x * 0.08 * t + k.r(-0.15, 0.15), 0.35 + vel.y * 0.08 * t, vel.z * 0.08 * t + k.r(-0.15, 0.15), k.r(0.7, 1.2), k.r(0.8, 1.2));
      if (k.r() < 0.12) k.matter.emit(M.ember, p.x, p.y, p.z, k.r(-0.4, 0.4) + vel.x * 0.12, k.r(0.2, 0.8), k.r(-0.4, 0.4) + vel.z * 0.12, 0.4, 0.5);
    }
  }
  private shown(o: THREE.Object3D | null): boolean {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }
  clear(): void { this.u.blood.value = this.u.offBlood.value = this.u.dry.value = 0; this.swing = this.flames = this.cinders = 0; }
  dispose(): void { this.release(); for (const m of this.worn.values()) m.dispose(); this.worn.clear(); }
}
