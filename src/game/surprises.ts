/** Quêtes surprises : une occasion qui se présente au milieu d'une nuit, le temps d'une vague. Rien ne l'annonce, et rien n'oblige à la saisir. */
import { stream } from '../core/math';
import type { HeroId, Matters, PliId } from '../core/types';
import type { Aim } from './cibles';
import type { PlaceId } from './lieux';
import type { Goal } from './quests';

export const SURPRISE = 'imprevu';
export interface Surprise { title: string; goalText: string; goal: Goal; got: Partial<Matters>; /** Ceux qui n'ont pas ce geste. */ not?: readonly HeroId[];
  /** À contre-main : le geste dont il faut se passer jusqu'au bout de la vague. */ sans?: PliId; /** Éclats, en plus de la matière. */ shards?: number; /** Désigne des Sourds : voir `cibles.ts`. */ aim?: Aim; /** Se tient avec ce que ce lieu a de particulier : voir `lieux.ts`. */ place?: PlaceId }
export const SURPRISES: readonly Surprise[] = [
  { title: 'Rendre la note', goalText: 'Parer 3 attaques avant la fin de la vague.', goal: { on: 'parry', n: 3 }, got: { fer: 3 }, not: ['sifa'] },
  { title: 'Droit au masque', goalText: 'Abattre 2 Sourds d’un coup au visage avant la fin de la vague.', goal: { on: 'head', n: 2 }, got: { fer: 3 } },
  { title: 'De l’air', goalText: 'Repousser 4 Sourds d’une bourrade avant la fin de la vague.', goal: { on: 'shove', n: 4 }, got: { cuir: 3 }, not: ['sifa'] },
  { title: 'Ne pas laisser attendre', goalText: 'Porter 2 mises à mort avant la fin de la vague.', goal: { on: 'execute', n: 2 }, got: { resine: 3 } },
  { title: 'Au dernier instant', goalText: 'Réussir 2 esquives parfaites avant la fin de la vague.', goal: { on: 'perfect', n: 2 }, got: { cuir: 3 } },
  { title: 'D’une seule traite', goalText: 'Atteindre le deuxième palier d’élan avant la fin de la vague.', goal: { on: 'combo', tier: 2, n: 1 }, got: { resine: 3 } },
  { title: 'Le sac qui court', goalText: 'Abattre le pillard avant qu’il ne ressorte avec son sac.', goal: { on: 'thief', n: 1 }, got: { fer: 2, cuir: 2, resine: 2 } },
  { title: 'Les jumeaux', goalText: 'Abattre les deux jumeaux à moins de huit secondes l’un de l’autre.', goal: { on: 'hold', n: 1 }, got: { fer: 2, resine: 2 }, shards: 1, aim: 'jumeaux' },
  { title: 'Le témoin', goalText: 'Laisser le témoin tomber le dernier. Il ne vous épargnera pas pour autant.', goal: { on: 'hold', n: 1 }, got: { cuir: 2, resine: 2 }, shards: 1, aim: 'temoin' },
];
/** Deux nuits sur trois environ, jamais à la première vague. Même nuit, même retour : même occasion. */
export function surpriseOf(turn: number, waves: number, hero: HeroId): { wave: number; what: Surprise } | null {
  const rng = stream(turn, 83); if (waves < 2 || rng() > 0.67) return null;
  const list = SURPRISES.filter((s) => !s.not?.includes(hero));
  return { wave: 1 + Math.min(waves - 2, Math.floor(rng() * (waves - 1))), what: list[Math.min(list.length - 1, Math.floor(rng() * list.length))]! };
}
/** À contre-main : à qui a pris un pli, une vague demande parfois de s'en passer. Se priver de son meilleur geste paie mieux que de le refaire. */
const against = (sans: PliId, goalText: string): Surprise => ({ title: 'À contre-main', goalText, goal: { on: 'hold', n: 1 }, got: { fer: 2, cuir: 2, resine: 2 }, shards: 1, sans });
export const AGAINST: Readonly<Record<PliId, Surprise>> = {
  parade: against('parade', 'Finir la vague sans une seule parade. Garder reste permis.'),
  esquive: against('esquive', 'Finir la vague sans une seule esquive.'),
  visage: against('visage', 'Finir la vague sans abattre un seul Sourd d’un coup au visage.'),
  bourrade: against('bourrade', 'Finir la vague sans une seule bourrade.'),
  coup: against('coup', 'Finir la vague sans une seule mise à mort. Laissez-les se relever.'),
};
/** L'occasion de cette nuit, une fois le pli connu : une sur deux va contre lui. Le pillard, lui, ne cède sa place à personne. */
export function chanceOf(turn: number, waves: number, hero: HeroId, pli: PliId | null): ReturnType<typeof surpriseOf> {
  const s = surpriseOf(turn, waves, hero); if (!s || !pli || s.what.goal.on === 'thief' || stream(turn, 97)() >= 0.5) return s;
  return { wave: s.wave, what: AGAINST[pli] };
}
