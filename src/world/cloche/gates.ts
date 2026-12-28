/** Les trois portes des Sourds, chacune reconnaissable de loin : l'arche de l'escalier, les cadres de la recette, le ciel de la brèche. */
import { archWall, cylGeo, type Kit, place } from '../build/kit';
import { polar, type Spot } from '../build/round';
import { boulder } from '../build/terrain';
import { along, facing } from './masonry';

/** Axe de la recette, en degrés : milieu de l'ouverture laissée par les pans du plan. */
const LANDING = 257.5;
/** Lanternes des portes : [x, y, z], en local. */
export const LANTERNS: readonly (readonly [number, number, number])[] = [[0, 3.1, 29.1], ...([[LANDING, 29.3, 0, 2.75], [88.6, 28.7, -0.35, 2.3]] as const).map(([a, r, s, y]) => { const [x, z] = along(a, r, s); return [x, y, z] as const; })];

function lantern(k: Kit, [x, y, z]: readonly [number, number, number], up: number): void {
  k.beam('fer', [x, y + 0.2, z], [x, y + up, z], 0.03).box('lampe', 0.2, 0.3, 0.2, x, y, z).box('fer', 0.28, 0.05, 0.28, x, y + 0.18, z).box('fer', 0.26, 0.04, 0.26, x, y - 0.17, z);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('fer', 0.025, 0.32, 0.025, x + a * 0.11, y, z + b * 0.11);
}
/** L'escalier : une arche de pierre entre les deux volées. On arrive par là, et eux aussi. */
function stairs(k: Kit): void {
  const arch = { x: 0, w: 4.3, spring: 1.9 }; k.area('mur_e');
  k.add('moellons', archWall(-2.9, 2.9, 5.5, 1.1, [arch]), place(0, 0, 29.5)); for (const z of [29.5, 30.6]) k.voussoirs('dalles', arch, 0.4, 0.5, place(0, 0, z));
  k.box('dalles', 6.3, 0.28, 1.6, 0, 5.62, 30.05, 0, 0.03); for (const x of [-2.3, -0.8, 0.8, 2.3]) k.box('moellons', 0.85, 0.7, 0.9, x, 6.1, 30.05, 0, 0.05);
  // Au-dessus de la clef, la marque du poste : une cloche de fer entre deux pics.
  k.add('fer', cylGeo(0.42, 0.2, 0.55, 16), place(0, 4.85, 29.42)).add('fer', cylGeo(0.47, 0.42, 0.1, 16), place(0, 4.54, 29.42)); for (const s of [-1, 1]) k.beam('fer', [s * 0.65, 4.45, 29.45], [s * 1.25, 5.2, 29.45], 0.07).beam('fer', [s * 0.98, 5.3, 29.45], [s * 1.5, 4.98, 29.45], 0.09);
}
/** La recette : cadres de mine, wagonnet culbuté au fond, et le tableau des jetons. Presque tous sont encore dehors. */
function landing(k: Kit): void {
  k.area('mur_o').from(facing(LANDING, 0));
  // Repère : z local va vers le centre, les cadres reculent donc vers les z négatifs.
  for (const [r, w] of [[29.2, 3.35], [32, 3.8], [34.9, 4.25]] as const) {
    for (const s of [-1, 1]) k.beam('rondins', [s * (w + 0.1), -0.2, -r], [s * (w - 0.12), 3.7, -r], 0.36, 0.36, true).beam('rondins', [s * (w - 0.05), 2.6, -r], [s * (w - 1.1), 3.62, -r], 0.2, 0.2, true);
    k.beam('rondins', [-w - 0.45, 3.85, -r], [w + 0.45, 3.85, -r], 0.42, 0.42, true);
  }
  for (let i = 0; i < 15; i++) if (i !== 4 && i !== 9) k.box('bois', 0.5, 0.07, 6.4, -3.6 + i * 0.52, 4.1 + 0.02 * Math.sin(i * 3), -32.1, 0.012 * Math.sin(i * 7));
  k.box('bois', 3.6, 0.7, 0.12, 0, 4.5, -29.1); for (const x of [-1.5, 1.5]) k.box('fer', 0.1, 0.8, 0.16, x, 4.5, -29.1);
  for (const [x, h] of [[-0.95, 0.3], [-0.55, 0.3], [-0.15, 0.3], [0.25, 0.3]] as const) k.box('fer', 0.07, h + 0.12, 0.03, x, 4.5, -29.02); k.beam('fer', [-1.15, 4.36, -29.02], [0.45, 4.64, -29.02], 0.07, 0.03);
  // Fond du couloir : une galerie bouchée, ses planches et son butoir.
  k.box('noir', 4.6, 3.2, 0.2, 0, 1.6, -37); for (let i = 0; i < 6; i++) k.box('bois', 5.2, 0.36, 0.1, 0.1 * Math.sin(i * 3), 0.35 + i * 0.5, -36.85 + 0.03 * Math.sin(i * 5), 0, 0, 0, 0.05 * Math.sin(i * 4.1)); k.box('rondins', 2, 0.35, 0.35, 0, 0.55, -36.6);
  k.from(null);
  // Le tableau des jetons, sur la pile de droite en entrant.
  k.from(facing(247.5, 28.95)); k.box('bois', 1.3, 1.5, 0.08, -0.85, 1.75, 0.04).box('rondins', 1.5, 0.1, 0.16, -0.85, 2.54, 0.08);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const x = -1.36 + i * 0.204, y = 2.3 - j * 0.27; k.box('fer', 0.02, 0.02, 0.07, x, y, 0.1); if ((i * 7 + j * 5) % 11 === 0) k.add('laiton', cylGeo(0.062, 0.062, 0.016, 12), place(x, y - 0.07, 0.1, 0, Math.PI / 2)); }
  k.from(null);
}
/** La brèche : plus de porte, une coulée de pierres et de neige. */
function breach(k: Kit): void {
  k.area('mur_e');
  for (const [d, r, s, b] of [[90.2, 33.4, 0.95, 3], [99.6, 33, 1.05, 5], [91.2, 36.4, 1.3, 8], [98.4, 36.6, 1.5, 2], [95, 37.6, 1.7, 6], [89.6, 30.6, 0.7, 9], [100.4, 30.4, 0.75, 4]] as const) { const [x, z] = polar(d, r); boulder(k, 'roche', x, s * 0.25, z, s, b); }
  const [bx, bz] = polar(100.6, 29.5); k.beam('rondins', [bx, 0.1, bz], [bx + 1.5, 3.4, bz + 1.2], 0.3, 0.3, true);
  const [px, , pz] = LANTERNS[2]!; k.beam('rondins', [px + 0.1, -0.2, pz], [px, 2.95, pz], 0.16, 0.16, true).beam('rondins', [px, 2.85, pz], [px - 0.42, 2.9, pz + 0.1], 0.09, 0.09, true);
}
export function buildGates(k: Kit): void {
  stairs(k); landing(k); breach(k);
  k.area('mur_e'); lantern(k, LANTERNS[0]!, 0.95); k.area('mur_o'); lantern(k, LANTERNS[1]!, 0.95); k.area('mur_e'); const [x, y, z] = LANTERNS[2]!; lantern(k, [x - 0.4, y, z + 0.1], 0.6);
}
/** Ce que la règle des couloirs laisse au sol : la neige s'y engouffre. */
export const DRIFTS: readonly Spot[] = [polar(95, 33), polar(95, 27), [0, 34]];
