/** Le second souffle : ce que fait un héros une fois à bout. La façon la plus fréquente s'offre, et on la prend ou non. Texte et données ; `player/souffle.ts` la joue. */
import type { BreathWay, HeroId, Profile } from '../core/types';
import { habit } from './habitude';

export interface BreathCard { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string }
export const BREATHS: Readonly<Record<BreathWay, BreathCard>> = {
  pose: { name: 'Reprendre haleine', from: 'À bout de souffle, vous vous arrêtez net.', text: 'À bout et sans bouger, le souffle vous revient presque deux fois plus vite.', cost: 'À bout et en marche, il revient plus lentement.' },
  champ: { name: 'Prendre du champ', from: 'À bout de souffle, vous vous éloignez d’eux.', text: 'À bout, vous marchez sans ralentir, et le souffle revient plus vite si aucun Sourd n’est tout près.', cost: 'Si l’un d’eux vous serre, il revient plus lentement.' },
  force: { name: 'Passer outre', from: 'À bout de souffle, vous frappez quand même.', text: 'À bout, un coup part tout de même.', cost: 'Il vous prend un peu de vie, et le souffle revient plus lentement tant que vous êtes à bout.' },
};
export const BREATH_WAYS = Object.keys(BREATHS) as BreathWay[];
/** Voir `HabitRule`. */
export const BREATH_RULE = { keep: 32, from: 8, share: 0.45 } as const;
export const BREATH_TEXT = {
  title: 'Second souffle', offer: 'Vous avez votre façon d’être à bout', take: 'Prendre ce souffle', swap: 'Prendre celui-ci à la place',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'souffles'>;
const kept = habit(BREATH_WAYS, BREATH_RULE);
export const wornBreath = (p: Book, h: HeroId): BreathWay | null => kept.worn(p.souffles, h);
export const offeredBreath = (p: Book, h: HeroId): BreathWay | null => kept.offered(p.souffles, h);
export const winded = (p: Book, h: HeroId, night: Readonly<Record<BreathWay, number>>): BreathWay | null => kept.add(p.souffles, h, night);
export const setBreath = (p: Book, h: HeroId, w: BreathWay | null): boolean => kept.set(p.souffles, h, w);
export const cleanBreaths = (v: unknown, heroes: readonly HeroId[]): Profile['souffles'] => kept.clean(v, heroes);
