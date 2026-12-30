/** Le cercle, une quête unique qui se décide en plein combat : un Sourd veut le héros seul à seul, et les siens attendent. Textes, tirage, et ce qui en reste. `foes/ring.ts` conduit la scène. */
import { stream } from '../core/math';
import type { TaleLine } from '../core/types';

/** `tenu` : seul à seul, jusqu'au bout. `trahi` : il a frappé ceux qui attendaient. `refus` : il s'est éloigné. */
export type CircleEnd = 'tenu' | 'trahi' | 'refus';
export interface Circle { did: CircleEnd }
/** `from` : nuits tenues avant qu'il vienne, parfois une de plus. `shards` : ce que vaut une parole tenue. */
export const CIRCLE = { from: 2, shards: 2 } as const;
export const circleFrom = (lot: number): number => CIRCLE.from + Math.floor(stream(lot, 787)() * 2);
/** L'avant-dernière vague, jamais la première. */
export const circleWave = (waves: number): number => (waves < 3 ? -1 : waves - 2);

const QUEST = 'Le cercle';
export const CIRCLE_SAID: Readonly<Record<CircleEnd | 'offre' | 'touche' | 'duel', readonly [title: string, line: string]>> = {
  offre: ['Il vous veut seul', 'Frappez-le et les autres n’entreront pas. Frappez les autres et ils entreront tous, pris de court. Éloignez-vous et il baissera son arme.'],
  touche: ['L’un d’eux a reculé', 'Il n’a pas rendu le coup. Au prochain, ils entreront tous.'],
  duel: ['Seul à seul', 'Votre arsenal se tait. Les autres attendent.'],
  tenu: ['Ils s’écartent', 'Ceux qui attendaient s’en vont. À chaque vague, le premier entré attendra votre coup. Il tiendra plus longtemps.'],
  trahi: ['Ils n’avaient pas levé leur arme', 'Ils se souviendront. Plus aucun ne posera la sienne devant vous.'],
  refus: ['Il a baissé son arme', 'Il ne vous le proposera plus. La vague reprend.'],
};
const TOLD: Readonly<Record<CircleEnd, string>> = {
  tenu: 'Vous l’avez battu seul à seul. À chaque vague, le premier entré attend votre coup.',
  trahi: 'Vous avez frappé ceux qui attendaient. Plus aucun Sourd ne pose son arme devant vous.',
  refus: 'Il vous voulait seul à seul. Vous avez quitté le cercle.',
};
export const circleLine = (c: Circle | undefined): TaleLine | null => (c ? { title: QUEST, text: TOLD[c.did], state: 'unique' } : null);
export function cleanCircle(v: unknown): Circle | null {
  const did = typeof v === 'object' && v !== null ? (v as Record<string, unknown>).did : null; return did === 'tenu' || did === 'trahi' || did === 'refus' ? { did } : null;
}
