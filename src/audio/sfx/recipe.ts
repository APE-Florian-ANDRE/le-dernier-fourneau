import type { Rnd } from '../dsp/core';
/** Une recette fabrique `n` variantes d'un son ; la lecture ajoute hauteur, filtre et niveau aléatoires. */
export interface Recipe {
  n: number;
  /** Cadence de rendu : 22050 suffit aux sons sombres. */
  sr?: number;
  /** Zone bouclée en secondes. */
  loop?: readonly [number, number];
  make(sr: number, r: Rnd, v: number): Float32Array;
}
/** Conserve les clés littérales tout en vérifiant la forme. */
export const recipes = <K extends string>(m: Record<K, Recipe>): Record<K, Recipe> => m;
