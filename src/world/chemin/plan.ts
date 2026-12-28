/** Plan du chemin de la montagne : une boîte de 96 m, la galerie du village au sud, cinq galeries d'arène au nord. x vers l'est, z vers le sud, local.
 *
 *   baie 1 │ baie 2 │ baie 3 │ baie 4 │ baie 5      z -32 … -20
 *   ───────── sentier haut ─────────                z -20 …  -6
 *   ═══ talus ═══ ▒ ═ talus ═      passage est      z  -6 …  -2
 *   ───────── les sapins ───────────                z  -2 …  14
 *   passage ouest  ═ talus ═ ▒ ════ talus ═══       z  14 …  18
 *   ───────── clairière d'arrivée ──                z  18 …  32
 * ▒ : portillon, ouvert dès la première nuit tenue. */
import * as THREE from 'three';
import { NIGHT_PLACES, ORIGIN, PASSAGES, passagesOf } from '../../core/route';
import type { Surface } from '../../core/types';
import { Solids } from '../build/collide';
import { gallerySolids } from '../build/gallery';
import { fbm3, mix, noise3, smooth } from '../tex/noise';

export const HALF = 48, EDGE = 32, SIDE = 44;
/** Axe de chaque galerie d'arène. */
export const BAYS: readonly number[] = NIGHT_PLACES.map((id) => PASSAGES[id].at[0] - ORIGIN.chemin[0]);
type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
export const BANKS: readonly Rect[] = [[-14, 6, 14, 18], [9, 44, 14, 18], [-44, -3, -6, -2], [0, 14, -6, -2], [-29, -25, -32, -20], [-11, -7, -32, -20], [7, 11, -32, -20], [25, 29, -32, -20]];
/** Portillons du raccourci : trop hauts pour être sautés. */
export const WICKETS: readonly Rect[] = [[6, 9, 15.8, 16.2], [-3, 0, -4.2, -3.8]];
export const SHORTCUT = 'raccourci';
/** Rocher plein entre les galeries et tout autour. */
export const FILLS: readonly Rect[] = [[-52, -2.6, 32, 52], [9.6, 52, 32, 52], [-52, BAYS[0]! - 5.8, -52, -32], ...BAYS.slice(1).map((x, i): Rect => [BAYS[i]! + 5.8, x - 5.8, -52, -32]), [BAYS[4]! + 5.8, 52, -52, -32], [-52, -SIDE, -32, 32], [SIDE, 52, -32, 32]];
/** Lanternes sur poteau, à chaque endroit où l'on hésite. */
export const LANTERNS: readonly (readonly [number, number])[] = [[10.6, 27.5], [-16.5, 19.5], [-12.5, 11.6], [16.2, -0.4], [18.6, -8.6], [-1.5, -9.4], ...BAYS.map((x) => [x - 0.6, -27.6] as const)];
export const BOULDERS: readonly (readonly [number, number, number])[] = [[-24, 27, 1.5], [24, 25.4, 1.7], [-36.4, 14.8, 1.8], [37.2, 8.4, 1.6], [-27.5, 4.4, 1.2], [27.4, 10.2, 1.1], [39.4, -12.4, 1.5], [-41.4, -1, 1.1]];

/** Pente presque droite : elle atteint sa hauteur sans passage raide. */
const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * 0.6 + smooth(a, b, v) * 0.4; };
export function heightAt(x: number, z: number): number {
  const hills = 1.5 * fbm3(x * 0.045 + 7, 11, z * 0.045, 2) * smooth(-30, -16, z), climb = 2.3 * (1 - ramp(-37.6, -23, x)) * (1 - ramp(-31.4, -9, z));
  return mix(hills, PASSAGES.portail.floor, smooth(19, 31.4, z)) + climb;
}
const TRAILS: readonly (readonly (readonly [number, number])[])[] = [
  [[7, 32], [5, 25], [-14, 21.5], [-18.5, 16], [-13, 9.5], [4, 5], [16, 1], [18, -6], [12, -12.5], [-34, -14], [-39.5, -21], [-39.5, -32]], [[18, -8], [30, -15], [32.5, -22], [32.5, -32]],
  ...BAYS.slice(1, 4).map((x) => [[x - 3.5, -14], [x - 3.5, -32]] as const),
];
export function snowAt(x: number, z: number): number {
  let near = 99;
  for (const t of TRAILS) for (let i = 1; i < t.length; i++) {
    const [ax, az] = t[i - 1]!, [bx, bz] = t[i]!, dx = bx - ax, dz = bz - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    near = Math.min(near, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return 0.95 - 0.85 * (1 - smooth(1, 2.6, near + (noise3(x * 0.5, 4, z * 0.5) - 0.5) * 1.2)) + (fbm3(x * 0.3, 2, z * 0.3, 2) - 0.5) * 0.5;
}
export const surfaceAt = (x: number, z: number): Surface => (snowAt(x, z) > 0.5 ? 'snow' : 'dirt');

export function solids(): Solids {
  const s = new Solids(HALF), origin = ORIGIN.chemin;
  for (const p of passagesOf('chemin')) gallerySolids(s, p, origin);
  for (const r of FILLS) s.rect(...r, 11);
  for (const r of BANKS) s.rect(...r, 6);
  for (const r of WICKETS) s.rect(...r, 2.6, { name: SHORTCUT });
  for (const [x, z] of LANTERNS) s.circle(x, z, 0.16, 4);
  for (const [x, z, r] of BOULDERS) s.circle(x, z, r * 0.92, 3);
  for (const [x, z, k] of TREES) s.circle(x, z, 0.3 * k + 0.12, 7);
  return s;
}
/** Sapins isolés, à l'écart des sentiers et des bouches. */
export const TREES: readonly (readonly [number, number, number])[] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 0; i < 260 && out.length < 46; i++) {
    const x = (((i * 7919) % 1000) / 1000 - 0.5) * 84, z = -18 + ((i * 4211) % 1000) / 1000 * 47;
    if (snowAt(x, z) < 0.72 || BANKS.some(([a, b, c, d]) => x > a - 1.5 && x < b + 1.5 && z > c - 1.5 && z < d + 1.5) || [...LANTERNS, ...BOULDERS].some((o) => Math.hypot(o[0] - x, o[1] - z) < 2.6) || WICKETS.some(([a, , c]) => Math.hypot(a + 1.5 - x, c - z) < 6)) continue;
    if (out.some((t) => Math.hypot(t[0] - x, t[1] - z) < 3)) continue;
    out.push([x, z, 0.8 + noise3(i, 5, 0) * 0.7]);
  }
  return out;
})();
/** Devant la galerie du village, dos à elle. */
export const START = new THREE.Vector3(7, 0, 29.5);
