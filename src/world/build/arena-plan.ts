/** Plan d'une arène de nuit : sa forme et sa règle, sans une image. Le décor est à côté, dans index.ts. */
import type * as THREE from 'three';
import type { GameEvents } from '../../core/events';
import type { Ctx, GateId, NightPlace, PlaceRule, Strikeable, Surface } from '../../core/types';
import type { Solids } from './collide';

/** Coordonnées locales ; `Stage` et `bareLevel` convertissent. */
export interface ArenaPlan {
  readonly id: NightPlace; readonly half: number; /** Demi-côté de la lueur et de la brume. */ readonly reach: number;
  solids(): Solids; /** Obstacles nommés actifs dans chaque grille ; la première sert au départ. */ readonly grids: readonly (readonly string[])[];
  /** `grid` : disposition en cours ; un plancher rompu change la hauteur sans que le plan garde un état. */ heightAt(x: number, z: number, grid?: number): number; surfaceAt(x: number, z: number): Surface;
  readonly gates: Record<GateId, THREE.Vector3[]>; readonly gateNames: Record<GateId, string>;
  readonly spawn: THREE.Vector3; readonly yaw: number; readonly fire: THREE.Vector3;
  /** Règle sans image : le décor s'y abonne par `on`. */
  rule(ctx: Ctx, h: RuleHost): { rule: PlaceRule; targets: Strikeable[] };
  /** Règle de la veille sans fin, si le lieu en a une. */ vigil?(ctx: Ctx, h: RuleHost): { rule: PlaceRule; targets: Strikeable[] };
}
/** Les règles d'un plan, branchées sur un lieu. */
export function rulesOf(plan: ArenaPlan, ctx: Ctx, h: RuleHost): { rule: PlaceRule; vigil?: PlaceRule; targets: Strikeable[] } {
  const a = plan.rule(ctx, h), b = plan.vigil?.(ctx, h); return b ? { rule: a.rule, vigil: b.rule, targets: [...a.targets, ...b.targets] } : a;
}
export interface RuleHost {
  world(x: number, z: number, y?: number): THREE.Vector3; grid(i: number): void;
  toggle(name: string, on: boolean): void; lift(name: string, top: number): void;
  /** Changement à montrer : état d'une pièce. Le décor le reçoit par `Stage.shown` ; sans effet au banc. */ on(piece: string, state: number): void;
  /** Une pièce a servi : son et particules (`place:act`). `k` : 0 elle s'abîme ou s'ouvre, 1 elle cède ou se ferme. */ act(what: GameEvents['place:act']['what'], at: THREE.Vector3, k?: 0 | 1): void;
  /** Une phrase au joueur, au premier usage d'une pièce. */ say(title: string, line: string): void;
}
/** Règle d'une arène qui n'en a pas encore : rien ne se passe. */
export const NO_RULE: ArenaPlan['rule'] = () => ({ rule: { start: () => undefined, step: () => undefined, stop: () => undefined }, targets: [] });
