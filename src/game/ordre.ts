/** L'arme à l'ordre : l'arme de l'arsenal que l'on nourrit le plus finit par connaître son maître. Elle ne tire plus seule : elle attend un geste, choisi parmi trois, et frappe alors plus fort. On la reprend ou la libère au village. Texte et données ; `arsenal/index.ts` la joue. */
import type { HeroId, OrderId, Profile, RunState, Signal } from '../core/types';
import { habit } from './habitude';

export const ORDER_IDS: readonly OrderId[] = ['javelots', 'braseros', 'cor_de_brume', 'chaines', 'carreaux'];
/** `power` : dégâts ; `rest` : part de l'attente ordinaire. Un geste rare paie mieux. */
export const SIGNALS: Readonly<Record<Signal, { name: string; text: string; card: string; power: number; rest: number }>> = {
  parade: { name: 'À la parade', text: 'Elle part quand vous parez.', card: 'Elle attend votre parade.', power: 2.6, rest: 0.2 },
  esquive: { name: 'À l’esquive', text: 'Elle part quand vous esquivez.', card: 'Elle attend votre esquive.', power: 2.4, rest: 0.3 },
  mort: { name: 'À la mise à mort', text: 'Elle part quand votre arme abat un Sourd.', card: 'Elle attend que votre arme abatte un Sourd.', power: 1.9, rest: 0.35 },
};
export const SIGNAL_IDS = Object.keys(SIGNALS) as Signal[];
/** Niveaux de plus que montre une arme à l'ordre, sans dépasser le dernier : plus de traits, plus large, plus longtemps. */
export const LIFT = 2;
/** Secondes pendant lesquelles un ordre donné reste valable. */
export const HEARD = 3;
/** Voir `HabitRule` : chaque nuit compte les niveaux atteints. */
export const ORDER_RULE = { keep: 60, from: 20, share: 0.34 } as const;
export const ORDRE = {
  title: 'Arme à l’ordre', offer: 'Une arme de l’arsenal vous connaît', ask: 'Donnez-lui un signal. Elle agira comme une arme bien plus avancée, attendra moins, et se présentera dès vos premières cartes.', cost: 'Sans votre geste, elle ne fera rien.',
  now: 'Elle remplacerait celle que vous commandez.', leave: 'La laisser agir seule', where: 'On lui choisit un signal, ou non, dans la maîtrise.',
} as const;
type Book = Pick<Profile, 'ordres'>;
const fed = habit(ORDER_IDS, ORDER_RULE);
export const wornOrder = (p: Book, h: HeroId): { id: OrderId; by: Signal } | null => { const o = p.ordres[h]; return o?.on && o.by ? { id: o.on, by: o.by } : null; };
export const offeredOrder = (p: Book, h: HeroId): OrderId | null => fed.offered(p.ordres, h);
/** Les armes d'une nuit, par niveau atteint. */
export const feed = (p: Book, h: HeroId, weapons: RunState['weapons']): OrderId | null => fed.add(p.ordres, h, Object.fromEntries(ORDER_IDS.map((id) => [id, weapons.find((w) => w.id === id)?.level ?? 0])) as Record<OrderId, number>);
/** Prend l'arme offerte, change le signal de celle que l'on a, ou la libère. */
export function setOrder(p: Book, h: HeroId, id: OrderId | null, by?: Signal): boolean {
  const o = p.ordres[h]; if (!o) return false;
  if (id === null) { if (!fed.set(p.ordres, h, null)) return false; delete o.by; return true; }
  if (!by || (o.on === id ? o.by === by : !fed.set(p.ordres, h, id))) return false; o.by = by; return true;
}
export function cleanOrders(v: unknown, heroes: readonly HeroId[]): Profile['ordres'] {
  const out: Profile['ordres'] = fed.clean(v, heroes);
  for (const h of heroes) { const o = out[h]; if (!o?.on) continue; const by = SIGNAL_IDS.find((s) => s === (v as Record<string, { by?: unknown }>)[h]?.by); if (by) o.by = by; else delete o.on; }
  return out;
}
