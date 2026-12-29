/** Tous les chiffres de la progression sont ici : c'est le fichier à ouvrir pour régler l'équilibre. */
import type { FoeKind, HeroId, HeroStats } from '../core/types';

export const HERO_IDS: readonly HeroId[] = ['brenna', 'oric', 'sifa', 'ilse'];

/** Valeurs de départ, avant dons, améliorations et équipement. */
export const HERO_BASE: Readonly<Record<HeroId, Readonly<HeroStats>>> = {
  brenna: {
    hero: 'brenna', maxHp: 110, maxStamina: 100, staminaRegen: 12, armor: 0.05, speed: 4.3,
    damage: 19, reach: 2.3, swingTime: 0.56, parryWindow: 0.24, guardEfficiency: 1,
    runCost: 9, flaming: false, skillCooldown: 24,
  },
  oric: {
    hero: 'oric', maxHp: 135, maxStamina: 100, staminaRegen: 12, armor: 0.1, speed: 3.9,
    damage: 31, reach: 2.5, swingTime: 0.82, parryWindow: 0.2, guardEfficiency: 1.25,
    runCost: 10, flaming: false, skillCooldown: 20,
  },
  sifa: {
    hero: 'sifa', maxHp: 90, maxStamina: 100, staminaRegen: 12, armor: 0, speed: 4.7,
    damage: 24, reach: 1.9, swingTime: 0.5, parryWindow: 0.2, guardEfficiency: 0.85,
    runCost: 4.5, flaming: false, skillCooldown: 15,
  },
  ilse: {
    hero: 'ilse', maxHp: 100, maxStamina: 100, staminaRegen: 12, armor: 0.03, speed: 4.3,
    damage: 21, reach: 3, swingTime: 0.68, parryWindow: 0.2, guardEfficiency: 0.95,
    runCost: 9, flaming: false, skillCooldown: 14,
  },
};

export const XP_BY_KIND: Readonly<Record<FoeKind, number>> = {
  rodeur: 1, piocheur: 2, arbaletrier: 2, fouisseur: 2, enclume: 7, sonneur: 30, bouclier: 4, lanterne: 3, fondeuse: 24,
};
export const GOLD_BY_KIND: Readonly<Record<FoeKind, number>> = {
  rodeur: 1, piocheur: 1, arbaletrier: 2, fouisseur: 2, enclume: 6, sonneur: 60, bouclier: 3, lanterne: 3, fondeuse: 50,
};

/** Or d'un élite, en multiple de celui de son espèce. */
export const ELITE_GOLD = 3;

/** Renommée nécessaire pour quitter ce niveau : environ 7 niveaux la nuit 1, 13 la nuit 5. */
export const xpToNext = (level: number): number => Math.round(4 + 2.3 * (level - 1));

export const nightBonus = (night: number): number => 35 + 15 * night;

export const MAX_WEAPONS = 4;
export const MAX_GIFTS = 4;
export const MAX_LEVEL = 5;
export const REROLLS = 2;
export const BANISHES = 1;

/** Dons, par niveau. */
export const GIFT = {
  souffleStamina: 12, souffleRegen: 0.1,
  cuirArmor: 0.05,
  coeurHp: 14,
  pasSpeed: 0.05, pasRunCost: 0.08,
  poingDamage: 0.12,
  allongeReach: 0.08, allongeArea: 0.07,
} as const;

/** Arme du héros, par niveau au-delà du premier. */
export const HERO_WEAPON = { damage: 0.15, reach: 0.03, haste: 0.03 } as const;
export const ARMOR_CAP = 0.6;

/** Éclat de scorie et miche. */
export const SLAG_MODEL = 'p_scorie', LOAF_MODEL = 'p_miche';
export const PICKUP = {
  magnet: 4.2, grab: 0.75, xpMax: 96, foodMax: 4, foodHeal: 18,
  /** Chance de provision par ennemi, multipliée quand le héros est mal en point. */
  foodChance: 0.035, foodChanceLow: 0.1, lowHp: 0.4,
} as const;

export const NIGHT_COUNT = 5;

/** Rythme de la boucle, en secondes réelles sauf indication. */
export const FLOW = {
  /** Image la plus longue acceptée, et pas de simulation le plus long. */
  maxFrame: 0.1, maxStep: 1 / 30,
  /** Souffle entre le coup qui fait monter de niveau et l'écran des cartes. */
  cardDelay: 0.35, goldWhenFull: 12,
  bossSlow: 0.22, bossHold: 1, bossEase: 0.8,
  reviveAfter: 1.2, reviveHp: 0.5, reviveRadius: 7,
  reportAfterWin: 1.5, reportAfterDeath: 2.4,
} as const;
