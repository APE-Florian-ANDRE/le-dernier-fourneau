/** Plan de la Fosse aux étincelles, ancien puits de coulée : un cercle nu, deux portes face à face, tout le reste derrière la margelle. */
import * as THREE from 'three';
import type { Surface } from '../../core/types';
import { Solids } from '../build/collide';
import { fbm3, mix, noise3, smooth } from '../tex/noise';

export const HALF = 34;
/** Rayons, du centre vers le bord : sol libre, rigole de métal, mur, terrasse. */
export const FREE = 11.35, CURB = 0.5, GUTTER = [11.85, 13.05] as const, MOLTEN = 0.42, WALL = 13.05, LEDGE = 1.75;
/** Départs : le héros au sud, regard au nord ; l'autre en face, demi-tour. */
export const START = new THREE.Vector3(0, 0, 5.5), RIVAL = new THREE.Vector3(0, 0, -5.5);
/** Portes closes, à cheval sur la rigole : 0 = nord, sous le gong ; 1 = sud. */
export const GATE = { w: 4.4, h: 3.1, r0: 11.35, r1: 14 };
const TAU = Math.PI * 2;
/** Point à l'angle `a` (0 = sud, sens direct vu du dessus), et rotation qui le tourne vers le centre. */
export const polar = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
export const inward = (a: number): number => a + Math.PI;

/** Gradins : hauteur et profondeur d'un degré, bord avant, d'accord avec tools/blender/models/p_gradin.py. */
export const STEP = { rise: 0.42, run: 0.62, front: -0.93, rows: 3 }, STANDS_AT = 15.75;
export const STANDS: readonly number[] = [-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, i) => s * (Math.PI / 2 + (i - 3) * 0.232)));
/** Bannières : de part et d'autre des portes, puis derrière le public. */
export const BANNERS: readonly { a: number; r: number }[] = [[0.35, 14.5], [0.6, 14.5], [2.8, 14.5], [1.1, 17.4], [Math.PI / 2, 17.4], [2.04, 17.4]].flatMap(([a, r]) => [{ a: a!, r: r! }, { a: -a!, r: r! }]);
export const BRAZIERS: readonly number[] = [0.475, 2.65].flatMap((a) => [a, -a]);
/** Becs d'où le métal tombe dans la rigole. */
export const SPOUTS: readonly number[] = [0.7, 2.44, -0.7, -2.44];
/** Vieux cubilot au nord-est : il nourrit la rigole. */
export const CUPOLA = { x: 11.2, z: -19.6, r: 2.1, h: 8.6 };

/** Plaques de fonte prises dans le dallage : œil central, anneau, huit rigoles anciennes couvertes. */
export const EYE = 1.75, RING = [6.3, 6.85] as const, SPOKES = 8, SPOKE = 0.24;
export function ironAt(x: number, z: number): boolean {
  const r = Math.hypot(x, z); if (r < EYE || (r > RING[0] && r < RING[1])) return true; if (r > 10.6) return false;
  const k = TAU / SPOKES, a = Math.atan2(x, z) - k / 2; return Math.abs(a - Math.round(a / k) * k) * r < SPOKE;
}
export function snowAt(x: number, z: number): number {
  const r = Math.hypot(x, z), n = (fbm3(x * 0.4 + 9, 3, z * 0.4, 3) - 0.5) * 0.9;
  // La chaleur du métal tient la margelle à nu ; la neige reste un peu en retrait, et partout dehors.
  if (r < WALL) return smooth(8.6, 10.2, r) * (1 - smooth(10.6, 11.4, r)) * 0.62 + n * smooth(6, 9, r);
  return 0.3 + smooth(14.2, 17.5, r) * 0.6 + n;
}
export const surfaceAt = (x: number, z: number): Surface => (ironAt(x, z) ? 'metal' : snowAt(x, z) > 0.5 ? 'snow' : 'stone');
/** Le jeu ne va jamais plus loin que la margelle ; au-delà, seul le décor s'en sert. */
export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z); if (r < FREE + 0.3) return 0;
  return LEDGE + smooth(18.6, 30, r) * 1.6 + (fbm3(x * 0.12, 5, z * 0.12, 3) - 0.4) * 1.1 * smooth(18.5, 23, r);
}
export const TREES: readonly (readonly [number, number, number])[] = Array.from({ length: 90 }, (_, i): [number, number, number] => {
  const a = i * 2.39996, r = 24.5 + ((i * 7919) % 100) * 0.3; return [...polar(a, r), 0.8 + noise3(i, 5, 0) * 0.8];
}).filter(([x, z]) => Math.hypot(x - CUPOLA.x, z - CUPOLA.z) > 5.5 && z > -19);

export function solids(): Solids {
  const s = new Solids(HALF), n = 48, d = 3.2;
  // Margelle, puis mur : on voit et on tire par-dessus, on ne les franchit pas.
  const ring = (r: number, depth: number, top: number): void => { for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, c = r + depth / 2, [x, z] = polar(a, c); s.box(x, z, 2 * (r + depth) * Math.tan(Math.PI / n) + 0.05, depth, a, top); } };
  ring(FREE, d, CURB); ring(WALL, d, LEDGE - 0.15);
  for (const g of [0, Math.PI]) { const [x, z] = polar(g, (GATE.r0 + GATE.r1) / 2 + 0.1); s.box(x, z, GATE.w, GATE.r1 - GATE.r0 + 0.1, g, GATE.h); }
  return s;
}

export interface Seat { x: number; y: number; z: number; ry: number; who: 0 | 1 | 2 | 3; cast: number; size: number }
/** Public : les quatre du village d'abord, chacun une fois et bien en vue, puis d'autres silhouettes mêlées dans les rangs. */
export function seats(count: number): Seat[] {
  const out: Seat[] = [], taken = new Set<string>();
  for (let i = 0; out.length < count && i < 400; i++) {
    const known = out.length < 4, side = out.length % 2 ? 7 : 0, bay = side + (known ? 2 + Math.floor(out.length / 2) * 2 : Math.floor(noise3(i * 1.7, 2, 9) * 97) % 7);
    const row = known ? 1 : Math.floor(noise3(i * 2.3, 7, 1) * 61) % 3, slot = known ? 1 : Math.floor(noise3(i * 3.1, 4, 5) * 83) % 4, key = `${bay}:${row}:${slot}`;
    if (taken.has(key)) continue; taken.add(key);
    const a = STANDS[bay]!, lx = (slot - 1.5) * 0.78 + (noise3(i, 1, 3) - 0.5) * 0.2, lz = -(STEP.front + STEP.run * (row + 0.5)), ry = inward(a), c = Math.cos(ry), t = Math.sin(ry), [x, z] = polar(a, STANDS_AT);
    const who = (known ? out.length : Math.floor(noise3(i, 8, 2) * 71) % 4) as Seat['who'];
    out.push({ x: x + lx * c + lz * t, y: LEDGE + STEP.rise * (row + 1), z: z - lx * t + lz * c, ry, who, cast: known ? 0 : 1 + (out.length % 3), size: known ? 1 : mix(0.95, 1.05, noise3(i, 3, 3)) });
  }
  return out;
}
