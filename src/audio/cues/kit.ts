/** Ce que partagent les trois familles d'effets. */
import type { Ctx, PlayerSystem } from '../../core/types';
import type { Mixer } from '../mix/mixer';
import type { Voices } from '../mix/voices';

/** Sons à venir, annulables par propriétaire : un Sourd qui chancelle ne fait plus siffler son arme. */
export class Later {
  private items: { t: number; owner: number; run: () => void }[] = [];
  private clock = 0;
  add(delay: number, owner: number, run: () => void): void { if (this.items.length < 64) this.items.push({ t: this.clock + delay, owner, run }); }
  cancel(owner: number): void { for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i]!.owner === owner) this.items.splice(i, 1); }
  clear(): void { this.items.length = 0; }
  update(dt: number): void {
    this.clock += dt;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!;
      if (it.t <= this.clock) { this.items.splice(i, 1); it.run(); }
    }
  }
}
export interface Kit { ctx: Ctx; voices: Voices; mix: Mixer; later: Later }

export function playerOrNull(ctx: Ctx): PlayerSystem | null {
  try { return ctx.player() ?? null; } catch { return null; }
}
/** Décalage panoramique (-1 à 1) d'un point vu par le héros. */
export function side(p: PlayerSystem, at: { x: number; z: number }): number {
  const dx = at.x - p.position.x, dz = at.z - p.position.z, d = Math.hypot(dx, dz) || 1;
  return (dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / d;
}
