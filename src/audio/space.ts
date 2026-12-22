/** Mesure l'enfermement autour de l'oreille avec un rayon par image : halle ou plein air, sans connaître le décor. */
import * as THREE from 'three';
import { damp } from '../core/math';
import type { Ctx, Level } from '../core/types';

const RAYS = 12, REACH = 17;
const from = new THREE.Vector3(), to = new THREE.Vector3();

/** Niveau courant, ou null tant que le jeu n'en a pas chargé. */
export function levelOrNull(ctx: Ctx): Level | null {
  try { return ctx.level() ?? null; } catch { return null; }
}
export class Enclosure {
  /** 0 = dehors, 1 = sous la voûte. */
  value = 0;
  private hits = new Uint8Array(RAYS);
  private i = 0;
  private level: Level | null = null;
  update(ctx: Ctx, level: Level | null, ear: { x: number; y: number; z: number }, dt: number): void {
    if (!level || level.id === 'village') { this.value = damp(this.value, 0, 3, dt); return; }
    if (level !== this.level) { this.level = level; this.hits.fill(0); }
    const a = this.i / RAYS * Math.PI * 2;
    from.set(ear.x, ear.y, ear.z);
    to.set(ear.x + Math.cos(a) * REACH, ear.y, ear.z + Math.sin(a) * REACH);
    this.hits[this.i] = level.lineOfSight(from, to) ? 0 : 1;
    this.i = (this.i + 1) % RAYS;
    let n = 0;
    for (let j = 0; j < RAYS; j++) n += this.hits[j]!;
    this.value = damp(this.value, THREE.MathUtils.smoothstep(n / RAYS, 0.5, 0.9), 1.6, dt);
  }
}
