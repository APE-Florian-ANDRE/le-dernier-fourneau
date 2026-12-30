/** Le don de naissance : le don qu'un héros prend le plus, nuit après nuit, finit par lui appartenir. Il part avec, et le don contraire ne s'offre plus. Texte et données ; `progress.ts` le met dans sa main. */
import type { GiftId, HeroId, Profile, RunState } from '../core/types';
import { habit } from './habitude';

export interface BornCard { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string }
/** Chacun ferme son contraire, et l'arme que ce contraire aide à reforger. */
export const AGAINST: Readonly<Record<GiftId, GiftId>> = { souffle: 'poing', poing: 'souffle', cuir_bouilli: 'pas_leger', pas_leger: 'cuir_bouilli', coeur: 'allonge', allonge: 'coeur' };
export const BORN: Readonly<Record<GiftId, BornCard>> = {
  souffle: { name: 'Souffle long', from: 'Vous prenez souvent le Souffle de forge.', text: 'Vous partez chaque nuit avec le Souffle de forge.', cost: 'Le Poing ferré ne s’offre plus : pas de Lame de la Mère-Fonte.' },
  poing: { name: 'Poigne de fonte', from: 'Vous prenez souvent le Poing ferré.', text: 'Vous partez chaque nuit avec le Poing ferré.', cost: 'Le Souffle de forge ne s’offre plus : pas de Cor des profondeurs.' },
  cuir_bouilli: { name: 'Peau tannée', from: 'Vous prenez souvent le Cuir bouilli.', text: 'Vous partez chaque nuit avec le Cuir bouilli.', cost: 'Le Pas léger ne s’offre plus : pas de Pluie de pointes.' },
  pas_leger: { name: 'Pied sûr', from: 'Vous prenez souvent le Pas léger.', text: 'Vous partez chaque nuit avec le Pas léger.', cost: 'Le Cuir bouilli ne s’offre plus : pas de Ronde de fer.' },
  coeur: { name: 'Sang chaud', from: 'Vous prenez souvent le Cœur de braise.', text: 'Vous partez chaque nuit avec le Cœur de braise.', cost: 'L’Allonge ne s’offre plus : pas de Tir de barrage.' },
  allonge: { name: 'Bras long', from: 'Vous prenez souvent l’Allonge.', text: 'Vous partez chaque nuit avec l’Allonge.', cost: 'Le Cœur de braise ne s’offre plus : pas de Coulée vive.' },
};
export const BORN_WAYS = Object.keys(BORN) as GiftId[];
/** Voir `HabitRule`. On compte chaque carte prise, pas les nuits : trois nuits environ. */
export const BORN_RULE = { keep: 60, from: 18, share: 0.3 } as const;
export const BORN_TEXT = {
  title: 'Don de naissance', offer: 'Un don vous ressemble', take: 'Garder ce don', swap: 'Prendre celui-ci à la place',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'innes'>;
const kept = habit(BORN_WAYS, BORN_RULE);
export const wornBorn = (p: Book, h: HeroId): GiftId | null => kept.worn(p.innes, h);
export const offeredBorn = (p: Book, h: HeroId): GiftId | null => kept.offered(p.innes, h);
/** Les cartes de dons d'une nuit. Celle que l'on avait en partant ne compte pas : on ne l'a pas choisie. */
export function grown(p: Book, h: HeroId, gifts: RunState['gifts'], had: GiftId | null): GiftId | null {
  const n = Object.fromEntries(BORN_WAYS.map((g) => [g, Math.max(0, (gifts.find((x) => x.id === g)?.level ?? 0) - (g === had ? 1 : 0))])) as Record<GiftId, number>;
  return kept.add(p.innes, h, n);
}
export const setBorn = (p: Book, h: HeroId, g: GiftId | null): boolean => kept.set(p.innes, h, g);
export const cleanBorn = (v: unknown, heroes: readonly HeroId[]): Profile['innes'] => kept.clean(v, heroes);
