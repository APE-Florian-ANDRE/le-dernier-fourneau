/** Faire paraître un Sourd hors d'une nuit, et le tenir en place. Sans rien charger des nuits : le village s'en sert aussi. */
import type * as THREE from 'three';
import { modsOf } from '../core/mods';
import type { Ctx, FoeKind } from '../core/types';
import type { FoeUnit } from '../foes/unit';
import type { Band } from './band';

/** Hors de la portée du cerveau : tant qu'il reste du temps à attendre, un Sourd ne pense à rien. */
const NEVER = 1e3;
/** Fait paraître un Sourd, sans trait d'élite. */
export function muster(ctx: Ctx, band: Band, kind: FoeKind, at: THREE.Vector3, hardness: number): FoeUnit {
  const { mods } = ctx, plain = { ...modsOf(ctx), eliteChance: 0 }; ctx.level().resolve(at, 0.5); ctx.mods = () => plain;
  try { return band.foes.spawn(kind, at, hardness) as FoeUnit; } finally { if (mods) ctx.mods = mods; else delete ctx.mods; }
}
/** Sans pensée, sans pas. Il attend, il n'est pas coincé : personne ne le renvoie à une porte. */
export function hold(u: FoeUnit): void { u.thinkIn = NEVER; u.wish.set(0, 0, 0); u.wishSpeed = 0; u.faceHero = false; u.stuck = 0; }
