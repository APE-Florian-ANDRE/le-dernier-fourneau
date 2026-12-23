/** Boutique, coffres et événements du village : données et fonctions pures. */
import type { ChestLoot, GearSetId, GearSetView, GearSlot, GearView, HeroStats, Profile, ShopItem, VillageEvent, VillageEventId } from '../core/types';

export type Bonus = Partial<Record<'damage' | 'hp' | 'stamina' | 'regen' | 'armor' | 'speed' | 'reach' | 'xp' | 'gold' | 'reroll' | 'guard' | 'parry' | 'skill' | 'haste' | 'run', number>>;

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

/* ---------- équipement ---------- */
export const SLOTS: readonly GearSlot[] = ['arme', 'torse', 'mains', 'ceinture', 'pieds', 'talisman'];
export const GEAR_MAX = 5;
/** Effet d'une pièce selon son niveau : +25 % par niveau. */
export const gearScale = (level: number): number => 1 + 0.25 * (level - 1);

const fr = (n: number, digits = 2): string => String(Number(n.toFixed(digits))).replace('.', ',');
const pct = (n: number): string => `${fr(n * 100)} %`;
const PHRASE: Readonly<Record<keyof Bonus, (n: number) => string>> = {
  damage: (n) => `dégâts +${pct(n)}`, haste: (n) => `coups ${pct(n)} plus vifs`, reach: (n) => `allonge +${pct(n)} (à l’arc : traits plus rapides)`,
  armor: (n) => `dégâts subis réduits de ${fr(n * 100)} point${n * 100 < 2 ? '' : 's'} de pourcentage`,
  hp: (n) => `PV maximum +${fr(n)}`, stamina: (n) => `endurance +${fr(n)}`, regen: (n) => `récupération +${pct(n)}`,
  speed: (n) => `déplacement +${pct(n)}`, run: (n) => `course ${pct(n)} moins fatigante`,
  guard: (n) => `la garde encaisse ${pct(n)} de mieux`, parry: (n) => `fenêtre de parade allongée de ${fr(n, 4)} s`, skill: (n) => `compétence prête ${pct(n)} plus tôt`,
  xp: (n) => `renommée gagnée +${pct(n)}`, gold: (n) => `or gagné +${pct(n)}`, reroll: (n) => `relances de cartes +${fr(n)}`,
};
/** L'effet en clair, chiffres du niveau compris. */
export function bonusText(b: Bonus, scale = 1): string {
  const t = (Object.keys(b) as (keyof Bonus)[]).map((k) => PHRASE[k]((b[k] ?? 0) * scale)).join(', ');
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
}

/** `quest` : remise de la main à la main au bout d'une suite de quêtes, jamais tirée d'un coffre. */
export interface Gear extends ChestLoot { slot: GearSlot; set?: GearSetId; quest?: true; bonus: Bonus }
const piece = (id: string, name: string, slot: GearSlot, rarity: ChestLoot['rarity'], bonus: Bonus, set?: GearSetId): Gear => ({ id, name, slot, rarity, bonus, text: bonusText(bonus), ...(set ? { set } : null) });
/** À rareté égale, la première de la liste est portée d'office pour une vieille sauvegarde. */
export const GEAR: readonly Gear[] = [
  piece('eclat_mere_fonte', 'Éclat de la Mère-Fonte', 'arme', 'précieux', { damage: 0.07, hp: 8 }, 'fondeur'),
  piece('poignee_os', 'Poignée gravée', 'arme', 'rare', { reach: 0.05 }),
  piece('contrepoids_plomb', 'Contrepoids de plomb', 'arme', 'commun', { haste: 0.03 }),
  piece('plaque_ancienne', 'Plaque des neuf siècles', 'torse', 'précieux', { armor: 0.06 }, 'sourd'),
  piece('tablier_coulee', 'Tablier de coulée', 'torse', 'rare', { damage: 0.02, hp: 7 }, 'fondeur'),
  piece('gilet_guet', 'Gilet de guet', 'torse', 'commun', { regen: 0.05, stamina: 4 }),
  piece('fil_argent', 'Fil d’argent', 'mains', 'précieux', { parry: 0.03 }, 'guetteur'),
  piece('brassard_cuivre', 'Brassard de cuivre', 'mains', 'rare', { armor: 0.03 }),
  piece('gants_suie', 'Gants de suie', 'mains', 'commun', { damage: 0.03 }, 'fondeur'),
  piece('ceinture_mineur', 'Ceinture de mineur', 'ceinture', 'commun', { hp: 6 }, 'sourd'),
  piece('gourde_etain', 'Gourde d’étain', 'ceinture', 'commun', { stamina: 6 }),
  piece('bourse_percee', 'Bourse recousue', 'ceinture', 'commun', { gold: 0.1 }),
  piece('guetres_laine', 'Guêtres de laine', 'pieds', 'commun', { speed: 0.02 }, 'guetteur'),
  piece('sabots_plombes', 'Sabots plombés', 'pieds', 'rare', { armor: 0.02, hp: 4 }, 'sourd'),
  piece('chausses_feutre', 'Chausses de feutre', 'pieds', 'commun', { run: 0.12 }),
  piece('insigne_garde', 'Insigne de la garde', 'talisman', 'rare', { guard: 0.08 }),
  piece('sablier_brun', 'Sablier de coulée', 'talisman', 'rare', { skill: 0.1 }),
  piece('carnet_lise', 'Carnet de guet', 'talisman', 'rare', { xp: 0.08 }),
  piece('sifflet_corne', 'Sifflet de corne', 'talisman', 'rare', { speed: 0.02, regen: 0.04 }, 'guetteur'),
  { ...piece('trempe_perdue', 'La Trempe perdue', 'arme', 'précieux', { damage: 0.06, haste: 0.03 }), quest: true },
  { ...piece('manteau_absents', 'Manteau des absents', 'torse', 'précieux', { hp: 12, armor: 0.03 }), quest: true },
  { ...piece('bille_du_pere', 'Bille au ruban bleu', 'ceinture', 'précieux', { hp: 6, regen: 0.06 }), quest: true },
  { ...piece('longue_vue_lise', 'Longue-vue de Lise', 'talisman', 'précieux', { xp: 0.08, skill: 0.06 }), quest: true },
];
export const CHEST_GEAR: readonly Gear[] = GEAR.filter((g) => !g.quest);
const BY_ID: ReadonlyMap<string, Gear> = new Map(GEAR.map((g) => [g.id, g]));
export const gearById = (id: string): Gear | undefined => BY_ID.get(id);

