/** Plan de Val-Tison : place au centre, portail au nord, maisons en couronne. */
import * as THREE from 'three';
import { ORIGIN, PASSAGES } from '../../core/route';
import type { Surface } from '../../core/types';
import { footprint, within } from '../build/body';
import { gallerySolids } from '../build/gallery';
import { Solids } from '../build/collide';
import { fbm3, mix, noise3, smooth } from '../tex/noise';

/** La grille va jusqu'au bout de la galerie du portail ; lueur et brume gardent l'emprise du village. */
export const HALF = 44, REACH = 33, RING = 28.6;
/** Emprise de la galerie du portail, et ses abords où aucun sapin ne pousse. */
export const CAVE = footprint(PASSAGES.portail, ORIGIN.village), CLEARING = footprint(PASSAGES.portail, ORIGIN.village, 1.6);
export const HEARTH = { x: 0, z: 1.5 }, PORTAL = { x: 0, z: -26.6 };
export interface House { x: number; z: number; w: number; d: number; ry: number; wall: number; kind: 0 | 1 | 2; smoke: boolean }
const toward = (x: number, z: number, turn = 0) => Math.atan2(-x, HEARTH.z - z) + turn;
const house = (x: number, z: number, w: number, d: number, wall: number, kind: 0 | 1 | 2, smoke: boolean, turn = 0): House => ({ x, z, w, d, ry: toward(x, z, turn), wall, kind, smoke });
export const HOUSES: readonly House[] = [
  house(-18.5, -8.5, 8, 6, 3, 0, true, 0.12), house(-20.5, 5.5, 7, 6, 3.4, 1, true), house(-13.5, 18.5, 8.4, 6, 2.9, 2, true, -0.15),
  house(14.5, 17.5, 8, 6.4, 3.2, 1, true, 0.18), house(20.5, 5, 7.4, 6, 3, 2, true), house(-10.6, -19.4, 6.6, 5.4, 2.9, 1, true, 0.1), house(10.8, -20.4, 7, 5.6, 3.3, 0, true, -0.12),
];
export const SMITHY = { x: 14.2, z: -7.2, ry: toward(14.2, -7.2), w: 7, d: 5 };
/** Mannequin d'armure : devant la forge, tourné vers l'arrivée (0 ; 16,5). De là, il se détache entre Maud et le mât des fanions (6,6 ; 6,4), qui le cacherait s'il restait dans l'axe du poteau. */
export const MANNEQUIN = { x: 11.9, z: -3.1, ry: Math.atan2(-11.9, 16.5 + 3.1), reach: 1.6 };
/** Râtelier d'armes à droite du mannequin, tourné comme lui vers l'arrivée : il dit de loin qu'ici l'on s'équipe. */
export const RACK = { x: 13.4, z: -1.5, ry: Math.atan2(-13.4, 16.5 + 1.5) };
/** Porche de la Fosse, entre deux maisons de l'ouest : `mouth` est le seuil, `reach` la portée de la porte du bas, `half` la demi-largeur de la cage d'escalier. */
export const PORCH = { x: -20.6, z: -1.6, ry: toward(-20.6, -1.6), w: 3.5, h: 3, depth: 3.9, half: 0.95, mouth: 1.15, reach: 1.5 };
export const WAGON = { x: -11.8, z: 2.4, ry: 1.15 }, CHEST = { x: -9.3, z: -1, ry: 1.3 }, BOARD = { x: -4.6, z: -14.6, ry: 0.5 }, WELL = { x: 7.6, z: 9.8 };
/** Étal du marché, sur le côté du chemin du portail, tourné vers le foyer. */
export const STALL = { x: 4.4, z: -12.3, ry: toward(4.4, -12.3), reach: 2.1 };
/** Repère local vers monde (rotation Y de three). */
export function local(o: { x: number; z: number; ry: number }, lx: number, lz: number): [number, number] {
  const c = Math.cos(o.ry), s = Math.sin(o.ry); return [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
}
const inPorch = (x: number, z: number): [number, number] => { const dx = x - PORCH.x, dz = z - PORCH.z, c = Math.cos(PORCH.ry), s = Math.sin(PORCH.ry); return [dx * c - dz * s, dx * s + dz * c]; };
/** Mailles du sol retirées sous le porche, jusqu'au mur du fond : l'escalier y descend. */
export function stairwell(x: number, z: number): boolean {
  const [lx, lz] = inPorch(x, z); return Math.abs(lx) < PORCH.half + 0.36 && lz < -0.35 && lz > -PORCH.depth + 0.15;
}
/** Sol où l'on marche : celui du village, et l'escalier du porche, huit marches de vingt centimètres. */
export const FOOT = { x: 0, z: -2.75 };
export function walkAt(x: number, z: number): number {
  const [lx, lz] = inPorch(x, z); if (Math.abs(lx) > PORCH.half || lz > -0.2 || lz < -PORCH.depth) return heightAt(x, z);
  return heightAt(PORCH.x, PORCH.z) + Math.max(-1.36, Math.min(0.04, 0.04 - (0.2 * (-lz - 0.36)) / 0.38));
}
/** Une maille retirée peut dépasser derrière le mur du fond, épais de 0,4 m : ce qui en sort est rebouché en mailles fines, dont le bord se perd dans le mur. */
export const behindPorch = (x: number, z: number): boolean => inPorch(x, z)[1] < -PORCH.depth + 0.2;
export const TREES: readonly (readonly [number, number, number])[] = (() => {
  const t: [number, number, number][] = [];
  for (let i = 0; i < 190; i++) {
    const a = i * 2.39996, r = 30.5 + ((i * 7919) % 100) * 0.27 + noise3(i, 0, 0) * 4, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.abs(x) < 6 && z < 0) continue; if (Math.abs(x) < 3.5 && z > 0) continue; if (within(CLEARING, x, z)) continue;
    t.push([x, z, 0.75 + noise3(i, 5, 0) * 0.75]);
  }
  return t;
})();
export const INNER_TREES: readonly (readonly [number, number, number])[] = [[-25, -14.5, 1], [-26.4, -4.9, 0.72], [24.6, -3.4, 0.95], [22.6, 13, 1.1], [-24, 13.6, 1.05], [2.8, 24.6, 0.8], [18.5, -16.5, 0.9]];
export const BARRELS: readonly (readonly [number, number])[] = [[9.4, -9.9], [18.4, -2.2], [-15.6, 9.2], [-16.3, 9.8], [9.8, 15.2]];
export const NPC_AT = {
  maud: [...local(SMITHY, -0.6, 3.5)] as [number, number], anselin: [...local(CHEST, 1.5, 0.35)] as [number, number], lise: [...local(BOARD, 1.75, 0.8)] as [number, number], tobin: [3.4, 5.1] as [number, number],
  odile: [...local(STALL, 1.95, 0.45)] as [number, number], bremond: [4.7, -21.2] as [number, number],
};

