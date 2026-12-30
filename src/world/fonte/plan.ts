/** Plan de la nuit 4, la Cour des Moules : 60 m sur 43, une poche de coulée au centre. x vers l'est, z vers le sud, local.
 *
 *              la voie                               z -33 … -20
 *   four ─ plancher 0 ─ poche ── allée ─ passerelle  z -20 …  23   (passerelle à +0,9, x 23,5 à 30)
 *   charrois ─────── feu ─── plancher 1 ─┘
 *                 └ défilé ─ galerie ┘               z  23 …  36
 * Quatre dispositions : aucun plancher rompu, le premier, le second, les deux. */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import type { Surface } from '../../core/types';
import type { ArenaPlan } from '../build/arena-plan';
import { Solids } from '../build/collide';
import { gallerySolids, southWall } from '../build/gallery';
import { gatesOf, HEARTH } from '../build/round';
import { floorRule } from './rule';
import { yardSolid } from '../build/yard';

export const HALF = 52, REACH = 40, DECK = 0.9, PIT = -0.8;
/** Centres des deux planchers, larges de 9,2 m et profonds de 7,2 ; `slope` : sortie en pente, vers le mur extérieur. */
export const PITS = [[-11, -6.5], [11, 8.5]] as const, SIZE = { x: 4.6, z: 3.6, slope: 3, mouth: 1.5 } as const;
/** Haut et pied de chaque pente : par là qu'un Sourd entre dans la fosse et en sort. */
const RAMPS = PITS.map(([x, z]) => { const e = Math.sign(x); return [x + e * (SIZE.x + SIZE.slope + 1.2), z, x + e * (SIZE.x - 1), z] as const; });
export const PILLARS = [-18.6, 18.6].flatMap((x) => [-14.5, 1, 17].map((z) => [x, z] as const));
export const LADLE = { x: 0, z: 1, r: 2.1, top: 3.2 } as const;
export const FIRE = new THREE.Vector3(0, 0, 6), START = new THREE.Vector3(0, 0, 8.5);

/** `grid` : 0 à 3, un bit par plancher rompu. */
export function heightAt(x: number, z: number, grid = 0): number {
  if (x > 23.25 && x < 30.5 && Math.abs(z) < 13) return DECK * Math.min(1, (13 - Math.abs(z)) / 4);
  for (let i = 0; i < PITS.length; i++) {
    if (!(grid & (1 << i))) continue;
    const [cx, cz] = PITS[i]!, dx = (x - cx) * Math.sign(cx), dz = Math.abs(z - cz);
    if (Math.abs(dx) <= SIZE.x && dz <= SIZE.z) return PIT;
    if (dx > SIZE.x && dx < SIZE.x + SIZE.slope && dz <= SIZE.mouth) return PIT * (1 - (dx - SIZE.x) / SIZE.slope);
  }
  return 0;
}
/** Le bois du plancher `i`, trappe de la pente comprise : ce qui se voit en planches est ce qui casse. */
export function onWood(i: number, x: number, z: number): boolean {
  const [cx, cz] = PITS[i]!, dx = (x - cx) * Math.sign(cx), dz = Math.abs(z - cz);
  return (Math.abs(dx) <= SIZE.x && dz <= SIZE.z) || (dx > SIZE.x && dx < SIZE.x + SIZE.slope && dz <= SIZE.mouth);
}
export const surfaceAt = (x: number, z: number): Surface => (x > 23.25 && Math.abs(z) < 13 ? 'metal' : onWood(0, x, z) || onWood(1, x, z) ? 'wood' : 'stone');
export function solids(): Solids {
  const s = new Solids(HALF);
  s.rect(-57, -3.4, -57, -20, 10); s.rect(3.4, 57, -57, -20, 10); s.rect(-3.4, 3.4, -57, -33, 10); s.rect(-57, -30, -20, 13, 10); s.rect(-57, -30, 19, 23, 10); s.rect(-57, -38, 13, 19, 10); s.rect(30, 57, -20, 23, 10);
  southWall(s, 23); gallerySolids(s, PASSAGES.fonte, ORIGIN.fonte); yardSolid(s, 'fonte');
  s.box(0, 36.15, 4, 0.3, 0, 6, -5, { name: 'seuil', ghost: true }); s.toggle('seuil', false);
  s.circle(LADLE.x, LADLE.z, LADLE.r, LADLE.top); for (const [x, z] of PILLARS) s.box(x, z, 1.4, 1.4, 0, 9);
  s.rect(23, 23.5, -13, 13, DECK + 0.8); s.box(-24.5, 1, 2.2, 5, 0, 2.6); s.box(8.5, 18.6, 3, 1.6, 0.3, 1.2); s.box(-7.5, -14.6, 3, 1.6, -0.4, 1.2); s.circle(FIRE.x, FIRE.z, HEARTH.r, HEARTH.top);
  // Bords des fosses et joues de leur pente : au ras du sol, on tire par-dessus, on ne passe pas.
  PITS.forEach(([x, z], i) => {
    const e = Math.sign(x), { x: a, z: b, slope, mouth } = SIZE, tag = { name: `fosse${i}` }, wall = (x0: number, x1: number, z0: number, z1: number): void => s.rect(Math.min(x0, x1), Math.max(x0, x1), z0, z1, 0, tag);
    wall(x - a - 0.15, x + a + 0.15, z - b - 0.15, z - b + 0.15); wall(x - a - 0.15, x + a + 0.15, z + b - 0.15, z + b + 0.15); wall(x - e * a - 0.15, x - e * a + 0.15, z - b, z + b);
    const o = x + e * a; wall(o - 0.15, o + 0.15, z - b, z - mouth); wall(o - 0.15, o + 0.15, z + mouth, z + b); wall(o, o + e * slope, z - mouth - 0.3, z - mouth); wall(o, o + e * slope, z + mouth, z + mouth + 0.3);
    s.toggle(tag.name, false);
  });
  return s;
}
export const PLAN: ArenaPlan = {
  id: 'fonte', half: HALF, reach: REACH, solids, grids: [[], ['fosse0'], ['fosse1'], ['fosse0', 'fosse1']], heightAt, surfaceAt, spawn: START, yaw: 0, fire: FIRE,
  gates: gatesOf(heightAt, { col: [[-36.5, 16], [-35.5, 17.2], [-35.5, 14.8], [-34, 16]], galerie: [[0, -31.5], [-1.6, -30], [1.6, -30], [0, -28.5]], corniche: [[28, -12], [26, -9], [28, -6], [28, -2]] }),
  gateNames: { col: 'La porte des charrois', galerie: 'La voie', corniche: 'La passerelle' },
  rule: floorRule(PITS, RAMPS, onWood),
};
