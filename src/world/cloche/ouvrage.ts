/** Ce qu'on bâtit aux cloches de relève : un battant plus long, ou des potences cerclées. */
import type { WorkWay } from '../../core/works';
import { each } from '../build/ouvrages';
import { cylGeo, place, type Kit } from '../build/kit';
import { BELLS } from './plan';

export function bellWork(k: Kit, way: WorkWay): void {
  each(k, BELLS.map(([x, z]) => [x, 0, z, Math.atan2(-x, -z)] as const), () => {
    // Repère de la potence : le poteau est à x = -0,55, la cloche pend à x = 0,15.
    if (way === 0) k.beam('bois', [0.15, 1.45, 0], [0.15, 0.72, 0], 0.035, 0.035, true).add('fer', cylGeo(0.1, 0.13, 0.2, 12), place(0.15, 0.62, 0)).add('fer', cylGeo(0.05, 0.05, 0.08, 10), place(0.15, 0.78, 0));
    else {
      for (const y of [0.35, 1.1, 1.85]) k.box('fer', 0.27, 0.12, 0.27, -0.55, y, 0);
      for (const z of [-1, 1]) k.beam('fer', [-0.55, 0.05, z * 0.75], [-0.55, 1.15, z * 0.1], 0.07).box('fer', 0.22, 0.08, 0.22, -0.55, 0.04, z * 0.78);
    }
  });
}
