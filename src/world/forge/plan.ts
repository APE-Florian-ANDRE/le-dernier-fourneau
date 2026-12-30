/** Plan de la terrasse des Soufflets : obstacles, hauteurs, sols, portes. x vers l'est, z vers le sud.
 *
 *   galerie (tunnel ouest) ─ halle des forges ─ corniche (balcon est)     z -34 … -5
 *   └──────────────── terrasse, vasque au centre ───────────────┘         z  -5 … 22
 *   brèche ouest ─ rempart ─ grande porte ─ chemin de ronde surélevé      z  22 … 25
 *   └──────────────── col enneigé ──────────────┘                         z  25 … 34,6
 *            └ défilé ─ galerie vers le chemin ┘                        z  34,6 … 52 */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import type { GateId, Surface } from '../../core/types';
import type { ArenaPlan } from '../build/arena-plan';
import { Solids } from '../build/collide';
import { gallerySolids } from '../build/gallery';
import { fbm3, noise3, smooth } from '../tex/noise';
import { lampRule, type LampPlan } from './lampes';
import { GATE, gateRule, type GatePlan } from './rule';
import { yardSolid } from '../build/yard';

/** La grille va jusqu'au bout de la galerie ; lueur et brume gardent l'emprise de la terrasse. */
export const HALF = 52, REACH = 37, WALK = 1.8;
/** Rectangle couvert : ni neige ni flocons. */
export const ROOF = new THREE.Vector4(-34, -36, 24.5, -6.2);
export const HOLES = [{ x: -29.5, w: 5, spring: 2.3 }, { x: -17, w: 7, spring: 3.6 }, { x: 0, w: 10, spring: 5 }, { x: 17, w: 7, spring: 3.6 }] as const;
export const PIERS = [-27.5, -21, -14.5] as const;
export const BRAZIERS: readonly (readonly [number, number])[] = [[-6.9, -3.4], [6.9, -3.4], [-23.5, -3.4], [23.5, -3.4], [-6.6, 19.6], [-19.2, 19.8], [21, 20.9], [-32.3, 9], [32.4, 5], [-6.7, 27.2], [6.7, 27.2], [32, -13.5], [28.3, -26.6], [-31.2, -14]];
/** Bord nord de la grille d'entrée. */
export const SEUIL = 34.6;
/** La herse de la grande porte, dans l'embrasure, et son taquet : au pied de la tour ouest, sous le brasero. */
export const PORTE: GatePlan = { at: [0, 23.7], width: 10.4, depth: 0.6, peg: [-5.6, 1.35, 21.35], radius: 0.6 };
/** Les trois braseros de la veille, un par porte. */
export const LAMPES: readonly LampPlan[] = ([['galerie', 2], ['corniche', 3], ['col', 4]] as const).map(([gate, fire]) => { const [x, z] = BRAZIERS[fire]!; return { gate, fire, at: [x, 1.2, z], radius: 0.75 }; });
export const VASQUE = { x: 0, z: 3 }, CRANE = { x: 18.5, z: 8.5 }, STACK = { x: -24.5, z: 5 };
export const BARRELS: readonly (readonly [number, number])[] = [[-16.2, 12.6], [-15.4, 13.4], [-16.4, 13.7], [25.7, -3.9], [26.5, -4.4], [31.9, 9.4], [-32.6, 1], [-32.7, 2.1], [10.9, -12], [-10.9, -9.4], [22.8, -12.6]];
export const ANVILS: readonly (readonly [number, number, number])[] = [[-14.6, -21, 0.5], [14.6, -21, -0.5], [-13.8, -13, 1.2], [13.8, -13.4, -1], [-18.6, -26, 0.2]];
export const BOULDERS: readonly (readonly [number, number, number])[] = [[-11.5, 29.3, 1.5], [13.5, 30.2, 1.7], [24.5, 28.6, 1.4], [-17.2, 32.2, 1.3]];
export const WALLS: readonly (readonly [number, number, number, number])[] = [[-12.6, 6.2, 5.6, 0.45], [11.2, 12.4, 5.2, -0.3], [9.8, -0.4, 3.8, 0.95]];
export const GATES: Record<GateId, THREE.Vector3[]> = {
  col: [[0, 32.6], [-4, 32], [4.2, 32.2], [-8, 32.8], [8.4, 32.4], [-24, 31.4], [-21, 29.5]].map(([x, z]) => new THREE.Vector3(x, heightAt(x, z), z)),
  galerie: [[-29.5, -28.2], [-30.4, -25.4], [-28.6, -23], [-30.4, -20], [-28.7, -17.2]].map(([x, z]) => new THREE.Vector3(x, heightAt(x, z), z)),
  corniche: [[30, -28.2], [31.2, -24.8], [29, -21.5], [31, -18.6], [29.4, -16]].map(([x, z]) => new THREE.Vector3(x, heightAt(x, z), z)),
};