/** Le palier 2 est un simple bonus ; le palier 3 réagit au combat (voir `Surge` dans stats.ts). */
export const SET_IDS: readonly GearSetId[] = ['fondeur', 'guetteur', 'sourd'];
export const SURGE = { flameTime: 8, swiftTime: 4, swiftSpeed: 0.1, swiftHaste: 0.12, tierArmor: 0.03 } as const;
export const GEAR_SETS: Readonly<Record<GearSetId, { name: string; two: Bonus; three: string }>> = {
  fondeur: { name: 'Tenue du fondeur', two: { damage: 0.04 }, three: `Votre compétence embrase vos coups pendant ${SURGE.flameTime} s.` },
  guetteur: { name: 'Tenue du guetteur', two: { speed: 0.02, parry: 0.01 }, three: `Une parade ou une esquive parfaite vous rend ${pct(SURGE.swiftSpeed)} plus rapide, et vos coups ${pct(SURGE.swiftHaste)} plus vifs, pendant ${SURGE.swiftTime} s.` },
  sourd: { name: 'Dépouille du Sourd', two: { hp: 10 }, three: `Chaque palier d’élan réduit les dégâts subis de ${fr(SURGE.tierArmor * 100)} points de pourcentage.` },
};

type Worn = Profile['equipped'];
type Levels = Profile['gearLevels'];
export const gearLevel = (levels: Levels, id: string): number => Math.min(GEAR_MAX, Math.max(1, levels[id] ?? 1));
export function setCount(worn: Worn, set: GearSetId): number {
  let n = 0;
  for (const s of SLOTS) { const id = worn[s]; if (id && gearById(id)?.set === set) n++; }
  return n;
}

const LEVEL_PRICE: Record<ChestLoot['rarity'], { gold: number; shards: number }> = { commun: { gold: 30, shards: 1 }, rare: { gold: 45, shards: 2 }, 'précieux': { gold: 65, shards: 3 } };
/** Prix du passage de `level` au suivant ; le rabais du marchand vaut pour l'or. */
export function levelCost(g: Gear, level: number, discount: number): { gold: number; shards: number } | null {
  const p = LEVEL_PRICE[g.rarity];
  return level >= GEAR_MAX ? null : { gold: Math.round((p.gold * level * (1 - discount)) / 5) * 5, shards: p.shards * level };
}

