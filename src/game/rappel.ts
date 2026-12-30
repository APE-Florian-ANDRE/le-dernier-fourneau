/** La vague de trop : une seule fois par partie, la dernière vague tombe et ceux qui restent s'en vont avec un bien du village. On les laisse partir, ou l'on frappe le fer pour qu'ils reviennent. Règles et textes. */
import { stream } from '../core/math';
import type { Matters, TaleLine, WaveSpec } from '../core/types';

/** `repris` : la vague est tombée. `perdu` : c'est le héros. `laisse` : on ne les a pas rappelés. */
export type RecallEnd = 'repris' | 'perdu' | 'laisse';
export interface Recall { did: RecallEnd }
/** Pendant la nuit : proposé, accepté, ou déjà repris. */
export type RecallNow = 'offre' | 'prise' | 'repris';
export const RECALL = { /** Part de l'or ramassé que perd celui qui tombe. */ loss: 0.5, shards: 2, matter: 6 } as const;

interface Loot { line: string; got: Partial<Matters>; back: string; gone: string }
export const LOOTS: readonly Loot[] = [
  { line: 'Ils redescendent avec le fer de Maud.', got: { fer: RECALL.matter }, back: 'Le fer de Maud est remonté avec vous. Elle vous en laisse une bonne part.', gone: 'Le fer de Maud est sous la montagne, à présent.' },
  { line: 'Ils redescendent avec les peaux mises à sécher pour l’hiver.', got: { cuir: RECALL.matter }, back: 'Les peaux sont de nouveau à sécher. On vous en a mis de côté.', gone: 'Les peaux sont restées sous la montagne. L’hiver se passera sans.' },
  { line: 'Ils redescendent avec la résine des veilleurs.', got: { resine: RECALL.matter }, back: 'La résine des veilleurs est revenue au village. On vous en a gardé.', gone: 'La résine des veilleurs brûle ailleurs, si elle brûle.' },
];
export const RECALL_SAID = {
  title: 'Ils s’en vont', ask: 'Rappelez-les et ils reviendront, plus rudes qu’avant. Si vous tombez, la nuit tiendra, mais la moitié de l’or ramassé sera perdue.',
  won: 'Repris', fell: 'Ils repartent sans vous', fellLine: 'Ils ont tout gardé, et la moitié de l’or de la nuit.', let: 'Vous les avez laissés partir', quest: 'La vague de trop',
} as const;

/** La nuit où cela arrive : la deuxième, la troisième ou la quatrième. */
export const recallNight = (lot: number): number => 2 + Math.floor(stream(lot, 727)() * 3);
export const lootOf = (lot: number): Loot => LOOTS[Math.floor(stream(lot, 733)() * LOOTS.length)]!;
const g = (kind: WaveSpec['groups'][number]['kind'], count: number, delay = 0): WaveSpec['groups'][number] => ({ kind, count, delay });
/** Plus rude que la dernière vague de la nuit, et serrée : ils reviennent tous ensemble (`CALLBACK` du directeur). */
const BACK: Readonly<Record<number, WaveSpec['groups']>> = {
  2: [g('piocheur', 6), g('rodeur', 8, 4), g('arbaletrier', 3, 9), g('piocheur', 7, 14), g('rodeur', 6, 20)],
  3: [g('piocheur', 7), g('fouisseur', 4, 4), g('rodeur', 8, 9), g('arbaletrier', 3, 14), g('piocheur', 6, 20)],
  4: [g('enclume', 2), g('piocheur', 7, 4), g('rodeur', 8, 9), g('fouisseur', 3, 15), g('enclume', 1, 21)],
};
export const recallWave = (night: number): WaveSpec | null => (BACK[night] ? { title: 'La vague de trop', line: 'Ils ont fait demi-tour.', gates: ['col', 'galerie'], groups: BACK[night] } : null);

/** Titre et phrase, pour le bilan. */
export const recallNews = (did: RecallEnd, lot: number): readonly [string, string] => {
  const l = lootOf(lot); return did === 'repris' ? [RECALL_SAID.won, l.back] : [did === 'perdu' ? RECALL_SAID.fell : RECALL_SAID.let, l.gone];
};
export const recallLine = (r: Recall | undefined, lot: number): TaleLine | null => (r ? { title: RECALL_SAID.quest, text: recallNews(r.did, lot)[1], state: 'unique' } : null);
export function cleanRecall(v: unknown): Recall | null {
  const did = typeof v === 'object' && v !== null ? (v as Record<string, unknown>).did : null; return did === 'repris' || did === 'perdu' || did === 'laisse' ? { did } : null;
}
