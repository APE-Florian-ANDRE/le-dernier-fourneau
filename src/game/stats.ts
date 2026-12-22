import type { HeroId, HeroStats, RunState } from '../core/types';
import { ARMOR_CAP, GIFT, HERO_BASE, HERO_WEAPON } from './balance';
import { giftLevel, weaponLevel } from './cards';
import { applyBlessing, sumBonus } from './economy';
import { BOONS, type BoonId } from './errands';

export interface StatsInput { hero: HeroId; run: RunState; upgrades: Record<string, number>; gear: readonly string[]; blessed: boolean; boons?: readonly BoonId[] }

/** Recalcule tout dans `out`, objet stable que le joueur peut garder en référence. */
export function computeStats(out: HeroStats, i: StatsInput): HeroStats {
  Object.assign(out, HERO_BASE[i.hero]);
  const b = sumBonus(i.upgrades, i.gear);
  const g = (id: Parameters<typeof giftLevel>[1]) => giftLevel(i.run, id);
  const w = Math.max(0, weaponLevel(i.run, 'arme_heros') - 1);
  out.maxHp += b.hp + GIFT.coeurHp * g('coeur');
  out.maxStamina += b.stamina + GIFT.souffleStamina * g('souffle');
  out.staminaRegen *= 1 + b.regen + GIFT.souffleRegen * g('souffle');
  out.armor = Math.min(ARMOR_CAP, out.armor + b.armor + GIFT.cuirArmor * g('cuir_bouilli'));
  out.speed *= 1 + b.speed + GIFT.pasSpeed * g('pas_leger');
  out.runCost *= 1 - GIFT.pasRunCost * g('pas_leger');
  out.damage *= (1 + b.damage + GIFT.poingDamage * g('poing')) * (1 + HERO_WEAPON.damage * w);
  out.reach *= 1 + b.reach + GIFT.allongeReach * g('allonge') + HERO_WEAPON.reach * w;
  out.swingTime *= 1 - HERO_WEAPON.haste * w;
  out.parryWindow += b.parry;
  out.guardEfficiency *= 1 + b.guard;
  out.skillCooldown *= 1 - b.skill;
  out.flaming = i.run.weapons.some((k) => k.unique === 'lame_mere_fonte');
  if (i.blessed) applyBlessing(out);
  for (const b of i.boons ?? []) BOONS[b].apply(out);
  return out;
}

/** Multiplicateurs appliqués aux armes automatiques. */
export function arsenalPower(i: StatsInput): { damage: number; area: number } {
  const b = sumBonus(i.upgrades, i.gear);
  return { damage: 1 + b.damage + GIFT.poingDamage * giftLevel(i.run, 'poing'), area: 1 + GIFT.allongeArea * giftLevel(i.run, 'allonge') };
}
