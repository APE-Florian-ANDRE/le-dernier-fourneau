/** Le contre : comment un héros répond à chaque espèce de Sourd, la garde, l'esquive ou le coup porté pendant qu'ils lèvent leur arme. Ce qu'il a assez répété contre une espèce peut devenir son contre ; il n'en garde qu'un, contre elle seule. `player/contre.ts` le joue. */
import type { Counter, CounterId, CounterKind, CounterWay, HeroId, Profile, SturdyKind } from '../core/types';
import { pageOf } from './foebook';

/** `keep` : ce que l'on retient au plus de chaque réponse. `from` : réponses avant qu'elle s'offre. `most` : contres montrés à la fois. */
export const COUNTER = { keep: 60, from: { garde: 10, esquive: 10, arret: 16 }, most: 4 } as const;
export const COUNTER_WAYS: Readonly<Record<CounterWay, { name: string; from: string; text: string }>> = {
  garde: { name: 'La garde sue', from: 'Vous tenez votre garde contre lui.', text: 'Parer son coup vous rend du souffle, et il chancelle bien plus longtemps.' },
  esquive: { name: 'Le pas su', from: 'Vous passez à côté de ses coups.', text: 'Esquiver son coup ouvre une riposte, même sans le faire au dernier instant.' },
  arret: { name: 'Le coup d’arrêt', from: 'Vous le frappez pendant qu’il lève son arme.', text: 'Le toucher pendant qu’il lève son arme arrête son geste, ce qu’un coup ordinaire ne fait pas. Il faut ensuite un moment avant de recommencer.' },
};
export const COUNTER_KINDS: readonly CounterKind[] = ['rodeur', 'piocheur', 'arbaletrier', 'fouisseur', 'enclume', 'bouclier', 'lanterne'];
/** Les autres plient déjà au moindre coup. */
export const STURDY_KINDS: readonly SturdyKind[] = ['piocheur', 'fouisseur', 'enclume', 'bouclier'];
const WAYS = Object.keys(COUNTER_WAYS) as CounterWay[];
export const COUNTER_TEXT = {
  title: 'Contre', offer: 'Vous savez répondre à certains Sourds', rule: 'Gardez une seule réponse, contre une seule espèce. Vous pourrez en changer ici.', cost: 'À force de guetter celui-là, les coups de tous les autres vous font un peu plus mal.',
  think: 'Choisir un contre', other: 'En choisir un autre', leave: 'Plus tard', drop: 'S’en défaire', news: 'Une de vos réponses peut devenir un contre.', where: 'On le choisit, ou non, dans la maîtrise.', how: 'Répondez longtemps de la même façon à la même espèce de Sourds.',
} as const;
export const counterKind = (k: string): k is CounterKind => (COUNTER_KINDS as readonly string[]).includes(k);
export function readCounter(id: unknown): Counter | null { if (typeof id !== 'string') return null; const [kind, way, more] = id.split(':'); return more === undefined && counterKind(kind!) && WAYS.includes(way as CounterWay) && (way !== 'arret' || (STURDY_KINDS as readonly string[]).includes(kind)) ? { kind, way: way as CounterWay } : null; }
export const foeName = (k: CounterKind): string => pageOf(k).name;

type Book = Pick<Profile, 'contres'>;
const ripe = (id: string, n: number): boolean => { const c = readCounter(id); return !!c && n >= COUNTER.from[c.way]; };
export const wornCounter = (p: Book, h: HeroId): CounterId | null => p.contres[h]?.on ?? null;
/** Ce qui peut devenir son contre, du plus répété au moins répété ; sans celui qu'il porte. */
export function countersLeft(p: Book, h: HeroId): CounterId[] {
  const c = p.contres[h]; if (!c) return [];
  return (Object.entries(c.n) as [CounterId, number][]).filter(([id, n]) => id !== c.on && ripe(id, n)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, COUNTER.most).map(([id]) => id);
}
/** Une nuit de plus. Vrai si un contre s'offre pour la première fois. */
export function countered(p: Book, h: HeroId, night: Readonly<Partial<Record<CounterId, number>>>): boolean {
  const had = !!wornCounter(p, h) || countersLeft(p, h).length > 0, c = (p.contres[h] ??= { n: {} });
  for (const [id, n] of Object.entries(night) as [CounterId, number][]) if (n > 0) c.n[id] = Math.min(COUNTER.keep, (c.n[id] ?? 0) + n);
  if (!c.on && !Object.keys(c.n).length) delete p.contres[h]; return !had && countersLeft(p, h).length > 0;
}
export function setCounter(p: Book, h: HeroId, id: CounterId | null): boolean {
  const c = p.contres[h]; if (!c) return false; if (!id) { if (!c.on) return false; delete c.on; return true; }
  if (id === c.on || !ripe(id, c.n[id] ?? 0)) return false; c.on = id; return true;
}
export function cleanCounters(v: unknown, heroes: readonly HeroId[]): Profile['contres'] {
  const out: Profile['contres'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) {
    const { n, on } = ((v as Record<string, unknown>)[h] ?? {}) as Record<string, unknown>, kept: Partial<Record<CounterId, number>> = {};
    if (typeof n === 'object' && n !== null) for (const [id, k] of Object.entries(n)) if (readCounter(id) && typeof k === 'number' && Number.isInteger(k) && k > 0) kept[id as CounterId] = Math.min(COUNTER.keep, k);
    if (Object.keys(kept).length) out[h] = { n: kept, ...(typeof on === 'string' && ripe(on, kept[on as CounterId] ?? 0) ? { on: on as CounterId } : {}) };
  }
  return out;
}
