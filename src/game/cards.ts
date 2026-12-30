/** Tirage des cartes : fonctions pures, testées sans navigateur. */
import type { Card, GiftId, HeroId, RunState, UniqueId, WeaponId } from '../core/types';
import { MAX_GIFTS, MAX_LEVEL, MAX_WEAPONS } from './balance';

export const WEAPON_IDS: readonly WeaponId[] = ['arme_heros', 'javelots', 'braseros', 'cor_de_brume', 'chaines', 'carreaux'];
export const GIFT_IDS: readonly GiftId[] = ['souffle', 'cuir_bouilli', 'coeur', 'pas_leger', 'poing', 'allonge'];
export type CardKey = Card['id'];

export interface Recipe { id: UniqueId; name: string; text: string; weapon: WeaponId; gift: GiftId }
export const RECIPES: readonly Recipe[] = [
  { id: 'lame_mere_fonte', name: 'Lame de la Mère-Fonte', weapon: 'arme_heros', gift: 'poing', text: 'Vos coups s’enflamment : la chair touchée continue de brûler.' },
  { id: 'coulee_vive', name: 'Coulée vive', weapon: 'braseros', gift: 'coeur', text: 'Chaque brasero libère trois nappes de métal en fusion. Un Sourd qui y meurt vous rend 1 PV.' },
  { id: 'pluie_de_pointes', name: 'Pluie de pointes', weapon: 'javelots', gift: 'pas_leger', text: 'À chaque lancer, neuf javelots s’abattent sur le groupe le plus dense.' },
  { id: 'cor_des_profondeurs', name: 'Cor des profondeurs', weapon: 'cor_de_brume', gift: 'souffle', text: 'L’onde attire d’abord les Sourds de loin, puis les rejette tous, terrifiés.' },
  { id: 'ronde_de_fer', name: 'Ronde de fer', weapon: 'chaines', gift: 'cuir_bouilli', text: 'Les chaînes se resserrent, tournent plus vite et abattent les carreaux qui vous visent.' },
  { id: 'tir_de_barrage', name: 'Tir de barrage', weapon: 'carreaux', gift: 'allonge', text: 'Les tireurs lâchent cinq carreaux d’un coup sur le Sourd que vous frappez.' },
];

const HERO_WEAPON_NAME: Record<HeroId, string> = { brenna: 'Épée de la garde', oric: 'Marteau de forge', sifa: 'Arc du col', ilse: 'Lance du torrent' };
export const WEAPON_NAME: Record<Exclude<WeaponId, 'arme_heros'>, string> = {
  javelots: 'Javelots', braseros: 'Braseros', cor_de_brume: 'Cor de brume', chaines: 'Chaînes ardentes', carreaux: 'Tireurs du rempart',
};
export const GIFT_NAME: Record<GiftId, string> = {
  souffle: 'Souffle de forge', cuir_bouilli: 'Cuir bouilli', coeur: 'Cœur de braise', pas_leger: 'Pas léger', poing: 'Poing ferré', allonge: 'Allonge',
};

const WEAPON_TEXT: Record<WeaponId, readonly [string, string, string, string, string]> = {
  arme_heros: ['Votre arme de toujours.', 'Dégâts +15 %, coups plus vifs.', 'Dégâts +15 %, allonge accrue.', 'Dégâts +15 %, coups plus vifs.', 'Dégâts +15 %. Prête à être reforgée.'],
  javelots: ['Un javelot part seul vers le Sourd le plus proche.', 'Le javelot traverse un corps de plus.', 'Deux javelots par lancer.', 'Lancers plus rapprochés, dégâts accrus.', 'Trois javelots par lancer.'],
  braseros: ['Un brasero embrase le sol sous vos ennemis.', 'Flammes plus larges.', 'Le feu dure plus longtemps et mord davantage.', 'Deux braseros à la fois.', 'Brasier plus large, plus fréquent.'],
  cor_de_brume: ['Quand on vous serre, le cor repousse et terrifie.', 'Portée accrue.', 'La terreur dure plus longtemps.', 'Le cor sonne plus souvent.', 'Souffle dévastateur : portée et recul accrus.'],
  chaines: ['Deux chaînes brûlantes tournent autour de vous.', 'Dégâts accrus.', 'Une troisième chaîne.', 'Les chaînes tournent plus longtemps.', 'Une quatrième chaîne, plus longue.'],
  carreaux: ['Un tireur allié vise le Sourd le plus dangereux.', 'Dégâts accrus.', 'Un deuxième tireur.', 'Tir plus rapide.', 'Un troisième tireur, carreaux perforants.'],
};
const GIFT_TEXT: Record<GiftId, string> = {
  souffle: 'Endurance +12, récupération +10 %.',
  cuir_bouilli: 'Dégâts subis réduits de 5 points de pourcentage.',
  coeur: 'PV maximum +14, et autant de soins immédiats.',
  pas_leger: 'Déplacement +5 %, course 8 % moins fatigante.',
  poing: 'Dégâts de l’arme et de l’arsenal +12 %.',
  allonge: 'Allonge de l’arme +8 %, portée de l’arsenal +7 %.',
};

