/** Le temps qu'il fait sur la montagne. Pur : le décor et le son le lisent ; de nuit, `game/mountain.ts` en tire ses règles. */
import { stream } from './math';

/** `tourmente` : une quête du chemin l'appelle, elle n'entre pas dans le tour. */
export type WeatherId = 'calme' | 'clair' | 'neige' | 'brume' | 'vent' | 'tourmente';
/** Un temps que l'on peut annoncer ou choisir. */
export type SkyPick = Exclude<WeatherId, 'calme' | 'tourmente'>;
/** Facteurs appliqués à l'air d'un lieu ; 1 partout : `calme`, l'air d'origine. */
export interface Air {
  /** Flocons, leur taille, vitesse de chute, nappes au sol. */ snow: number; flake: number; fall: number; mist: number;
  /** Épaisseur du brouillard. */ fog: number; /** Vent, en mètres par seconde pour les flocons. */ drift: number;
  /** Nuages ajoutés (ou ôtés), part des étoiles visibles. */ clouds: number; stars: number; /** Aurores dans un ciel de nuit, de 0 à 1. */ aurora: number;
  /** Ciel couvert, de 0 à 1 : le haut du ciel prend la teinte de l'horizon. */ grey: number;
  /** Part de l'astre voilée ; elle revient dans la lumière diffuse. */ veil: number;
  /** Force du vent, sa clarté, et sifflement. */ wind: number; tone: number; whistle: number;
  /** Étouffement des bruits lointains, 1 : aucun. */ muffle: number;
  /** Voile blanc, de 0 à 1 : la brume, le ciel et les crêtes prennent la même pâleur. */ white: number;
}
export const WEATHER: Readonly<Record<WeatherId, Readonly<Air>>> = {
  calme: { snow: 1, flake: 1, fall: 1, mist: 1, fog: 1, drift: 0.55, clouds: 0, stars: 1, aurora: 0, grey: 0, veil: 0, wind: 1, tone: 1, whistle: 1, muffle: 1, white: 0 },
  clair: { snow: 0.12, flake: 0.8, fall: 0.8, mist: 0.4, fog: 0.7, drift: 0.3, clouds: -0.45, stars: 1.25, aurora: 1, grey: 0, veil: 0, wind: 0.6, tone: 1.1, whistle: 0.5, muffle: 1, white: 0 },
  neige: { snow: 2.4, flake: 1.7, fall: 1.15, mist: 1, fog: 1.45, drift: 0.7, clouds: 0.4, stars: 0.1, aurora: 0, grey: 0.75, veil: 0.45, wind: 0.65, tone: 0.65, whistle: 0.3, muffle: 0.5, white: 0 },
  brume: { snow: 0.3, flake: 1, fall: 0.6, mist: 3.4, fog: 1.8, drift: 0.15, clouds: 0.3, stars: 0.05, aurora: 0, grey: 0.9, veil: 0.5, wind: 0.35, tone: 0.6, whistle: 0, muffle: 0.6, white: 0 },
  vent: { snow: 2, flake: 1.15, fall: 1.1, mist: 1.8, fog: 1.2, drift: 5.5, clouds: 0.1, stars: 0.7, aurora: 0, grey: 0.2, veil: 0.1, wind: 1.6, tone: 1.35, whistle: 2.4, muffle: 1, white: 0 },
  tourmente: { snow: 2.4, flake: 2, fall: 1.4, mist: 3, fog: 21, drift: 7, clouds: 0.5, stars: 0, aurora: 0, grey: 1, veil: 0.6, wind: 1.9, tone: 1.1, whistle: 2.6, muffle: 0.5, white: 1 },
};
/** Sens du vent, le même pour les flocons, les rafales et la bourrasque. */
export const WIND = { x: 0.941, z: 0.339 } as const;
/** Mètres auxquels un tireur voit par la brume. */
export const FOG_SIGHT = 12;
const TURN: readonly WeatherId[] = ['clair', 'neige', 'brume', 'vent'];
const bag = (block: number): WeatherId[] => {
  const l = [...TURN], rng = stream(block, 61);
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [l[i], l[j]] = [l[j]!, l[i]!]; }
  return l;
};
/** Le n-ième temps : les quatre passent avant qu'un revienne, jamais deux fois de suite le même. */
export function weatherAt(n: number): WeatherId {
  const size = TURN.length, b = Math.floor(n / size), l = bag(b);
  // L'échange ne touche que les deux premiers rangs : le dernier d'un tour ne dépend pas du tour d'avant.
  if (b > 0 && l[0] === bag(b - 1)[size - 1]) [l[0], l[1]] = [l[1]!, l[0]!];
  return l[n % size]!;
}
/** Hiver blanc : la neige et la brume se relaient, jusqu'à ce que l'on choisisse (0 la neige, 1 la brume). */
export const whiteAt = (n: number, did?: 0 | 1): WeatherId => ((did ?? n % 2) ? 'brume' : 'neige');
/** Défi du jour : le même temps pour tous. */
export const weatherOf = (seed: number): WeatherId => TURN[Math.floor(stream(seed, 67)() * TURN.length)]!;
/** Heures du village où le temps tourne. */
const TURNS = [6, 18] as const;
export const turns = (from: number, to: number): boolean => to > from && TURNS.some((h) => from < h && to >= h);
