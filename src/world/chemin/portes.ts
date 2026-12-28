/** Les cinq portes d'arène et celle du village. Chacune se reconnaît de loin à sa silhouette, de près à sa matière. */
import * as THREE from 'three';
import { NIGHT_PLACES, PASSAGES } from '../../core/route';
import { archWall, boxGeo, cylGeo, Kit, place } from '../build/kit';
import { boulder } from '../build/terrain';
import type { Smoke } from '../fire/flames';
import type { Hearth } from '../fire/lights';
import type { GlowSource } from '../build/materials';
import { BASIN, BAYS, STAYS } from './plan';
import { drift } from './relief';

/** Hauteur du seuil de chaque porte. */
export const SILLS: readonly number[] = NIGHT_PLACES.map((id) => PASSAGES[id].floor);
const [B1, B2, B3, B4, B5] = BAYS as unknown as readonly [number, number, number, number, number], FRONT = -32;
/** Le feu du portail : on le voit de tout le sentier haut. */
export const BEACON = { x: 1.6, y: 16.4, z: 35.6 } as const;
/** Le foyer de la place, derrière la crête : on n'en voit que la fumée éclairée. */
export const DOOR_SMOKES: readonly Smoke[] = [
  { x: B1 + 1.6, y: 16.6, z: -38, size: 1.9, rise: 13, warm: 0.35 }, { x: B1 + 1.4, y: 6.4, z: -30.8, size: 0.4, rise: 4.5, warm: 0.1 }, { x: B4 + 2, y: 9.5, z: -39, size: 2.6, rise: 12, warm: 1.5 }, { x: BASIN[0], y: 1.2, z: BASIN[1], size: 0.35, rise: 3.4, warm: 0.7 }, { x: -5, y: 9.4, z: 47, size: 2.6, rise: 15, warm: 0.9 },
];
export const DOOR_LIGHTS: readonly Hearth[] = [
  { x: B1 + 0.9, y: 4.1, z: -30.5, power: 15, reach: 8, color: 0xff7a2a }, { x: B2 - 2.4, y: 2.4, z: -30.2, power: 8, reach: 8, color: 0xffd7a0 }, { x: B3 - 3.5, y: 2.2, z: -30.3, power: 14, reach: 8, color: 0xffa638 }, { x: BASIN[0], y: 1.7, z: BASIN[1] + 0.8, power: 22, reach: 9, color: 0xff6a20 }, { x: B5 - 2.4, y: 2.5, z: -30.2, power: 9, reach: 8, color: 0xffc27a },
];
export const DOOR_GLOW: readonly GlowSource[] = [{ x: B1 + 0.9, z: -30.6, radius: 6, power: 0.24 }, { x: B3 - 3.5, z: -30, radius: 5.5, power: 0.2 }, { x: BASIN[0], z: BASIN[1] + 0.6, radius: 9, power: 0.5 }, ...[B2, B5].map((x) => ({ x: x - 2.6, z: -29.8, radius: 5, power: 0.14 }))];

