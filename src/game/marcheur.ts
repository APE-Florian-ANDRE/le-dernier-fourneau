/** Le marcheur : une nuit, quelqu'un du village se lève en dormant et marche jusqu'au portail. On le réveille, on le suit sans bruit jusqu'au bout, ou l'on dort. Règles et textes, sans décor ; `marche.ts` joue la scène. */
import { stream } from '../core/math';
import type { KnockRule, Matters, TaleLine } from '../core/types';
import { hostOf } from './rendezvous';

export type Sleeper = 'maud' | 'lise';
const SLEEPERS: readonly Sleeper[] = ['maud', 'lise'];
/** `from`, `to` : heures où cela arrive. `near` : mètres où un pas vif le réveille. `lost` : au portail, plus loin que cela, on n'a rien vu. `listen` : secondes entre ses coups et la réponse. */
export const MARCHE = { from: 22, to: 4.5, near: 5, lost: 12, listen: 2.6, last: 4 } as const;
/** `did` : réveillé en chemin, laissé répondre, ou ramené. `missed` : personne ne l'a suivi. `told` : Tobin en a parlé. */
export interface Dream { turn: number; told?: true; did?: 'reveil' | KnockRule; missed?: true }

/** Jamais la personne du rendez-vous : elle a déjà son secret. */
export const sleeperOf = (lot: number): Sleeper => { const w = SLEEPERS[Math.floor(stream(lot, 821)() * SLEEPERS.length)]!; return hostOf(lot) === w ? SLEEPERS.find((s) => s !== w)! : w; };
/** Nuits tenues avant que cela commence : deux ou trois, selon la partie. */
export const dreamFrom = (lot: number): number => 2 + Math.floor(stream(lot, 823)() * 2);
export const dreamDue = (d: Dream | undefined, won: number, lot: number): boolean => !d && won >= dreamFrom(lot) && won <= MARCHE.last;
export const asleep = (d: Dream | undefined): boolean => !!d && !d.did && !d.missed;
export const dreamHour = (h: number): boolean => h >= MARCHE.from || h < MARCHE.to;
export const knockOf = (d: Dream | undefined): KnockRule | null => (d?.did === 'repondu' || d?.did === 'ramene' ? d.did : null);
/** Réveillé, il ne se recouche plus : ce qu'il en reste après chaque nuit. */
export const wakeful = (d: Dream | undefined, lot: number): Partial<Matters> => (d?.did !== 'reveil' ? {} : sleeperOf(lot) === 'maud' ? { fer: 1 } : { cuir: 1 });

