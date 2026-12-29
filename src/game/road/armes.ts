/** L'arme d'un garde, plantée dans la neige : du type que manie le héros, bonne pour une seule nuit. Chacune a son défaut ; aucune ne vaut mieux que celle de la forge. */
import { stream } from '../../core/math';
import type { ArmId } from '../../core/types';
import { ARM_IDS } from '../errands';

type At = readonly [x: number, z: number];
/** En local du chemin. La première se voit du sentier. */
export const BLADES: readonly At[] = [[-8.5, 12.5], [0.5, -8], [-20, -23], [26, 8.5]];
/** Ce qu'elle rend si on la brise : autant qu'une bonne trouvaille de ferraille. */
export const SHARDS = { fer: 3 } as const;
/** Une par tour, dès la première nuit tenue. Les quatre sortes passent avant qu'une revienne. */
export function bladeOf(turn: number, won: number): { at: At; arm: ArmId } | null {
  if (won < 1) return null;
  const block = Math.floor(turn / ARM_IDS.length), first = Math.min(3, Math.floor(stream(block, 75)() * 4));
  return { at: BLADES[Math.min(3, Math.floor(stream(turn, 76)() * 4))]!, arm: ARM_IDS[(turn + first) % ARM_IDS.length]! };
}
