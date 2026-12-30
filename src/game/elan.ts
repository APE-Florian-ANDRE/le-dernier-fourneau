/** L'élan : la façon dont il finit le change. Le jeu retient ce qui l'arrête : un coup reçu, l'attente, ou le sommet que l'on atteint. La plus marquée s'offre, et on la prend ou non. Texte et données ; `player/combo.ts` et `player/hero.ts` le jouent. */
import type { FlowWay, HeroId, Profile } from '../core/types';
import { habit } from './habitude';

export interface FlowCard { name: string; /** D'où il vient, en une phrase. */ from: string; text: string; cost: string }
export const FLOWS: Readonly<Record<FlowWay, FlowCard>> = {
  sang: { name: 'L’élan têtu', from: 'Votre élan finit souvent sous un coup.', text: 'Un coup reçu ne vous l’ôte plus.', cost: 'Sans frapper, il s’éteint bien plus vite.' },
  attente: { name: 'L’élan patient', from: 'Votre élan finit souvent faute de frapper à temps.', text: 'Il vous attend deux fois plus longtemps.', cost: 'Un coup reçu l’ôte tout entier.' },
  sommet: { name: 'L’élan versé', from: 'Il vous arrive de mener votre élan jusqu’au bout.', text: 'Au dernier palier, une mise à mort le verse : autour, tous chancellent, et votre souffle revient.', cost: 'Il repart alors de rien.' },
};
export const FLOW_WAYS = Object.keys(FLOWS) as FlowWay[];
/** Voir `HabitRule`. */
export const FLOW_RULE = { keep: 90, from: 30, share: 0.45 } as const;
/** Poids de chaque fin : l'attente vient toute seule, le sommet est rare. Mesuré sur 60 nuits du robot, sans quoi tous auraient le même élan. */
export const FLOW_WEIGHT: Readonly<Record<FlowWay, number>> = { sang: 2, attente: 1, sommet: 6 };
export const FLOW_TEXT = {
  title: 'Élan', offer: 'Votre élan prend un tour', take: 'Prendre cet élan', swap: 'Le prendre à la place', leave: 'Revenir à l’élan ordinaire',
  now: 'Il remplacerait celui que vous avez.', where: 'On le prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'elans'>;
const kept = habit(FLOW_WAYS, FLOW_RULE);
export const wornFlow = (p: Book, h: HeroId): FlowWay | null => kept.worn(p.elans, h);
export const offeredFlow = (p: Book, h: HeroId): FlowWay | null => kept.offered(p.elans, h);
export const flow = (p: Book, h: HeroId, night: Readonly<Record<FlowWay, number>>): FlowWay | null => kept.add(p.elans, h, { sang: night.sang * FLOW_WEIGHT.sang, attente: night.attente * FLOW_WEIGHT.attente, sommet: night.sommet * FLOW_WEIGHT.sommet });
export const setFlow = (p: Book, h: HeroId, w: FlowWay | null): boolean => kept.set(p.elans, h, w);
export const cleanFlows = (v: unknown, heroes: readonly HeroId[]): Profile['elans'] => kept.clean(v, heroes);
