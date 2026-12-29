/** L'expédition : trois feux dans la même nuit, à pied de l'un à l'autre, sans rentrer. Mêmes cartes, mêmes blessures. Données et fonctions pures. */
import { stream } from '../core/math';
import type { Matters, NightSpec } from '../core/types';

/** `code` : son numéro pour `startNight`. `after` : nuits tenues avant qu'elle s'ouvre. `gold`, `shards` : à chaque feu tenu, mis à l'abri aussitôt.
 * `hard` : dureté en plus, le héros gardant ses cartes d'un feu à l'autre. `food` : part des vivres habituels.
 * `cards` : cartes gagnées à répéter ses gestes. `hours` : heure qu'il est en repartant. */
export const TRIP = { code: 8, after: 4, legs: 3, waves: 4, /** Au dernier feu : moins de vagues, puis la Fondeuse. */ last: 3, chief: 'fondeuse', gold: [40, 60, 100], shards: [1, 1, 3], hard: [1.12, 1.35, 1.65], food: 0.25, hours: [23, 2], cards: 2 } as const;

/** Les trois feux de ce tour : des lieux déjà connus, du plus calme au plus rude. Le village tourne, le trajet change. */
export function tripStops(turn: number, won: number): number[] {
  const rng = stream(turn, 149), known = Array.from({ length: Math.max(TRIP.legs, won) }, (_, i) => i + 1);
  while (known.length > TRIP.legs) known.splice(Math.floor(rng() * known.length), 1);
  return known;
}
/** Le premier feu ; chacun mène au suivant. */
export function tripOf(nights: readonly NightSpec[], turn: number, won: number): NightSpec {
  const known = tripStops(turn, won).map((n) => nights.find((k) => k.index === n)!);
  let next: NightSpec | null = null;
  for (let n = TRIP.legs - 1; n >= 0; n--) {
    const { boss: _, ...night } = known[n]!, end = n === TRIP.legs - 1, count = end ? TRIP.last : TRIP.waves, from = Math.min(n, night.waves.length - count);
    next = { ...night, hardness: night.hardness * TRIP.hard[n]!, waves: night.waves.slice(from, from + count), ...(end && { boss: TRIP.chief }), leg: { n, of: TRIP.legs, next } };
  }
  return next!;
}

/* ---------- la halte : une chose, une seule, entre deux feux ---------- */
export type HaltId = 'repos' | 'gestes' | 'fouille';
export const HALTS: readonly { id: HaltId; choice: string; said: string }[] = [
  { id: 'repos', choice: 'Panser ses plaies près du feu', said: 'Le feu fait son travail. Vous repartez plus solide.' },
  { id: 'gestes', choice: 'Répéter ses gestes', said: 'Vos mains s’en souviendront. Deux cartes de plus vous attendent au prochain feu.' },
  { id: 'fouille', choice: 'Fouiller les Sourds tombés', said: 'Vous emportez ce qui peut se refondre.' },
];
export const HALT_SCRAP: Matters = { fer: 3, cuir: 3, resine: 2 };
const HELD = ['Le premier feu tient', 'Le deuxième feu tient'] as const;
export const haltTitle = (held: number): string => HELD[Math.min(HELD.length, Math.max(1, held)) - 1]!;
const LINES = ['La nuit n’est pas finie, et vos blessures vous suivent. Vous avez le temps de faire une chose, une seule.', 'Il ne reste que des braises : elles ne soigneront pas grand-chose. Vous avez le temps de faire une chose, une seule.'] as const;
/** `heat` : ce qu'il reste du feu, de 0 à 1. */
export const haltLine = (heat: number): string => LINES[heat < 0.35 ? 1 : 0];
