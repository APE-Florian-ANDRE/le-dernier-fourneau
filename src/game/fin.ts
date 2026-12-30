/** Le coup de grâce : la situation où il achève les Sourds. Au milieu des autres, à l'écart, blessé, ou l'un après l'autre. La plus fréquente s'offre, et on la prend ou non. Texte et données ; `player/hero.ts` la joue. */
import type { EndWay, HeroId, Profile } from '../core/types';
import { habit } from './habitude';

export interface EndCard { name: string; /** D'où elle vient, en une phrase. */ from: string; text: string; cost: string }
export const ENDS: Readonly<Record<EndWay, EndCard>> = {
  foule: { name: 'L’exemple', from: 'Vous achevez souvent au milieu des autres.', text: 'Quand vous achevez un Sourd, ceux qui l’entourent chancellent.', cost: 'Achever ne vous rend plus de vie.' },
  ecart: { name: 'Le dernier mot', from: 'Vous achevez souvent ceux qui sont seuls.', text: 'Achever un Sourd isolé rapproche le retour de votre compétence.', cost: 'Au milieu des autres, achever ne vous rend plus de souffle.' },
  peine: { name: 'Le sursis', from: 'Vous achevez souvent en étant mal en point.', text: 'Sous la moitié de votre vie, achever vous en rend bien plus.', cost: 'Le reste du temps, cela n’en rend plus.' },
  suite: { name: 'D’une traite', from: 'Vous achevez souvent plusieurs Sourds de suite.', text: 'Achever un second Sourd aussitôt après le premier donne à votre prochain coup la force d’une riposte.', cost: 'Le premier ne vous rend plus de souffle.' },
};
export const END_WAYS = Object.keys(ENDS) as EndWay[];
/** Voir `HabitRule`. */
export const END_RULE = { keep: 60, from: 16, share: 0.4 } as const;
/** Achever un Sourd isolé vient tout seul : les autres situations se cherchent, ou se subissent. */
const WEIGHT: Readonly<Record<EndWay, number>> = { foule: 3, ecart: 1, peine: 3, suite: 2 };
export const END_TEXT = {
  title: 'Coup de grâce', offer: 'Vous avez votre façon d’en finir', take: 'Prendre ce coup de grâce', swap: 'Le prendre à la place',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'fins'>;
const kept = habit(END_WAYS, END_RULE);
export const wornEnd = (p: Book, h: HeroId): EndWay | null => kept.worn(p.fins, h);
export const offeredEnd = (p: Book, h: HeroId): EndWay | null => kept.offered(p.fins, h);
export const finish = (p: Book, h: HeroId, night: Readonly<Record<EndWay, number>>): EndWay | null => { const n = { ...night }; for (const w of END_WAYS) n[w] *= WEIGHT[w]; return kept.add(p.fins, h, n); };
export const setEnd = (p: Book, h: HeroId, w: EndWay | null): boolean => kept.set(p.fins, h, w);
export const cleanEnds = (v: unknown, heroes: readonly HeroId[]): Profile['fins'] => kept.clean(v, heroes);
