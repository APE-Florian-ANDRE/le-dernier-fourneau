/** Enceinte du Puits de relève : mur de soutènement à niches, escaliers taillés, brèche, falaises. Angles en degrés, comme `polar`. */
import * as THREE from 'three';
import { archWall, cylGeo, type Kit, place } from '../build/kit';
import { HEARTH, polar, type Spot } from '../build/round';
import { boulder, cliff } from '../build/terrain';
import { fbm3, mix, noise3, smooth } from '../tex/noise';
import { BELLS, FIRE, LOW, SHAFT } from './plan';

const RAD = Math.PI / 180;
/** Rayon du parement, hauteur du mur, rayon de la falaise qui le domine. */
export const WALL = 29.02, HIGH = 3.4, ROCK = 31;
/** Demi-largeur d'un pan de `ring` à 29 m : c'est lui qui borde les ouvertures. */
const PAN = 1.64;
/** Point d'un pan : direction `deg`, distance `r`, décalage `s` le long du mur. */
export const along = (deg: number, r: number, s: number): Spot => { const a = deg * RAD; return [Math.sin(a) * r + Math.cos(a) * s, Math.cos(a) * r - Math.sin(a) * s]; };
/** Repère posé sur le cercle ; z local vers le centre, x local vers les angles décroissants. */
export const facing = (deg: number, r: number, y = 0): THREE.Matrix4 => { const [x, z] = polar(deg, r); return place(x, y, z, deg * RAD + Math.PI); };
/** Paroi courbe vue du centre, d'un seul tenant. */
export function curtain(r: number, a0: number, a1: number, y0: number, y1: number, step = 0.8, rough = 0.06): THREE.BufferGeometry {
  const n = Math.max(3, Math.round(((a1 - a0) * RAD * r) / step)), m = Math.max(1, Math.round((y1 - y0) / step)), pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const a = (a0 + ((a1 - a0) * i) / n) * RAD, y = y0 + ((y1 - y0) * j) / m, k = r + noise3(Math.sin(a) * r * 0.9, y * 0.9, Math.cos(a) * r * 0.9) * rough * 2;
    pos.push(Math.sin(a) * k, y, Math.cos(a) * k); uv.push(a * r, y);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const p = i * (m + 1) + j, s = p + m + 1; idx.push(p, p + 1, s, s, p + 1, s + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Dalles de couronnement ; `y` : dessous. */
function coping(k: Kit, a0: number, a1: number, r: number, y: number, deep: number): void {
  const n = Math.max(1, Math.round(((a1 - a0) * RAD * r) / 1.7)), w = ((a1 - a0) * RAD * (r + deep / 2)) / n;
  for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * (i + 0.5)) / n, [x, z] = polar(a, r + deep / 2); k.box('dalles', w - 0.03, 0.22, deep, x, y + 0.11 + 0.02 * Math.sin(i * 2.7 + a), z, a * RAD, 0.02); }
}
type Niche = 'porte' | 'banc' | 'crochets' | 'charbon';
const NICHES: readonly Niche[] = ['crochets', 'porte', 'charbon', 'banc', 'porte', 'crochets', 'banc'];
/** Une travée du mur : niche voûtée entre deux contreforts. Les lampes des équipes y pendaient. */
function bay(k: Kit, deg: number, what: Niche, seed: number): void {
  const half = WALL * Math.tan(5 * RAD), arch = { x: 0, w: 3, spring: 1.15 };
  k.from(facing(deg, WALL));
  k.add('moellons', archWall(-half - 0.02, half + 0.02, HIGH, 0.75, [arch]), place(0, 0, -0.75)).voussoirs('dalles', arch, 0.34, 0.34, place(0, 0, -0.12));
  k.box(what === 'porte' ? 'noir' : 'moellons', 3.2, 2.8, 0.05, 0, 1.4, -0.76);
  k.box('moellons', 0.9, 3.0, 0.3, half, 1.5, 0.02, 0, 0.04).box('dalles', 1.02, 0.2, 0.42, half, 3.06, 0.02, 0, 0.02);
  if (what === 'porte') {
    for (let i = 0; i < 6; i++) { const x = -1.2 + i * 0.48, h = 1.15 + Math.sqrt(Math.max(0, 2.2 - x * x)); k.box('bois', 0.45, h, 0.08, x, h / 2, -0.52 + 0.01 * Math.sin(i * 4 + seed)); }
    for (const y of [0.45, 1.35, 2.1]) k.box('fer', 2.7 - (y > 2 ? 0.7 : 0), 0.1, 0.05, 0, y, -0.45);
    // Condamnée : deux planches clouées en travers.
    k.box('bois', 2.9, 0.24, 0.07, 0, 1.0, -0.3, 0, 0, 0, 0.32 + 0.05 * Math.sin(seed)).box('bois', 2.9, 0.24, 0.07, 0, 1.15, -0.24, 0, 0, 0, -0.28);
  } else if (what === 'crochets') {
    k.beam('rondins', [-1.42, 1.98, -0.4], [1.42, 1.98, -0.4], 0.12, 0.12, true);
    for (let i = 0; i < 7; i++) { const x = -1.2 + i * 0.4, l = 0.35 + 0.35 * Math.abs(Math.sin(i * 2.3 + seed)); k.chain('fer', x, 1.95, 1.95 - l, -0.4, 0.08); if ((i + seed) % 3 === 0) k.box('fer', 0.13, 0.2, 0.13, x, 1.84 - l, -0.4).box('fer', 0.17, 0.03, 0.17, x, 1.96 - l, -0.4); }
  } else if (what === 'banc') {
    k.box('bois', 2.5, 0.09, 0.42, 0, 0.5, -0.45); for (const x of [-1, 1]) k.box('bois', 0.1, 0.5, 0.36, x, 0.25, -0.45);
    k.box('bois', 2.5, 0.08, 0.3, 0, 1.4, -0.58); for (let i = 0; i < 3; i++) k.add('fer', cylGeo(0.13, 0.15, 0.2, 10), place(-0.8 + i * 0.62 + 0.1 * Math.sin(seed + i), 1.54, -0.56));
  } else for (let i = 0; i < 7; i++) boulder(k, 'noir', -1.05 + i * 0.35, 0.12 + 0.26 * Math.max(0, 1 - Math.abs(i - 3) * 0.33), -0.42 + 0.08 * Math.sin(i * 3 + seed), 0.34, i * 2.3 + seed);
  k.from(null);
}
/** Volée de marches le long du mur, qui monte en s'éloignant de la porte. `e` : sens. Elle finit sur le couronnement. */
function stair(k: Kit, e: 1 | -1): void {
  const n = 17, from = 8.9, run = 0.6;
  for (let i = 0; i < n; i++) { const a = e * (from + (i + 0.5) * run), [x, z] = polar(a, 29.95), y = ((i + 1) * HIGH) / n; k.box('dalles', 0.34, 0.2, 1.9, x, y - 0.1, z, a * RAD, 0.01).add('moellons', curtain(29.06, a - run / 2, a + run / 2, 0, Math.max(0.05, y - 0.18))); }
  const a0 = from + n * run; coping(k, Math.min(e * a0, e * 20), Math.max(e * a0, e * 20), WALL, HIGH, 1.9); k.add('moellons', curtain(WALL, Math.min(e * a0, e * 20), Math.max(e * a0, e * 20), 0, HIGH));
  k.add('moellons', curtain(30.85, Math.min(e * 8, e * 20), Math.max(e * 8, e * 20), 0, HIGH + 1.2));
  // Main courante : une chaîne entre des poteaux scellés au bord des marches.
  let last: [number, number, number] | null = null;
  for (let i = 0; i <= 4; i++) { const t = i / 4, [x, z] = polar(e * (from + 0.4 + t * n * run * 0.96), 29.14), y = t * HIGH; const top: [number, number, number] = [x, y + 0.95, z]; k.beam('fer', [x, y - 0.05, z], top, 0.06, 0.06, true); if (last) { const mid: [number, number, number] = [(last[0] + x) / 2, (last[1] + top[1]) / 2 - 0.14, (last[2] + z) / 2]; k.beam('fer', last, mid, 0.035, 0.035, true).beam('fer', mid, top, 0.035, 0.035, true); } last = top; }
}
/** La montagne autour du puits : une seule paroi, du flanc est de la galerie à son flanc ouest, qui entre dans chaque couloir. Elle s'abaisse vers la brèche, où passe le ciel. */
function mountain(k: Kit): void {
  const line: Spot[] = [[2.7, 45], [2.1, 37.4], [2.1, 35.9], [3.05, 35.3], [3.05, 31.2], ...arc(9, 86, ROCK), along(87.5, 31, PAN), along(87.5, 36.6, PAN), polar(91, 38.4), polar(99, 38.4), along(102.5, 36.6, -PAN), along(102.5, 31, -PAN), ...arc(104, 246, ROCK),
    along(247.5, 31, PAN), along(247.5, 37, PAN), polar(252, 38.6), polar(263, 38.6), along(267.5, 37, -PAN), along(267.5, 31, -PAN), ...arc(269, 351, ROCK), [-3.05, 31.2], [-3.05, 35.3], [-2.1, 35.9], [-2.1, 37.4], [-2.7, 45]];
  const lower = (x: number, z: number): number => { const d = Math.abs(((Math.atan2(x, z) / RAD - 95 + 540) % 360) - 180); return mix(0.36, 1, smooth(9, 42, d)); };
  // La falaise du kit a partout la même hauteur et le même recul. Ici elle s'abaisse vers la brèche, et se redresse aux coins des couloirs : couchée, elle s'y replierait en pointes.
  const corners: Spot[] = [[3.05, 31.2], [-3.05, 31.2], along(87.5, 31, PAN), along(102.5, 31, -PAN), along(247.5, 31, PAN), along(267.5, 31, -PAN)];
  const slope = (x: number, z: number): boolean => x > 37.6 && Math.abs(z + 3.3) < 3.2;
  const upright = (x: number, z: number): number => slope(x, z) ? 1.3 : Math.hypot(x, z) > 32.5 ? 0.22 : mix(0.22, 1, smooth(2, 9, Math.min(...corners.map(([a, b]) => Math.hypot(x - a, z - b)))));
  const height = 16, rows = Math.max(5, Math.round(height / 1.1)) + 1;
  const low = { add: (mat: string, g: THREE.BufferGeometry) => {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let c = 0; c < p.count; c += rows) { const x = p.getX(c), z = p.getZ(c), u = upright(x, z), h = slope(x, z) ? 0.2 : lower(x, z); for (let i = c; i < c + rows; i++) p.setXYZ(i, x + (p.getX(i) - x) * u, p.getY(i) > 0 ? p.getY(i) * h : p.getY(i), z + (p.getZ(i) - z) * u); }
    // Strates couchées et ondulées : droite, la texture alignerait sa colonne sombre tous les quatre mètres.
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = uv.getX(i); uv.setXY(i, s * 0.5 + y * 0.42 + 5 * fbm3(x * 0.06, y * 0.05, z * 0.06, 2), y * 0.55 - s * 0.36 + 5 * fbm3(x * 0.06 + 40, y * 0.05, z * 0.06, 2)); }
    g.computeVertexNormals(); k.add(mat, g);
  } } as unknown as Kit;
  cliff(low, 'paroi', line.reverse(), { height, back: 4.5, amp: 2.1, seed: 19, step: 1 });
  // Au-dessus de la bouche, la roche se referme.
  cliff(k, 'paroi', [[4, 41], [-4, 41]], { height: 14, back: 4, amp: 1.4, seed: 61, base: 4 });
}
const arc = (a0: number, a1: number, r: number): Spot[] => { const n = Math.round(Math.abs(a1 - a0) / 5); return Array.from({ length: n + 1 }, (_, i) => polar(a0 + ((a1 - a0) * i) / n, r)); };
/** Pile d'angle au bord d'une ouverture. */
function jamb(k: Kit, deg: number, s: -1 | 1, high: number): void {
  const [x, z] = along(deg, 30.05, s * (PAN - 0.8)), a = deg * RAD;
  k.box('moellons', 1.6, high, 2.1, x, high / 2, z, a, 0.08).box('dalles', 1.85, 0.26, 2.35, x, high + 0.1, z, a, 0.03).box('moellons', 1.8, 0.7, 2.25, x, 0.35, z, a, 0.05);
}

