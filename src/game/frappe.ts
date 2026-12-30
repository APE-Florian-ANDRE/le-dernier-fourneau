/** La frappe : la façon dont il porte ses coups. De côté, de haut ou de bas, d'estoc ; à l'arc, corde pleine ou lâchée tôt. La plus fréquente s'offre, et on la prend ou non. Texte et données ; `player/strike.ts` et `player/hero.ts` la jouent. */
import type { HeroId, Profile, StrikeWay } from '../core/types';
import { habit } from './habitude';

export interface StrikeCard { name: string; /** D'où elle vient, en une phrase. */ from: string; text: string; cost: string }
export const STRIKES: Readonly<Record<StrikeWay, StrikeCard>> = {
  cote: { name: 'Le large', from: 'Vous frappez surtout de côté.', text: 'Un coup de côté qui en touche deux ou plus vous rend son souffle.', cost: 'S’il n’en touche qu’un, il en prend un tiers de plus.' },
  haut: { name: 'Le premier coup', from: 'Vous frappez souvent de haut en bas, ou de bas en haut.', text: 'Un coup vertical frappe bien plus fort un Sourd que rien n’a encore touché.', cost: 'Déjà blessé, il en souffre moins.' },
  estoc: { name: 'Le bout de l’arme', from: 'Vous frappez souvent d’estoc.', text: 'Un estoc porté de loin, au bout de l’arme, frappe bien plus fort.', cost: 'De près, il fait moins mal.' },
  plein: { name: 'La corde pleine', from: 'Vous attendez presque toujours le plein arc.', text: 'Un trait plein arc qui tue vous rend du souffle.', cost: 'Un trait lâché plus tôt en prend moitié plus.' },
  vif: { name: 'La corde vive', from: 'Vous lâchez souvent la corde avant le plein arc.', text: 'Un trait lâché tôt frappe plus fort un Sourd tout proche.', cost: 'De loin, il fait moins mal.' },
};
export const STRIKE_WAYS = Object.keys(STRIKES) as StrikeWay[];
/** Voir `HabitRule`. */
export const STRIKE_RULE = { keep: 600, from: 200, share: 0.45 } as const;
/** Sans geste de la souris, le coup part de côté, ou d'estoc à la lance : ce qui vient tout seul compte moins. */
const WEIGHT: Readonly<Record<StrikeWay, number>> = { cote: 1, haut: 2, estoc: 3, plein: 1, vif: 1 };
const LANCE: Readonly<Record<StrikeWay, number>> = { ...WEIGHT, cote: 2, estoc: 1 };
export const STRIKE_TEXT = {
  title: 'Frappe', offer: 'Vos coups prennent un sens', take: 'Prendre cette frappe', swap: 'La prendre à la place', leave: 'Revenir à la frappe ordinaire',
  now: 'Elle remplacerait celle que vous avez.', where: 'On la prend, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'frappes'>;
const kept = habit(STRIKE_WAYS, STRIKE_RULE);
export const wornStrike = (p: Book, h: HeroId): StrikeWay | null => kept.worn(p.frappes, h);
export const offeredStrike = (p: Book, h: HeroId): StrikeWay | null => kept.offered(p.frappes, h);
export function strike(p: Book, h: HeroId, night: Readonly<Record<StrikeWay, number>>): StrikeWay | null {
  const by = h === 'ilse' ? LANCE : WEIGHT, n = { ...night }; for (const w of STRIKE_WAYS) n[w] *= by[w]; return kept.add(p.frappes, h, n);
}
export const setStrike = (p: Book, h: HeroId, w: StrikeWay | null): boolean => kept.set(p.frappes, h, w);
export const cleanStrikes = (v: unknown, heroes: readonly HeroId[]): Profile['frappes'] => kept.clean(v, heroes);