/** Le chemin de ronde et ses deux rampes ; ailleurs, le sol naturel. */
export function deck(x: number, z: number): number {
  if (z >= 16.7 && z <= 22.2 && x >= 5.6 && x <= 34.5) return WALK * Math.min(1, Math.max(0, (x - 6) / 4.2));
  if (x >= 27.7 && x <= 34.5 && z >= 10.6 && z < 16.7) return WALK * Math.min(1, Math.max(0, (z - 11) / 5.7));
  return 0;
}
/** Le col monte jusqu'à la bouche de la galerie, où il se fait plat : 2,3 des deux côtés. */
export function ground(x: number, z: number): number {
  const c = smooth(24.5, 35, z); if (c <= 0) return 0;
  return 2.3 * c + (fbm3(x * 0.21, 3, z * 0.21, 3) - 0.5) * 0.9 * smooth(25, 28, z) * (1 - smooth(34, 35.7, z));
}
export function heightAt(x: number, z: number): number { return deck(x, z) + ground(x, z); }

const inRoof = (x: number, z: number) => x > ROOF.x && x < ROOF.z && z > ROOF.y && z < ROOF.w;
/** Couverture neigeuse, 0 à 1 ; les passages restent dégagés. */
export function snowAt(x: number, z: number): number {
  if (inRoof(x, z)) return 0;
  const n = fbm3(x * 0.16 + 9, 1, z * 0.16, 3);
  if (z > 23.5) return 0.55 + 0.6 * smooth(24, 28, z) - 0.5 * Math.exp(-x * x * 0.09) * (1 - smooth(27, 33, z));
  const edge = Math.max(smooth(24, 34, Math.abs(x)), smooth(15, 22, z)) * 0.55, fire = Math.exp(-(x * x + (z - 3) ** 2) / 46);
  const path = Math.exp(-(x * x) / 14) * 0.35;
  return n * 0.95 + edge - fire * 0.7 - path - 0.1;
}
export function surfaceAt(x: number, z: number): Surface {
  if (x < -26.5 && z < -5.5) return 'dirt';
  if (inRoof(x, z)) return 'stone';
  if (deck(x, z) > 0) return 'stone';
  return z > 24 || snowAt(x, z) + (noise3(x * 1.3, 0, z * 1.3) - 0.5) * 0.3 > 0.52 ? 'snow' : 'stone';
}