export function* buildMasonry(k: Kit): Generator<void> {
  const zone = (d: number): string => ((d + 360) % 360 < 180 ? 'mur_e' : 'mur_o');
  let n = 0;
  for (const [a0, a1] of [[20, 90], [100, 250], [265, 335]] as const) {
    for (let a = a0 + 5; a < a1; a += 10) {
      // De part et d'autre de la brèche, le mur est tombé : pas de niche.
      if (a === 85 || a === 105) { k.area(zone(a)); ruin(k, a, a === 85 ? 1 : -1); continue; }
      k.area(zone(a)); bay(k, a, NICHES[n++ % NICHES.length]!, n); coping(k, a - 5, a + 5, WALL - 0.12, HIGH, 2.1);
      yield;
    }
  }
  k.area(zone(337)).add('moellons', curtain(WALL, 335, 340, 0, HIGH)); coping(k, 335, 340, WALL - 0.12, HIGH, 2.1);
  k.area(zone(10)); stair(k, 1); k.area(zone(350)); stair(k, -1); yield;
  k.area('mur_e'); jamb(k, 7.5, -1, 5.4); jamb(k, -7.5, 1, 5.4); k.area('mur_o'); jamb(k, 247.5, 1, 4.4); jamb(k, 267.5, -1, 4.4);
  k.area('roc'); mountain(k); k.box('paroi', 5.4, 3, 1.8, 0, 5.4, 36.4, 0, 0.12); yield;
  floor(k); yield; covers(k);
}
/** Mur éventré : il descend en gradins vers la brèche, ses pierres à ses pieds. */
function ruin(k: Kit, deg: number, e: 1 | -1): void {
  for (let i = 0; i < 5; i++) { const h = [3.3, 2.7, 2.1, 1.2, 0.6][i]!, [x, z] = polar(deg + e * (-4 + i * 2), WALL + 0.85); k.box('moellons', 1.08, h, 1.7 - i * 0.08, x, h / 2, z, (deg + e * (-4 + i * 2)) * RAD, 0.13); }
  for (let i = 0; i < 9; i++) { const t = Math.abs(Math.sin(i * 5.3 + deg)), [x, z] = polar(deg + e * (1.5 + i * 0.42), 29.6 + t * 3.4); boulder(k, i % 3 ? 'moellons' : 'roche', x, 0.15 + (1 - t) * 0.5, z, 0.5 + t * 0.6, i * 2.9 + deg); }
}
/** Sol : dallage du puits, rails jusqu'à la recette. Tout affleure, rien n'accroche le pied. */
function floor(k: Kit): void {
  k.area('centre');
  for (const [r, w, n] of [[7.95, 1.1, 34], [9.1, 1.1, 40]] as const) for (let i = 0; i < n; i++) { const a = ((i + (r > 8 ? 0.5 : 0)) / n) * 360, [x, z] = polar(a, r); k.box('dalles_sol', (2 * Math.PI * r) / n - 0.05, 0.1, w, x, -0.036 + 0.006 * Math.sin(i * 5.1), z, a * RAD, 0.006, 0, 0.004 * Math.sin(i * 3)); }
  // Trois allées mènent l'œil du puits aux cloches ; un disque de dalles sous chacune.
  for (const [bx, bz] of BELLS) {
    const d = Math.atan2(bx, bz), deg = d / RAD, far = Math.hypot(bx, bz);
    for (let i = 0; i < 7; i++) for (const e of [-1, 1]) { const [x, z] = along(deg, 10.35 + i * 1.02 + (e > 0 ? 0.3 : 0), e * 0.5); k.box('dalles_sol', 0.94, 0.1, 0.96, x, -0.037 + 0.005 * Math.sin(i * 4 + e), z, d + 0.02 * Math.sin(i * 5 + e), 0.006); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 360, [x, z] = polar(a, 1.05); k.box('dalles_sol', 0.62, 0.1, 0.95, bx + x, -0.036 + 0.004 * Math.sin(i * 3), bz + z, a * RAD, 0.006); }
    k.add('dalles_sol', cylGeo(0.62, 0.62, 0.1, 10), place(Math.sin(d) * far, -0.038, Math.cos(d) * far));
  }
  const a = 257.5, dir = a * RAD;
  for (let r = 10; r < 36.6; r += 0.72) { const [x, z] = polar(a, r); k.box('bois', 1.5, 0.08, 0.2, x, -0.028, z, dir + 0.03 * Math.sin(r * 5)); }
  for (const s of [-0.42, 0.42]) for (let r = 9.9; r < 36.6; r += 4.45) { const [x, z] = along(a, r + 2.2, s); k.box('fer', 0.07, 0.05, 4.42, x, 0.012, z, dir); }
}
/** Murets de couvert, margelle, pierres du feu : la forme exacte des obstacles du plan. */
function covers(k: Kit): void {
  k.area('centre');
  for (const [d, r] of LOW) {
    k.from(facing(d, r)); k.box('moellons', 3.4, 1.12, 0.96, 0, 0.54, 0, 0, 0.07);
    for (let i = 0; i < 3; i++) k.box('dalles', 1.13, 0.18, 1.08, -1.14 + i * 1.14, 1.19 + 0.012 * Math.sin(i * 4 + d), 0, 0.02 * Math.sin(i + d), 0.03);
    for (const e of [-1, 1]) k.box('moellons', 0.5, 0.34, 0.5, e * 1.62, 0.12, 0.3 * e, e * 0.5, 0.06); k.from(null);
  }
  const { r, top } = SHAFT, n = 30;
  k.add('moellons', new THREE.CylinderGeometry(r, r + 0.06, top - 0.16, 60, 2, true), place(0, (top - 0.16) / 2, 0));
  for (let i = 0; i < n; i++) { const a = (i / n) * 360, [x, z] = polar(a, r - 0.48); k.box('dalles', (2 * Math.PI * r) / n - 0.03, 0.2, 1.12, x, top - 0.09 + 0.01 * Math.sin(i * 3.3), z, a * RAD, 0.02); }
  for (let i = 0; i < 12; i++) { k.from(facing(i * 30, r)); k.box('dalles', 0.6, top - 0.2, 0.34, 0, (top - 0.2) / 2, 0, 0, 0.03).from(facing(i * 30 + 15, r)).add('fer', new THREE.TorusGeometry(0.13, 0.024, 6, 14), place(0, 0.56, -0.1)); }
  k.from(null);
  const { x, z } = FIRE;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; boulder(k, 'moellons', x + Math.cos(a) * 0.55, 0.2, z + Math.sin(a) * 0.55, 0.3, i * 1.9); }
  k.add('noir', cylGeo(0.5, 0.42, 0.3, 14), place(x, 0.18, z));
  for (let i = 0; i < 7; i++) { const a = i * 0.9; k.beam('noir', [x + Math.cos(a) * 0.46, 0.22, z + Math.sin(a) * 0.46], [x - Math.cos(a) * 0.12, HEARTH.top + 0.42, z - Math.sin(a) * 0.12], 0.12, 0.12, true); }
}
