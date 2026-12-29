import type { GameEvents } from './events';
/** Abattu au visage de la main du héros. Une flèche suit le même seuil que l'arc ; une lame, tenue à hauteur d'yeux, doit viser un peu plus haut. */
export function faceKill(e: GameEvents['foe:hit']): boolean {
  if (!e.killed || e.source !== 'hero' || e.foe.height <= 1.2) return false;
  const up = (e.point.y - e.foe.position.y) / e.foe.height;
  return e.kind === 'arrow' ? up > 0.82 : (e.kind === 'light' || e.kind === 'heavy' || e.kind === 'thrust') && up > 0.88;
}
