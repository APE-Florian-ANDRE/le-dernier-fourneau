/** L'attente : où un héros se tient quand la vague arrive, ou s'il l'appelle. La façon la plus fréquente s'offre, et on la prend ou non. Texte et données ; `player/attente.ts` la joue. */
import type { HeroId, Profile, WaitWay } from '../core/types';
import { habit } from './habitude';

export interface WaitCard { name: string; /** D'où elle vient, en une phrase. */ from: string; text: string; cost: string }
export const WAITS: Readonly<Record<WaitWay, WaitCard>> = {
  feu: { name: 'La lame au feu', from: 'La vague vous trouve près du feu.', text: 'Si une vague commence quand vous êtes près du feu de veille, vos coups mettent le feu à ce qu’ils touchent pendant quelques secondes.', cost: 'Pendant ce temps, votre souffle revient moins vite.' },
  porte: { name: 'Sur le seuil', from: 'La vague vous trouve devant sa porte.', text: 'Si une vague commence quand vous êtes devant une porte d’où elle sort, votre premier coup sur chaque Sourd le fait chanceler, pendant quelques secondes.', cost: 'Pendant ce temps, les coups que vous recevez font plus mal.' },
  appel: { name: 'Sans attendre', from: 'Vous appelez la vague avant l’heure.', text: 'Quand vous appelez une vague au répit, tout votre souffle revient, et votre compétence est prête.', cost: 'Appeler une vague ne vous rapporte plus d’or.' },
};
export const WAIT_WAYS = Object.keys(WAITS) as WaitWay[];
/** Voir `HabitRule`. Une par vague, au plus. */
export const WAIT_RULE = { keep: 30, from: 9, share: 0.5 } as const;
export const WAIT_TEXT = {
  title: 'Attente', offer: 'Vous avez votre façon d’attendre', take: 'Prendre cette attente', swap: 'Prendre celle-ci à la place',
  now: 'Elle remplacerait celle que vous avez.', where: 'On la prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'attentes'>;
const kept = habit(WAIT_WAYS, WAIT_RULE);
export const wornWait = (p: Book, h: HeroId): WaitWay | null => kept.worn(p.attentes, h);
export const offeredWait = (p: Book, h: HeroId): WaitWay | null => kept.offered(p.attentes, h);
export const waited = (p: Book, h: HeroId, night: Readonly<Record<WaitWay, number>>): WaitWay | null => kept.add(p.attentes, h, night);
export const setWait = (p: Book, h: HeroId, w: WaitWay | null): boolean => kept.set(p.attentes, h, w);
export const cleanWaits = (v: unknown, heroes: readonly HeroId[]): Profile['attentes'] => kept.clean(v, heroes);