const jewel = (k: Kit, mat: string, x: number, y: number, z: number, s = 1): Kit => k.box(mat, 0.16 * s, 0.24 * s, 0.16 * s, x, y, z).box('fer', 0.24 * s, 0.05 * s, 0.24 * s, x, y + 0.15 * s, z).box('fer', 0.2 * s, 0.04 * s, 0.2 * s, x, y - 0.14 * s, z);
/** Porche maçonné : mur percé d'une arche, claveaux, corniche. La bouche de trois mètres reste entière. */
function porch(k: Kit, stone: string, arch: string, h: number): void {
  k.add(stone, archWall(-2.7, 2.7, h, 0.95, [{ x: 0, w: 3.06, spring: 1.7 }]), place(0, -0.05, -0.05)).voussoirs(arch, { x: 0, w: 3.06, spring: 1.7 }, 0.3, 0.42, place(0, 0, 0.92)).box(arch, 5.7, 0.28, 1.25, 0, h + 0.06, 0.45, 0, 0.03);
}
/** 1. La Porte des Soufflets : maçonnerie noire, conduites de fonte, bouches de chaleur et haute cheminée qui souffle sa vapeur. */
function bellows(k: Kit): void {
  porch(k, 'moellons', 'dalles', 4.5);
  for (const [x, h] of [[5.1, 14.3], [7.2, 11.6]] as const) { k.add('fer', cylGeo(0.95, 0.62, h - 5, 16), place(x, 5 + (h - 5) / 2, -6)).add('fer', cylGeo(0.62, 0.86, 0.5, 16), place(x, h + 0.2, -6)); for (const y of [7, 9, 11]) if (y < h) k.add('fer', cylGeo(0.92, 0.92, 0.16, 16), place(x, y, -6)); }
  // Conduite coudée, du parement à la cheminée.
  k.beam('fer', [6.4, 0.1, 1.15], [6.4, 6.2, 1.15], 0.62, 0.62, true).add('fer', new THREE.SphereGeometry(0.36, 12, 8), place(6.4, 6.2, 1.15)).beam('fer', [6.4, 6.2, 1.15], [5.1, 7.2, -5.6], 0.62, 0.62, true); for (const y of [0.35, 2.4, 4.6]) k.add('fer', cylGeo(0.42, 0.42, 0.13, 14), place(6.4, y, 1.15));
  // Bouche de chaleur derrière ses barreaux.
  k.box('moellons', 2.5, 1.9, 0.5, 4.3, 1.25, 0.72, 0, 0.05).box('coulee', 1.5, 0.72, 0.08, 4.3, 1.25, 0.99).box('dalles', 2, 0.24, 0.42, 4.3, 1.78, 0.95, 0, 0.02).box('dalles', 2, 0.2, 0.46, 4.3, 0.76, 0.96, 0, 0.02); for (let i = 0; i < 6; i++) k.box('fer', 0.07, 0.8, 0.08, 3.65 + i * 0.26, 1.25, 1.06);
  for (const s of [-1, 1]) k.beam('fer', [s * 2.15, 2.9, 0.9], [s * 2.15, 2.9, 1.25], 0.05).add('fer', new THREE.TorusGeometry(0.2, 0.035, 6, 16), place(s * 2.15, 2.66, 1.2));
}
/** 2. Le Deuxième Poste : la neige monte jusqu'au linteau, des jalons la mesurent, un fanal veille sur la crête. */
function post(k: Kit): void {
  porch(k, 'moellons', 'moellons', 3.7); drift(k, 0, 3.75, 0.3, 6.4, 0.75, 2, 0, 5); drift(k, -3, -0.1, 1.1, 3, 1.5, 2.6, 0.2, 6); drift(k, 4.6, -0.1, 0.9, 5.4, 2.3, 2.4, -0.1, 7); drift(k, 7.4, -0.1, 1, 4, 1.4, 2.8, 0.2, 8);
  for (let i = 0; i < 13; i++) { const l = 0.18 + Math.abs(Math.sin(i * 4.7)) * 0.5, x = -2.2 + i * 0.37; k.add('glace', new THREE.ConeGeometry(0.03 + l * 0.05, l, 5), place(x, 3.62 - l / 2, 1.08, 0, Math.PI)); }
  for (const [x, z, h] of [[-1.9, 2.4, 2.6], [2.3, 3.4, 2.9], [-1.9, 6.2, 2.5]] as const) { k.beam('rondins', [x, -0.3, z], [x + 0.05, h, z], 0.09, 0.09, true); for (const y of [h - 0.25, h - 0.75]) k.add('toile', cylGeo(0.062, 0.062, 0.22, 8), place(x + 0.04, y, z)); }
  // Tour du fanal, cage de fer et lampe pâle.
  k.add('moellons', cylGeo(1.75, 1.25, 7.4, 16, 0.08), place(5, 7.6, -4.6)).add('dalles', cylGeo(1.6, 1.6, 0.24, 16), place(5, 11.4, -4.6)); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.beam('fer', [5 + Math.cos(a) * 0.9, 11.5, -4.6 + Math.sin(a) * 0.9], [5 + Math.cos(a) * 0.62, 13.3, -4.6 + Math.sin(a) * 0.62], 0.08); }
  k.add('fanal', cylGeo(0.44, 0.44, 1.15, 14), place(5, 12.3, -4.6)).add('fer', cylGeo(1.05, 0.08, 0.8, 14), place(5, 13.65, -4.6)).add('neige', cylGeo(1.7, 1.45, 0.16, 16), place(5, 11.58, -4.6)); jewel(k, 'fanal', 1.25, 2.75, 1.25); k.beam('fer', [1.25, 3, 1], [1.25, 3, 1.28], 0.04);
}
/** 3. Le Poste muet : une descente boisée, étais, garnissage de planches, lampe ambrée. */
function sap(k: Kit): void {
  const at = STAYS.map(([x]) => x - (B3 - 3.5));
  for (const z of [0.4, 1.6]) { for (const x of at) k.beam('rondins', [x, -0.3, z], [x * 0.96, 3.35, z], 0.3, 0.3, true); k.beam('rondins', [-2.35, 3.42, z], [2.35, 3.42, z], 0.34, 0.34, true); }
  for (let i = 0; i < 9; i++) k.box('bois', 0.46, 0.09, 2.2 + Math.sin(i * 3.1) * 0.3, -1.95 + i * 0.49, 3.63 + (i & 1) * 0.03, 0.9, Math.sin(i * 5) * 0.04); drift(k, 0.2, 3.66, 0.8, 4.4, 0.42, 2.1, 0, 14);
  // Planches clouées sur la roche, étais couchés contre la paroi.
  for (let i = 0; i < 6; i++) k.box('bois', 0.44, 3 + Math.sin(i * 2.3) * 0.35, 0.08, 2.35 + i * 0.47, 1.45, 0.86 + (i % 3) * 0.03, 0, 0, 0, Math.sin(i * 7) * 0.03); for (const y of [0.7, 2.3]) k.beam('rondins', [2, y, 1], [5.2, y, 1], 0.15, 0.15, true);
  k.beam('rondins', [5.9, 0, 2.2], [4.6, 3.4, 0.9], 0.26, 0.26, true).beam('rondins', [6.9, 0, 2.1], [6, 4.4, 0.7], 0.26, 0.26, true);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) k.add('rondins', cylGeo(0.17, 0.16, 2.7, 8), place(7.4, 0.17 + r * 0.29, 1.2 + c * 0.34 + r * 0.17, 0.02 * c, 0, Math.PI / 2));
  // Une corne sans pavillon : ici, personne ne répond.
  k.beam('fer', [-0.9, 3.3, 1.75], [-0.9, 2.86, 1.75], 0.04); jewel(k, 'ambre', -0.9, 2.66, 1.75, 1.25); for (const [x, z, r] of [[-2.7, 2.6, 0.5], [-2.4, 3.6, 0.34], [3.4, 1.6, 0.36]] as const) boulder(k, 'roche', x, 0.1, z, r, x * 3);
}
/** 4. La Cour des Moules : portail de fer grand ouvert, rigole de métal vif, moules empilés, lueur sur la fumée. */
function foundry(k: Kit): void {
  for (const x of [-1.85, 1.85]) k.box('fer', 0.55, 3.7, 0.6, x, 1.85, 0.45).box('dalles', 0.95, 0.4, 0.95, x, 0.12, 0.45, 0, 0.03); k.box('fer', 4.9, 0.6, 0.62, 0, 3.72, 0.45).box('fer', 5.3, 0.12, 0.8, 0, 4.05, 0.45); for (let i = 0; i < 9; i++) k.add('fer', new THREE.SphereGeometry(0.06, 8, 6), place(-2 + i * 0.5, 3.72, 0.78));
  // Les deux vantaux, ouverts pour de bon.
  for (const [m, s] of [[place(1.62, 0.05, 0.9, -0.06), 1], [place(-1.62, 0.05, 0.4, -Math.PI / 2 + 0.05), 1]] as const) { k.add('fer', boxGeo(1.45, 3.1, 0.1), new THREE.Matrix4().multiplyMatrices(m, place(s * 0.73, 1.55, 0))); for (const y of [0.4, 1.55, 2.7]) k.add('noir', boxGeo(1.4, 0.16, 0.16), new THREE.Matrix4().multiplyMatrices(m, place(s * 0.73, y, 0))); }
  const bx = BASIN[0] - (B4 - 3.5), bz = BASIN[1] - FRONT;
  // Chute de métal, du haut de la paroi au creuset.
  k.box('fer', 0.95, 0.14, 1.2, bx, 4.6, 0.55).box('coulee', 0.5, 0.1, 1.2, bx, 4.7, 0.62).box('coulee', 0.42, 3.8, 0.1, bx, 2.75, 1.2); for (const s of [-1, 1]) k.box('fer', 0.12, 0.3, 1.25, bx + s * 0.42, 4.74, 0.55).beam('fer', [bx + s * 0.75, 0.2, 0.75], [bx + s * 0.5, 4.6, 0.75], 0.14);
  k.add('fer', cylGeo(0.62, 0.78, 0.86, 18), place(bx, 0.43, bz)).add('fer', new THREE.TorusGeometry(0.76, 0.07, 6, 20), place(bx, 0.86, bz, 0, Math.PI / 2)).add('coulee', new THREE.CircleGeometry(0.72, 20), place(bx, 0.8, bz, 0, -Math.PI / 2));
  for (const [x, z, h] of [[7.6, 1.3, 3], [8.5, 1.4, 2], [8, 2.2, 1]] as const) for (let i = 0; i < h; i++) k.box('dalles', 0.78, 0.32, 0.6, x, 0.16 + i * 0.36, z, i * 0.1 + x, 0.02).box('fer', 0.84, 0.05, 0.66, x, 0.33 + i * 0.36, z, i * 0.1 + x);
  // Laitier refroidi, encore rouge dans ses fentes ; deux cheminées trapues.
  for (const [x, z, r] of [[-2.6, 2.4, 0.4], [4.3, 1.3, 0.42]] as const) boulder(k, 'noir', x, 0.12, z, r, x * 2.3);
  for (const x of [4, 7]) k.add('moellons', cylGeo(1.3, 0.95, 6, 14, 0.05), place(x, 7.4, -7)).add('fer', cylGeo(1.05, 1.05, 0.3, 14), place(x, 10.3, -7)).add('coulee', new THREE.CylinderGeometry(0.97, 0.97, 0.1, 14, 1, true), place(x, 10.52, -7));
}
/** 5. Le Puits de relève : le chevalement et ses deux molettes, noirs sur le ciel. */
function shaft(k: Kit): void {
  porch(k, 'dalles', 'moellons', 4.2); const cx = 4.2, cz = -6, y0 = 4, top = 17.4;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam('rondins', [cx + sx * 2.7, y0, cz + sz * 2], [cx + sx * 1, top, cz + sz * 0.7], 0.44);
  for (const [y, w] of [[8, 2.2], [11, 1.8], [14, 1.42], [top, 1.15]] as const) { const d = w * 0.72; for (const s of [-1, 1]) { k.beam('rondins', [cx - w, y, cz + s * d], [cx + w, y, cz + s * d], 0.26).beam('rondins', [cx + s * w, y, cz - d], [cx + s * w, y, cz + d], 0.26); if (y < top) k.beam('rondins', [cx - w * s, y, cz + d], [cx + w * 0.8 * s, y + 3, cz + d * 0.8], 0.18); } }
  k.beam('rondins', [cx + 7, y0, cz - 0.4], [cx + 0.9, top - 0.4, cz], 0.4);
  // Molettes : jante, rayons, moyeu ; le câble file vers le puits.
  for (const s of [-1, 1]) {
    const x = cx + s * 1.05, y = top + 1.5, z = cz; k.add('fer', new THREE.TorusGeometry(1.7, 0.13, 6, 30), place(x, y, z, 0.18)).add('fer', new THREE.TorusGeometry(1.45, 0.05, 5, 30), place(x, y, z, 0.18)).add('fer', cylGeo(0.22, 0.22, 0.5, 10), place(x, y, z, 0.18, Math.PI / 2));
    for (let i = 0; i < 6; i++) k.add('fer', boxGeo(0.09, 3.3, 0.09), new THREE.Matrix4().multiplyMatrices(place(x, y, z, 0.18), place(0, 0, 0, 0, 0, (i / 6) * Math.PI)));
    k.beam('fer', [x + 1.65, y, z], [cx + 7.4, y0, cz + s * 0.3], 0.05, 0.05, true); k.beam('rondins', [x - 0.7, top, cz + 0.4], [x, y, cz + 0.4], 0.16).beam('rondins', [x + 0.7, top, cz + 0.4], [x, y, cz + 0.4], 0.16);
  }
  jewel(k, 'ambre', cx, top - 0.7, cz + 1.2, 2); jewel(k, 'lampe', 1.3, 3, 1.25); k.beam('fer', [1.3, 3.24, 0.9], [1.3, 3.24, 1.28], 0.04);
  // Touret de câble et marches usées devant le seuil.
  for (const s of [-1, 1]) k.add('bois', cylGeo(0.62, 0.62, 0.08, 18), place(4.6 + s * 0.42, 0.6, 1.55, 0, 0, Math.PI / 2)); k.add('fer', cylGeo(0.42, 0.42, 0.78, 14), place(4.6, 0.6, 1.55, 0, 0, Math.PI / 2)); for (let i = 0; i < 6; i++) k.add('fer', new THREE.TorusGeometry(0.44, 0.035, 5, 18), place(4.27 + i * 0.13, 0.6, 1.55, Math.PI / 2));
}
/** Le portail de Val-Tison, vu du dehors : le même appareil que sur la place, et son feu au-dessus de la crête. */
function home(k: Kit): void {
  k.area('portail').from(place(7, 1, 32, Math.PI)); porch(k, 'moellons', 'dalles', 4.6); for (const s of [-1, 1]) { k.beam('fer', [s * 2.1, 3, 0.9], [s * 2.1, 3, 1.26], 0.045); jewel(k, 'lampe', s * 2.1, 2.78, 1.24); }
  k.from(null); const { x, y, z } = BEACON; k.add('moellons', cylGeo(2.1, 1.3, 11.4, 16, 0.08), place(x, y - 6.7, z)).add('dalles', cylGeo(1.65, 1.65, 0.26, 16), place(x, y - 0.95, z)).add('fer', cylGeo(0.4, 0.95, 0.75, 14), place(x, y - 0.45, z)); for (let i = 0; i < 7; i++) k.beam('noir', [x + Math.cos(i) * 0.55, y - 0.2, z + Math.sin(i) * 0.55], [x - Math.cos(i) * 0.2, y + 0.4, z - Math.sin(i) * 0.2], 0.14, 0.14, true);
}
/** Une porte par étape. */
export function* doors(k: Kit): Generator<void> {
  for (const [i, make] of [bellows, post, sap, foundry, shaft].entries()) { k.area(`porte${i}`).from(place(BAYS[i]! - 3.5, SILLS[i]!, FRONT)); make(k); k.from(null); lintel(k, BAYS[i]! - 3.5, SILLS[i]!, FRONT); yield; }
  home(k); k.area('sud'); lintel(k, 7, 1, 32, -1); yield; k.area('');
}
/** Au-dessus de la bouche, un gros bloc couvre le toit de la galerie et s'avance un peu. */
const lintel = (k: Kit, x: number, y: number, z: number, out: 1 | -1 = 1): void => { boulder(k, 'roche', x - 0.3, y + 5.7, z - out * 1.6, 3.4, x * 0.7, 0.78); boulder(k, 'roche', x + 2.9, y + 6.5, z - out * 2, 2.6, x * 0.3 + 2, 0.8); };

/** Double chaîne tendue entre deux piquets, en travers de la bouche ; un chiffon rouge en son milieu la fait voir de loin. */
export function chain(k: Kit): void {
  const z = 1.1; for (const s of [-1, 1]) k.beam('rondins', [s * 1.5, -0.3, z], [s * 1.5, 1.5, z], 0.17, 0.17, true).add('fer', new THREE.TorusGeometry(0.1, 0.03, 6, 12), place(s * 1.4, 1.22, z)).add('fer', new THREE.TorusGeometry(0.1, 0.03, 6, 12), place(s * 1.4, 0.7, z));
  for (const [y, sag] of [[1.22, 0.24], [0.7, 0.18]] as const) for (let i = 0; i < 17; i++) { const u = ((i + 0.5) / 17) * 2 - 1, g = new THREE.TorusGeometry(0.095, 0.03, 5, 9); g.scale(1.25, 0.72, 1); k.add('fer', g, place(u * 1.36, y - sag * (1 - u * u), z, 0, (i & 1) * Math.PI / 2, Math.atan((sag * 2 * u) / 1.36))); }
  k.box('toile', 0.3, 0.42, 0.02, 0.05, 0.78, z + 0.05, 0.1, 0, 0, 0.06);
}
