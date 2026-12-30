/** Le sac du veilleur : une quête unique, en pleine nuit. Entre deux vagues, une besace scellée est posée au bord de la place. Fermée, elle pèse jusqu'à l'aube et rend plus que ce qu'elle contient ; ouverte au feu, elle nourrit tout de suite. Règles et textes ; `besace.ts` la pose et la porte. */
import { stream } from '../core/math';
import type { FolkId, Matters, NightPlace, TaleLine } from '../core/types';

export type PackEnd = 'rendu' | 'ouvert' | 'laisse';
/** `said` : le père Anselin en a parlé. */
export interface Pack { did: PackEnd; turn: number; said?: true }
/** `from` : première vague après laquelle elle paraît, à partir de 0. `breath` : part du souffle retrouvé sous son poids. `heal` : part de vie rendue par ce qu'elle contient. `reach` : mètres pour la prendre. */
export const PACK = { from: 1, breath: 0.85, heal: 0.4, reach: 2.2 } as const;
export const PACK_GOT: Partial<Matters> = { fer: 2, cuir: 3 };
/** La lampe qu'elle protégeait, plantée au feu de veille. Une fois par nuit : le héros revient au feu sous `low` de sa vie, à moins de `near` mètres, `crowd` Sourds l'y suivent, et tous ceux qui sont à moins de `radius` mètres reculent `fear` secondes. */
export const LAMP = { low: 0.35, near: 5, crowd: 2, radius: 8, fear: 2.6, push: 5 } as const;
/** Où elle est posée, en local de l'arène : loin du feu, loin des portes, et l'on y va à pied. */
export const PACK_AT: Readonly<Record<NightPlace, readonly [x: number, z: number]>> = { forge: [12.6, 6.4], neige: [-12.6, 3.4], sape: [-12.6, 8], fonte: [-12.6, 2.6], cloche: [12.6, -9.1] };

/** Première nuit où elle peut paraître : la deuxième, la troisième ou la quatrième. Tant que rien n'est joué, elle attend la suivante. */
export const packFrom = (lot: number): number => 2 + Math.floor(stream(lot, 827)() * 3);
export const packDue = (p: Pack | undefined, lot: number, night: number): boolean => !p && night >= packFrom(lot) && night <= 5;

export const PACK_SAID = {
  title: 'Le sac du veilleur', seen: 'Une besace scellée est posée au bord de la place. À la prochaine vague, ils marcheront dessus.',
  take: 'Prendre la besace', open: 'Rompre le cachet',
  got: 'La besace est sur votre dos', gotLine: 'Elle pèse : le souffle revient moins vite. Portez-la fermée jusqu’à l’aube, ou rompez le cachet près du feu, au répit.',
  opened: 'Le cachet est rompu', openedLine: 'Du pain, du cuir, un peu de fer. La lampe d’un veilleur, aussi, qui se brise en tombant.',
  left: 'La besace est perdue', leftLine: 'Ils ont marché dessus sans la voir.',
  home: 'La besace est redescendue fermée', homeLine: 'Elle gardait une lampe entière. On l’a plantée au feu de veille. Revenez-y à bout de forces, avec eux derrière vous : elle les fera reculer, une fois par nuit.',
  lamp: 'La lampe du veilleur', lampLine: 'Sa flamme se dresse. Ils reculent.',
  told: { rendu: 'Vous avez porté sa besace jusqu’à l’aube sans l’ouvrir. Sa lampe veille avec vous.', ouvert: 'Vous avez rompu le cachet au feu de veille. Son pain vous a nourri, sa lampe est en morceaux.', laisse: 'Une besace attendait au bord de la place. Elle y est restée.' },
  anselin: {
    rendu: 'Il y avait un nom sous la cire. Je l’ai lu à voix haute, et quelqu’un, au fond, s’est assis. Merci de ne pas l’avoir lu avant moi.',
    ouvert: 'On m’a rapporté un cachet rompu. Je ne vous gronde pas : le pain est fait pour qu’on le mange. Mais je ne saurai pas à qui c’était.',
    laisse: 'Ceux qui montaient veiller avant vous scellaient leur sac. Je les attends encore, ces sacs. Il en manque un.',
  },
} as const;
export const packLine = (p: Pack | undefined): TaleLine | null => (p ? { title: PACK_SAID.title, text: PACK_SAID.told[p.did], state: 'unique' } : null);
/** Ce que le père Anselin en dit, une fois. */
export function packWord(p: Pack | undefined, who: FolkId): string | null { if (!p || p.said || who !== 'anselin') return null; p.said = true; return PACK_SAID.anselin[p.did]; }
export function cleanPack(v: unknown): Pack | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return (did === 'rendu' || did === 'ouvert' || did === 'laisse') && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