export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z), rise = smooth(18, 29, -z) * Math.exp(-(x * x) / 60) * 1.1;
  const y = rise + (fbm3(x * 0.13, 7, z * 0.13, 3) - 0.35) * 0.55 * smooth(23.5, 28, r);
  // Derrière le portail, le sol rejoint à plat celui de la galerie.
  return mix(y, PASSAGES.portail.floor, smooth(26.4, 27.9, -z) * (1 - smooth(3.5, 6, Math.abs(x))));
}
const PATHS: readonly (readonly [number, number, number, number, number])[] = [[0, 24, 0, 8, 1.7], [0, -5, 0, -30, 1.9], ...HOUSES.map((h) => { const [a, b] = local(h, 0, h.d / 2); return [a, b, a * 0.25, HEARTH.z + (b - HEARTH.z) * 0.25, 1.15] as const; }), [SMITHY.x, SMITHY.z, 3, 0, 2.4], [WAGON.x, WAGON.z, -3, 0, 2], [BOARD.x, BOARD.z, 0, -13, 1.6], [...local(PORCH, 0, 0.6), -4, 0, 1.7]];
export function snowAt(x: number, z: number): number {
  let clear = 1 - smooth(7.5, 11, Math.hypot(x - HEARTH.x, z - HEARTH.z));
  for (const [ax, az, bx, bz, w] of PATHS) {
    const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    clear = Math.max(clear, 1 - smooth(w * 0.5, w * 1.35, Math.hypot(x - ax - dx * t, z - az - dz * t)));
  }
  return 0.95 - clear * 0.88 + (fbm3(x * 0.35, 2, z * 0.35, 3) - 0.5) * 0.7;
}
export const surfaceAt = (x: number, z: number): Surface => (snowAt(x, z) > 0.5 ? 'snow' : 'stone');

