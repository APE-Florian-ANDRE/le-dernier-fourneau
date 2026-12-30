/** Vorgar à genoux, une seule fois par partie. Au lieu de tomber, il s'arrête, et le héros décide sans un dialogue : le frapper, le laisser redescendre, ou l'appeler pour qu'il sonne la relève des siens. Chaque issue change la façon dont ils montent ensuite. Textes et mémoire ; `foes/unit.ts` tient la pose, `foes/director.ts` la suite. */
import type { BellRule, TaleLine } from '../core/types';

/** `abattu` : le héros l'a frappé. `parti` : il est redescendu. `sonne` : il a sonné pour les siens, puis s'est couché. */
export type KneelEnd = BellRule;
export interface Kneel { did: KneelEnd }

const QUEST = 'Vorgar à genoux';
export const KNEEL_SAID: Readonly<Record<KneelEnd | 'offre' | 'appel', readonly [title: string, line: string]>> = {
  offre: ['Vorgar plie le genou', 'Frappez, et ce sera fini. Attendez, et il redescendra. Ou appelez-le comme on appelle une vague, et il sonnera pour les siens.'],
  appel: ['Il sonne', 'Trois coups, lents. Ce n’est plus pour les faire monter.'],
  abattu: ['Il n’a pas levé le bras', 'Plus personne ne les mène. Les prochaines nuits, ils seront plus nombreux, mais ils monteront en désordre.'],
  parti: ['Il redescend', 'Il parlera aux siens. Les prochaines nuits, la moitié de la première vague ne montera pas, mais vos répits seront plus courts.'],
  sonne: ['La relève est sonnée', 'Ils l’ont tous entendue. Les prochaines nuits, vos répits seront plus longs, mais chaque vague montera plus vite.'],
};
const TOLD: Readonly<Record<KneelEnd, string>> = {
  abattu: 'Il avait plié le genou, et vous avez frappé. Les Sourds montent sans chef : plus nombreux, et en désordre.',
  parti: 'Il avait plié le genou, et vous l’avez laissé redescendre. La moitié de la première vague ne monte plus, et vos répits sont plus courts.',
  sonne: 'Il avait plié le genou, et vous lui avez fait sonner la relève. Vos répits sont plus longs, et les vagues montent plus vite.',
};
export const kneelLine = (k: Kneel | undefined): TaleLine | null => (k ? { title: QUEST, text: TOLD[k.did], state: 'unique' } : null);
export function cleanKneel(v: unknown): Kneel | null {
  const did = typeof v === 'object' && v !== null ? (v as Record<string, unknown>).did : null; return did === 'abattu' || did === 'parti' || did === 'sonne' ? { did } : null;
}
