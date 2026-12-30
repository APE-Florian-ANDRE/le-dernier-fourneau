/** Les pas derrière : une quête unique du retour. Un Sourd suit le héros sur le chemin, et s'arrête dès qu'on le regarde. On le mène jusqu'au portail, on le laisse s'asseoir, ou on le fait fuir. Règles et textes ; `road/suivi.ts` joue la scène. */
import { stream } from '../core/math';
import type { FolkId, Matters, NightMods, TaleLine } from '../core/types';

export type FollowEnd = 'mene' | 'assis' | 'chasse';
/** `at` : où il s'est assis, en local du chemin. `said` : Lise en a parlé. */
export interface Follow { did: FollowEnd; turn: number; at?: readonly [x: number, z: number]; said?: true }
/** Ce qu'il lâche en fuyant. */
export const DROPPED: Partial<Matters> = { fer: 4, cuir: 2 };
const PRICE = { mene: { windup: 1.05, count: 1.05 }, assis: { respite: 1.1, gold: 0.95 }, chasse: { windup: 0.98 } } as const satisfies Record<FollowEnd, Partial<NightMods>>;

/** Nuits tenues avant qu'il suive : une, deux ou trois selon la partie. */
export const followFrom = (lot: number): number => 1 + Math.floor(stream(lot, 859)() * 3);
export const followDue = (f: Follow | undefined, lot: number, won: number): boolean => !f && won >= followFrom(lot);
export function followed(m: NightMods, f: Follow | undefined): NightMods {
  if (!f) return m; const out: NightMods = { ...m }; for (const [k, v] of Object.entries(PRICE[f.did]) as ['gold', number][]) out[k] = m[k] * v; return out;
}

export const FOLLOW = {
  title: 'Des pas derrière vous', seen: 'On vous suit dans la neige, et l’on s’arrête dès que vous regardez. Marchez jusqu’au portail sans vous retourner, et il ira jusque-là. Regardez-le sans bouger, et il s’arrêtera pour de bon. Allez vers lui, et il s’enfuira.',
  wary: 'Il hésite', waryLine: 'Encore un regard en marchant, et il s’en ira.',
  led: 'Il s’arrête au portail', ledLine: 'Il pose son masque au pied du portail, et repart par les sapins. D’autres le verront : ils viendront plus nombreux, et beaucoup hésiteront avant de frapper.',
  sat: 'Il s’est assis dans la neige', satLine: 'Il ne vous suivra plus. Vous lui laisserez un peu de ce que vous gagnez, et les Sourds attendront plus longtemps entre deux vagues, comme s’ils l’écoutaient.',
  gone: 'Il s’enfuit', goneLine: 'Il a lâché ce qu’il portait, là où il se tenait. Il dira aux autres comment vous bougez : ils frapperont un peu plus vite.',
  mask: 'Le masque du portail', maskLine: 'Il est posé bien droit, tourné vers la montagne. Personne au village n’a osé y toucher.',
  man: 'Celui qui s’est assis', manLine: 'Il regarde vers le village, l’arme posée à côté de lui. Il ne lève pas la tête quand on passe. Il écoute peut-être les pas.',
  told: {
    mene: 'Sur le chemin du retour, un Sourd a marché derrière vous jusqu’au portail. Vous n’avez pas regardé en arrière. Il y a laissé son masque.', assis: 'Sur le chemin du retour, un Sourd vous suivait. Vous l’avez regardé, et il s’est assis. Il y est encore.', chasse: 'Sur le chemin du retour, un Sourd vous suivait. Il s’est enfui, et a lâché ce qu’il portait.',
  },
  lise: {
    mene: 'Il y avait deux traces devant le portail, ce matin. Les vôtres entrent. Les autres s’arrêtent, et repartent. J’ai compté deux fois.',
    assis: 'Je monte lui porter du pain. Il ne le mange pas devant moi. Le lendemain, il n’y est plus.',
    chasse: 'J’ai vu courir quelqu’un, là-haut, au petit jour. Il se retournait tout le temps. On ne se retourne pas quand on veut faire du mal.',
  },
} as const;
export const followLine = (f: Follow | undefined): TaleLine | null => (f ? { title: FOLLOW.title, text: FOLLOW.told[f.did], state: 'unique' } : null);
/** Ce que Lise en dit, une fois. */
export function followWord(f: Follow | undefined, who: FolkId): string | null { if (!f || f.said || who !== 'lise') return null; f.said = true; return FOLLOW.lise[f.did]; }
export function cleanFollow(v: unknown): Follow | null {
  if (typeof v !== 'object' || v === null) return null; const { did, turn, at, said } = v as Record<string, unknown>;
  if ((did !== 'mene' && did !== 'assis' && did !== 'chasse') || typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0 || turn > 1e6) return null;
  const ok = Array.isArray(at) && at.length === 2 && at.every((n) => typeof n === 'number' && Math.abs(n) <= 44); if (did === 'assis' && !ok) return null;
  return { did, turn, ...(did === 'assis' ? { at: [(at as number[])[0]!, (at as number[])[1]!] as const } : {}), ...(said === true ? { said: true as const } : {}) };
}
