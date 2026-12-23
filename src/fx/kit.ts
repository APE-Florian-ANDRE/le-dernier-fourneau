/** Ressources communes des effets : tampons, hasard visuel, sol, murs proches, lumières brèves. */
import * as THREE from 'three';
import type { Ctx, Surface } from '../core/types';
import { mulberry32 } from '../core/math';
import { Decals } from './decals';
import { ParticlePool } from './particles';
import { BLOOD_AMOUNT, BUDGETS, type FxBudget } from './quality';
import { particleAtlas, stainAtlas } from './textures';

const a = new THREE.Vector3(), b = new THREE.Vector3();
const inst = new THREE.Matrix4();
const RAY = new THREE.Raycaster();

export class FxKit {
  readonly blood: ParticlePool;
  readonly matter: ParticlePool;
  readonly decals: Decals;
  readonly normal = new THREE.Vector3(0, 1, 0);
  readonly right = new THREE.Vector3();
  readonly up = new THREE.Vector3();
  readonly forward = new THREE.Vector3();
  readonly eye = new THREE.Vector3();
  budget: FxBudget;
  /** 0 à 1 selon settings.blood. */
  gore = 1;
  clock = 0;
  private readonly atlas = particleAtlas();
  private readonly stains = stainAtlas();
  private readonly flashLight = new THREE.PointLight(0xffb060, 0, 7, 2);
  private readonly fireLight = new THREE.PointLight(0xff7a28, 0, 9, 2);
  private flashLeft = 0; private flashSpan = 1; private flashPower = 0;
  private fireGoal = 0; private wallAt = -1;
  private solids: THREE.Object3D[] = [];
  private solidsOf: THREE.Object3D | null = null;
  private readonly rnd = mulberry32(90210);

  constructor(readonly ctx: Ctx) {
    this.budget = BUDGETS[ctx.settings.quality];
    this.blood = new ParticlePool(BUDGETS.high.blood, this.atlas, 6);
    this.matter = new ParticlePool(BUDGETS.high.matter, this.atlas, 7);
    this.decals = new Decals(this.stains);
    // Lumières toujours présentes, éteintes par l'intensité : aucun shader recompilé en plein combat.
    ctx.scene.add(this.blood.mesh, this.matter.mesh, this.decals.mesh, this.flashLight, this.fireLight);
    this.applySettings();
  }
  applySettings(): void {
    const s = this.ctx.settings;
    this.budget = BUDGETS[s.quality];
    this.gore = BLOOD_AMOUNT[s.blood];
    this.blood.setLimit(this.budget.blood); this.matter.setLimit(this.budget.matter); this.decals.setLimit(this.budget.decals);
    this.flashLight.visible = this.fireLight.visible = this.budget.lights;
    // Sang coupé : les taches de suie, elles, restent.
    if (this.gore === 0) { this.blood.clear(); this.decals.clearBlood(); }
  }

  /** Hasard purement visuel : ne consomme jamais ctx.rng. */
  r(min = 0, max = 1): number { return min + (max - min) * this.rnd(); }
  /** Nombre de particules après réglage de qualité, au moins une. */
  n(count: number): number { return Math.max(1, Math.round(count * this.budget.density)); }

  begin(dt: number): void {
    this.clock += dt;
    this.blood.update(this.clock); this.matter.update(this.clock); this.decals.update(this.clock);
    const e = this.ctx.camera.matrixWorld.elements;
    this.right.set(e[0], e[1], e[2]); this.up.set(e[4], e[5], e[6]); this.forward.set(-e[8], -e[9], -e[10]); this.eye.set(e[12], e[13], e[14]);
    this.flashLeft = Math.max(0, this.flashLeft - dt);
    const k = this.flashLeft / this.flashSpan;
    this.flashLight.intensity = this.flashPower * k * k;
    this.fireLight.intensity += (this.fireGoal * (0.86 + 0.14 * Math.sin(this.clock * 21) * Math.sin(this.clock * 13.7)) - this.fireLight.intensity) * Math.min(1, dt * 10);
    this.fireGoal = 0;
  }
  end(): void { this.blood.flush(); this.matter.flush(); this.decals.flush(); }

  flash(p: THREE.Vector3, color: number, power: number, time: number): void {
    if (!this.budget.lights) return;
    this.flashLight.position.copy(p); this.flashLight.color.setHex(color);
    this.flashPower = power; this.flashLeft = this.flashSpan = time;
  }
  /** Lumière de feu, à redemander à chaque image ; la plus forte l'emporte. */
  fireGlow(x: number, y: number, z: number, power: number): void {
    if (power <= this.fireGoal) return;
    this.fireLight.position.set(x, y, z); this.fireGoal = power;
  }

  ground(x: number, z: number): number { return this.ctx.level().heightAt(x, z); }
  surface(x: number, z: number): Surface { return this.ctx.level().surfaceAt(x, z); }
  /** Normale du sol ; une marche raide est traitée comme plate. */
  groundNormal(x: number, z: number): THREE.Vector3 {
    const l = this.ctx.level(), d = 0.12;
    const gx = (l.heightAt(x - d, z) - l.heightAt(x + d, z)) / (2 * d), gz = (l.heightAt(x, z - d) - l.heightAt(x, z + d)) / (2 * d);
    if (Math.abs(gx) > 1 || Math.abs(gz) > 1) return this.normal.set(0, 1, 0);
    return this.normal.set(gx, 1, gz).normalize();
  }

  /** Cherche un mur visible dans la direction donnée (4 fois par seconde au plus). Résultat valable jusqu'au prochain appel. */
  wall(from: THREE.Vector3, dx: number, dy: number, dz: number, reach: number): { point: THREE.Vector3; normal: THREE.Vector3; distance: number } | null {
    if (this.clock - this.wallAt < 0.25) return null;
    const level = this.ctx.level();
    a.set(dx, dy, dz);
    if (a.lengthSq() < 1e-6) return null;
    a.normalize(); b.copy(from).addScaledVector(a, reach);
    // Test bon marché d'abord ; le lancer de rayon ne sert que s'il y a vraiment un obstacle.
    if (level.lineOfSight(from, b)) return null;
    this.wallAt = this.clock;
    if (this.solidsOf !== level.group) {
      this.solidsOf = level.group; this.solids = [];
      level.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || !(m.castShadow || m.receiveShadow)) return;
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (mat && !mat.transparent) this.solids.push(m);
      });
    }
    RAY.set(from, a); RAY.near = 0; RAY.far = reach;
    const hit = RAY.intersectObjects(this.solids, false)[0];
    if (!hit?.face) return null;
    const n = hit.face.normal.clone();
    if (hit.instanceId !== undefined) { (hit.object as THREE.InstancedMesh).getMatrixAt(hit.instanceId, inst); n.transformDirection(inst); }
    n.transformDirection(hit.object.matrixWorld);
    if (n.dot(a) > 0) n.negate();
    if (Math.abs(n.y) > 0.6) return null;
    return { point: hit.point, normal: n, distance: hit.distance };
  }
  clear(): void {
    this.blood.clear(); this.matter.clear(); this.decals.clear();
    this.flashLeft = 0; this.flashLight.intensity = this.fireLight.intensity = 0; this.fireGoal = 0; this.solids = []; this.solidsOf = null;
  }
  dispose(): void {
    this.blood.dispose(); this.matter.dispose(); this.decals.dispose(); this.atlas.dispose(); this.stains.dispose();
    this.flashLight.removeFromParent(); this.fireLight.removeFromParent();
  }
}
