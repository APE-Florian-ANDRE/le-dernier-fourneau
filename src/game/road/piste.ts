/** Une piste par tour : des pas quittent le sentier et mènent à une cache enfouie. Nets, un garde l'a laissée là. Un pied qui traîne : quelqu'un attend à côté. Fonctions pures. */
import { stream } from '../../core/math';
import type { Matter, Matters, TrailStep } from '../../core/types';
import { MATTERS } from '../matter';

type At = readonly [x: number, z: number];
/** En local du chemin : d'où l'on voit les premiers pas, et où ils s'arrêtent. Rien ne barre la ligne droite entre les deux. */
export const PISTES: readonly { readonly from: At; readonly to: At }[] = [
  { from: [5, 25], to: [18, 23] }, { from: [-15.5, 12.4], to: [-21, 0] }, { from: [17.4, -6.7], to: [31, -10] },
  { from: [-5.4, 23.1], to: [-27, 30] }, { from: [5, 25], to: [26, 30] }, { from: [-27.1, -13.8], to: [-42, -8] },
];
/** Mètres : d'un pas au suivant, et du dernier pas à la cache ; le dormeur se tient derrière elle. */
const STRIDE = 0.86, SHORT = 0.9; export const BEHIND = 1.7;
export interface Piste { readonly at: At; readonly lame: boolean; readonly got: Partial<Matters>; /** Où se tient celui qui attend, s'il y en a un. */ readonly foe: At; readonly steps: readonly TrailStep[] }

/** Le premier départ montre des pas nets, près du portail. Tant qu'aucune nuit n'est tenue, personne n'attend au bout. */
export function pisteOf(turn: number, won: number): Piste {
  const rng = stream(turn, 75), pick = (n: number): number => Math.min(n - 1, Math.floor(rng() * n));
  // Jamais deux fois de suite la même : on avance d'un ou deux crans à chaque tour.
  const { from, to } = PISTES[(turn + Math.floor(turn / PISTES.length)) % PISTES.length]!, lame = won >= 1 && rng() < 0.45;
  const a = MATTERS[pick(3)]!, b = MATTERS[(MATTERS.indexOf(a) + 1 + pick(2)) % 3]! as Matter, got: Partial<Matters> = lame ? { fer: 2, cuir: 2, resine: 2 } : { [a]: 2, [b]: 1 };
  const dx = to[0] - from[0], dz = to[1] - from[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, n = Math.floor((l - SHORT) / STRIDE), steps: TrailStep[] = [];
  for (let i = 0; i <= n; i++) {
    // On ne marche jamais tout à fait droit.
    const s = i * STRIDE, off = Math.sin(s * 0.5 + turn) * 0.22, left = i % 2 === 0;
    steps.push({ x: from[0] + ux * s - uz * off, z: from[1] + uz * s + ux * off, dx: ux, dz: uz, left, drag: lame && left });
  }
  return { at: to, lame, got, foe: [to[0] + ux * BEHIND, to[1] + uz * BEHIND], steps };
}
