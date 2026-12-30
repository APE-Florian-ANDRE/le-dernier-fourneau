/** La cloche qui marche : une quête unique, en pleine vague. Un Sourd traverse la place avec une cloche sur le dos. Chaque coup espacé la fait sonner et ébranle les Sourds autour, mais finit par la fendre ; des coups serrés abattent le porteur sans l'abîmer ; ou bien on le laisse passer. Règles et textes ; `porteur.ts` joue la scène. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

export type BellEnd = 'entiere' | 'fendue' | 'partie';
/** `said` : le père Anselin en a parlé. */
export interface Peal { did: BellEnd; turn: number; said?: true }
/** `from` : première vague où il peut passer, à partir de 0. `after` : secondes de vague avant. `hp` : vie du porteur, sur celle d'un Rôdeur. `pace` : son pas, en part de sa course. `gap` : secondes où elle vibre encore, et ne sonne pas de nouveau. `blows` : coups pour l'abattre, quel que soit le héros : le bronze encaisse le reste. `bears` : coups de cloche avant qu'elle se fende. `radius`, `stagger` : Sourds ébranlés autour, et combien de temps. */
export const BELL = { from: 1, after: 7, hp: 2.6, pace: 0.4, span: 80, reach: 42, gap: 1.5, blows: 6, bears: 5, radius: 9, stagger: 1.3 } as const;
const PRICE = { entiere: { windup: 1.05, respite: 0.93 }, fendue: { gold: 1.12, windup: 0.98 }, partie: { foeSpeed: 0.97, foeDamage: 1.02 } } as const satisfies Record<BellEnd, Partial<NightMods>>;

/** Première nuit où il peut passer : de la deuxième à la cinquième. */
export const bellFrom = (lot: number): number => 2 + Math.floor(stream(lot, 887)() * 4);
export const bellDue = (p: Peal | undefined, lot: number, night: number): boolean => !p && night >= bellFrom(lot) && night <= 5;
export function pealed(m: NightMods, p: Peal | undefined): NightMods {
  if (!p) return m; const out: NightMods = { ...m }; for (const [k, v] of Object.entries(PRICE[p.did]) as ['gold', number][]) out[k] = m[k] * v; return out;
}

export const BELL_SAID = {
  title: 'La cloche qui marche', seen: 'Un Sourd traverse la place, une cloche sur le dos. Frappez-le de loin en loin : elle sonnera, et ébranlera ceux qui l’entourent, jusqu’à se fendre. Frappez serré : il tombera avant elle. Ou laissez-le passer.',
  rung: 'Elle a sonné', rungLine: 'Les Sourds tout autour ont chancelé.', last: 'Elle va se fendre', lastLine: 'Encore un coup, et le bronze lâche.',
  end: { entiere: 'La cloche est entière', fendue: 'La cloche s’est fendue', partie: 'La cloche est repartie' },
  endLine: {
    entiere: 'Le village la descendra au matin et la sonnera chaque soir. Les Sourds hésiteront un peu avant de frapper, mais elle les fera revenir plus tôt entre deux vagues.',
    fendue: 'Il en a jeté les morceaux. Le village les ramassera, et vos nuits rapporteront un peu plus d’or. Les Sourds, eux, frapperont un peu plus vite.',
    partie: 'Vous l’entendez encore, derrière la porte. Les Sourds marcheront à son pas, un peu plus lents. Et leurs coups, tombés ensemble, feront un peu plus mal.',
  },
  told: {
    entiere: 'Un Sourd traversait la place, une cloche sur le dos. Vous l’avez abattu sans la fendre, et le village l’a gardée.', fendue: 'Un Sourd traversait la place, une cloche sur le dos. Vous l’avez fait sonner jusqu’à la fendre.', partie: 'Un Sourd traversait la place, une cloche sur le dos. Vous l’avez laissé passer.',
  },
  anselin: {
    entiere: 'Elle a la voix de celle de mon baptême. Je la sonne le soir, quand vous montez. Je sais bien qui l’entend. Je sonne quand même.',
    fendue: 'On m’a apporté les morceaux dans un drap. J’ai cherché le nom gravé dessus, il en manque la moitié. Le bronze est vendu. Le nom, je le garde.',
    partie: 'Un Sourd qui porte une cloche. Il ne l’entend pas, et il la porte. J’ai connu des prêtres comme cela.',
  },
} as const;
export const bellLine = (p: Peal | undefined): TaleLine | null => (p ? { title: BELL_SAID.title, text: BELL_SAID.told[p.did], state: 'unique' } : null);
/** Ce que le père Anselin en dit, une fois. */
export function bellWord(p: Peal | undefined, who: FolkId): string | null { if (!p || p.said || who !== 'anselin') return null; p.said = true; return BELL_SAID.anselin[p.did]; }
export function cleanBell(v: unknown): Peal | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return typeof did === 'string' && Object.hasOwn(PRICE, did) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did: did as BellEnd, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