/** À l'arc, l'allonge ne porte pas plus loin la main : elle presse le trait. */
const BOW_LEVEL_3 = 'Dégâts +15 %, traits plus rapides.', BOW_ALLONGE = 'Traits 8 % plus rapides et plus tendus, portée de l’arsenal +7 %.';

/** À l'ordre, ces deux-là n'agissent plus d'elles-mêmes : leur première carte ne doit pas dire le contraire. */
const TOLD: Partial<Record<WeaponId, string>> = { javelots: 'Un javelot part vers le Sourd le plus proche.', cor_de_brume: 'Le cor repousse et terrifie ceux qui vous serrent.' };

const isWeapon = (id: CardKey): id is WeaponId => (WEAPON_IDS as readonly string[]).includes(id);
const isGift = (id: CardKey): id is GiftId => (GIFT_IDS as readonly string[]).includes(id);
export const weaponLevel = (run: RunState, id: WeaponId): number => run.weapons.find((w) => w.id === id)?.level ?? 0;
export const giftLevel = (run: RunState, id: GiftId): number => run.gifts.find((g) => g.id === id)?.level ?? 0;
const hasUnique = (run: RunState, id: UniqueId): boolean => run.weapons.some((w) => w.unique === id);

/** Recettes complètes et pas encore forgées. */
export function readyUniques(run: RunState): Recipe[] {
  return RECIPES.filter((r) => !hasUnique(run, r.id) && weaponLevel(run, r.weapon) >= MAX_LEVEL && giftLevel(run, r.gift) > 0);
}

export function makeCard(run: RunState, id: WeaponId | GiftId, hero: HeroId): Card {
  if (isWeapon(id)) {
    const level = weaponLevel(run, id) + 1, bow = hero === 'sifa' && id === 'arme_heros' && level === 3;
    return {
      kind: 'weapon', id, level, name: id === 'arme_heros' ? HERO_WEAPON_NAME[hero] : WEAPON_NAME[id],
      text: bow ? BOW_LEVEL_3 : (level === 1 && run.ordre?.id === id ? TOLD[id] : undefined) ?? WEAPON_TEXT[id][Math.min(level, MAX_LEVEL) - 1] ?? '', lastSlot: level === 1 && run.weapons.length === MAX_WEAPONS - 1, ...(run.ordre?.id === id && { signal: run.ordre.by }),
    };
  }
  const level = giftLevel(run, id) + 1;
  return { kind: 'gift', id, level, name: GIFT_NAME[id], text: hero === 'sifa' && id === 'allonge' ? BOW_ALLONGE : GIFT_TEXT[id], lastSlot: level === 1 && run.gifts.length === MAX_GIFTS - 1 };
}
const uniqueCard = (r: Recipe): Card => ({ kind: 'unique', id: r.id, name: r.name, text: r.text, level: 1, lastSlot: false });

interface Entry { id: WeaponId | GiftId; weight: number; owned: boolean; weapon: boolean }

