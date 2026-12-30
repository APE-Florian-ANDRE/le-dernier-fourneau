/** Résolution d'un coup reçu : esquive, parade, blocage. Pur. */
import type { AttackKind, Dir, HitResult } from '../core/types';
import { GUARD, STAMINA } from './tuning';

export interface DefenseState {
  dodging: boolean; guardUp: boolean; guardDir: Dir;
  /** Secondes depuis que la garde est levée ; Infinity si cette levée ne peut pas parer. */
  guardAge: number;
  parryWindow: number; guardEfficiency: number; armor: number; /** Part arrêtée du mauvais côté, si elle n'est pas l'ordinaire. */ wide?: number;
}
export interface Defense { result: HitResult; damage: number; stamina: number; sameSide: boolean }

/** Moins de 1 : fraction absorbée. Au-delà : points, à rendement décroissant. */
export function afterArmor(amount: number, armor: number): number {
  if (!(armor > 0)) return amount;
  return armor < 1 ? amount * (1 - Math.min(0.8, armor)) : amount * 100 / (100 + armor * 5);
}
/** Écart entre le regard et l'origine du coup, dans [-π, π]. */
export function bearing(px: number, pz: number, yaw: number, x: number, z: number): number {
  return wrap(Math.atan2(-(x - px), -(z - pz)) - yaw);
}
export function wrap(a: number): number {
  a = (a + Math.PI) % (Math.PI * 2);
  return (a < 0 ? a + Math.PI * 2 : a) - Math.PI;
}
/** Seuls les coups portés au corps à corps ont un côté ; flèches, ondes et bonds se gardent de face. */
export function isDirectional(kind: AttackKind): boolean { return kind === 'light' || kind === 'heavy' || kind === 'thrust'; }

export function resolveDefense(
  s: DefenseState, amount: number, dir: Dir, kind: AttackKind, angle: number, unblockable: boolean, out: Defense,
): Defense {
  const full = afterArmor(amount, s.armor);
  out.stamina = 0; out.damage = 0; out.sameSide = false;
  if (s.dodging) { out.result = 'dodged'; return out; }
  if (!s.guardUp || unblockable || Math.abs(angle) > GUARD.halfAngle) { out.result = 'hit'; out.damage = full; return out; }
  const same = !isDirectional(kind) || s.guardDir === dir;
  out.sameSide = same;
  if (same && s.guardAge <= s.parryWindow) { out.result = 'parried'; out.stamina = STAMINA.parry; return out; }
  const eff = s.guardEfficiency > 0 ? s.guardEfficiency : 1;
  out.result = 'blocked';
  out.stamina = (STAMINA.blockBase + amount * STAMINA.blockPerDamage) / eff;
  if (!same) out.damage = full * (1 - Math.min(0.9, (s.wide ?? GUARD.wrongSide) * eff));
  return out;
}
