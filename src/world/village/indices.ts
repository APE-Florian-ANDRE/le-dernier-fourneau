/** Ce que le vol de la caisse a laissé au village : trois objets à regarder, chacun à l'écart des autres gestes. L'ordre est celui de `CLUES` (game/enquete.ts). */
import type { ModelId } from '../../core/types';
import type { PropId } from '../build/props';

export interface Trace { prop: PropId; x: number; z: number; ry: number; radius: number; /** Rayon où l'on ne marche pas ; 0 si l'on passe dessus. */ solid: number; /** Bord enfoui dans la neige. */ sink?: number }
/** La caisse derrière la forge, les pas du tableau vers le coffre, le linge passé le puits. */
export const TRACES: readonly Trace[] = [
  { prop: 'p_tronc', x: 15, z: -13.4, ry: 2.5, radius: 1.8, solid: 0.42 },
  { prop: 'p_pas', x: -9, z: -8.9, ry: 2.81, radius: 1.8, solid: 0, sink: 0.022 },
  { prop: 'p_chiffon', x: 4.6, z: 16.8, ry: 0.7, radius: 1.7, solid: 0 },
];
export const CLUE_LABELS = ['Examiner la caisse', 'Examiner les pas', 'Examiner le linge'] as const;
export const tracesModels: readonly ModelId[] = TRACES.map((t) => t.prop as ModelId);
