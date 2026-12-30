/** Le regard : qui un héros choisit de frapper quand ils sont plusieurs. La façon la plus fréquente s'offre, et on la prend ou non. Texte et données ; `player/regard.ts` la joue. */
import type { GazeWay, HeroId, Profile } from '../core/types';
import { habit } from './habitude';

export interface GazeCard { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string }
export const GAZES: Readonly<Record<GazeWay, GazeCard>> = {
  seul: { name: 'Un seul à la fois', from: 'Vous finissez celui que vous avez commencé.', text: 'Dès le deuxième coup de suite sur le même Sourd, vos coups pèsent un quart de plus.', cost: 'Quitter un Sourd encore debout pour un autre affaiblit d’un quart le coup que vous portez.' },
  tour: { name: 'Personne de tranquille', from: 'Vous allez de l’un à l’autre.', text: 'Quand vous quittez un Sourd encore debout pour en frapper un autre, celui que vous laissez chancelle.', cost: 'Frapper deux fois de suite le même pèse un peu moins.' },
  blesse: { name: 'L’œil au blessé', from: 'Vous cherchez celui qui est déjà touché.', text: 'Frapper un Sourd qui a perdu la moitié de sa vie fait hésiter ceux qui l’entourent.', cost: 'Le premier coup sur un Sourd intact pèse un peu moins.' },
};
export const GAZE_WAYS = Object.keys(GAZES) as GazeWay[];
/** Voir `HabitRule`. */
export const GAZE_RULE = { keep: 48, from: 12, share: 0.45 } as const;
export const GAZE_TEXT = {
  title: 'Regard', offer: 'Vous avez votre façon de choisir qui frapper', take: 'Prendre ce regard', swap: 'Prendre celui-ci à la place',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'regards'>;
const kept = habit(GAZE_WAYS, GAZE_RULE);
export const wornGaze = (p: Book, h: HeroId): GazeWay | null => kept.worn(p.regards, h);
export const offeredGaze = (p: Book, h: HeroId): GazeWay | null => kept.offered(p.regards, h);
/** Aller chercher un blessé derrière un autre arrive moins souvent : cela compte double. */
export const gazed = (p: Book, h: HeroId, night: Readonly<Record<GazeWay, number>>): GazeWay | null => kept.add(p.regards, h, { ...night, blesse: night.blesse * 2 });
export const setGaze = (p: Book, h: HeroId, w: GazeWay | null): boolean => kept.set(p.regards, h, w);
export const cleanGazes = (v: unknown, heroes: readonly HeroId[]): Profile['regards'] => kept.clean(v, heroes);
