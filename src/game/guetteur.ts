/** Le guetteur : une quête unique où l'on peut mentir. Un porte-lanterne regarde le héros se battre sur le chemin, puis court dire aux siens le geste qu'il a le plus vu. Texte et données ; `road/guetteur.ts` le fait courir. */
import { stream } from '../core/math';
import type { FolkId, TaleLine } from '../core/types';
import { SHOWN, type Shown } from '../core/wary';

/** `saw` : le geste rapporté. `felled` : il n'a rien pu dire. Ni l'un ni l'autre : il n'avait rien vu. `said` : Brémond en a parlé. */
export interface Watch { turn: number; saw?: Shown; felled?: true; said?: true }
/** Nuits tenues avant ce soir-là : deux ou trois, selon la partie. */
export const watchFrom = (lot: number): number => 2 + Math.floor(stream(lot, 757)() * 2);
export const watchDue = (w: Watch | undefined, lot: number, won: number): boolean => !w && won >= watchFrom(lot);
/** Gestes à voir avant d'en retenir un, et éclats de sa lanterne. */
export const WATCH_RULE = { least: 2, shards: 2 } as const;
export const WATCH = {
  title: 'Le guetteur', far: 'Un porte-lanterne se tient à l’écart. Il ne viendra pas : il regarde comment vous vous battez. Ce que vous lui montrez, les Sourds s’y prépareront.',
  off: 'Il en a assez vu', none: 'Il n’a rien vu qui vaille d’être dit. Il s’en va quand même.',
  off_line: {
    parade: 'Il a retenu vos parades, et court le dire aux siens. Rattrapez-le, ou laissez-le parler.', esquive: 'Il a retenu vos esquives, et court le dire aux siens. Rattrapez-le, ou laissez-le parler.',
    bourrade: 'Il a retenu votre épaule, et court le dire aux siens. Rattrapez-le, ou laissez-le parler.', lourd: 'Il a retenu vos coups lourds, et court le dire aux siens. Rattrapez-le, ou laissez-le parler.',
  } satisfies Record<Shown, string>,
  told: 'Il l’a dit aux siens',
  told_line: {
    parade: 'Les Sourds attendent vos parades : ils s’en remettront plus vite. À tout le reste, ils sont moins prêts.', esquive: 'Les Sourds attendent vos esquives : elles vous rendront moins de souffle, et moins de temps pour riposter. À tout le reste, ils sont moins prêts.',
    bourrade: 'Les Sourds attendent votre épaule : ils s’en remettront plus vite. À tout le reste, ils sont moins prêts.', lourd: 'Les Sourds attendent vos coups lourds : ils les encaisseront mieux. À tout le reste, ils sont moins prêts.',
  } satisfies Record<Shown, string>,
  gone: 'Il est parti', gone_line: 'Il n’avait rien à raconter.',
  felled: 'Il ne dira rien', felled_line: 'Sa lanterne s’est brisée dans la neige. Vous y ramassez deux éclats.',
  smith: ['Ils se tiennent autrement, devant vous. On leur a fait la leçon.', 'Une lanterne de Sourd, brisée, près du sentier. Celui-là regardait quelque chose. Vous, peut-être.'],
} as const;
/** Le geste qu'il a le plus vu ; null s'il n'a presque rien vu. À égalité, le premier de la liste. */
export function lessonOf(n: Readonly<Record<Shown, number>>): Shown | null { const top = SHOWN.reduce((a, g) => (n[g] > n[a] ? g : a)); return n[top] >= WATCH_RULE.least ? top : null; }
export const watchLine = (w: Watch | undefined): TaleLine | null => (w ? { title: WATCH.title, text: w.saw ? WATCH.told_line[w.saw] : w.felled ? 'Vous l’avez rattrapé avant qu’il ne parle.' : WATCH.gone_line, state: 'unique' } : null);
/** Ce que Brémond en dit, une fois. */
export function watchWord(w: Watch | undefined, who: FolkId): string | null { if (!w || w.said || who !== 'bremond' || (!w.saw && !w.felled)) return null; w.said = true; return WATCH.smith[w.saw ? 0 : 1]; }
export function cleanWatch(v: unknown): Watch | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, saw, felled, said } = v as Record<string, unknown>, g = SHOWN.find((k) => k === saw);
  return typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { turn, ...(g ? { saw: g } : felled === true ? { felled: true as const } : {}), ...(said === true ? { said: true as const } : {}) } : null;
}
