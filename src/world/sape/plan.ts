/** Plan de la nuit 3, le Poste muet : un fond de sape à -1,7 m, une couronne tout autour. x vers l'est, z vers le sud, local.
 *
 * Le fond a 16 m de rayon, la couronne va de 17,3 à 30 m. Trois rampes les relient, à 0, 140 et 232 degrés ;
 * à l'ouest, un tunnel de plain-pied avec le fond coupe la couronne. */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import type { Surface } from '../../core/types';
import { NO_RULE, type ArenaPlan } from '../build/arena-plan';
import { Solids } from '../build/collide';
import { gallerySolids, southWall } from '../build/gallery';
import { gatesOf, HEARTH, polar, ring } from '../build/round';

export const HALF = 52, REACH = 37, FLOOR = -1.7;
export const RAMPS = [0, 140, 232] as const, RAMP = { from: 13.6, length: 6.4, half: 2.9 } as const;
/** Demi-largeur du tunnel, murs exclus. */
export const TUNNEL = 3.2;
/** Trous des bêtes de sape, à 12,8 m du centre. */
export const HOLES = [36, 108, 180, 252, 324].map((d) => polar(d, 12.8));
export const RUIN = { x: -1.2, z: 0.6, w: 4.4, d: 2.6, ry: 0.5, top: 0.5 } as const;
export const FIRE = new THREE.Vector3(0, FLOOR, 11.4), START = new THREE.Vector3(0, FLOOR, 13.6);

export function heightAt(x: number, z: number): number {
  for (const d of RAMPS) {
    const a = d * Math.PI / 180, along = x * Math.sin(a) + z * Math.cos(a), side = x * Math.cos(a) - z * Math.sin(a);
    if (Math.abs(side) <= RAMP.half && along >= RAMP.from && along <= RAMP.from + RAMP.length) return FLOOR * (1 - (along - RAMP.from) / RAMP.length);
  }
  return (x < 0 && x > -37.5 && Math.abs(z) < TUNNEL + 0.4) || Math.hypot(x, z) < 16.7 ? FLOOR : 0;
}
export const surfaceAt = (): Surface => 'dirt';
export function solids(): Solids {
  const s = new Solids(HALF);
  ring(s, 16.2, 1.1, 0.3, [[0, 10], [140, 10], [232, 10], [270, 11]]); ring(s, 30, 9, 10, [[0, 7], [270, 8]]); ring(s, 38, 14, 10, [[0, 7], [270, 6]]);
  for (const d of RAMPS) for (const e of [-1, 1]) { const a = d * Math.PI / 180, [x, z] = polar(d, RAMP.from + RAMP.length / 2), l = e * RAMP.half; s.box(x + l * Math.cos(a), z - l * Math.sin(a), 0.4, RAMP.length, a, 0.6); }
  for (const e of [-1, 1]) s.box(-26.5, e * 3.6, 20, 0.8, 0, 9);
  s.rect(-57, -37, -6, 6, 10); southWall(s, 30.5); gallerySolids(s, PASSAGES.sape, ORIGIN.sape);
  s.box(0, 36.15, 4, 0.3, 0, 6, -5, { name: 'seuil', ghost: true }); s.toggle('seuil', false);
  s.box(RUIN.x, RUIN.z, RUIN.w, RUIN.d, RUIN.ry, RUIN.top); s.circle(3.2, -2.4, 1, FLOOR + 1.4); s.circle(15, 17.5, 1.1, 1.6); s.circle(-9, -21, 1.1, 1.6);
  s.circle(FIRE.x, FIRE.z, HEARTH.r, FLOOR + HEARTH.top);
  return s;
}
export const PLAN: ArenaPlan = {
  id: 'sape', half: HALF, reach: REACH, solids, grids: [[]], heightAt, surfaceAt, spawn: START, yaw: 0, fire: FIRE,
  gates: gatesOf(heightAt, { col: [polar(196, 28), polar(202, 27.5), polar(208, 28), polar(214, 27.6)], galerie: [[-35.5, 0], [-34, 1.4], [-34, -1.4], [-32.5, 0]], corniche: [polar(84, 28), polar(92, 28), polar(100, 28), polar(108, 27.5)] }),
  gateNames: { col: 'L’ancien chemin', galerie: 'La galerie', corniche: 'Le bord' },
  rule: NO_RULE,
};
