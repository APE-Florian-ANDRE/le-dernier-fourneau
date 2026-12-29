/** Quêtes surprises : une occasion qui se présente au milieu d'une nuit, le temps d'une vague. Rien ne l'annonce, et rien n'oblige à la saisir. */
import { stream } from '../core/math';
import type { HeroId, Matters } from '../core/types';
import type { Goal } from './quests';

export const SURPRISE = 'imprevu';
export interface Surprise { title: string; goalText: string; goal: Goal; got: Partial<Matters>; /** Ceux qui n'ont pas ce geste. */ not?: readonly HeroId[] }
export const SURPRISES: readonly Surprise[] = [
  { title: 'Rendre la note', goalText: 'Parer 3 attaques avant la fin de la vague.', goal: { on: 'parry', n: 3 }, got: { fer: 3 }, not: ['sifa'] },
  { title: 'Droit au masque', goalText: 'Abattre 2 Sourds d’un coup au visage avant la fin de la vague.', goal: { on: 'head', n: 2 }, got: { fer: 3 } },
  { title: 'De l’air', goalText: 'Repousser 4 Sourds d’une bourrade avant la fin de la vague.', goal: { on: 'shove', n: 4 }, got: { cuir: 3 }, not: ['sifa'] },
  { title: 'Ne pas laisser attendre', goalText: 'Porter 2 mises à mort avant la fin de la vague.', goal: { on: 'execute', n: 2 }, got: { resine: 3 } },
  { title: 'Au dernier instant', goalText: 'Réussir 2 esquives parfaites avant la fin de la vague.', goal: { on: 'perfect', n: 2 }, got: { cuir: 3 } },
  { title: 'D’une seule traite', goalText: 'Atteindre le deuxième palier d’élan avant la fin de la vague.', goal: { on: 'combo', tier: 2, n: 1 }, got: { resine: 3 } },
  { title: 'Le sac qui court', goalText: 'Abattre le pillard avant qu’il ne ressorte avec son sac.', goal: { on: 'thief', n: 1 }, got: { fer: 2, cuir: 2, resine: 2 } },
];
/** Deux nuits sur trois environ, jamais à la première vague. Même nuit, même retour : même occasion. */
export function surpriseOf(turn: number, waves: number, hero: HeroId): { wave: number; what: Surprise } | null {
  const rng = stream(turn, 83); if (waves < 2 || rng() > 0.67) return null;
  const list = SURPRISES.filter((s) => !s.not?.includes(hero));
  return { wave: 1 + Math.min(waves - 2, Math.floor(rng() * (waves - 1))), what: list[Math.min(list.length - 1, Math.floor(rng() * list.length))]! };
}