export function solids(): Solids {
  const s = new Solids(HALF), H = 17;
  // Pourtour
  s.rect(-42, -34, -5, 42, 10); s.rect(33.4, 42, -34, 22, 1.2); s.rect(-42, 42, -42, -33.8, H);
  // Haut du col : fermé, sauf le défilé qui mène à la galerie. Grille baissée, le mur est là où il a toujours été.
  s.rect(-57, -2, 34.6, 36, 12); s.rect(2, 57, 34.6, 36, 12); s.rect(-57, -9.3, 36, 57, 12); s.rect(2.3, 57, 36, 57, 12); gallerySolids(s, PASSAGES.forge, ORIGIN.forge); yardSolid(s, 'forge');
  s.box(0, SEUIL + 0.15, 4, 0.3, 0, 6.5, -5, { name: 'seuil', ghost: true }); s.toggle('seuil', false);
  // La grande porte : ouverte dans la première disposition, celle de la veille et de l'exercice.
  s.box(PORTE.at[0], PORTE.at[1], PORTE.width, PORTE.depth, 0, 9, -5, { name: GATE }); s.toggle(GATE, false);
  s.rect(31.2, 42, 22, 42, 10); s.rect(-42, -31, 25, 42, 10);
  // Façade, murs de la halle, galerie, corniche
  let x = -42; for (const h of HOLES) { s.rect(x, h.x - h.w / 2, -8, -5, H); x = h.x + h.w / 2; } s.rect(x, 27, -8, -5, H);
  s.rect(-27, -24, -34, -28.2, H); s.rect(-27, -24, -23.8, -5, H); s.rect(24, 27, -34, -28.2, H); s.rect(24, 27, -23.8, -5, H);
  s.rect(-42, -32, -34, -5, H); s.rect(-32, -27, -34, -30, H); s.rect(27, 34, -34, -30, H);
  for (const z of PIERS) { s.box(-9, z, 2, 2.3, 0, H); s.box(9, z, 2, 2.3, 0, H); }
  // Coulée du fond, fourneau, soufflets géants
  s.rect(-24, 24, -34, -30.6, 0.95); s.circle(0, -30.6, 3.6, 9); s.box(-21.6, -17.4, 3.9, 5.4, 0, 2.9); s.box(21.6, -17.4, 3.9, 5.4, 0, 2.9);
  s.circle(-22, -10.3, 1.5, 1); s.circle(-12, -29.5, 0.9, 1.5); s.circle(12, -29.5, 0.9, 1.5);
  // Rempart : brèche à l'ouest, grande porte au centre
  s.rect(-35, -27.5, 22, 25.2, 4.4); s.rect(-20.8, -8.4, 22, 25.2, 4.4); s.rect(-8.4, -5, 21.6, 25.8, 9); s.rect(5, 8.4, 21.8, 25.8, 9); s.rect(8.4, 34, 22, 25.2, 4.2);
  // Chemin de ronde : murs de soutènement et parapet
  s.rect(6.6, 28.1, 16.4, 16.9, WALK + 0.75); s.rect(27.6, 28.1, 11.2, 16.9, WALK + 0.75);
  // Mobilier
  s.circle(VASQUE.x, VASQUE.z, 2.3, 1.7); s.circle(STACK.x, STACK.z, 2.1, 12); s.box(CRANE.x, CRANE.z, 2.6, 2.6, 0.3, 3);
  for (const [bx, bz] of BRAZIERS) s.circle(bx, bz, 0.5, 1 + heightAt(bx, bz));
  for (const [bx, bz] of BARRELS) s.circle(bx, bz, 0.42, 1);
  for (const [ax, az] of ANVILS) s.circle(ax, az, 0.55, 0.9);
  for (const [bx, bz, r] of BOULDERS) s.circle(bx, bz, r * 0.92, r + ground(bx, bz));
  for (const [wx, wz, w, ry] of WALLS) s.box(wx, wz, w, 0.9, ry, 1.05);
  s.box(-14.8, 15.6, 1.7, 3, 0.7, 1.3); s.box(-13.4, -26.8, 1.1, 1.6, 0.4, 1.2); s.box(13.4, -26.8, 1.1, 1.6, -0.4, 1.2);
  return s;
}

/** Départ de toujours : retenter, veille, exercice et robot. */
export const START = new THREE.Vector3(0, 0, 11.5);
export const PLAN: ArenaPlan = {
  id: 'forge', half: HALF, reach: REACH, solids, grids: [[], [GATE]], heightAt, surfaceAt, gates: GATES, gateNames: { col: 'Le col', galerie: 'La galerie', corniche: 'La corniche' },
  spawn: START, yaw: 0, fire: new THREE.Vector3(VASQUE.x, 0, VASQUE.z),
  rule: gateRule(PORTE), vigil: lampRule(LAMPES),
};
