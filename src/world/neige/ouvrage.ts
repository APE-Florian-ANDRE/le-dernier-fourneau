/** Ce qu'on bâtit aux murs de neige : un cœur de pierre, ou des claies. Rien ne tient au mur lui-même : tassé, il ne laisse rien en l'air. */
import type { WorkWay } from '../../core/works';
import { each } from '../build/ouvrages';
import { cylGeo, place, type Kit } from '../build/kit';
import { heightAt, WALLS } from './plan';
import { THICK, WIDE } from './rule';

export function wallWork(k: Kit, way: WorkWay): void {
  each(k, WALLS.map(([x, z, ry]) => [x, heightAt(x, z), z, ry] as const), (i) => {
    if (way === 0) {
      // De grosses pierres rangées au pied, des deux côtés.
      for (const s of [-1, 1]) for (let n = 0; n < 6; n++) { const w = 0.46 + ((n * 7 + i * 3) % 4) * 0.04; k.box('moellons', w, 0.3 + ((n + i) % 3) * 0.05, 0.3, (n - 2.5) * 0.54, 0.12, s * (THICK / 2 + 0.2), (n % 3 - 1) * 0.12, 0.03); }
      return;
    }
    // À chaque bout, deux pieux et des branches tressées, un peu en éventail.
    for (const s of [-1, 1]) {
      const x = s * (WIDE / 2 + 0.2);
      for (const z of [-0.5, 0, 0.5]) k.add('rondins', cylGeo(0.05, 0.035, 1.75, 7), place(x, 0.78, z));
      for (let y = 0.2; y < 1.5; y += 0.13) { const bow = Math.round(y / 0.13) % 2 ? 0.05 : -0.05; k.beam('bois', [x + bow, y, -0.62], [x - bow, y, 0], 0.05, 0.05, true).beam('bois', [x - bow, y, 0], [x + bow, y, 0.62], 0.05, 0.05, true); }
    }
  });
}
