/** Ce que l'on ramasse en marchant, et ce que Maud en fait. Fonctions pures : le même tour rend toujours le même chemin. */
import { stream } from '../core/math';
import type { ChestLoot, Matter, Matters, Profile, RecipeView } from '../core/types';
import { bonusText, CHEST_GEAR, type Gear } from './economy';

export const MATTERS: readonly Matter[] = ['fer', 'cuir', 'resine'];
export const MATTER_NAME: Readonly<Record<Matter, string>> = { fer: 'Ferraille', cuir: 'Cuir', resine: 'Résine' };
export const MATTER_MAX = 99;
export const noMatter = (): Matters => ({ fer: 0, cuir: 0, resine: 0 });

type At = readonly [x: number, z: number];
/** Places possibles, en local du chemin : la ferraille à deux pas des rails et des portes, le cuir dans la clairière, la résine au pied des sapins. */
export const LODES: Readonly<Record<Matter, readonly At[]>> = {
  fer: [[0, 26.5], [6, -18.5], [24, -18.5], [-12, -18.5], [16.5, -21.5], [-34.5, -21.5], [37.5, -21.5]],
  cuir: [[-9, 19], [-21, 28], [24, 19], [-31.5, 26.5], [36, 19], [30, 19]],
  resine: [[-4.5, 4], [12, 7], [18, 8.5], [-21, 10], [24, -0.5], [-24, -9.5], [-30, 11.5]],
};
/** Les coins où un garde a pu tomber : tous à l'écart du sentier. */
export const PACKS: readonly At[] = [[-39, 19], [42, -18.5], [39, 23.5], [-42, -20]];
/** `n` : une seule quand elle est sur le passage, deux à l'écart. */
export interface Lode { readonly id: `${Matter}:${0 | 1}`; readonly what: Matter; readonly at: At; readonly n: number }
/** Quatre trouvailles par tour : une de chaque, et une de plus. Le premier départ montre la ferraille près de la charrette. */
export function lodesOf(turn: number): Lode[] {
  const rng = stream(turn, 71), pick = (n: number): number => Math.min(n - 1, Math.floor(rng() * n)), extra = MATTERS[pick(3)]!;
  return MATTERS.flatMap((what) => {
    const all = LODES[what], first = turn === 0 ? 0 : pick(all.length), at = [first, ...(what === extra ? [(first + 1 + pick(all.length - 1)) % all.length] : [])];
    return at.map((i, k): Lode => ({ id: `${what}:${k as 0 | 1}`, what, at: all[i]!, n: i === 0 ? 1 : 2 }));
  });
}
/** Ce que laisse un Sourd de la route. */
export const spoilOf = (kind: string): { what: Matter; n: number } => (kind === 'piocheur' ? { what: 'fer', n: 2 } : { what: 'cuir', n: 1 });

/** Ni pièce précieuse, ni pièce de quête : celles-là restent au coffre et aux gens du village. */
export const COMMON_GEAR: readonly Gear[] = CHEST_GEAR.filter((g) => g.rarity !== 'précieux');
export interface Pack { readonly at: At; /** Une ou deux pièces que l'on n'a pas : on n'en emporte qu'une. */ readonly pieces: readonly Gear[] }
export function packOf(turn: number, owned: readonly string[]): Pack {
  const rng = stream(turn, 72), at = PACKS[turn % PACKS.length]!, left = COMMON_GEAR.filter((g) => !owned.includes(g.id)), pieces: Gear[] = [];
  while (left.length && pieces.length < 2) {
    const g = left.splice(Math.min(left.length - 1, Math.floor(rng() * left.length)), 1)[0]!;
    // Deux emplacements différents : un vrai choix, pas deux fois la même place.
    if (!pieces.length || pieces[0]!.slot !== g.slot) pieces.push(g);
  }
  return { at, pieces };
}
/** Le sac défait : de tout, un peu plus qu'une trouvaille. */
export const SCRAP: Matters = { fer: 2, cuir: 2, resine: 1 };

/* ---------- établi ---------- */
const MAIN: Readonly<Record<Gear['slot'], readonly [Matter, Matter]>> = { arme: ['fer', 'resine'], torse: ['cuir', 'fer'], mains: ['fer', 'cuir'], ceinture: ['cuir', 'resine'], pieds: ['cuir', 'resine'], talisman: ['resine', 'fer'] };
const PRICE: Readonly<Partial<Record<ChestLoot['rarity'], { main: number; side: number; gold: number }>>> = { commun: { main: 5, side: 3, gold: 15 }, rare: { main: 8, side: 5, gold: 35 } };
export function recipeOf(g: Gear): { need: Matters; gold: number } {
  const [a, b] = MAIN[g.slot], p = PRICE[g.rarity]!, need = noMatter(); need[a] = p.main; need[b] = p.side; return { need, gold: p.gold };
}
/** Six mesures de matière fondues ensemble rendent un éclat : rien de ce que l'on ramasse ne devient inutile. */
export const MELT: Matters = { fer: 2, cuir: 2, resine: 2 };
export const canPay = (have: Matters, need: Matters): boolean => MATTERS.every((m) => have[m] >= need[m]);
export const recipeViews = (p: Pick<Profile, 'gear' | 'gold' | 'matter'>): RecipeView[] => COMMON_GEAR.filter((g) => !p.gear.includes(g.id)).map((g) => {
  const { need, gold } = recipeOf(g);
  return { id: g.id, name: g.name, slot: g.slot, rarity: g.rarity, text: bonusText(g.bonus), need, gold, ready: p.gold >= gold && canPay(p.matter, need) };
});
