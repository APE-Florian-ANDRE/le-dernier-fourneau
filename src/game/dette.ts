/** La dette : celui qui a fait tomber le héros garde son arme, et revient une autre nuit. Il ne frappe pas le premier. Le défier, ou le laisser repartir : à chaque fois, il est plus solide et plus chargé. */
import type { FoeKind, Matters, TaleLine } from '../core/types';

export type Rank = 1 | 2 | 3;
/** `turn` : tour à partir duquel il revient. `end` : l'arme est reprise, ou il a renoncé. */
export interface Debt { kind: FoeKind; rank: Rank; turn: number; end?: 'reprise' | 'quitte' }
/** Ceux qui savent attendre debout. La bête, la lanterne et les chefs ne ramassent rien. */
export const DEBTORS: readonly FoeKind[] = ['piocheur', 'rodeur', 'arbaletrier', 'bouclier', 'enclume'];
/** Tours d'absence après avoir été laissé en paix. */
export const AWAY = 2;
/** Ce que l'on reprend avec l'arme, par rang. */
export const HOARD: Readonly<Record<Rank, Partial<Matters>>> = { 1: { fer: 2, cuir: 1 }, 2: { fer: 2, cuir: 2, resine: 2 }, 3: { fer: 3, cuir: 3, resine: 3 } };
/** Éclats laissés par celui qui renonce. */
export const QUITS = 2;
const up = (r: Rank): Rank => (r === 1 ? 2 : 3);

/** Le héros vient de tomber. `mine` : sous les coups du porteur lui-même ; sinon une dette en cours reste ce qu'elle est. */
export function fell(old: Debt | undefined, by: FoeKind | null, turn: number, mine: Debt | null): Debt | null {
  if (mine) return { kind: mine.kind, rank: up(mine.rank), turn };
  if (old && !old.end) return null;
  return by && DEBTORS.includes(by) ? { kind: by, rank: 1, turn } : null;
}
/** La vague est passée sans qu'on le touche. */
export const letGo = (d: Debt, turn: number): Debt => (d.rank === 3 ? { ...d, end: 'quitte' } : { kind: d.kind, rank: up(d.rank), turn: turn + AWAY });
export const debtDue = (d: Debt | undefined, turn: number): d is Debt => !!d && !d.end && turn >= d.turn;

export const COMES = { title: 'Il porte votre arme', first: 'Il vous a déjà fait tomber. Il ne frappera pas le premier.', again: 'Il est revenu, plus solide et plus chargé. Il attend votre coup.', last: 'Il ne reviendra pas une fois de plus. Il attend votre coup.' } as const;
export const TAKEN = { title: 'Votre arme est reprise', line: 'Et avec elle, tout ce qu’il avait amassé.' } as const;
export const GONE = { title: 'Il repart avec votre arme', line: 'Il reviendra, plus solide et plus chargé.' } as const;
export const EVEN = { title: 'Vous êtes quittes', line: 'Il redescend pour de bon, et vous laisse deux éclats.' } as const;
/** Au bilan d'une nuit perdue. */
export const LOST = { first: ['Il a ramassé votre arme.', ' Maud vous en remet une autre. Vous le reconnaîtrez.'], again: ['Il a gardé votre arme.', ' Il reviendra, plus solide et plus chargé.'] } as const;

export function debtLine(d: Debt | undefined): TaleLine | null {
  if (!d) return null;
  if (d.end) return { title: 'Celui qui portait votre arme', text: d.end === 'reprise' ? 'Vous la lui avez reprise.' : 'Vous l’avez laissé repartir à chaque fois. Il ne reviendra plus.', state: 'unique' };
  return { title: 'Celui qui porte votre arme', text: 'Il vous a fait tomber. Il reviendra une nuit, et il ne frappera pas le premier.', state: 'encours' };
}
export function cleanDebt(v: unknown): Debt | null {
  if (typeof v !== 'object' || v === null) return null;
  const { kind, rank, turn, end } = v as Record<string, unknown>;
  if (!DEBTORS.includes(kind as FoeKind) || (rank !== 1 && rank !== 2 && rank !== 3) || typeof turn !== 'number' || !Number.isFinite(turn)) return null;
  return { kind: kind as FoeKind, rank, turn: Math.min(1e6, Math.max(0, Math.floor(turn))), ...(end === 'reprise' || end === 'quitte' ? { end } : {}) };
}