/** Tout ce qui peut encore servir : jamais un objet au maximum, jamais un nouvel objet sans emplacement. */
export function pool(run: RunState, banned: ReadonlySet<CardKey>): Entry[] {
  const out: Entry[] = [];
  const add = (id: WeaponId | GiftId, level: number, free: boolean, weapon: boolean) => {
    if (banned.has(id) || level >= MAX_LEVEL || (level === 0 && !free)) return;
    let weight = level > 0 ? 10 : weapon ? (run.weapons.length < 2 ? 14 : 8) : 7;
    // Coup de pouce à l'autre moitié d'une recette déjà entamée.
    const r = RECIPES.find((k) => k.weapon === id || k.gift === id);
    if (r && !hasUnique(run, r.id)) {
      const other = r.weapon === id ? giftLevel(run, r.gift) : weaponLevel(run, r.weapon);
      if (other > 0 && !(r.gift === id && level > 0)) weight *= r.gift === id && other < 3 ? 1.25 : 1.7;
    }
    out.push({ id, weight, owned: level > 0, weapon });
  };
  for (const id of WEAPON_IDS) add(id, weaponLevel(run, id), run.weapons.length < MAX_WEAPONS, true);
  for (const id of GIFT_IDS) add(id, giftLevel(run, id), run.gifts.length < MAX_GIFTS, false);
  return out;
}

function take(entries: Entry[], rng: () => number, filter?: (e: Entry) => boolean): Entry | null {
  const c = filter ? entries.filter(filter) : entries;
  let total = 0;
  for (const e of c) total += e.weight;
  if (total <= 0) return null;
  let r = rng() * total;
  let chosen = c[c.length - 1] ?? null;
  for (const e of c) { r -= e.weight; if (r < 0) { chosen = e; break; } }
  if (chosen) entries.splice(entries.indexOf(chosen), 1);
  return chosen;
}

export interface DrawOptions { banned?: ReadonlySet<CardKey>; avoid?: ReadonlySet<CardKey>; count?: number }

/** Trois cartes distinctes au plus ; moins si la réserve s'épuise, aucune si tout est au maximum. */
export function drawCards(run: RunState, hero: HeroId, rng: () => number, o: DrawOptions = {}): Card[] {
  const count = o.count ?? 3;
  const banned = o.banned ?? new Set<CardKey>();
  const cards: Card[] = readyUniques(run).slice(0, count).map(uniqueCard);
  const all = pool(run, banned);
  let rest = all;
  if (o.avoid?.size) {
    // La relance évite les cartes précédentes tant que la réserve le permet.
    const fresh = all.filter((e) => !o.avoid?.has(e.id));
    if (fresh.length >= count - cards.length) rest = fresh;
  }
  const push = (e: Entry | null) => { if (e) cards.push(makeCard(run, e.id, hero)); };
  // Tôt dans la nuit, toujours une nouvelle arme : l'arsenal doit démarrer. Celle que l'on commande passe devant.
  if (run.weapons.length < 2 && cards.length < count) push(take(rest, rng, (e) => e.id === run.ordre?.id && !e.owned) ?? take(rest, rng, (e) => e.weapon && !e.owned));
  // Ensuite, toujours au moins un renforcement de ce que l'on possède.
  else if (run.weapons.length + run.gifts.length >= 3 && cards.length < count) push(take(rest, rng, (e) => e.owned));
  while (cards.length < count) {
    const e = take(rest, rng);
    if (!e) break;
    push(e);
  }
  // Mélange : la carte garantie ne doit pas toujours être à gauche. Une unique reste en tête.
  const start = cards.filter((c) => c.kind === 'unique').length;
  for (let i = cards.length - 1; i > start; i--) {
    const j = start + Math.floor(rng() * (i - start + 1));
    const a = cards[i]; const b = cards[j];
    if (a && b) { cards[i] = b; cards[j] = a; }
  }
  return cards;
}

/** Applique une carte. Renvoie false (et ne change rien) si elle n'est plus valable. */
export function applyCard(run: RunState, c: Card): boolean {
  if (c.kind === 'unique') {
    const r = readyUniques(run).find((k) => k.id === c.id);
    const w = r && run.weapons.find((k) => k.id === r.weapon);
    if (!r || !w) return false;
    w.unique = r.id;
    return true;
  }
  if (isWeapon(c.id)) {
    const id = c.id; const w = run.weapons.find((k) => k.id === id);
    if (w) { if (w.level >= MAX_LEVEL) return false; w.level++; return true; }
    if (run.weapons.length >= MAX_WEAPONS) return false;
    run.weapons.push({ id, level: 1, cooldown01: 0 });
    return true;
  }
  if (isGift(c.id)) {
    const id = c.id; const g = run.gifts.find((k) => k.id === id);
    if (g) { if (g.level >= MAX_LEVEL) return false; g.level++; return true; }
    if (run.gifts.length >= MAX_GIFTS) return false;
    run.gifts.push({ id, level: 1 });
    return true;
  }
  return false;
}
