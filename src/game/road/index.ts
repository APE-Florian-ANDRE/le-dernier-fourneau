/** Ce qui vit sur la route : passants, butin, Sourds en travers du chemin. Emplacement du lot « rencontres » : personne encore. */
import type { Ctx, LevelId, NightSpec, RoadSpot } from '../../core/types';
import type { Band } from '../band';
import type { GameProgress } from '../progress';

export interface RoadLife {
  /** On arrive sur le chemin, par la porte de `from`. */ enter(goal: NightSpec | null, from: LevelId): void;
  /** Seulement sur le chemin, une fois par pas. */ step(dt: number, time: number): void;
  /** Un Sourd est éveillé : l'arme sort. */ readonly awake: boolean;
  /** Touche d'interaction sur un passant ou un objet. */ use(id: RoadSpot): void;
  /** On quitte le chemin. Les Sourds sont déjà rangés par le mode. */ leave(): void;
}
export interface RoadHost {
  readonly ctx: Ctx; readonly progress: GameProgress;
  /** Les Sourds, dès que leurs modèles sont là ; ils partent avec l'arène voisine, donc jamais gardés d'un pas à l'autre. */ band(): Band | null;
  /** Un dialogue par-dessus la route. Le jeu continue derrière, sauf si un Sourd est éveillé. */ open(d: { speaker: string; text: string; choices?: string[]; onChoice?: (i: number) => void }): void;
}
export const createRoadLife = (_h: RoadHost): RoadLife => ({ awake: false, enter: () => undefined, step: () => undefined, use: () => undefined, leave: () => undefined });
