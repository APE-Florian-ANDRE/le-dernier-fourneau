/** L'appui : l'esquive qui vient aux pieds. Le jeu compte dans quel sens on esquive ; le sens le plus fréquent offre un appui, que l'on prend ou non. Texte et données ; `player/hero.ts` le joue. */
import type { HeroId, HeroStats, Profile, StepWay } from '../core/types';
import { habit } from './habitude';

export interface Appui { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string; apply(s: HeroStats): void }
export const APPUIS: Readonly<Record<StepWay, Appui>> = {
  avant: { name: 'Le pas qui entre', from: 'Vous esquivez le plus souvent en avançant.', text: 'En avant, l’esquive passe entre les Sourds et bouscule le premier qu’elle croise.', cost: 'Chaque esquive coûte un quart de souffle en plus.', apply: () => undefined },
  cote: { name: 'Deux temps', from: 'Vous esquivez le plus souvent de côté.', text: 'De côté, une seconde esquive enchaînée aussitôt ne coûte rien.', cost: 'Endurance réduite de 8.', apply: (s) => { s.maxStamina -= 8; } },
  arriere: { name: 'Le pas qui rompt', from: 'Vous esquivez le plus souvent en reculant.', text: 'En arrière, l’esquive porte moitié plus loin.', cost: 'La garde encaisse 10 % de moins.', apply: (s) => { s.guardEfficiency *= 0.9; } },
};
export const WAYS = Object.keys(APPUIS) as StepWay[];
/** Voir `HabitRule`. */
export const TREAD = { keep: 90, from: 30, share: 0.45 } as const;
export const APPUI = {
  title: 'Appui', offer: 'Un appui s’offre à vous', take: 'Prendre cet appui', swap: 'Le prendre à la place', leave: 'Revenir à l’esquive ordinaire',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
export type Steps = Record<StepWay, number>;
type Book = Pick<Profile, 'appuis'>;
const feet = habit(WAYS, TREAD);
export const wornAppui = (p: Book, h: HeroId): StepWay | null => feet.worn(p.appuis, h);
export const offeredAppui = (p: Book, h: HeroId): StepWay | null => feet.offered(p.appuis, h);
export const tread = (p: Book, h: HeroId, night: Readonly<Steps>): StepWay | null => feet.add(p.appuis, h, night);
export const setAppui = (p: Book, h: HeroId, w: StepWay | null): boolean => feet.set(p.appuis, h, w);
export const cleanAppuis = (v: unknown, heroes: readonly HeroId[]): Profile['appuis'] => feet.clean(v, heroes);
