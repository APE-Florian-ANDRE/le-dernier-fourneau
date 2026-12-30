/** Ce qu'on bâtit aux planchers : des étais, ou des chevilles ôtées. Tout est au bord : le plancher peut rompre sans rien laisser en l'air. */
import type { WorkWay } from '../../core/works';
import { each } from '../build/ouvrages';
import { cylGeo, place, type Kit } from '../build/kit';
import { PITS, SIZE } from './plan';

export function floorWork(k: Kit, way: WorkWay): void {
  const w = SIZE.x, d = SIZE.z;
  each(k, PITS.map(([x, z]) => [x, 0, z, x > 0 ? 0 : Math.PI] as const), () => {
    if (way === 0) {
      // Deux longerons à fleur de sol, et des ferrures qui les ancrent dans le pavé.
      for (const s of [-1, 1]) { k.box('cadre', 2 * w + 0.6, 0.12, 0.26, 0, 0.03, s * (d + 0.22)); for (let i = 0; i < 5; i++) k.box('fer_bleu', 0.16, 0.05, 0.6, (i - 2) * 2.1, 0.095, s * (d + 0.26)); }
      k.box('cadre', 0.26, 0.12, 2 * d + 0.6, -w - 0.22, 0.03, 0); return;
    }
    // Les chevilles de chêne, jetées en tas à chaque coin, et la masse qui les a fait sauter.
    for (const s of [-1, 1]) {
      const z = s * (d + 0.75); for (let i = 0; i < 9; i++) k.add('echarde', cylGeo(0.045, 0.035, 0.42, 7), place(-w - 0.3 + (i % 5) * 0.13, 0.045 + (i > 4 ? 0.08 : 0), z + ((i * 7) % 4) * 0.09, i * 0.9, Math.PI / 2));
      k.add('fer_bleu', cylGeo(0.075, 0.075, 0.22, 8), place(-w + 0.75, 0.08, z, 0.4, Math.PI / 2)); k.beam('cadre', [-w + 0.75, 0.08, z], [-w + 1.5, 0.05, z + 0.32], 0.045, 0.045, true);
    }
  });
}
