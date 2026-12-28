/** Plan de la nuit 2, le Deuxième Poste : une crête de 70 m sur 36. x vers l'est, z vers le sud, local.
 *
 *   ───────── précipice ─────────────── banquette ──┐   z -18 … -10,6, à +1,6
 *   col ──── murs de neige ─ poste ── feu ── fente      z -10 …  18
 *                         └ défilé ─ galerie ┘          z  18 …  36 */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import type { Surface } from '../../core/types';
import { NO_RULE, type ArenaPlan } from '../build/arena-plan';
import { Solids } from '../build/collide';
import { gallerySolids, southWall } from '../build/gallery';
import { gatesOf, HEARTH } from '../build/round';

export const HALF = 52, REACH = 37, X = 35, Z = 18, BENCH = 1.6;
/** Murs de neige : x, z, angle. Nommés mur0 à mur5. */
export const WALLS = [[-20, 3, 0.2], [-12.5, -8, 1.2], [-9, 9, -0.15], [8, 9, 0.1], [13.5, -1, 1.4], [22, 8, -0.3]] as const;
export const POST = { x: 0, z: -6.5, w: 7, d: 5.6, top: 4 } as const;
export const FIRE = new THREE.Vector3(0, 0, 0), START = new THREE.Vector3(0, 0, 2.5);

/** La banquette et ses deux rampes, chacune longée par un mur : aucun bord ne tombe à pic sous les pas. */
export function heightAt(x: number, z: number): number {
  if (z <= -10.35) return BENCH * Math.min(1, Math.max(0, (x - 6) / 4));
  return x > 28.15 && z < -5 ? BENCH * Math.min(1, Math.max(0, (-5.2 - z) / 5.15)) : 0;
}
export const surfaceAt = (): Surface => 'snow';
export function solids(): Solids {
  const s = new Solids(HALF);
  s.rect(-57, 57, -57, -Z, 10); s.rect(-57, -X, -Z, Z, 10); s.rect(X, 57, -Z, Z, 10); southWall(s, Z); gallerySolids(s, PASSAGES.neige, ORIGIN.neige);
  s.box(0, 36.15, 4, 0.3, 0, 6, -5, { name: 'seuil', ghost: true }); s.toggle('seuil', false);
  s.box(POST.x, POST.z, POST.w, POST.d, 0, POST.top);
  WALLS.forEach(([x, z, r], i) => s.box(x, z, 3.2, 0.9, r, 1.9, -5, { name: `mur${i}` }));
  // Soutènement de la banquette, et flanc de la rampe est
  s.rect(6.6, 28.4, -10.6, -10.1, 2.3); s.rect(27.9, 28.4, -10.6, -5, 2.3);
  s.circle(-25, -6, 1.4, 2); s.circle(-4, 12, 1, 1.4); s.circle(25.5, 1.5, 1.3, 2); s.circle(FIRE.x, FIRE.z, HEARTH.r, HEARTH.top);
  return s;
}
export const PLAN: ArenaPlan = {
  id: 'neige', half: HALF, reach: REACH, solids, grids: [[]], heightAt, surfaceAt, spawn: START, yaw: 0, fire: FIRE,
  gates: gatesOf(heightAt, { col: [[-33.5, 2], [-33.5, 5], [-33, 9], [-33.5, -3]], galerie: [[33.5, 3], [33.5, 6], [33.5, 9], [32.5, 12]], corniche: [[33.5, -16], [33, -13], [31.5, -16.5], [30.5, -14]] }),
  gateNames: { col: 'Le bout de la crête', galerie: 'La fente', corniche: 'La banquette' },
  rule: NO_RULE,
};
