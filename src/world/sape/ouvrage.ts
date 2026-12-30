/** Ce qu'on bâtit aux trappes : une chaîne de plus, ou des planches qui sonnent. */
import type { WorkWay } from '../../core/works';
import { each } from '../build/ouvrages';
import type { Kit } from '../build/kit';
import { polar } from '../build/round';
import { FLOOR, HOLE_AT, WALL } from './plan';

export function trapWork(k: Kit, way: WorkWay): void {
  if (way === 0) {
    // Un potelet par trappe sur le parapet, et la chaîne neuve qui descend au pied du mur.
    each(k, HOLE_AT.map((d) => { const [x, z] = polar(d - 5, WALL.in + 0.35); return [x, 0, z, d * Math.PI / 180] as const; }), () => {
      k.box('rondins', 0.18, 1.3, 0.18, 0, 0.85, 0).box('fer', 0.24, 0.12, 0.24, 0, 1.46, 0).beam('fer', [0, 1.36, 0], [0, 1.36, -0.55], 0.06).chain('fer', 0, 1.3, FLOOR + 0.15, -0.5, 0.16).box('fer', 0.3, 0.16, 0.2, 0, FLOOR + 0.08, -0.5);
    });
    return;
  }
  // Un éventail de planches devant chaque trou, posées sur deux bouts de bois.
  each(k, HOLE_AT.map((d) => { const [x, z] = polar(d, 12.55); return [x, FLOOR, z, d * Math.PI / 180] as const; }), (i) => {
    for (const z of [-0.45, 0.45]) k.box('etai', 2.3, 0.05, 0.09, 0, 0.02, z);
    for (let n = 0; n < 7; n++) k.box('ais', 0.27, 0.035, 1.35 + ((n * 5 + i) % 3) * 0.12, (n - 3) * 0.32, 0.062, 0, ((n + i) % 3 - 1) * 0.035);
  });
}
