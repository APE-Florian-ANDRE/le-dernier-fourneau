/** La grande cloche, dégagée par la chute de Vorgar une fois les cinq nuits tenues ; la sienne remonte avec lui quand on rejoue sa nuit. Pendue au village, elle arrête les Sourds une fois par nuit, quand le héros va tomber (`knell.ts`). Rendue au fond, elle en retient une part à la dernière vague (`foes/director.ts`).
 * Une seule fois par partie, pour tous les héros ; ni au défi du jour, ni en arène. La question est dans `choices.ts`. */
import type { TaleLine } from '../core/types';

/** Nuits tenues avant que Lise en parle. */
export const GLAS_FROM = 5;
export const GLAS_SAID = {
  up: ['Val-Tison sonne', 'Ils se sont arrêtés. Elle ne sonnera plus cette nuit.'],
  down: ['Elle sonne, en bas', 'Un Sourd sur quatre a fait demi-tour.'],
} as const;
const TOLD = ['Pendue à Val-Tison. Une fois par nuit, quand vos forces vous quittent, elle arrête les Sourds.', 'Rendue au fond. À la dernière vague d’une nuit, et toutes les cinq vagues en veille, un Sourd sur quatre fait demi-tour.'] as const;
export const glasLine = (a: 0 | 1 | undefined): TaleLine | null => (a === undefined ? null : { title: 'La grande cloche', text: TOLD[a], state: 'unique' });
