/** Signale ce qui est le plus proche et l'aborde avec E. La nuit, seulement ce qui se prend au répit, et tant qu'aucun Sourd n'est debout. */
import type * as THREE from 'three';
import type { Ctx, Interactable } from '../core/types';

export class Interactor {
  private near: Interactable | null = null;
  constructor(private readonly ctx: Ctx) {}
  /** Quelque chose est à portée de main. */ get close(): boolean { return this.near !== null; }
  update(active: boolean, at: THREE.Vector3, use: boolean, night = false): void {
    let best: Interactable | null = null, d = Infinity;
    if (active) {
      const list = this.ctx.level().interactables;
      for (let n = 0; n < list.length; n++) {
        const i = list[n]; if (i.hidden || (night && !i.repos)) continue; const k = Math.hypot(i.position.x - at.x, i.position.z - at.z);
        // Une marge évite que l'invite clignote à la limite du rayon.
        if (k <= i.radius + (i === this.near ? 0.25 : 0) && (i.urgent ? k / 100 : k) < d) { best = i; d = i.urgent ? k / 100 : k; }
      }
    }
    if (best !== this.near) {
      this.near = best;
      this.ctx.bus.emit('interact:near', best ? { id: best.id, label: best.label } : null);
    }
    if (use && best) this.ctx.bus.emit('interact:use', { id: best.id });
  }
}
