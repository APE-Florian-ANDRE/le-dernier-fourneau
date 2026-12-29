import type * as THREE from 'three';
import type { Ctx, Interactable } from '../core/types';
import type { FoeUnit } from './unit';
import type { Bolts } from './bolts';
import type { Pools } from './pools';
import { PACK } from './specs';

/** Ce que les Sourds partagent. */
export interface Pack {
  readonly ctx: Ctx; readonly units: FoeUnit[]; readonly tokens: Tokens; readonly bolts: Bolts; readonly pools: Pools;
  /** Le feu de veille, et ce qu'il en reste (1 : plein). Null s'il n'y en a pas ici. */
  hearth(): Interactable | null; readonly embers: number;
  /** Le chef appelle des renforts depuis les portes. */
  call(boss: FoeUnit, count: number): void;
  /** Étourdit brièvement le héros. */
  daze(seconds: number): void;
  /** Vrai si un meneur se tient près de ce Sourd. */
  led(u: FoeUnit): boolean;
  /** Éclairé par la lampe d'un Porte-lanterne. */
  lit(u: FoeUnit): boolean;
  /** Un élite ardent vient de tomber : cercle annoncé, puis éclatement. */
  ignite(u: FoeUnit): void;
}

/** Jetons d'attaque : au plus trois Sourds frappent en même temps. */
export class Tokens {
  private held = new Set<number>();
  private gap = 0;
  private boss = -1;
  limit = PACK.attackers;

  update(dt: number): void { this.gap = Math.max(0, this.gap - dt); }
  setBoss(id: number): void { this.boss = id; }
  has(id: number): boolean { return this.held.has(id); }
  request(id: number): boolean {
    if (this.held.has(id)) return true;
    // Une place reste toujours réservée au chef.
    const room = id === this.boss ? this.limit : this.limit - (this.boss >= 0 && !this.held.has(this.boss) ? 1 : 0);
    if (this.held.size >= room) return false;
    this.held.add(id);
    return true;
  }
  /** Vrai si un armement peut commencer maintenant ; réserve alors l'intervalle. */
  open(): boolean {
    if (this.gap > 0) return false;
    this.gap = PACK.windupGap;
    return true;
  }
  release(id: number): void { this.held.delete(id); }
  clear(): void { this.held.clear(); this.gap = 0; this.boss = -1; }
}

export const distXZ = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Écart d'angle ramené dans [-PI, PI]. */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
