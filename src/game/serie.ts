/** L'enchaînement : deux coups qu'il porte souvent l'un après l'autre, le premier ayant touché. La paire la plus fréquente s'offre, et on la prend ou non. Texte et données ; `player/serie.ts` la joue. */
import type { HeroId, Profile, SerieWay } from '../core/types';
import { habit } from './habitude';

export interface SerieCard { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string }
export const SERIES: Readonly<Record<SerieWay, SerieCard>> = {
  va: { name: 'Le va-et-vient', from: 'Vous frappez souvent d’un côté, puis de l’autre.', text: 'Un coup de côté porté juste après un autre qui a touché repousse bien plus loin.', cost: 'Ce second coup prend un peu plus de souffle.' },
  croix: { name: 'La croix', from: 'Vous frappez souvent de côté, puis de haut en bas ou de bas en haut.', text: 'Un coup vertical porté juste après un coup de côté qui a touché fait chanceler. Il faut quelques instants avant le suivant.', cost: 'Sans coup de côté avant lui, un coup vertical prend moitié plus de souffle.' },
  pointe: { name: 'Le point final', from: 'Vous finissez souvent un coup tranchant par un estoc.', text: 'Un estoc porté juste après un coup tranchant qui a touché frappe comme une riposte. Il faut quelques instants avant le suivant.', cost: 'Sans coup tranchant avant lui, un estoc prend moitié plus de souffle.' },
  retrait: { name: 'L’ouverture', from: 'Vous commencez souvent par un estoc, puis vous tranchez.', text: 'Un coup tranchant porté juste après un estoc qui a touché ne prend pas de souffle.', cost: 'Un second estoc de suite prend moitié plus de souffle.' },
  relais: { name: 'Le trait de relais', from: 'Vous lâchez souvent un trait rapide derrière un plein arc.', text: 'Un trait lâché tôt, juste après un plein arc qui a touché, fait chanceler. Il faut quelques instants avant le suivant.', cost: 'Deux pleins arcs de suite prennent bien plus de souffle.' },
  dague: { name: 'La flèche et la dague', from: 'Vous finissez souvent à la dague ceux que vos traits ont touchés.', text: 'Un coup de dague porté juste après un trait qui a touché frappe comme une riposte. Il faut quelques instants avant le suivant.', cost: 'Sans trait avant lui, un coup de dague prend deux fois plus de souffle.' },
};
export const SERIE_WAYS = Object.keys(SERIES) as SerieWay[];
/** Voir `HabitRule`. */
export const SERIE_RULE = { keep: 360, from: 120, share: 0.45 } as const;
/** Ce qui vient tout seul en gardant le clic compte moins : d'un côté puis de l'autre, ou l'estoc à la lance. */
const WEIGHT: Readonly<Record<SerieWay, number>> = { va: 1, croix: 3, pointe: 4, retrait: 4, relais: 2, dague: 4 };
export const SERIE_TEXT = {
  title: 'Enchaînement', offer: 'Deux coups se répondent', take: 'Prendre cet enchaînement', swap: 'Prendre celui-ci à la place',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'series'>;
const kept = habit(SERIE_WAYS, SERIE_RULE);
export const wornSerie = (p: Book, h: HeroId): SerieWay | null => kept.worn(p.series, h);
export const offeredSerie = (p: Book, h: HeroId): SerieWay | null => kept.offered(p.series, h);
export const chain = (p: Book, h: HeroId, night: Readonly<Record<SerieWay, number>>): SerieWay | null => { const n = { ...night }; for (const w of SERIE_WAYS) n[w] *= WEIGHT[w]; return kept.add(p.series, h, n); };
export const setSerie = (p: Book, h: HeroId, w: SerieWay | null): boolean => kept.set(p.series, h, w);
export const cleanSeries = (v: unknown, heroes: readonly HeroId[]): Profile['series'] => kept.clean(v, heroes);
