/** Parures d'arène : ce que chaque héros tient en main, et qui change alors de matière. Aucun chiffre du jeu n'en dépend. */
import type { ArmId, HeroId, Look } from './types';

export const LOOKS: readonly Look[] = ['bleui', 'airain', 'braise'];
/** Main droite, main gauche. */
export const ARMS: Readonly<Record<HeroId, readonly ['w_epee' | 'w_marteau' | 'w_dague' | 'w_lance', 'w_bouclier' | 'w_arc' | null]>> = { brenna: ['w_epee', 'w_bouclier'], oric: ['w_marteau', null], sifa: ['w_dague', 'w_arc'], ilse: ['w_lance', null] };
export const armsOf = (h: HeroId): ('w_epee' | 'w_marteau' | 'w_dague' | 'w_lance' | 'w_bouclier' | 'w_arc')[] => ARMS[h].filter((x) => x !== null);
/** Silhouette d'une arme trouvée en route : largeur, longueur, épaisseur, à partir de la poignée. La longueur suit l'allonge. */
export const SHAPES: Readonly<Record<ArmId, readonly [number, number, number]>> = { arme_lourde: [1.22, 1, 1.35], arme_limee: [0.76, 0.97, 0.8], arme_longue: [1, 1.1, 1], arme_epaisse: [1.08, 0.96, 1.6] };
