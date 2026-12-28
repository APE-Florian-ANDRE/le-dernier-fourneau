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
/** Parement devant chaque galerie : la roche habille le massif, la bouche reste franche. À gauche de la bouche, un piédroit. */
export const FACES: readonly Rect[] = [...BAYS.flatMap((b, i): Rect[] => [[b - 1.95, b + 5.8, -32, -31.3], [b - 6, b - 5.05, -32, i === 3 ? -30.5 : -31.3]]), [-2.4, 5.45, 31.3, 32], [8.55, 9.6, 31.3, 32]];
/** Lanternes sur poteau, à chaque endroit où l'on hésite ; `a` : où regarde la lampe. */
export const LANTERNS: readonly (readonly [x: number, z: number, a: number])[] = [[10.6, 27.5, -1.6], [-16.5, 19.5, 0.9], [-12.5, 11.6, -2.6], [-1.6, 7.4, 2.9], [16.2, -0.4, 1.7], [18.6, -8.6, -2], [-1.5, -9.4, 3.1], [-27.5, -10.4, 3.1], [-23, 27, -2.4], ...BAYS.map((x) => [x - 0.6, -27.6, -2.5] as const)];
export const lampOf = ([x, z, a]: readonly [number, number, number]): readonly [number, number] => [x + Math.sin(a) * 0.45, z + Math.cos(a) * 0.45];
export const BOULDERS: readonly (readonly [number, number, number])[] = [[-19.6, 29.6, 1.3], [24, 25.4, 1.7], [-36.4, 14.8, 1.8], [37.2, 9.4, 1.5], [-27.5, 4.4, 1.2], [27.4, 10.2, 1.1], [39.4, -12.4, 1.5], [-41.4, -1, 1.1], [-41.6, 29.4, 1.6], [40.8, 28.6, 1.8], [7.6, 9.6, 0.9], [-9.6, 1.2, 1], [24.6, -14.4, 0.8], [-9.4, -16.6, 0.9]];
/** Ce que le village et la mine ont laissé. La charrette de Hughes attend près de la galerie, les brancards vides. */
export const CART = { x: -1.6, z: 27.8, ry: -1.9 } as const, WASH = { x: -28, z: 25, ry: 0.12, w: 5.2, d: 2.5 } as const;
export const LINE: readonly [readonly [number, number], readonly [number, number]] = [[-36.6, 28], [-32, 29.4]];
export const BARRELS: readonly (readonly [number, number])[] = [[-3.6, 30], [0.7, 30.2], [1.7, -30.4]];
export const CAIRNS: readonly (readonly [number, number])[] = [[21.6, -17.4], [-23.6, -17.6], [-20.6, 13.4]];
/** Murets de pierre sèche : [x, z, longueur, tour]. */
export const LOW: readonly (readonly [number, number, number, number])[] = [[-5, 20, 6, 0.05], [14.4, 20, 6, -0.06], [31, 21.4, 6, 0.14], [-12.5, -8.4, 6, 0.04], [-31, -8.2, 5, -0.05], [28, -7.7, 5, 0.03], [-8, 9.6, 5, 0.5]];
/** La voie des wagonnets relie le Poste muet à la Cour des Moules. */
export const RAILS: readonly (readonly [number, number])[] = [[-3.5, -31.9], [-3.5, -27], [-3.4, -22], [-1.8, -18.7], [2, -17.2], [9, -17.2], [12.9, -18.7], [14.5, -22], [14.5, -27], [14.5, -31.9]];
export const WAGONS: readonly (readonly [number, number, number])[] = [[5.4, -17.22, Math.PI / 2], [23, -23.6, 0.6]];
/** Un brasero par porte : allumé, la nuit d'ici se joue. */
export const FIRES: readonly (readonly [number, number])[] = BAYS.map((x) => [x - 0.6, -30] as const);
export const STAYS: readonly (readonly [number, number])[] = [-5.2, -1.8].map((x) => [BAYS[2]! + x, -30.4] as const), BASIN: readonly [number, number] = [BAYS[3]! + 2.6, -30.7];
/** Chaîne tendue devant une porte dont aucune nuit n'est ouverte. */
export const chainName = (i: number): string => `chaine:${i}`;
/** Laissés libres pour ceux que l'on rencontre, leurs Sourds et leur butin : [x, z, rayon]. */
export const KEEP: readonly (readonly [number, number, number])[] = [[2, 24, 1.6], [13, 24, 1.6], [-19, -13, 1.6], [19, -13, 1.6], [-34, 6, 4], [34, 6, 3.8], [-38, 6, 1.2], [40, 6, 1.2], [-38, 24, 1.2], ...BAYS.map((x) => [x + 4.4, -28.6, 1] as const)];

