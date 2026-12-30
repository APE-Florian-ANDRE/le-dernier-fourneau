/** Le feu tombe : une quête unique, en pleine vague. Le feu de veille s'éteint. On le refait sous les coups, ou l'on finit la nuit sans lui. Règles et textes ; `penombre.ts` joue la scène, et ce qu'il en reste les nuits d'après. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

export type GloomEnd = 'refait' | 'noir';
/** `said` : Maud en a parlé. */
export interface Gloom { did: GloomEnd; turn: number; said?: true }
/** `from` : première vague où il peut tomber, à partir de 0. `after` : secondes de vague avant. `near` : mètres où l'on souffle sur les braises. `time` : secondes pour le refaire. `lost` : ce qu'un coup reçu en reprend, en part. */
export const GLOOM = { from: 1, after: 12, fall: 2.5, near: 3.4, time: 5, lost: 0.1 } as const;
/** Le feu refait : qui passe à moins de `near` mètres s'embrase `burn` secondes, et pas de nouveau avant `again`. `flame` : sa hauteur. Les répits durent moins. */
export const VIF = { near: 3.4, burn: 4.5, again: 5, respite: 0.9, flame: 1.35 } as const;
/** Les yeux faits au noir : loin du feu, le premier coup porté à chacun compte plus. Le feu reste bas, et les soins rendent moins. */
export const NOIR = { far: 8, more: 0.5, stagger: 0.5, flame: 0.35, healing: 0.85 } as const;

/** Première nuit où il peut tomber : la deuxième, la troisième ou la quatrième. */
export const gloomFrom = (lot: number): number => 2 + Math.floor(stream(lot, 829)() * 3);
export const gloomDue = (g: Gloom | undefined, lot: number, night: number): boolean => !g && night >= gloomFrom(lot) && night <= 5;
export const gloomed = (m: NightMods, g: Gloom | undefined): NightMods => (!g ? m : g.did === 'refait' ? { ...m, respite: m.respite * VIF.respite } : { ...m, healing: m.healing * NOIR.healing });

export const GLOOM_SAID = {
  title: 'Le feu de veille tombe', seen: 'Restez contre lui pour le refaire avant la fin de la vague. Ou laissez-le mourir, et battez-vous dans le noir.',
  lit: 'Le feu est refait', litLine: 'Il brûle plus haut qu’avant. Les Sourds qui le frôlent prendront feu, chaque nuit. Il mange son bois plus vite : les répits seront plus courts.',
  dark: 'Le feu est mort', darkLine: 'Vos yeux se font au noir. Loin du feu, votre premier coup sur chacun comptera davantage. Sans chaleur, les soins vous rendront moins.',
  told: { refait: 'Le feu de veille est tombé en pleine vague, et vous l’avez refait sous leurs coups. Il brûle plus haut, et mord ceux qui le frôlent.', noir: 'Le feu de veille est tombé en pleine vague, et vous avez fini la nuit dans le noir. Ils vous voient venir trop tard.' },
  maud: {
    refait: 'Refaire un feu avec du monde sur le dos, je ne l’ai vu faire qu’une fois. Celui-là, laissez-le mordre. Et rentrez du bois.',
    noir: 'Le feu est mort et vous êtes là. Alors vous avez appris à voir sans lui. Couvrez-vous, au moins : le noir n’a jamais réchauffé personne.',
  },
} as const;
export const gloomLine = (g: Gloom | undefined): TaleLine | null => (g ? { title: GLOOM_SAID.title, text: GLOOM_SAID.told[g.did], state: 'unique' } : null);
/** Ce que Maud en dit, une fois. */
export function gloomWord(g: Gloom | undefined, who: FolkId): string | null { if (!g || g.said || who !== 'maud') return null; g.said = true; return GLOOM_SAID.maud[g.did]; }
export function cleanGloom(v: unknown): Gloom | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return (did === 'refait' || did === 'noir') && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
