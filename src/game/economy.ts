/** Boutique, coffres et événements du village : données et fonctions pures. */
import type { ChestLoot, HeroStats, ShopItem, VillageEvent, VillageEventId } from '../core/types';

export type Bonus = Partial<Record<'damage' | 'hp' | 'stamina' | 'regen' | 'armor' | 'speed' | 'reach' | 'xp' | 'gold' | 'reroll' | 'guard' | 'parry' | 'skill', number>>;

interface Upgrade { id: string; name: string; text: string; base: number; growth: number; max: number; per: Bonus }
/** Améliorations permanentes de Maud. `per` s'ajoute à chaque niveau (fractions sauf hp, stamina, armor, reroll, parry). */
export const UPGRADES: readonly Upgrade[] = [
  { id: 'trempe', name: 'Trempe longue', text: 'Dégâts de l’arme et de l’arsenal +4 %.', base: 45, growth: 1.45, max: 5, per: { damage: 0.04 } },
  { id: 'plastron', name: 'Plastron doublé', text: 'PV maximum +7.', base: 40, growth: 1.45, max: 5, per: { hp: 7 } },
  { id: 'rivets', name: 'Rivets croisés', text: 'Dégâts subis réduits de 2 points de pourcentage.', base: 55, growth: 1.5, max: 4, per: { armor: 0.02 } },
  { id: 'soufflet', name: 'Soufflet de poitrine', text: 'Endurance +6, récupération +4 %.', base: 40, growth: 1.4, max: 5, per: { stamina: 6, regen: 0.04 } },
  { id: 'semelles', name: 'Semelles cloutées', text: 'Déplacement +2 %.', base: 50, growth: 1.6, max: 3, per: { speed: 0.02 } },
  { id: 'chronique', name: 'Chronique des feux', text: 'Renommée gagnée +6 %.', base: 60, growth: 1.6, max: 3, per: { xp: 0.06 } },
  { id: 'jetons', name: 'Jetons de fondeur', text: 'Une relance de cartes de plus par nuit.', base: 110, growth: 2, max: 2, per: { reroll: 1 } },
];

export const upgradePrice = (u: Upgrade, level: number, discount: number): number => Math.max(1, Math.round((u.base * u.growth ** level * (1 - discount)) / 5) * 5);

export function shopItems(levels: Record<string, number>, discount: number): ShopItem[] {
  return UPGRADES.map((u) => {
    const level = Math.min(u.max, levels[u.id] ?? 0);
    return { id: u.id, name: u.name, text: u.text, level, max: u.max, price: level >= u.max ? 0 : upgradePrice(u, level, discount) };
  });
}

export interface Gear extends ChestLoot { bonus: Bonus }
export const GEAR: readonly Gear[] = [
  { id: 'gants_suie', name: 'Gants de suie', text: 'Dégâts +3 %.', rarity: 'commun', bonus: { damage: 0.03 } },
  { id: 'ceinture_mineur', name: 'Ceinture de mineur', text: 'PV maximum +6.', rarity: 'commun', bonus: { hp: 6 } },
  { id: 'gourde_etain', name: 'Gourde d’étain', text: 'Endurance +6.', rarity: 'commun', bonus: { stamina: 6 } },
  { id: 'guetres_laine', name: 'Guêtres de laine', text: 'Déplacement +2 %.', rarity: 'commun', bonus: { speed: 0.02 } },
  { id: 'bourse_percee', name: 'Bourse recousue', text: 'Or gagné +10 %.', rarity: 'commun', bonus: { gold: 0.1 } },
  { id: 'brassard_cuivre', name: 'Brassard de cuivre', text: 'Dégâts subis réduits de 3 points de pourcentage.', rarity: 'rare', bonus: { armor: 0.03 } },
  { id: 'poignee_os', name: 'Poignée gravée', text: 'Allonge +5 %.', rarity: 'rare', bonus: { reach: 0.05 } },
  { id: 'insigne_garde', name: 'Insigne de la garde', text: 'La garde encaisse 8 % de mieux.', rarity: 'rare', bonus: { guard: 0.08 } },
  { id: 'sablier_brun', name: 'Sablier de coulée', text: 'Compétence prête 10 % plus tôt.', rarity: 'rare', bonus: { skill: 0.1 } },
  { id: 'carnet_lise', name: 'Carnet de guet', text: 'Renommée gagnée +8 %.', rarity: 'rare', bonus: { xp: 0.08 } },
  { id: 'eclat_mere_fonte', name: 'Éclat de la Mère-Fonte', text: 'Dégâts +7 %, PV maximum +8.', rarity: 'précieux', bonus: { damage: 0.07, hp: 8 } },
  { id: 'plaque_ancienne', name: 'Plaque des neuf siècles', text: 'Dégâts subis réduits de 6 points de pourcentage.', rarity: 'précieux', bonus: { armor: 0.06 } },
  { id: 'fil_argent', name: 'Fil d’argent', text: 'Fenêtre de parade allongée de 0,03 s.', rarity: 'précieux', bonus: { parry: 0.03 } },
];
export const RARITY_WEIGHT: Record<ChestLoot['rarity'], number> = { commun: 62, rare: 29, 'précieux': 9 };
/** Or rendu quand la pièce est déjà possédée. */
export const DUPLICATE_GOLD: Record<ChestLoot['rarity'], number> = { commun: 25, rare: 45, 'précieux': 90 };

