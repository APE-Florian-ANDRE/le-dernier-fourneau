/** Le relief du chemin : parois, talus, éperons, congères et pierres. */
import * as THREE from 'three';
import { mulberry32 } from '../../core/math';
import { place, type Kit } from '../build/kit';
import { boulder, cliff, type CliffOptions } from '../build/terrain';
import { fbm3, mix, noise3, ridge3, smooth } from '../tex/noise';
import { BANKS, BAYS, BOULDERS, EDGE, FACES, heightAt, KEEP, SIDE, snowAt } from './plan';

type Point = readonly [number, number];
interface Wall { area: string; line: readonly Point[]; o: CliffOptions }
const E = EDGE, S = SIDE;
/** Les bouts dépassent les angles : aucune fente dans les coins. Assez basses pour que les crêtes, les fumées et les machines dépassent. */
export const WALLS: readonly Wall[] = [
  { area: 'ouest', line: [[-S, E + 5], [-S, -E - 5]], o: { height: 8.4, back: 4, amp: 1.8, seed: 8, step: 1.1 } },
  { area: 'est', line: [[S, -E - 5], [S, E + 5]], o: { height: 8.8, back: 4, amp: 1.8, seed: 19, step: 1.1 } },
  { area: 'sud', line: [[S + 5, E], [9.5, E]], o: { height: 7.6, back: 4, amp: 1.6, seed: 27, step: 1.1 } },
  { area: 'sud', line: [[-2.3, E], [-S - 5, E]], o: { height: 8, back: 4, amp: 1.6, seed: 33, step: 1.1 } },
  ...[-S - 5, ...BAYS.slice(0, 4).map((x) => x + 5.7)].map((x, i): Wall => ({ area: 'nord', line: [[x, -E], [i ? BAYS[i]! - 5.7 : BAYS[0]! - 5.7, -E]], o: { height: 9.6, back: 3, amp: 1.2, seed: 40 + i, step: 1 } })),
  { area: 'nord', line: [[BAYS[4]! + 5.7, -E], [S + 5, -E]], o: { height: 9.6, back: 3, amp: 1.2, seed: 45, step: 1 } },
];
/** Hauteur de la crête d'une paroi ; la même recette que `cliff`. */
export const crest = (o: CliffOptions, x: number, z: number): number => o.height * mix(0.72, 1.2, fbm3(x * 0.09 + o.seed, 0, z * 0.09, 3));

/** Talus : un dos de roche refermé sur lui-même, plus haut d'un bout que de l'autre. Il reste dans l'emprise de son obstacle. */
function ridge(k: Kit, [x0, x1, z0, z1]: readonly [number, number, number, number], h0: number, h1: number, seed: number): void {
  const long = x1 - x0 > z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2 + 0.12, hz = (z1 - z0) / 2 + 0.12, half = Math.min(hx, hz), reach = Math.max(hx, hz) - half;
  const n = Math.max(20, Math.round((hx + hz) * 4 / 0.8)), rows = 9, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * 4, side = Math.floor(a), f = a - side, x = cx + [mix(-hx, hx, f), hx, mix(hx, -hx, f), -hx][side]!, z = cz + [-hz, mix(-hz, hz, f), hz, mix(hz, -hz, f)][side]!;
    const sx = long ? cx + Math.max(-reach, Math.min(reach, x - cx)) : cx, sz = long ? cz : cz + Math.max(-reach, Math.min(reach, z - cz)), along = long ? (sx - x0) / (x1 - x0) : (sz - z0) / (z1 - z0);
    const top = mix(h0, h1, along) * mix(0.62, 1.34, fbm3(sx * 0.34 + seed, 1, sz * 0.34, 3));
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, up = Math.min(1, 1.18 * (1 - (1 - t) ** 2.6)), y = -0.8 + up * (top + 0.8), cr = ridge3(x * 0.3 + seed, y * 0.24, z * 0.3, 4);
      // La roche se creuse vers le dedans ; seul le dernier rang se rejoint au faîte.
      const inward = Math.min(1, t * t * 0.55 + (1 - cr) * 0.52 * (0.3 + t) * (1 - t * 0.5) + (r === rows ? 1 : 0)), bump = r === rows ? 0 : (noise3(x * 0.9, y * 0.9 + seed, z * 0.9) - 0.5) * 0.9 * t;
      pos.push(mix(x, sx, inward), y + bump + (r === rows ? 0.12 : 0), mix(z, sz, inward)); uv.push(i * 0.8, y);
    }
  }
  for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) { const p = i * (rows + 1) + r, s = p + rows + 1; idx.push(p, p + 1, s, p + 1, s + 1, s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.add('roche', g);
}
/** Congère : un dos de neige aux bords fuyants, posé contre un obstacle. */
export function drift(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, ry: number, seed: number): void {
  const n = 16, rows = 5, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let r = 0; r <= rows; r++) for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * Math.PI * 2, t = r / rows, edge = 0.78 + 0.44 * noise3(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3, seed * 0.7), px = Math.cos(a) * t * edge * w * 0.6, pz = Math.sin(a) * t * edge * d * 0.6;
    pos.push(px, h * (1 - t * t) ** 1.5 * (0.7 + 0.6 * noise3(px * 0.9 + seed, 3, pz * 0.9)) - t * t * 0.08, pz); uv.push(px, pz);
  }
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const p = r * (n + 1) + i, s = p + n + 1; idx.push(p, p + 1, s + 1, p, s + 1, s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.add('neige', g, place(x, y, z, ry));
}
const HEIGHTS: readonly Point[] = [[4.6, 3.6], [3.8, 5.6], [5.6, 4], [3.8, 5.2], [8, 4.4], [8, 4], [8, 4.2], [8, 4.4]];

