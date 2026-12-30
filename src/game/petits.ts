/** Les petits pas : un matin, Tobin manque. Deux pistes partent du portail, la sienne et une plus grande, et la neige les couvre. On n'en suit qu'une. Règles et textes ; `sente.ts` joue la scène. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

export type StrayEnd = 'petits' | 'grands' | 'neige';
/** `did` : Tobin retrouvé, la lampe prise, ou personne avant la neige. `said` : Tobin en a reparlé. */
export interface Stray { did: StrayEnd; turn: number; said?: true }
/** `from`, `to` : heures où l'on part encore à sa recherche. `near` : mètres du départ et de la fourche. `time` : secondes avant que tout soit couvert. */
export const STRAY = { from: 6, to: 15, near: 3.4, time: 145 } as const;
/** Retrouvé, il apprend à compter leurs pas : leurs coups s'annoncent un peu plus tôt, et il mange pour deux. */
export const COUNTED = { windup: 1.04, food: 0.7 } as const;
/** Sa lampe éclaire les plus forts : ils valent davantage, et ils viennent. */
export const LIT = { elite: 0.05, xp: 1.1 } as const;

/** Nuits tenues avant que cela arrive : deux, trois ou quatre, selon la partie. */
export const strayFrom = (lot: number): number => 2 + Math.floor(stream(lot, 839)() * 3);
/** De quel côté partent les pas. */
export const strayWay = (lot: number): 0 | 1 => (stream(lot, 853)() < 0.5 ? 0 : 1);
export const strayDue = (s: Stray | undefined, lot: number, won: number): boolean => !s && won >= strayFrom(lot);
export const strayHour = (h: number): boolean => h >= STRAY.from && h < STRAY.to;
export const strayed = (m: NightMods, s: Stray | undefined): NightMods => (s?.did === 'petits' ? { ...m, windup: m.windup * COUNTED.windup, food: m.food * COUNTED.food } : s?.did === 'grands' ? { ...m, eliteChance: m.eliteChance + LIT.elite, xp: m.xp * LIT.xp } : m);

export const STRAY_SAID = {
  title: 'Tobin n’est pas rentré', news: 'Personne ne l’a vu ce matin. Son chien attend au portail, devant des pas dans la neige. Elle tombe encore.',
  fork: 'Les pas se séparent', forkLine: 'Les petits partent d’un côté, les grands de l’autre. La neige ne vous laissera pas suivre les deux.',
  over: 'La neige a tout couvert', overLine: 'Tobin est rentré seul, les bottes trempées. Il ne dit pas d’où il vient.',
  lamp: 'La lampe plantée', thanks: 'Rentrons', keep: 'La garder',
  found: 'Chut. Il est passé par là, cette nuit, tout droit, sans un bruit. Je l’ai suivi, et après j’ai eu peur. Mais j’ai compté ses pas ! Ils font toujours pareil, avant de frapper. Je te montre, si tu me gardes du pain.',
  foundRule: 'Leurs coups s’annonceront un peu plus longtemps. Il y aura moins à manger dans les nuits.',
  took: 'Les grands pas s’arrêtent là, tournés vers les maisons. Quelqu’un est resté longtemps à regarder les fenêtres. Il a laissé sa lampe, plantée droit, encore tiède.',
  tookRule: 'À sa lumière, chaque Sourd vous apprendra davantage. Les plus forts la verront aussi, et ils monteront plus nombreux.',
  told: {
    petits: 'Tobin avait suivi quelqu’un dans la neige, et vous avez suivi Tobin. Il vous a appris à compter leurs pas, contre du pain.',
    grands: 'Deux pistes partaient du portail. Vous avez suivi les grands pas, et gardé la lampe de qui regardait les fenêtres. Tobin est rentré seul.',
    neige: 'Deux pistes partaient du portail, un matin. La neige les a couvertes avant vous.',
  },
  tobin: {
    petits: 'Tu comptes, là-haut ? Moi je compte ici, en même temps que toi. Comme ça, on est deux.',
    grands: 'Tu as suivi les grands pas. Je t’ai entendu passer. J’ai compté jusqu’au bout de ce que je sais, et puis je suis rentré.',
  },
} as const;
export const strayLine = (s: Stray | undefined): TaleLine | null => (s ? { title: 'Deux pistes dans la neige', text: STRAY_SAID.told[s.did], state: 'unique' } : null);
/** Ce que Tobin en dit, une fois, à partir du retour suivant s'il a été retrouvé. */
export function strayWord(s: Stray | undefined, who: FolkId, turn: number): string | null {
  if (!s || s.said || who !== 'tobin' || s.did === 'neige' || (s.did === 'petits' && s.turn === turn)) return null; s.said = true; return STRAY_SAID.tobin[s.did];
}
export function cleanStray(v: unknown): Stray | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return (did === 'petits' || did === 'grands' || did === 'neige') && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
