/** Règles neutres d'une nuit, et accès sûr pour les systèmes qui n'ont pas de défi en cours (tests, village). */
import type { Ctx, NightMods } from './types';

export const NEUTRAL: Readonly<NightMods> = {
  heat: 0, foeHp: 1, foeDamage: 1, foeSpeed: 1, windup: 1, count: 1, attackers: 0, eliteChance: 0,
  respite: 1, food: 1, healing: 1, heroHp: 1, stamina: 1, gold: 1, xp: 1,
};
export const modsOf = (ctx: Pick<Ctx, 'mods'>): Readonly<NightMods> => ctx.mods?.() ?? NEUTRAL;
