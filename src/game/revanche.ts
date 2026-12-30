/** La revanche : un champion battu redescend, et l'on mise un geste de son héros contre le sien. Texte et données ; `modes/duel.ts` joue le duel, le salon demande la mise. */
import { stream } from '../core/math';
import type { FolkId, Grudge, GrudgeEnd, HeroId, Profile, StakeId, StakeView, TaleLine, Thrust } from '../core/types';
import { accentCard, wornAccent } from './accent';
import { WEAPON_NAME } from './cards';
import { APPUIS, wornAppui } from './appui';
import { FLOWS, wornFlow } from './elan';
import { SIGNALS, wornOrder } from './ordre';
import { PLIS, wornPli } from './pli';
import { WHATS, WHENS } from './tour';

/** La botte de chaque champion : un moment, un effet, joués comme un tour de main. Le prix est celui de l'effet. */
export interface Botte extends Thrust { name: string; /** Qui l'a montrée. */ from: string }
export const BOTTES: Readonly<Record<string, Botte>> = {
  perrine: { name: 'Le coup de soufflet', from: 'Perrine Lagoutte', on: 'parade', what: 'elan' },
  nielle: { name: 'Le pas du col', from: 'Nielle Corvaz', on: 'esquive', what: 'elan' },
  come: { name: 'La charge du portefaix', from: 'Côme Brandevin', on: 'bourrade', what: 'ecart' },
  solenne: { name: 'Le remous', from: 'Solenne Ravier', on: 'blessure', what: 'ecart' },
  mahaut: { name: 'La réponse prête', from: 'Mahaut Ferrecroix', on: 'parade', what: 'reprise' },
  gaspard: { name: 'La seconde trempe', from: 'Gaspard Lorme', on: 'blessure', what: 'ecorce' },
  yselt: { name: 'Le nœud d’assurance', from: 'Yselt Crampon', on: 'esquive', what: 'ecorce' },
  hersande: { name: 'Le tisonnier', from: 'Hersande Tisonnier', on: 'coup', what: 'braises' },
};
export const REVANCHE = {
  title: 'La revanche', row: 'Veut sa revanche', call: 'Quelqu’un vous demande à la Fosse',
  line: 'Vous m’avez fait tomber, et j’y pense encore. On remet ça. Cette fois, chacun met un de ses gestes au milieu.',
  yours: 'Que mettez-vous en jeu ?', risk: 'Si vous perdez, ce geste s’oublie. Il faudra le refaire longtemps pour qu’il revienne.', leave: 'Quitter le duel, c’est le perdre.',
  his: 'En face', replaces: 'Cette botte prendra la place de celle que vous portez.',
  later: 'Pas aujourd’hui', never: 'Refuser pour de bon', sure: 'Oui, refuser. On ne vous le redemandera pas.', bare: 'Ce héros n’a encore aucun geste à mettre en jeu.',
  won: 'Botte apprise', lost: 'Geste perdu', drawn: 'Personne n’a gagné : votre mise tient toujours.', name: 'Botte',
  gone: 'Refaites-le souvent, et il reviendra.', versus: 'Chacun son geste. Le mien est prêt.',
} as const;
/** Nuits tenues avant qu'un champion s'en souvienne : deux ou trois, selon la partie. */
export const grudgeFrom = (lot: number): number => 2 + Math.floor(stream(lot, 761)() * 2);

