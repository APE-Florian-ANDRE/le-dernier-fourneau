/** Le captif : une quête unique, en pleine vague. Un Sourd traverse la place en poussant Hughes, le charretier, devant lui. L'abattre de dos le délivre, frapper de face porte sur Hughes, et le laisser passer vide un peu la vague. Règles et textes ; `rapt.ts` joue la scène, et la longe qui en reste. */
import { stream } from '../core/math';
import type { FolkId, NightMods, TaleLine } from '../core/types';

export type CaptiveEnd = 'sauve' | 'blesse' | 'laisse';
/** `said` : Lise en a parlé. */
export interface Captive { did: CaptiveEnd; turn: number; said?: true }
/** `from` : première vague où ils peuvent passer, à partir de 0. `after` : secondes de vague avant. `hp` : vie du geôlier, sur celle d'un Rôdeur. `pace` : son pas, en part de sa course. `ahead` : mètres de Hughes devant lui. `front` : ce qui compte comme de face, en cosinus. `trail` : Sourds qui les suivent dehors. */
export const RAPT = { from: 1, after: 6, hp: 2.2, pace: 0.36, span: 80, reach: 42, ahead: 0.95, front: 0.3, trail: 3, run: 2.3, limp: 1.15, stride: 1.15, near: 2.1 } as const;
/** La longe tendue près du feu : distance au feu, demi-largeur, épaisseur où l'on s'y prend, secondes à chanceler. */
export const LONGE = { out: 3.4, half: 1.3, deep: 0.4, stagger: 1.9 } as const;
const PRICE = { sauve: { food: 0.9 }, blesse: { windup: 1.04, healing: 0.92 }, laisse: { gold: 1.12, foeSpeed: 1.03 } } as const satisfies Record<CaptiveEnd, Partial<NightMods>>;

/** Première nuit où ils peuvent passer : la deuxième, la troisième ou la quatrième. */
export const captiveFrom = (lot: number): number => 2 + Math.floor(stream(lot, 857)() * 3);
export const captiveDue = (c: Captive | undefined, lot: number, night: number): boolean => !c && night >= captiveFrom(lot) && night <= 5;
export function captived(m: NightMods, c: Captive | undefined): NightMods {
  if (!c) return m; const out: NightMods = { ...m }; for (const [k, v] of Object.entries(PRICE[c.did]) as ['food', number][]) out[k] = m[k] * v; return out;
}

export const RAPT_SAID = {
  title: 'Ils emmènent Hughes', seen: 'Un Sourd pousse le charretier devant lui, vers une autre porte. Frappez-le de dos ou de côté : de face, Hughes prendrait le coup. Si vous les laissez passer, d’autres pourraient partir avec eux.',
  struck: 'Votre coup a porté sur Hughes', struckLine: 'Il marchait devant. Passez derrière.',
  free: 'Hughes est libre', freeLine: 'Il a gardé la longe qui le tenait. Il la tend près du feu de veille : chaque nuit, les Sourds s’y prendront les pieds. Il ne roulera plus de nuit, et les provisions seront plus maigres.',
  hurt: 'Hughes est libre, et blessé', hurtLine: 'Les Sourds ont vu votre lame passer par lui : ils hésiteront un peu avant de frapper. La rebouteuse le garde, et il lui restera moins de remèdes pour vous.',
  gone: 'Ils ont emmené Hughes', followed: 'D’autres les ont suivis dehors.', goneLine: 'Il rentrera seul, au matin. Il saura où ils cachent ce qu’ils prennent, et eux connaîtront son raccourci.',
  told: {
    sauve: 'Un Sourd emmenait Hughes en pleine vague. Vous l’avez délivré, et sa longe est tendue près du feu.', blesse: 'Un Sourd emmenait Hughes en pleine vague. Vous l’avez délivré, mais votre lame est passée par lui.',
    laisse: 'Un Sourd emmenait Hughes en pleine vague. Vous les avez laissés passer. Il est rentré seul, au matin.',
  },
  lise: {
    sauve: 'Hughes raconte sa nuit à qui veut l’entendre. À chaque fois, le Sourd est plus grand. Vous, vous ne changez pas.',
    blesse: 'Hughes dit que c’est le Sourd qui l’a coupé. Il le dit en regardant ailleurs. Je n’ai rien demandé de plus.',
    laisse: 'Hughes est rentré par le col, sans ses bottes. Il m’a demandé si quelqu’un l’avait vu passer. J’ai dit que je comptais les feux, pas les gens.',
  },
} as const;
export const captiveLine = (c: Captive | undefined): TaleLine | null => (c ? { title: RAPT_SAID.title, text: RAPT_SAID.told[c.did], state: 'unique' } : null);
/** Ce que Lise en dit, une fois. */
export function captiveWord(c: Captive | undefined, who: FolkId): string | null { if (!c || c.said || who !== 'lise') return null; c.said = true; return RAPT_SAID.lise[c.did]; }
export function cleanCaptive(v: unknown): Captive | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, said } = v as Record<string, unknown>;
  return (did === 'sauve' || did === 'blesse' || did === 'laisse') && typeof turn === 'number' && Number.isInteger(turn) && turn >= 0 && turn <= 1e6 ? { did, turn, ...(said === true ? { said: true as const } : {}) } : null;
}
