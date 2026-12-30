/** Plan de la nuit 5, le Puits de relève : un anneau plat de 29 m de rayon autour du puits. x vers l'est, z vers le sud, local.
 *
 * Margelle de 7,2 m, chevalement sur quatre pieds, trois cloches à 19 m, cinq murets. Le feu est derrière le puits, au nord.
 * On arrive par l'escalier du sud, et eux aussi. */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import type { Surface } from '../../core/types';
import type { ArenaPlan } from '../build/arena-plan';
import { Solids } from '../build/collide';
import { gallerySolids, southWall } from '../build/gallery';
import { gatesOf, HEARTH, polar, ring } from '../build/round';
import { bellRule } from './rule';
import { yardSolid } from '../build/yard';

export const HALF = 52, REACH = 40, SHAFT = { r: 7.2, top: 1.1 } as const;
export const LEGS = [45, 135, 225, 315].map((d) => polar(d, 8.4));
export const BELLS = [60, 180, 300].map((d) => polar(d, 19));
/** Murets : angle, rayon. */
export const LOW = [[20, 22], [120, 23], [240, 20], [340, 13.5], [205, 13]] as const;
export const FIRE = new THREE.Vector3(0, 0, -12.5), START = new THREE.Vector3(0, 0, -15);

export const heightAt = (): number => 0;
export const surfaceAt = (): Surface => 'stone';
export function solids(): Solids {
  const s = new Solids(HALF);
  ring(s, 29, 8, 10, [[0, 6], [258, 7], [95, 7]]); ring(s, 37, 15, 10, [[0, 6]]); southWall(s, 29.5); gallerySolids(s, PASSAGES.cloche, ORIGIN.cloche); yardSolid(s, 'cloche');
  s.box(0, 36.15, 4, 0.3, 0, 6, -5, { name: 'seuil', ghost: true }); s.toggle('seuil', false);
  s.circle(0, 0, SHAFT.r, SHAFT.top); for (const [x, z] of LEGS) s.circle(x, z, 0.7, 12); for (const [x, z] of BELLS) s.circle(x, z, 0.8, 3);
  for (const [d, r] of LOW) { const [x, z] = polar(d, r); s.box(x, z, 3.4, 1, d * Math.PI / 180, 1.3); }
  s.circle(FIRE.x, FIRE.z, HEARTH.r, HEARTH.top);
  return s;
}
export const PLAN: ArenaPlan = {
  // Départ derrière le feu, tourné vers lui.
  id: 'cloche', half: HALF, reach: REACH, solids, grids: [[]], heightAt, surfaceAt, spawn: START, yaw: Math.PI, fire: FIRE,
  gates: gatesOf(heightAt, { col: [[0, 33.5], [-1.4, 32], [1.4, 32], [0, 30.5]], galerie: [polar(258, 35), polar(256, 33.5), polar(260, 33.5), polar(258, 32)], corniche: [polar(95, 35), polar(93, 33.5), polar(97, 33.5), polar(95, 32)] }),
  gateNames: { col: 'L’escalier', galerie: 'La recette', corniche: 'La brèche' },
  rule: bellRule(BELLS),
};
