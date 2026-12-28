/** Tracés communs aux arènes neuves. Angles en degrés : 0 au sud, 90 à l'est. */
import * as THREE from 'three';
import type { GateId } from '../../core/types';
import type { Solids } from './collide';

export type Spot = readonly [x: number, z: number];
export const polar = (deg: number, r: number): Spot => { const a = deg * Math.PI / 180; return [Math.sin(a) * r, Math.cos(a) * r]; };
/** Emprise de la galerie sud : un pan qui la mordrait déplacerait ceux qui y passent. `southWall` ferme déjà tout autour. */
const bites = (x: number, z: number): boolean => z > 35.9 && x > -9.4 && x < 2.4;
/** Mur circulaire en 72 pans. `gaps` : ouvertures, centre et demi-largeur en degrés. */
export function ring(s: Solids, r: number, depth: number, top: number, gaps: readonly Spot[]): void {
  const n = 72, c = r + depth / 2, w = 2 * (r + depth) * Math.tan(Math.PI / n) + 0.05;
  for (let i = 0; i < n; i++) {
    const deg = (i + 0.5) * 5; if (gaps.some(([at, half]) => Math.abs(((deg - at + 540) % 360) - 180) < half)) continue;
    const a = deg * Math.PI / 180; let cut = false;
    for (let q = 0; q <= depth && !cut; q += 0.5) for (const e of [-w / 2, 0, w / 2]) cut ||= bites(Math.sin(a) * (r + q) + e * Math.cos(a), Math.cos(a) * (r + q) - e * Math.sin(a));
    if (!cut) s.box(Math.sin(a) * c, Math.cos(a) * c, w, depth, a, top);
  }
}
/** Points de porte posés au sol. */
export const gatesOf = (heightAt: (x: number, z: number) => number, spots: Record<GateId, readonly Spot[]>): Record<GateId, THREE.Vector3[]> =>
  Object.fromEntries(Object.entries(spots).map(([id, l]) => [id, l.map(([x, z]) => new THREE.Vector3(x, heightAt(x, z), z))])) as Record<GateId, THREE.Vector3[]>;
/** Pierres du feu de veille : assez basses pour qu'on se voie par-dessus. */
export const HEARTH = { r: 0.7, top: 0.6 } as const;