export const chestCost = (owned: number, discount: number): number => Math.round(((55 + 8 * Math.min(owned, 10)) * (1 - discount)) / 5) * 5;

export function rollGear(rng: () => number, owned: readonly string[]): Gear {
  // Une pièce déjà possédée reste possible mais trois fois moins probable.
  const weights = GEAR.map((g) => (RARITY_WEIGHT[g.rarity] / GEAR.filter((k) => k.rarity === g.rarity).length) * (owned.includes(g.id) ? 1 / 3 : 1));
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < GEAR.length; i++) { r -= weights[i] ?? 0; if (r < 0) return GEAR[i] as Gear; }
  return GEAR[0] as Gear;
}

export function sumBonus(upgrades: Record<string, number>, gear: readonly string[]): Required<Bonus> {
  const t: Required<Bonus> = { damage: 0, hp: 0, stamina: 0, regen: 0, armor: 0, speed: 0, reach: 0, xp: 0, gold: 0, reroll: 0, guard: 0, parry: 0, skill: 0 };
  const add = (b: Bonus, n: number) => { for (const k of Object.keys(b) as (keyof Bonus)[]) t[k] += (b[k] ?? 0) * n; };
  for (const u of UPGRADES) add(u.per, Math.min(u.max, upgrades[u.id] ?? 0));
  for (const id of new Set(gear)) { const g = GEAR.find((k) => k.id === id); if (g) add(g.bonus, 1); }
  return t;
}

export const EVENT_COST = 40;
export const EVENT_DISCOUNT = 0.3;
export const EVENTS: Readonly<Record<VillageEventId, VillageEvent>> = {
  marchand_ambulant: {
    id: 'marchand_ambulant', speaker: 'Tobin',
    text: 'Un marchand a passé le col cette nuit, tout seul avec sa mule ! Il a vendu son acier à Maud pour presque rien. Tu veux que je lui dise de te faire un prix ?',
    choices: ['Oui, file la prévenir', 'Une autre fois'],
  },
  blesse_du_col: {
    id: 'blesse_du_col', speaker: 'Tobin',
    text: `Il y a un homme couché près du lavoir. Il descend du col, il a du sang plein la manche. La rebouteuse demande ${EVENT_COST} pièces, et l’homme jure qu’il connaît leurs galeries.`,
    choices: [`Payer ${EVENT_COST} or`, 'Refuser'],
  },
  fete_du_feu: {
    id: 'fete_du_feu', speaker: 'Tobin',
    text: 'C’est la fête du feu ! Tout le monde a mis quelque chose dans un coffre, pour toi. Même moi. Le père Anselin le garde sous son banc.',
    choices: ['Remercier le village'],
  },
};
export const EVENT_IDS = Object.keys(EVENTS) as VillageEventId[];

/** Bonus de la nuit suivante, accordé par le blessé du col. */
export const applyBlessing = (s: HeroStats): void => { s.maxHp += 15; s.damage *= 1.08; };