/** `stall` : l'étal est monté (troisième nuit tenue). */
export function solids(stall = true, works: readonly { x: number; z: number; r: number }[] = []): Solids {
  const s = new Solids(HALF), n = 28;
  // Ceinture : talus, clôtures et sapins, ouverte sur la galerie du portail que ferme le rocher
  for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, x = Math.sin(a) * (RING + 1.2), z = Math.cos(a) * (RING + 1.2); if (z < -28 && Math.abs(x) < 4) continue; s.box(x, z, 2 * (RING + 1.2) * Math.tan(Math.PI / n) + 1, 2.4, a, 1.6); }
  gallerySolids(s, PASSAGES.portail, ORIGIN.village); s.rect(-13.6, CAVE.x, -52, -28.2, 9); s.rect(CAVE.z, 13.6, -52, -28.2, 9);
  for (const h of HOUSES) { s.box(h.x, h.z, h.w + 0.5, h.d + 0.5, h.ry, h.wall + 2.5); const [px, pz] = local(h, h.w / 2 + 0.75, -0.4); s.box(px, pz, 1.1, 2.6, h.ry, 1.3); }
  const { w, d, ry } = SMITHY, wall = (lx: number, lz: number, a: number, b: number, top: number) => { const [x, z] = local(SMITHY, lx, lz); s.box(x, z, a, b, ry, top); };
  wall(0, -d / 2, w + 0.4, 0.5, 4); wall(-w / 2, -0.6, 0.5, d - 1.2, 4); wall(w / 2, -0.6, 0.5, d - 1.2, 4); wall(1.7, -1.3, 2.2, 1.7, 4); wall(-w / 2, d / 2, 0.45, 0.45, 3.2); wall(w / 2, d / 2, 0.45, 0.45, 3.2);
  const [ax, az] = local(SMITHY, 0.9, 1.7); s.circle(ax, az, 0.5, 0.95);
  s.circle(MANNEQUIN.x, MANNEQUIN.z, 0.34, 1.85); s.box(RACK.x, RACK.z, 1.5, 0.66, RACK.ry, 1.7);
  // Porche : deux joues et un fond ; entre elles, l'escalier se descend.
  { const { w, h, depth, half } = PORCH, side = (w / 2 - half), wall = (lx: number, lz: number, a: number, b: number): void => { const [x, z] = local(PORCH, lx, lz); s.box(x, z, a, b, PORCH.ry, h + 0.8); };
    for (const k of [-1, 1]) wall(k * (half + side / 2), -depth / 2 + 0.05, side, depth); wall(0, -depth + 0.25, w, 0.5); for (const [bx, bz] of PORCH_BANNERS) s.circle(bx, bz, 0.3, 3.4); }
  for (const w of works) s.circle(w.x, w.z, w.r, 2);
  if (stall) s.box(STALL.x, STALL.z, 2.7, 1.25, STALL.ry, 2.3);
  s.circle(HEARTH.x, HEARTH.z, 2.35, 1.2); s.circle(WELL.x, WELL.z, 1.25, 2.4);
  s.box(WAGON.x, WAGON.z, 1.9, 3, WAGON.ry, 1.6); s.box(CHEST.x, CHEST.z, 1.2, 0.8, CHEST.ry, 0.8); s.box(BOARD.x, BOARD.z, 2.4, 0.4, BOARD.ry, 2.6);
  s.box(PORTAL.x - 3.1, PORTAL.z, 1.8, 1.8, 0, 6); s.box(PORTAL.x + 3.1, PORTAL.z, 1.8, 1.8, 0, 6);
  for (const [x, z, k] of INNER_TREES) s.circle(x, z, 0.45 * k + 0.15, 5);
  for (const [x, z] of BARRELS) s.circle(x, z, 0.42, 1);
  for (const [x, z] of BENCHES) s.box(x, z, 1.8, 0.45, benchTurn(x, z), 0.5);
  return s;
}
export const PORCH_BANNERS: readonly [number, number][] = [local(PORCH, -2.15, 0.42), local(PORCH, 2.15, 0.42)];
export const BENCHES: readonly (readonly [number, number])[] = [[-3.6, 3.9], [4.4, -0.6], [-2.6, -2.4]];
/** Seuils : la porte est décalée du côté opposé à la fenêtre, une maison sur deux. */
export const doorstep = (i: number): [number, number] => { const h = HOUSES[i]!; return local(h, (i & 1 ? 1 : -1) * h.w * 0.12, h.d / 2 + 0.45); };
/** Là où ont roulé les billes de Tobin : près du puits, de la charrette, d'un tonneau de la forge, du tableau et d'un sapin derrière l'arrivée ; toujours accessibles. Les indices de Tobin (villagers.ts) suivent cet ordre. */
export const MARBLES_AT: readonly (readonly [number, number])[] = [[9.3, 10.6], [-13.5, 4.2], [16.9, -1.9], [-6.2, -14.9], [1.6, 23.2]];
export const benchTurn = (x: number, z: number) => Math.atan2(HEARTH.x - x, HEARTH.z - z);
export const spawn = new THREE.Vector3(0, 0, 16.5);
