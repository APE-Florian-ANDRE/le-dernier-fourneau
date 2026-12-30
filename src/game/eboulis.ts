/** Les coups sous les pierres : une quête unique qui se joue à l'oreille. Le talus a glissé, on frappe sous deux tas, et l'on n'a le temps que pour un. Les Sourds n'entendent pas : si l'on toque, seul un vivant répond. Textes et données ; `road/eboulis.ts` fait frapper. */
import { stream } from '../core/math';
import type { FolkId, TaleLine } from '../core/types';

/** 0 Blaise dégagé, 1 le Sourd dégagé, 2 personne. `at` : le tas ouvert. `said` : le père Anselin en a parlé. */
export interface Slide { did: 0 | 1 | 2; turn: number; at?: 0 | 1; said?: true }
/** Nuits tenues avant ce soir-là : deux ou trois, selon la partie. */
export const slideFrom = (lot: number): number => 2 + Math.floor(stream(lot, 797)() * 2);
export const slideDue = (s: Slide | undefined, lot: number, won: number, busy: boolean): boolean => !s && !busy && won >= slideFrom(lot);
/** Le tas où l'on est vivant. */
export const aliveUnder = (lot: number): 0 | 1 => (stream(lot, 809)() < 0.5 ? 0 : 1);
/** Secondes entre deux séries, et entre deux coups d'une série ; coups d'une série, d'eux-mêmes et du héros ; secondes avant qu'on lui réponde. `hear` : mètres d'où l'on entend. */
export const KNOCK = { every: [3.4, 4.1], beat: 0.42, plain: 2, ours: 3, reply: 1.5, hear: 26 } as const;
/** Ce que gardait celui qu'on n'aurait pas dû dégager. */
export const HOARD = { fer: 4 } as const;
export const SLIDE = {
  title: 'Les coups sous les pierres', far: 'Le talus a glissé sur le chemin. On frappe sous un tas de pierres, et sous l’autre aussi.',
  heap: 'Un tas de pierres', ask: 'On frappe là-dessous, à petits coups. Si vous dégagez ce tas, l’autre finira de glisser.', rule: 'Les Sourds frappent aussi, mais ils n’entendent rien. Qui vous entend vous répondra.',
  choices: ['Toquer trois fois, et écouter', 'Dégager ce tas', 'Le laisser'],
  other: 'L’autre tas a glissé', saved: 'Quelqu’un se redresse, couvert de poussière. De l’autre côté, on ne frappe plus.',
  wrong: 'Ce n’était pas un vivant', wrongLine: 'Il se lève. De l’autre côté, on ne frappe plus.', hoard: 'Il était assis sur de la ferraille', hoardLine: 'Vous la prenez. Personne d’autre ne viendra la chercher.',
  name: 'Blaise',
  thanks: ['Trois coups. J’ai compté trois coups, et j’ai su qu’il y avait quelqu’un.', 'J’ai passé la nuit à écouter la terre. Les bêtes d’en dessous grattent, s’arrêtent, puis sautent. Criez quand elles s’arrêtent : elles sortiront de travers.'],
  after: ['Je dégage. Une pierre après l’autre, c’est tout ce que je sais faire.', 'Celles qui creusent sortent de travers, maintenant ? Alors ça valait la nuit.'],
  told: ['Vous avez dégagé Blaise. Les Fouisseurs sortent de terre en chancelant.', 'Vous avez dégagé un Sourd. Sous l’autre tas, quelqu’un vous attendait.', 'On frappait sous deux tas de pierres. Vous n’en avez ouvert aucun.'],
  anselin: ['Blaise est venu allumer un cierge. Un seul, pour vous. Je l’ai mis devant.', 'On a retrouvé quelqu’un sous le talus, ce matin. J’ai dit les mots. Je ne vous demande rien.', 'Il paraît qu’on frappait, sous le talus. On n’y frappe plus.'],
} as const;
export const slideLine = (s: Slide | undefined): TaleLine | null => (s ? { title: SLIDE.title, text: SLIDE.told[s.did], state: 'unique' } : null);
/** Ce que le père Anselin en dit, une fois. */
export function slideWord(s: Slide | undefined, who: FolkId): string | null { if (!s || s.said || who !== 'anselin') return null; s.said = true; return SLIDE.anselin[s.did]; }
export function cleanSlide(v: unknown): Slide | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, at, said } = v as Record<string, unknown>;
  return (did === 0 || did === 1 || did === 2) && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn, ...(did !== 2 && (at === 0 || at === 1) ? { at } : {}), ...(said === true ? { said: true as const } : {}) } : null;
}