/** Une paroi, un talus ou un tas par étape. */
export function* relief(k: Kit): Generator<void> {
  for (const { area, line, o } of WALLS) { k.area(area); cliff(k, 'roche', line, o); yield; }
  // Parements : la roche avance devant chaque galerie et se referme sur la bouche.
  for (const [i, x] of BAYS.entries()) { k.area(`porte${i}`); cliff(k, 'roche', [[x - 1.98, -32.6], [x - 1.98, -31.42], [x + 5.9, -31.42], [x + 5.9, -32.6]], { height: heightAt(x - 3.5, -32) + 8.6, back: 1.6, amp: 0.55, seed: 60 + i * 3.7, step: 0.8 }); cliff(k, 'roche', [[x - 6.1, -31.42], [x - 5.02, -31.42], [x - 5.02, -32.6]], { height: heightAt(x - 3.5, -32) + 7.4, back: 0.9, amp: 0.4, seed: 70 + i, step: 0.7 }); yield; }
  k.area('sud'); cliff(k, 'roche', [[5.48, 32.6], [5.48, 31.42], [-2.5, 31.42], [-2.5, 32.6]], { height: 8.6, back: 0.9, amp: 0.55, seed: 81, step: 0.8 }); cliff(k, 'roche', [[9.7, 32.6], [9.7, 31.42], [8.52, 31.42], [8.52, 32.6]], { height: 8, back: 0.9, amp: 0.4, seed: 83, step: 0.7 }); yield;
  outcrop(k); yield;
  for (const [i, b] of BANKS.entries()) { k.area(i < 2 ? 'talus_sud' : i < 4 ? 'talus_nord' : 'eperons'); ridge(k, b, ...HEIGHTS[i]! as [number, number], 3 + i * 5.3); crown(k, b, HEIGHTS[i]!, i); yield; }
  k.area('blocs'); for (const [x, z, r] of BOULDERS) { boulder(k, 'roche', x, heightAt(x, z) + r * 0.2, z, r * 1.24, x + z); drift(k, x + 0.5, heightAt(x, z) - 0.05, z + r * 0.75, r * 2.2, r * 0.34, r * 1.3, x, z); } yield;
  yield* drifts(k); stones(k); yield;
}
/** Rochers en saillie sur la grande face à droite du portail : [x, hauteur, z, rayon]. Au-dessus des têtes dès qu'ils sortent de l'obstacle. */
const JUTS: readonly (readonly [number, number, number, number])[] = [
  [3.5, 7, 32.3, 2.1], [0.9, 5.3, 32.5, 2], [-1.5, 7.7, 32.8, 2.3], [-2.9, 5.2, 33, 2.1], [2.9, 4.1, 32.3, 1.25], [-1.2, 3.9, 32.4, 1.35], [-3.2, 2.5, 33.2, 1.8], [-3.6, 0.6, 33.3, 1.7], [-5, 4.6, 34, 2.1], [4.4, 5.4, 32.2, 1.1], [1.6, 8.4, 33, 1.5],
];
/** Le grand pan nu où attend Hughes : la roche s'y avance par bancs, la neige s'y pose, la glace y pend. */
function outcrop(k: Kit): void {
  k.area('sud');
  JUTS.forEach(([x, y, z, r], i) => {
    boulder(k, 'roche', x, heightAt(x, 31) + y, z, r, i * 3.3 + 1.7, 0.62);
    // Une frange de glaçons sous les bancs du bas.
    if (y > 3.5 && r < 1.4) for (let j = 0; j < 6; j++) { const n = noise3(i * 2.1, j * 1.7, 4), dx = (j / 5 - 0.5) * r * 1.1, h = 0.25 + n * 0.75, g = new THREE.ConeGeometry(0.045 + n * 0.05, h, 5); g.rotateX(Math.PI); k.add('glace', g, place(x + dx, heightAt(x, 31) + y - r * 0.3 - h / 2, z - r * (0.62 - Math.abs(dx / r) * 0.3))); }
  });
  for (const [x, w, h, n] of [[3.6, 2.6, 0.5, 1], [1.2, 3.4, 0.8, 2], [-1.9, 3.6, 0.95, 3]] as const) drift(k, x, heightAt(x, 31) - 0.05, 31.35, w, h, 1.3, 0, 90 + n);
}
/** Blocs perchés sur un talus : la crête n'est jamais une ligne. */
function crown(k: Kit, [x0, x1, z0, z1]: readonly [number, number, number, number], [h0, h1]: Point, i: number): void {
  const long = x1 - x0 > z1 - z0, n = Math.round(Math.max(x1 - x0, z1 - z0) / 4.4);
  for (let j = 0; j < n; j++) { const t = (j + 0.25 + noise3(j, i, 3) * 0.5) / n, r = 0.75 + noise3(i, j, 8) * 1.1, off = (noise3(j, 5, i) - 0.5) * 1.1; boulder(k, 'roche', long ? mix(x0, x1, t) : (x0 + x1) / 2 + off, mix(h0, h1, t) * 0.95, long ? (z0 + z1) / 2 + off : mix(z0, z1, t), r, i * 7 + j * 1.9); }
}
function* drifts(k: Kit): Generator<void> {
  k.area('congeres'); let n = 0;
  /** Le long d'un pied de roche ; `out` pointe vers le sentier. */
  const foot = (ax: number, az: number, bx: number, bz: number, ox: number, oz: number): void => {
    const l = Math.hypot(bx - ax, bz - az), c = Math.max(1, Math.round(l / 3.6)), ry = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < c; i++) {
      n++; const r = noise3(n * 1.7, 2, 9), t = (i + 0.3 + r * 0.4) / c, x = mix(ax, bx, t) - ox * 0.12, z = mix(az, bz, t) - oz * 0.12; if (r < 0.32 || snowAt(x + ox, z + oz) < 0.55) continue;
      drift(k, x, heightAt(x + ox * 0.4, z + oz * 0.4) - 0.06, z, 2.4 + r * 2.4, 0.3 + r * 0.55, 1.1 + r * 0.7, ry, n);
    }
  };
  for (const [x0, x1, z0, z1] of BANKS) { foot(x0, z1, x1, z1, 0, 1); foot(x0, z0, x1, z0, 0, -1); if (x1 - x0 < 6) { foot(x0, z0, x0, z1, -1, 0); foot(x1, z0, x1, z1, 1, 0); } } yield;
  foot(-S, E, -S, -E, 1, 0); foot(S, -E, S, E, -1, 0); foot(10, E, S, E, 0, -1); foot(-S, E, -3, E, 0, -1); yield;
  for (const [x0, x1, , z1] of FACES.slice(0, 10)) if (x1 - x0 > 4) foot(x0 + 3, z1, x1, z1, 0, 1); yield;
}
/** Pierraille au bord du sentier : on la traverse sans la sentir. */
function stones(k: Kit): void {
  k.area('pierraille');
  const dice = mulberry32(31);
  for (let i = 0; i < 190; i++) {
    const x = (dice() - 0.5) * 84, z = (dice() - 0.5) * 60, r = 0.08 + noise3(i * 0.7, 1, 4) ** 2 * 0.34, s = snowAt(x, z); if (s > 0.8 || KEEP.some((o) => Math.hypot(o[0] - x, o[1] - z) < 1) || BANKS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d)) continue;
    const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1.2, 0.7, 1); roughenRock(g, r, i); k.add('roche', g, place(x, heightAt(x, z) + r * 0.1, z, i));
  }
}
/** Un icosaèdre n'a pas de sommets partagés : le bruit suit la position, il reste fermé. */
function roughenRock(g: THREE.BufferGeometry, r: number, seed: number): void {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * smooth(0.2, 0.8, noise3((p.getX(i) / r) * 1.3 + seed, (p.getY(i) / r) * 1.3, (p.getZ(i) / r) * 1.3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals();
}
