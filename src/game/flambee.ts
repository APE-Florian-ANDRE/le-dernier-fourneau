/** La flambée : le bois du village est monté au feu de veille. Pendant le répit, qui s'en approche y retrouve un peu de vie, jusqu'à la part de ce répit. */
import type * as THREE from 'three';
import type { Ctx } from '../core/types';
import { VOTE } from './conseil';

/** `near` : mètres. `share` : part de PV rendue par répit, au plus. `over` : secondes pour la rendre. */
export const FLAMBEE = { near: 4.6, share: 0.1, over: 4 } as const;

export class Flambee {
  private at: THREE.Vector3 | null = null; private left = 0; private told = false; private readonly off: (() => void)[] = [];
  constructor(private readonly ctx: Ctx) {}
  start(on: boolean): void {
    this.stop(); if (!on) return; const { ctx } = this; this.at = ctx.level().interactables.find((i) => i.id === 'feu')?.position ?? null; if (!this.at) return;
    this.off.push(ctx.bus.on('wave:end', () => {
      this.left = FLAMBEE.share; const h = ctx.player(); if (!this.told && h.alive && h.hp < ctx.stats().maxHp) { this.told = true; ctx.bus.emit('village:note', { title: VOTE.fire, line: VOTE.fireLine, time: 5 }); }
    }), ctx.bus.on('wave:start', () => { this.left = 0; }), ctx.bus.on('night:dawn', () => { this.stop(); }));
  }
  stop(): void { for (const f of this.off) f(); this.off.length = 0; this.at = null; this.left = 0; this.told = false; }
  /** Il en reste à prendre. */ get lit(): boolean { return this.left > 0; }
  step(dt: number): void {
    const { at } = this; if (!at || this.left <= 0) return; const h = this.ctx.player(), max = this.ctx.stats().maxHp; if (!h.alive || h.hp >= max || Math.hypot(h.position.x - at.x, h.position.z - at.z) > FLAMBEE.near) return;
    const k = Math.min(this.left, (FLAMBEE.share / FLAMBEE.over) * dt); this.left -= k; h.heal(max * k);
  }
}
