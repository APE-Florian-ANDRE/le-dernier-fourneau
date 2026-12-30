/** Ce qu'on bâtit à la grande porte : des contrepoids, ou un second cran au taquet. */
import type { WorkWay } from '../../core/works';
import { cylGeo, place, type Kit } from '../build/kit';
import { PORTE } from './plan';

const WALL = 21.6;
export function gateWork(k: Kit, way: WorkWay): void {
  const [px, py] = PORTE.peg;
  if (way === 0) {
    // Deux masses de fonte au bout de leur chaîne, de part et d'autre de l'arche.
    for (const x of [px - 1.7, -px + 1.7]) {
      k.chain('fer', x, 8.2, 4.1, WALL - 0.34, 0.2).add('fer', cylGeo(0.42, 0.36, 0.95, 14), place(x, 3.55, WALL - 0.42)).add('fer', cylGeo(0.45, 0.45, 0.1, 14), place(x, 3.2, WALL - 0.42)).add('fer', cylGeo(0.39, 0.39, 0.1, 14), place(x, 3.9, WALL - 0.42));
      k.beam('rondins', [x - 0.6, 8.25, WALL - 0.3], [x + 0.6, 8.25, WALL - 0.3], 0.22, 0.22, true);
    }
    return;
  }
  // Un second coin ferré sous le premier, et sa crémaillère.
  k.box('rondins', 0.24, 1.5, 0.2, px - 0.55, py + 0.1, WALL - 0.1); for (let i = 0; i < 4; i++) k.box('fer', 0.3, 0.07, 0.14, px - 0.5, py - 0.4 + i * 0.32, WALL - 0.24, 0, 0, 0.35);
  k.beam('bois', [px - 0.55, py + 0.72, WALL - 0.2], [px - 0.55, py + 1.2, WALL - 0.46], 0.13).box('fer', 0.18, 0.1, 0.18, px - 0.55, py + 1.12, WALL - 0.42);
}
