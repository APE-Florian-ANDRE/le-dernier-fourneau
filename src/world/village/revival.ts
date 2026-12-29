/** Val-Tison se relève : ce que chaque nuit tenue rend au village. Décor seul, aucun chiffre ne change. */

import type { NeighbourId } from '../../core/types';

/** Nuit tenue à partir de laquelle chaque voisin sort de chez lui : Brémond dès la première, Odile quand son étal est monté. */
export const OUT: Readonly<Record<NeighbourId, number>> = { bremond: 1, odile: 3 };
export const neighbours = (won: number): NeighbourId[] => (Object.keys(OUT) as NeighbourId[]).filter((id) => won >= OUT[id]);
/** Nuit à partir de laquelle la maison a de nouveau du feu, dans l'ordre du plan. La sixième attend la cloche tue, comme le disent les voix derrière les portes. */
const LIT: readonly number[] = [0, 2, 0, 1, 1, 5, 0];
/** Toits crevés au premier jour. */
const HOLED: readonly number[] = [1, 4];
export interface Revival {
  /** Du feu, des volets ouverts, une lampe à la porte. */ lit(house: number): boolean;
  /** Le toit laisse voir ses chevrons. */ holed(house: number): boolean;
  /** Une bougie posée sur le seuil de la maison vide. */ candle: boolean;
  stall: boolean; flags: boolean; lanterns: boolean;
}
/** `won` : nuits tenues, de 0 à 5. `home` : la maison de l'entrée est habitée, elle a son feu avant l'heure. */
export const revival = (won: number, home = false): Revival => ({
  lit: (i) => won >= (LIT[i] ?? 0) || (home && i === 5), holed: (i) => won < 2 && HOLED.includes(i), candle: won >= 2 && won < 5 && !home,
  stall: won >= 3, flags: won >= 4, lanterns: won >= 5,
});
