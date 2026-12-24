/** L'air de Val-Tison : huit mesures à trois temps, toujours les mêmes. Le village n'en sait d'abord que le début ;
 *  chaque nuit tenue lui rend une phrase ou une voix. Pur, sans navigateur. */

/** Nuits tenues à partir desquelles chaque voix rejoint l'air. */
export const JOINS = { bars: 1, drums: 2, second: 3, forge: 4, chant: 5 } as const;
/** Mesures connues de l'air, selon les nuits tenues. */
const KNOWN = [2, 4, 4, 6, 8, 8] as const;
export const knownBars = (nights: number): number => KNOWN[Math.max(0, Math.min(KNOWN.length - 1, Math.floor(nights)))]!;

/** Fondamentales : ré ré si la, ré do mi ré (degrés de la gamme du village). */
export const ROAD: readonly number[] = [0, 0, 4, 3, 0, 5, 1, 0];
/** Par mesure : [départ, durée, degré], en doubles croches et en degrés comptés depuis le ré grave (6 par octave). */
export const AIR: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 8, 6], [8, 4, 8]], [[0, 8, 9], [8, 4, 8]], [[0, 4, 10], [4, 4, 9], [8, 4, 8]], [[0, 12, 7]],
  [[0, 8, 9], [8, 4, 10]], [[0, 6, 11], [6, 2, 10], [8, 4, 9]], [[0, 4, 10], [4, 4, 9], [8, 4, 7]], [[0, 12, 6]],
];
