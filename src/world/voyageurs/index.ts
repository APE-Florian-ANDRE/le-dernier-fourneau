/** Corps des passants et objets à ramasser, posés sur le chemin. Emplacement du lot « rencontres » : rien encore. */
import type { Ctx, Interactable, RoadSpot } from '../../core/types';
import type { Stage } from '../stage';

export interface Wayfarers {
  /** Rendus au chemin avec `hidden` : `show` les fait paraître. */ interactables: Interactable[];
  /** Coordonnées locales du chemin ; null cache. */ show(id: RoadSpot, at: readonly [x: number, z: number] | null): void;
  update(dt: number): void;
}
export const placeWayfarers = (_st: Stage, _ctx: Ctx): Wayfarers => ({ interactables: [], show: () => undefined, update: () => undefined });
