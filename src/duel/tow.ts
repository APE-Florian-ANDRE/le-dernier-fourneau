/** La chaîne d'Ilse vue d'en face, à l'image seulement : le coup, lui, arrive par le lien. */
import * as THREE from 'three';
import type { DuelPose } from '../core/duel';
import type { Ctx } from '../core/types';
import { Chain } from '../player/chain';
import { HAUL } from '../player/tuning';
import type { DuelBody } from './body';
import { RULES } from './rules';

const fist = new THREE.Vector3(), hook = new THREE.Vector3();

export class Tow {
  /** Temps depuis le geste (−1 : aucun), armement, chemin du fer, et temps tendu. */
  private readonly chain: Chain; private cast = -1; private arm = 0; private run = 0; private taut = 0;
  constructor(ctx: Ctx, private readonly body: DuelBody) { this.chain = new Chain(ctx); }
  begin(arm: number): void { this.cast = this.run = this.taut = 0; this.arm = arm; }
  end(): void { this.cast = -1; this.chain.hide(); }
  dispose(): void { this.chain.dispose(); }
  /** `p` : qui lance ; `me` : qui est visé. */
  update(dt: number, p: DuelPose, me: { x: number; y: number; z: number }): void {
    if (this.cast < 0) return;
    this.cast += dt;
    if (this.cast < this.arm) { if (p.anim !== 'skill') this.end(); return; }
    const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), x = me.x - p.x, z = me.z - p.z, along = x * dx + z * dz, d = Math.hypot(x, z);
    const met = along > 0 && Math.abs(x * dz - z * dx) < HAUL.lane + RULES.radius && this.run >= d - RULES.radius && this.taut < HAUL.pull;
    if (met) { this.taut += dt; this.run = d; } else if (this.taut > 0 || this.run >= HAUL.range) { this.taut = 9; this.run -= HAUL.speed * dt; } else this.run = Math.min(HAUL.range, this.run + HAUL.speed * dt);
    if (this.run < 0.4 && this.taut > 0) { this.end(); return; }
    if (!this.body.fist(fist)) return;
    if (met) hook.set(me.x - x / d * RULES.radius, me.y + 1, me.z - z / d * RULES.radius); else hook.set(p.x + dx * this.run, p.y + 1.1, p.z + dz * this.run);
    this.chain.show(fist, hook, met ? 0.03 : 0.03 * this.run);
  }
}