/** Pente presque droite : elle atteint sa hauteur sans passage raide. */
const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * 0.6 + smooth(a, b, v) * 0.4; };
export function heightAt(x: number, z: number): number {
  const hills = 1.9 * fbm3(x * 0.045 + 7, 11, z * 0.045, 2) * smooth(-30, -16, z), climb = 2.3 * (1 - ramp(-37.6, -23, x)) * (1 - ramp(-31.4, -9, z));
  return mix(hills, PASSAGES.portail.floor, smooth(19, 31.4, z)) + climb;
}
const TRAILS: readonly (readonly (readonly [number, number])[])[] = [
  [[7, 32], [5, 25], [-14, 21.5], [-18.5, 16], [-13, 9.5], [4, 5], [16, 1], [18, -6], [12, -12.5], [-34, -14], [-39.5, -21], [-39.5, -32]], [[18, -8], [30, -15], [32.5, -22], [32.5, -32]],
  ...BAYS.slice(1, 4).map((x) => [[x - 3.5, -14], [x - 3.5, -32]] as const),
];
/** Traces plus légères : le lavoir, et le raccourci de ceux qui sont déjà montés. */
const TRACKS: typeof TRAILS = [[[-14, 21.5], [-22, 23.2], [-28, 22.8]], [[6, 25], [7.5, 16], [2, 5], [-1.5, -4], [-3, -13]]];
function near(lines: typeof TRAILS, x: number, z: number): number {
  let best = 99;
  for (const t of lines) for (let i = 1; i < t.length; i++) {
    const [ax, az] = t[i - 1]!, [bx, bz] = t[i]!, dx = bx - ax, dz = bz - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return best;
}
export function snowAt(x: number, z: number): number {
  const wide = near(TRAILS, x, z), thin = near(TRACKS, x, z), wave = (noise3(x * 0.5, 4, z * 0.5) - 0.5) * 1.2;
  // Entre les deux ornières, la neige tient encore.
  const worn = 0.85 * (1 - smooth(1, 2.6, wide + wave)) - 0.3 * (1 - smooth(0.1, 0.6, wide + wave * 0.25)), faint = 0.5 * (1 - smooth(0.3, 1.1, thin + wave * 0.5));
  return 0.95 - Math.max(worn, faint) + (fbm3(x * 0.3, 2, z * 0.3, 2) - 0.5) * 0.5;
}
export const surfaceAt = (x: number, z: number): Surface => (snowAt(x, z) > 0.5 ? 'snow' : 'dirt');

export function solids(): Solids {
  const s = new Solids(HALF), origin = ORIGIN.chemin;
  for (const p of passagesOf('chemin')) gallerySolids(s, p, origin);
  for (const r of FILLS) s.rect(...r, 11);
  for (const r of BANKS) s.rect(...r, 6);
  for (const r of WICKETS) s.rect(...r, 2.6, { name: SHORTCUT });
  for (const r of FACES) s.rect(...r, 11);
  for (const [i, x] of BAYS.entries()) { s.rect(x - 5.05, x - 1.95, -31, -30.8, 6, { name: chainName(i), ghost: true }); s.toggle(chainName(i), false); }
  for (const [x, z] of [...LANTERNS, ...STAYS, ...LINE]) s.circle(x, z, 0.16, 4);
  s.box(WASH.x, WASH.z, WASH.w, WASH.d, WASH.ry, 1.9); s.box((LINE[0][0] + LINE[1][0]) / 2, (LINE[0][1] + LINE[1][1]) / 2, 4.6, 0.2, -Math.atan2(LINE[1][1] - LINE[0][1], LINE[1][0] - LINE[0][0]), 2.6);
  s.circle(CART.x, CART.z, 1.2, 2.6); s.circle(CART.x + Math.sin(CART.ry) * 1.7, CART.z + Math.cos(CART.ry) * 1.7, 0.6, 1.8);
  for (const [x, z] of BARRELS) s.circle(x, z, 0.4, 2); for (const [x, z] of CAIRNS) s.circle(x, z, 0.52, 2.4); for (const [x, z] of FIRES) s.circle(x, z, 0.46, 3); s.circle(BASIN[0], BASIN[1], 0.75, 2.4);
  for (const [x, z, w, ry] of LOW) s.box(x, z, w, 0.75, ry, heightAt(x, z) + 1.1); for (const [x, z, ry] of WAGONS) s.box(x, z, 0.95, 1.75, ry, heightAt(x, z) + 1.3);
  for (const [x, z, r] of BOULDERS) s.circle(x, z, r * 0.92, 3);
  for (const [x, z, k] of TREES) s.circle(x, z, 0.3 * k + 0.12, 7);
  return s;
}
/** Passants, bourse et lumignons du lot des rencontres : aucun sapin au-dessus d'eux. */
const SPOTS = [[-21, -11.6], [-15.8, -11.2], [11.9, 26.4], [-38, 24], [-16.6, 9.2], [20.4, -1.2]] as const;
/** Sapins, à l'écart des sentiers, des bouches et de ceux que l'on rencontre. Serrés au milieu du chemin, clairsemés en haut. */
export const TREES: readonly (readonly [number, number, number])[] = (() => {
  const out: [number, number, number][] = [], busy: readonly (readonly [number, number, number])[] = [...SPOTS.map(([x, z]) => [x, z, 3.5] as const), ...LANTERNS.map(([x, z]) => [x, z, 1.8] as const), ...BOULDERS.map(([x, z, r]) => [x, z, r + 0.9] as const), ...KEEP.map(([x, z, r]) => [x, z, r + 0.8] as const), ...CAIRNS.map(([x, z]) => [x, z, 1.6] as const),
    ...WAGONS.map(([x, z]) => [x, z, 2.4] as const), ...LOW.flatMap(([x, z, w]) => [[x - w / 4, z, w / 4 + 1.2] as const, [x + w / 4, z, w / 4 + 1.2] as const]), ...BARRELS.map(([x, z]) => [x, z, 1.4] as const), [CART.x, CART.z, 4], [WASH.x, WASH.z, 4.6], [-34.3, 28.7, 4], [5, -17.2, 7]];
  for (let i = 0; i < 1400 && out.length < 88; i++) {
    const x = (((i * 7919) % 10007) / 10007 - 0.5) * 85, z = -14 + ((i * 4211) % 9973) / 9973 * 44, wood = z > -1 && z < 13;
    if (near(TRAILS, x, z) < (wood ? 2.9 : 4.4) || near(TRACKS, x, z) < 1.9 || (!wood && i % 3 > 0) || BANKS.some(([a, b, c, d]) => x > a - 1.2 && x < b + 1.2 && z > c - 1.2 && z < d + 1.2) || busy.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2]) || WICKETS.some(([a, , c]) => Math.hypot(a + 1.5 - x, c - z) < 4)) continue;
    if (out.some((t) => Math.hypot(t[0] - x, t[1] - z) < 2.6)) continue;
    out.push([x, z, 0.75 + noise3(i * 0.37, 5, 0) * 0.95]);
  }
  return out;
})();
/** Devant la galerie du village, dos à elle. */
export const START = new THREE.Vector3(7, 0, 29.5);
