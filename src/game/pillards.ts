/** Deux pillards : une quête unique qui se décide en courant. Un soir de départ, deux Sourds s'enfuient avec ce qu'ils ont pris au village, chacun de son côté. Texte et données ; `road/pillards.ts` les fait courir. */
import { stream } from '../core/math';
import type { FolkId, TaleLine } from '../core/types';

/** 0 rendu, 1 gardé ; absent : perdu. `said` : Maud en a parlé. */
export interface Raid { turn: number; outils?: 0 | 1; simples?: 0 | 1; said?: true }
export type Bag = 'outils' | 'simples';
/** Couchant, levant. */
export const BAGS: readonly [Bag, Bag] = ['outils', 'simples'];
/** Nuits tenues avant ce soir-là : deux ou trois, selon la partie. */
export const raidFrom = (lot: number): number => 2 + Math.floor(stream(lot, 739)() * 2);
export const raidDue = (r: Raid | undefined, lot: number, won: number, busy: boolean): boolean => !r && !busy && won >= raidFrom(lot);
/** Coffres réglés par Maud, or des bocaux, fer de plus par tas, part de vie rendue au premier répit. */
export const RAID_PAY = { chests: 2, gold: 60, iron: 1, balm: 0.2 } as const;
interface Sack { name: string; ask: string; give: string; keep: string; choices: readonly [string, string]; reply: readonly [string, string]; told: readonly [string, string]; lost: string }
export const RAID = {
  title: 'Deux pillards', far: 'Ils remontent du village, un sac sur le dos chacun. Au couchant, les outils de Maud. Au levant, les bocaux de la rebouteuse. Vous n’en rattraperez sans doute qu’un.',
  gone: 'Il est passé', goneLine: 'Il a gagné la montagne, avec ce qu’il portait.', down: 'Son sac est tombé', downLine: 'Regardez ce qu’il y a dedans.', downOther: 'L’autre l’a entendu tomber. Il court plus vite.', later: 'Plus tard',
  balm: 'Le remède de la rebouteuse', balmLine: 'Un bocal, glissé dans votre sac avant le départ. Vous respirez mieux.',
  sacks: {
    outils: {
      name: 'Le sac de Maud', ask: 'Des pinces, trois marteaux, un tablier roulé serré. Les manches sont creusés à la forme de sa main.',
      give: 'Les rendre : Maud paiera deux coffres pour vous.', keep: 'Les garder : chaque tas de ferraille vous donnera une mesure de fer de plus, pour toujours.', choices: ['Les rendre à Maud', 'Les garder'],
      reply: ['Vous refermez le sac et vous le posez bien en vue. Quelqu’un le redescendra.', 'La pince mord bien. Vous repoussez le tablier sous la neige, du bout du pied.'],
      told: ['Vous avez rendu ses outils à Maud.', 'Vous avez gardé les outils de Maud. Elle les cherche encore.'], lost: 'Les outils de Maud sont partis dans la montagne.',
    },
    simples: {
      name: 'Le sac de la rebouteuse', ask: 'Des bocaux emmaillotés dans du lin. Un seul a cassé. Sur chaque couvercle, un nom et un hiver. Au fond, une bourse : ce que chacun a pu payer.',
      give: 'Les rendre : à chaque nuit, elle vous préparera de quoi vous remettre au premier répit.', keep: 'Prendre la bourse, et laisser les bocaux au gel. L’or tout de suite.', choices: ['Les rendre à la rebouteuse', 'Prendre la bourse'],
      reply: ['Vous calez les bocaux un par un et vous posez le sac bien en vue. Quelqu’un le redescendra.', 'Vous comptez en marchant. Derrière vous, un premier bocal éclate au gel.'],
      told: ['Vous avez rendu ses bocaux à la rebouteuse. Elle en garde un pour vous.', 'Vous avez pris la bourse de la rebouteuse, et laissé ses bocaux au gel.'], lost: 'Les bocaux de la rebouteuse sont partis dans la montagne.',
    },
  } satisfies Record<Bag, Sack>,
  maud: ['Mes pinces, mes marteaux, et mon tablier plié. J’ai réglé deux coffres chez le père Anselin. Ne discutez pas.', 'On m’a pris mes outils. J’en ai emprunté d’autres, et ils tirent à gauche. Vous n’auriez rien vu, sur le chemin ?', 'On m’a pris mes outils. J’en ai emprunté d’autres, et ils tirent à gauche. Il paraît que vous avez couru.'],
} as const;
export const raidLine = (r: Raid | undefined): TaleLine | null => (r ? { title: RAID.title, text: BAGS.map((b) => { const did = r[b], s = RAID.sacks[b]; return did === undefined ? s.lost : s.told[did]; }).join(' '), state: 'unique' } : null);
/** Ce que Maud en dit, une fois. */
export function raidWord(r: Raid | undefined, who: FolkId): string | null { if (!r || r.said || who !== 'maud') return null; r.said = true; return RAID.maud[r.outils ?? 2]; }
/** Fer de plus par tas de ferraille. */
export const pickedIron = (r: Raid | undefined): number => (r?.outils === 1 ? RAID_PAY.iron : 0);
export function cleanRaid(v: unknown): Raid | null {
  if (typeof v !== 'object' || v === null) return null; const { turn, outils, simples, said } = v as Record<string, unknown>, did = (k: unknown): k is 0 | 1 => k === 0 || k === 1;
  return typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { turn, ...(did(outils) ? { outils } : {}), ...(did(simples) ? { simples } : {}), ...(said === true ? { said: true as const } : {}) } : null;
}