export const gearViews = (p: Pick<Profile, 'gear' | 'equipped' | 'gearLevels'>, discount: number): GearView[] => GEAR.map((g) => {
  const owned = p.gear.includes(g.id), level = owned ? gearLevel(p.gearLevels, g.id) : 1;
  return {
    id: g.id, slot: g.slot, name: g.name, text: bonusText(g.bonus, gearScale(level)), rarity: g.rarity, ...(g.set ? { set: g.set } : null),
    owned, equipped: p.equipped[g.slot] === g.id, level, max: GEAR_MAX, cost: owned ? levelCost(g, level, discount) : null,
  };
});
export const setViews = (worn: Worn): GearSetView[] => SET_IDS.map((id) => {
  const s = GEAR_SETS[id], have = setCount(worn, id);
  return { id, name: s.name, have, tiers: [{ need: 2, text: bonusText(s.two), on: have >= 2 }, { need: 3, text: s.three, on: have >= 3 }] };
});

/** Vieille sauvegarde, où tout ce qu'on possédait agissait : la meilleure pièce de chaque emplacement est portée,
 * et chaque pièce qu'elle laisse au coffre lui vaut un niveau. */
export function dressUp(owned: readonly string[]): { equipped: Worn; gearLevels: Levels } {
  const equipped: Worn = {}, gearLevels: Levels = {}, rank = { commun: 0, rare: 1, 'précieux': 2 };
  for (const slot of SLOTS) {
    const mine = GEAR.filter((g) => g.slot === slot && owned.includes(g.id));
    const best = mine.reduce<Gear | null>((a, g) => (a && rank[a.rarity] >= rank[g.rarity] ? a : g), null);
    if (!best) continue;
    equipped[slot] = best.id;
    if (mine.length > 1) gearLevels[best.id] = Math.min(GEAR_MAX, mine.length);
  }
  return { equipped, gearLevels };
}

export const RARITY_WEIGHT: Record<ChestLoot['rarity'], number> = { commun: 62, rare: 29, 'précieux': 9 };
/** Éclats, puis or, rendus quand la pièce est déjà possédée. */
export const DUPLICATE_SHARDS: Record<ChestLoot['rarity'], number> = { commun: 1, rare: 2, 'précieux': 4 };
export const DUPLICATE_GOLD: Record<ChestLoot['rarity'], number> = { commun: 25, rare: 45, 'précieux': 90 };

export const chestCost = (owned: number, discount: number): number => Math.round(((55 + 8 * Math.min(owned, 10)) * (1 - discount)) / 5) * 5;

/** Collection complète : le père Anselin remet au feu une pièce choisie au hasard, à prix fixe et sans éclats. */
export const REFORGE_COST = 210;
/** Pièces qui peuvent encore gagner un niveau, portées d'abord ; vide tant qu'il reste une pièce à trouver. */
export function reforgeable(p: Pick<Profile, 'gear' | 'equipped' | 'gearLevels'>): Gear[] {
  if (CHEST_GEAR.some((g) => !p.gear.includes(g.id))) return [];
  const left = GEAR.filter((g) => p.gear.includes(g.id) && gearLevel(p.gearLevels, g.id) < GEAR_MAX), worn = left.filter((g) => p.equipped[g.slot] === g.id);
  return worn.length ? worn : left;
}

export function rollGear(rng: () => number, owned: readonly string[]): Gear {
  // Une pièce déjà possédée reste possible mais trois fois moins probable.
  const weights = CHEST_GEAR.map((g) => (RARITY_WEIGHT[g.rarity] / CHEST_GEAR.filter((k) => k.rarity === g.rarity).length) * (owned.includes(g.id) ? 1 / 3 : 1));
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < CHEST_GEAR.length; i++) { r -= weights[i] ?? 0; if (r < 0) return CHEST_GEAR[i] as Gear; }
  return CHEST_GEAR[0] as Gear;
}

/** Améliorations de Maud, pièces portées à leur niveau et paliers 2 des ensembles. */
export function sumBonus(upgrades: Record<string, number>, worn: Worn = {}, levels: Levels = {}): Required<Bonus> {
  const t: Required<Bonus> = { damage: 0, hp: 0, stamina: 0, regen: 0, armor: 0, speed: 0, reach: 0, xp: 0, gold: 0, reroll: 0, guard: 0, parry: 0, skill: 0, haste: 0, run: 0 };
  const add = (b: Bonus, n: number) => { for (const k of Object.keys(b) as (keyof Bonus)[]) t[k] += (b[k] ?? 0) * n; };
  for (const u of UPGRADES) add(u.per, Math.min(u.max, upgrades[u.id] ?? 0));
  for (const s of SLOTS) { const id = worn[s], g = id ? gearById(id) : undefined; if (g) add(g.bonus, gearScale(gearLevel(levels, g.id))); }
  for (const id of SET_IDS) if (setCount(worn, id) >= 2) add(GEAR_SETS[id].two, 1);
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
