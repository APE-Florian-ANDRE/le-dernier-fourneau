/** Le nœud : deux gestes portés longtemps ensemble finissent par se répondre. Le premier palier le tend, le second le défait. Le premier peut venir d'un autre héros : chaque paire a son nœud. Texte et données ; `player/noeud.ts` le joue. */
import type { ArtId, HeroId, KnotId, Profile } from '../core/types';
import { ARTS, wornArts } from './arts';
import { habit } from './habitude';

/** Ce qui tend le nœud, pour chaque geste d'un premier palier. */
export const TIES: Partial<Record<ArtId, string>> = {
  renvoi: 'Un carreau paré qui repart tend le nœud, un instant.', percee: 'Une Percée tend le nœud, un instant.', contrecoup: 'Un coup gardé du bon côté tend le nœud, un instant.', belier: 'Un Bélier tend le nœud, un instant.',
  bond: 'Un Bond en arrière tend le nœud, un instant.', encoche: 'Une esquive tend le nœud, un instant.', moulinet: 'Un Moulinet tend le nœud, un instant.', herisson: 'Un Sourd blessé sur votre garde tend le nœud, un instant.',
};
/** Ce que devient le second geste quand il le défait, et ce qu'il en coûte le reste du temps. */
export const PULLS: Partial<Record<ArtId, { text: string; cost: string }>> = {
  ronde: { text: 'Le prochain coup de côté fait alors le tour complet, sans riposte à attendre.', cost: 'Sans nœud tendu, vos coups de côté prennent plus de souffle.' },
  fente: { text: 'Le prochain estoc vaut alors une riposte, et ne coûte aucun souffle.', cost: 'Sans nœud tendu, vos estocs prennent plus de souffle.' },
  fracas: { text: 'Le prochain coup de haut en bas fait alors trembler le sol bien plus loin.', cost: 'Sans nœud tendu, vos coups levés ou abattus prennent plus de souffle.' },
  crochet: { text: 'Le Sourd que ramène le prochain Crochet reste alors sonné bien plus longtemps.', cost: 'Sans nœud tendu, vos estocs prennent plus de souffle.' },
  cloue: { text: 'Le prochain trait cloue alors même au corps, et plus longtemps.', cost: 'Sans nœud tendu, vos traits prennent plus de souffle.' },
  ricochet: { text: 'Le prochain rebond frappe alors bien plus fort que le trait lui-même.', cost: 'Sans nœud tendu, vos traits prennent plus de souffle.' },
  repli: { text: 'Le prochain Repli vous rend alors du souffle.', cost: 'Sans nœud tendu, vos estocs prennent plus de souffle.' },
  talon: { text: 'Le prochain Talon blesse alors autant que la pointe.', cost: 'Sans nœud tendu, vos estocs prennent plus de souffle.' },
};
const FIRST = Object.keys(TIES) as ArtId[], SECOND = Object.keys(PULLS) as ArtId[];
export const KNOTS: readonly KnotId[] = FIRST.flatMap((a) => SECOND.map((b): KnotId => `${a}+${b}`));
const ALL = Object.values(ARTS).flat().flatMap((t) => t.arts), named = (id: ArtId): string => ALL.find((a) => a.id === id)!.name;
const halves = (k: KnotId): [ArtId, ArtId] => k.split('+') as [ArtId, ArtId];
export const knotCard = (k: KnotId): { name: string; from: string; text: string; cost: string } => { const [a, b] = halves(k); return { name: `${named(a)} · ${named(b)}`, from: TIES[a]!, ...PULLS[b]! }; };
/** Voir `HabitRule`. On compte chaque vague tenue avec les deux gestes. */
export const KNOT_RULE = { keep: 40, from: 12, share: 0.5 } as const;
export const KNOT_TEXT = {
  title: 'Nœud', offer: 'Deux gestes se répondent', take: 'Nouer ces gestes', swap: 'Nouer ceux-ci à la place',
  now: 'Ce nœud remplacerait celui que vous avez.', where: 'Il se noue, ou non, dans la maîtrise.', asleep: 'Il dort tant que vous ne portez pas ces deux gestes.',
} as const;
type Book = Pick<Profile, 'noeuds' | 'held' | 'arts'> & Partial<Pick<Profile, 'twin' | 'learned' | 'passes'>>;
const kept = habit(KNOTS, KNOT_RULE);
/** Les paires portées en ce moment ; deux avec un palier doublé. */
export const pairsOf = (p: Book, h: HeroId): KnotId[] => { const worn = wornArts(p, h); return FIRST.filter((a) => worn.includes(a)).flatMap((a) => SECOND.filter((b) => worn.includes(b)).map((b): KnotId => `${a}+${b}`)); };
/** Celui qu'il a pris, même endormi. */
export const ownKnot = (p: Book, h: HeroId): KnotId | null => kept.worn(p.noeuds, h);
/** Celui qui joue : les deux gestes sont portés. */
export const wornKnot = (p: Book, h: HeroId): KnotId | null => { const k = ownKnot(p, h); return k && pairsOf(p, h).includes(k) ? k : null; };
/** Offert seulement si l'on porte encore les deux gestes. */
export const offeredKnot = (p: Book, h: HeroId): KnotId | null => { const k = kept.offered(p.noeuds, h); return k && pairsOf(p, h).includes(k) ? k : null; };
export function tied(p: Book, h: HeroId, waves: number): KnotId | null {
  const pairs = pairsOf(p, h); if (!pairs.length || waves <= 0) return null;
  return kept.add(p.noeuds, h, Object.fromEntries(KNOTS.map((k) => [k, pairs.includes(k) ? waves : 0])) as Record<KnotId, number>);
}
export const setKnot = (p: Book, h: HeroId, k: KnotId | null): boolean => (k !== null && offeredKnot(p, h) !== k ? false : kept.set(p.noeuds, h, k));
export const cleanKnots = (v: unknown, heroes: readonly HeroId[]): Profile['noeuds'] => kept.clean(v, heroes);