export const STAKES: Readonly<Record<StakeId, { title: string; read(p: Profile, h: HeroId): { name: string; text: string } | null }>> = {
  pli: { title: 'Pli', read: (p, h) => { const id = wornPli(p, h); return id && PLIS[id]; } },
  appui: { title: 'Appui', read: (p, h) => { const id = wornAppui(p, h); return id && APPUIS[id]; } },
  accent: { title: 'Accent', read: (p, h) => { const id = wornAccent(p, h); return id && accentCard(p, h, id); } },
  elan: { title: 'Élan', read: (p, h) => { const id = wornFlow(p, h); return id && FLOWS[id]; } },
  ordre: { title: 'Arme à l’ordre', read: (p, h) => { const o = wornOrder(p, h); return o && { name: WEAPON_NAME[o.id], text: SIGNALS[o.by].text }; } },
};
export const STAKE_IDS = Object.keys(STAKES) as StakeId[];
const BOOK = { pli: 'plis', appui: 'appuis', accent: 'accents', elan: 'elans', ordre: 'ordres' } as const satisfies Record<StakeId, keyof Profile>;
export const stakesOf = (p: Profile, h: HeroId): StakeView[] => STAKE_IDS.flatMap((id) => { const s = STAKES[id].read(p, h); return s ? [{ id, title: STAKES[id].title, name: s.name, text: s.text }] : []; });

export const botteOf = (p: Pick<Profile, 'bottes'>, h: HeroId): Botte | null => BOTTES[p.bottes[h] ?? ''] ?? null;
export const botteText = (b: Thrust): string => [`${WHENS[b.on].text} :`, WHATS[b.what].text].join(' ');
export const botteCost = (b: Thrust): string => WHATS[b.what].cost;
/** Le dernier champion battu, s'il a de quoi demander sa revanche, et si le héros a de quoi miser. */
export function grudgeOf(p: Profile, done: Grudge | undefined, lot: number): string | null {
  const who = p.arena.beaten.filter((id) => BOTTES[id]).at(-1); return !done && who && p.nightsWon >= grudgeFrom(lot) && stakesOf(p, p.hero).length ? who : null;
}
/** Solde la mise : la botte s'apprend, ou le geste s'oublie avec tout ce qui y menait. */
export function settleStake(p: Profile, who: string, id: StakeId, won: boolean): GrudgeEnd | null {
  const h = p.hero, b = BOTTES[who], s = STAKES[id].read(p, h); if (!b || !s) return null;
  if (won) { p.bottes[h] = who; return { won, name: b.name, text: botteText(b), cost: botteCost(b) }; }
  delete p[BOOK[id]][h]; return { won, name: s.name, text: REVANCHE.gone };
}
const TOLD = { gagnee: 'Vous avez remis votre geste en jeu, et gagné celui d’en face.', perdue: 'Vous avez remis un geste en jeu, et la Fosse l’a gardé.', refusee: 'Vous n’avez pas répondu à la revanche.' } as const;
export const grudgeLine = (g: Grudge | undefined): TaleLine | null => (g ? { title: REVANCHE.title, text: TOLD[g.end], state: 'unique' } : null);
/** Tobin regarde depuis l'escalier. Une fois. */
export function grudgeWord(g: Grudge | undefined, who: FolkId): string | null {
  if (!g || g.said || who !== 'tobin' || g.end === 'refusee') return null; g.said = true;
  return g.end === 'gagnee' ? 'On t’a montré une botte, en bas ? Refais-la, pour voir. Doucement, je veux comprendre.' : 'On dit que tu as laissé un geste à la Fosse. Moi, quand j’oublie un nœud, je le refais jusqu’au soir. Ça revient.';
}
const known = (id: string): boolean => Object.keys(BOTTES).includes(id);
export function cleanGrudge(v: unknown): Grudge | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, who, end, said } = v as Record<string, unknown>, e = (Object.keys(TOLD) as Grudge['end'][]).find((k) => k === end);
  return typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 && typeof who === 'string' && known(who) && e ? { turn, who, end: e, ...(said === true ? { said: true as const } : {}) } : null;
}
export function cleanBottes(v: unknown, heroes: readonly HeroId[]): Profile['bottes'] {
  const out: Profile['bottes'] = {}; if (typeof v !== 'object' || v === null) return out;
  for (const h of heroes) { const id = (v as Record<string, unknown>)[h]; if (typeof id === 'string' && known(id)) out[h] = id; }
  return out;
}