interface Lines { tobin: string; rise: readonly [string, string]; woken: string; gate: string; back: readonly [string, string]; alone: string; told: Readonly<Record<'reveil' | KnockRule, string>>; missed: string }
export const DREAM = {
  title: 'Quelqu’un marche en dormant', news: ['Tobin n’a pas dormi', 'Il a vu quelque chose, cette nuit. Allez lui parler.'],
  rule: 'De loin, on peut marcher. De près, un pas trop vif réveille.', wait: 'Attendre la nuit', later: 'Plus tard', gate: 'Au portail', alone: 'Vous étiez trop loin', ok: 'Merci',
  answers: [
    { say: 'Laisser répondre', rule: 'Laisser répondre : les Sourds monteront moins nombreux, mais par toutes les portes à la fois.' },
    { say: 'Prendre sa main', rule: 'Prendre sa main : chaque vague n’aura plus qu’une porte, mais ils y viendront tous ensemble.' },
  ],
} as const;
export const DREAMS: Readonly<Record<Sleeper, Lines>> = {
  maud: {
    tobin: 'Cette nuit, Maud s’est levée. Elle a marché jusqu’au portail, tout droit. Je l’ai appelée, et elle n’a pas répondu. Je crois qu’elle dormait. Tu viendras voir, cette nuit ?',
    rise: ['Maud s’est levée', 'Elle marche vers le portail, et ne voit personne. Suivez-la de loin, ou réveillez-la.'],
    woken: 'Qu’est-ce que… Le portail ? J’étais au feu. J’entendais une cloche, de l’oreille qui n’entend plus. N’en parlez pas. Je ne me recoucherai pas de sitôt : autant forger la nuit. Il en restera un peu de fer, prenez-le.',
    gate: 'Maud a frappé trois coups contre le pilier. Du fond de la galerie, on a répondu trois coups. Elle ne bouge plus, tournée vers la pierre.',
    back: ['Elle frappe encore, plus doucement. On répond, de plus loin. Puis elle se détourne et revient vers le feu, sans se réveiller.', 'Elle se laisse tourner sans un mot. Au fond de la galerie, on frappe encore un peu, puis on se tait. Elle reprend le chemin du feu.'],
    alone: 'Maud a frappé au portail, et elle est revenue. Personne ne saura ce qu’on lui a répondu.',
    told: { reveil: 'Vous avez réveillé Maud en chemin. Elle ne dort plus, elle forge, et vous laisse un peu de fer après chaque nuit.', repondu: 'Maud a répondu aux coups, dans la galerie. Les Sourds montent moins nombreux, par toutes les portes.', ramene: 'Vous avez pris la main de Maud devant le portail. Ils ne trouvent plus qu’une porte à la fois, et s’y pressent.' },
    missed: 'Maud a marché jusqu’au portail, et personne n’était là. Elle ne s’est plus levée depuis.',
  },
  lise: {
    tobin: 'Cette nuit, Lise s’est levée. Elle a marché jusqu’au portail, tout droit. Je l’ai appelée, et elle n’a pas répondu. Je crois qu’elle dormait. Tu viendras voir, cette nuit ?',
    rise: ['Lise s’est levée', 'Elle marche vers le portail, et ne voit personne. Suivez-la de loin, ou réveillez-la.'],
    woken: 'Où suis-je ? J’appelais quelqu’un. Je lisais mes listes à voix haute, et l’on me répondait à chaque nom. N’en parlez pas. Je ne me recoucherai pas de sitôt : autant recoudre des harnais. Il en restera un peu de cuir, prenez-le.',
    gate: 'Lise a frappé trois coups contre le pilier. Du fond de la galerie, on a répondu trois coups. Elle ne bouge plus, tournée vers la pierre.',
    back: ['Elle frappe encore, plus doucement. On répond, de plus loin. Puis elle se détourne et revient vers le feu, sans se réveiller.', 'Elle se laisse tourner sans un mot. Au fond de la galerie, on frappe encore un peu, puis on se tait. Elle reprend le chemin du feu.'],
    alone: 'Lise a frappé au portail, et elle est revenue. Personne ne saura ce qu’on lui a répondu.',
    told: { reveil: 'Vous avez réveillé Lise en chemin. Elle ne dort plus, elle recoud, et vous laisse un peu de cuir après chaque nuit.', repondu: 'Lise a répondu aux coups, dans la galerie. Les Sourds montent moins nombreux, par toutes les portes.', ramene: 'Vous avez pris la main de Lise devant le portail. Ils ne trouvent plus qu’une porte à la fois, et s’y pressent.' },
    missed: 'Lise a marché jusqu’au portail, et personne n’était là. Elle ne s’est plus levée depuis.',
  },
};
export const dreamLine = (d: Dream | undefined, lot: number): TaleLine | null => {
  if (!d) return null; const l = DREAMS[sleeperOf(lot)]; return { title: DREAM.title, text: d.did ? l.told[d.did] : d.missed ? l.missed : d.told ? l.tobin : DREAM.news[1], state: asleep(d) ? 'encours' : 'unique' };
};
export function cleanDream(v: unknown): Dream | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, told, did, missed } = v as Record<string, unknown>;
  if (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  return { turn, ...(told === true ? { told: true as const } : {}), ...(did === 'reveil' || did === 'repondu' || did === 'ramene' ? { did } : missed === true ? { missed: true as const } : {}) };
}
