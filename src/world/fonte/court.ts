/** L'enveloppe de la Cour des Moules : sols, murs à arcades, bas-côtés, toit crevé, trois passages. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { archWall, boxGeo, cylGeo, place, vaultGeo, type Hole, type Kit } from '../build/kit';
import { boulder } from '../build/terrain';
import type { Stage } from '../stage';
import { fbm3, noise3, smooth } from '../tex/noise';
import { DECK, FIRE, heightAt, LADLE, PILLARS, PIT, PITS, SIZE } from './plan';
import { anvilGeo, anvilPrint, flask, lamp } from './shapes';

type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
/** Aires de moulage : du sable au ras du sol, des enclumes en creux. On y marche. */
export const BEDS: readonly Rect[] = [[-15.4, -6.2, 8.2, 13.6], [6.2, 15.4, -12.6, -7.2]];
/** Bas-côté couvert : ni neige ni flocons. */
export const ROOF = new THREE.Vector4(-38.5, -21.6, -18.2, 24.6);
/** Appliques : le pied du bras, puis la direction. */
export const LAMPS: readonly (readonly [x: number, y: number, z: number, dx: number, dz: number])[] = [
  ...PILLARS.map(([x, z]) => [x - Math.sign(x) * 0.7, 2.9, z, -Math.sign(x), 0] as const),
  [-3.4, 2.9, -20, 0, 1], [3.4, 2.9, -20, 0, 1], [-30, 2.9, 12.4, 1, 0], [-3.3, 2.9, 23, 0, -1], [3.3, 2.9, 23, 0, -1], [30, 3.5, -11.2, -1, 0], [30, 3.5, -0.8, -1, 0], [30, 3.5, 11.4, -1, 0],
  [-3, 2.7, 30, 1, 0], [3, 2.7, 33.4, -1, 0], [-3.4, 2.7, -28, 1, 0],
];

/** Resserre les pavés du commerce : des dalles de fonderie, pas de cathédrale. */
const GRAIN = 1.6;
/** Sol d'un rectangle, cousu bord à bord avec ses voisins. */
function sheet([x0, x1, z0, z1]: Rect, step: number, h: (x: number, z: number) => number, snow: (x: number, z: number) => number): THREE.BufferGeometry {
  const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step)), pos: number[] = [], uv: number[] = [], sn: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, k = j * (nx + 1) + i;
    pos.push(x, h(x, z), z); uv.push(x * GRAIN, -z * GRAIN); sn.push(snow(x, z)); if (i < nx && j < nz) idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(sn, 1));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Retire `h` de chaque rectangle : ce qui reste, en quatre au plus. */
const carve = (l: readonly Rect[], h: Rect): Rect[] => l.flatMap((r): Rect[] => {
  if (h[0] >= r[1] || h[1] <= r[0] || h[2] >= r[3] || h[3] <= r[2]) return [r];
  const z0 = Math.max(r[2], h[2]), z1 = Math.min(r[3], h[3]);
  return ([[r[0], r[1], r[2], z0], [r[0], r[1], z1, r[3]], [r[0], h[0], z0, z1], [h[1], r[1], z0, z1]] as Rect[]).filter((q) => q[1] - q[0] > 1e-6 && q[3] - q[2] > 1e-6);
});
/** Emprise d'une fosse, puis celle de sa pente. */
export const pitRects = (i: number): [Rect, Rect] => {
  const [x, z] = PITS[i]!, e = Math.sign(x), a = x + e * SIZE.x, b = a + e * SIZE.slope;
  return [[x - SIZE.x, x + SIZE.x, z - SIZE.z, z + SIZE.z], [Math.min(a, b), Math.max(a, b), z - SIZE.mouth, z + SIZE.mouth]];
};
/** Neige tombée par le toit crevé : par plaques, loin du métal et du feu, jamais sous le bas-côté. */
export function snowAt(x: number, z: number): number {
  if (x < ROOF.z && z < 23) return 0;
  const heat = Math.exp(-((x - LADLE.x) ** 2 + (z - 3) ** 2) / 70), under = smooth(20, 23, x) * (z < 14 ? 0.7 : 0.2), out = smooth(23, 27, z) * 0.5 * smooth(0.6, 2.2, Math.abs(x)), n = fbm3(x * 0.15 + 3, 5, z * 0.15, 3);
  return (n - 0.5) * 1.5 + 0.2 + out - heat * 0.8 - under - 0.35 * Math.exp(-(x * x) / 10) - (Math.abs(x) < 3.4 && z < -20 ? 0.1 : 0);
}
export function* buildGrounds(st: Stage): Generator<void> {
  const m = st.mats, none = (): number => 0, lay = (name: string, mat: string, l: THREE.BufferGeometry[]): void => {
    const g = l.length > 1 ? mergeGeometries(l) : l[0]!; if (l.length > 1) for (const p of l) p.dispose();
    const o = new THREE.Mesh(g, m.get(mat)); o.name = name; o.receiveShadow = true; o.matrixAutoUpdate = false; st.ground.add(o);
  };
  const deck: Rect = [23.4, 30.2, -13, 13]; let court: Rect[] = [[-30.2, 30.2, -20.2, 23.2]];
  for (const r of [...PITS.flatMap((_, i) => pitRects(i)), ...BEDS, deck]) court = carve(court, r);
  lay('dalles', 'sol', court.map((r) => sheet(r, 0.9, none, snowAt))); yield;
  lay('passages', 'sol_terre', [sheet([-38.4, -30.2, 12.8, 19.2], 0.8, none, none), sheet([-3.6, 3.6, -37, -20.2], 0.8, none, snowAt), sheet([-3.3, 3.3, 23.2, 36.4], 0.7, none, snowAt)]); yield;
  lay('tole', 'tole', [sheet(deck, 0.5, (x, z) => heightAt(x, z) + 0.004, none)]); yield;
  lay('sable', 'sable', [...BEDS.map((r) => sheet(r, 0.7, (x, z) => -0.03 + (noise3(x * 1.7, 0, z * 1.7) - 0.5) * 0.025, none)), ...PITS.flatMap((_, i) => { const [a, b] = pitRects(i); return [sheet(a, 0.6, () => PIT, none), sheet(b, 0.5, (x, z) => heightAt(x, z, 3), none)]; })]); yield;
}
/** Parois de pierre des fosses et cadre de fer au ras du sol : on voit où finit le bois. */
export function buildPits(k: Kit): void {
  k.area('coeur');
  PITS.forEach(([x, z], i) => {
    const e = Math.sign(x), [a, b] = pitRects(i), wall = (x0: number, x1: number, z0: number, z1: number): void => { k.box('moellons', x1 - x0, 0.99, z1 - z0, (x0 + x1) / 2, -0.515, (z0 + z1) / 2); };
    const rim = (x0: number, x1: number, z0: number, z1: number): void => { k.box('fer', x1 - x0, 0.06, z1 - z0, (x0 + x1) / 2, -0.012, (z0 + z1) / 2); }, T = 0.3, R = 0.17;
    wall(a[0] - T, a[1] + T, a[2] - T, a[2]); wall(a[0] - T, a[1] + T, a[3], a[3] + T); if (e > 0) wall(a[0] - T, a[0], a[2], a[3]); else wall(a[1], a[1] + T, a[2], a[3]);
    const q = e > 0 ? a[1] : a[0], s0 = Math.min(q, q + e * T), s1 = Math.max(q, q + e * T); wall(s0, s1, a[2], b[2]); wall(s0, s1, b[3], a[3]); wall(b[0], b[1], b[2] - T, b[2]); wall(b[0], b[1], b[3], b[3] + T);
    rim(a[0] - R, a[1] + R, a[2] - R, a[2]); rim(a[0] - R, a[1] + R, a[3], a[3] + R); if (e > 0) rim(a[0] - R, a[0], a[2], a[3]); else rim(a[1], a[1] + R, a[2], a[3]);
    const r0 = Math.min(q, q + e * R), r1 = Math.max(q, q + e * R); rim(r0, r1, a[2], b[2]); rim(r0, r1, b[3], a[3]); rim(b[0], b[1], b[2] - R, b[2]); rim(b[0], b[1], b[3], b[3] + R);
    const end = q + e * SIZE.slope; rim(Math.min(end, end + e * R), Math.max(end, end + e * R), b[2] - R, b[3] + R);
  });
  // Aires de moulage : cadre de bois ferré, empreintes, deux pièces encore dans le sable.
  BEDS.forEach(([x0, x1, z0, z1], n) => {
    for (const z of [z0, z1]) k.box('cadre', x1 - x0 + 0.24, 0.12, 0.2, (x0 + x1) / 2, -0.045, z); for (const x of [x0, x1]) k.box('cadre', 0.2, 0.12, z1 - z0, x, -0.045, (z0 + z1) / 2);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) {
      const x = x0 + (i + 0.5) * (x1 - x0) / 4, z = z0 + (j + 0.5) * (z1 - z0) / 2, turn = ((i + j) & 1 ? Math.PI : 0) + Math.sin(i * 4 + j * 9 + n) * 0.09;
      if ((i * 3 + j + n) % 5 === 0) k.add('fer', anvilGeo(1.55, 0.1), new THREE.Matrix4().multiplyMatrices(place(x, -0.045, z, turn, -Math.PI / 2), place(-0.15, -0.48, 0)));
      else k.add('creux', anvilPrint(1.55), place(x, -0.006, z, turn, -Math.PI / 2));
      k.box('fer', 0.07, 0.03, 1.9, x0 + (i + 1) * (x1 - x0) / 4 - (i === 3 ? 0.12 : 0), 0, z, 0);
    }
  });
}

/** Une arcade fermée : ce qu'elle abrite. */
type Bay = 'moules' | 'enclumes' | 'outils' | 'charbon' | 'four' | 'porte' | 'poutres';
interface Arch extends Hole { bay: Bay }
const THICK = 1.6;
const arch = (x: number, w: number, spring: number, bay: Bay): Arch => ({ x, w, spring, bay });
/** Façades : repère où la cour est vers +Z, le nu du mur à z = 1,6. */
const NORTH = place(0, 0, -21.6), SOUTH = place(0, 0, 24.6, Math.PI), WEST = place(-31.6, 0, 0, Math.PI / 2), EAST = place(31.6, 0, 0, -Math.PI / 2);
/** Gueules des deux hauts fourneaux, dans le mur nord. */
export const MOUTHS = [-13.6, 13.6] as const;

function bay(k: Kit, a: Arch, floor: number): void {
  const { x, w } = a, y = floor, h = w / 2;
  // Seuil de pierre au nu du mur : l'œil comprend qu'on n'entre pas.
  if (a.bay !== 'porte') k.box('moellons', w - 0.04, 0.42, 0.36, x, y + 0.21, 1.36, 0, 0.03).box('dalles', w - 0.02, 0.09, 0.46, x, y + 0.45, 1.36, 0, 0.015);
  switch (a.bay) {
    case 'moules': flask(k, x - 0.2, y, 0.42, 0.12); flask(k, x + 0.12, y + 1.2, 0.3, 0.1, 0.05); if (w > 3) flask(k, x + h - 0.75, y, 0.85, 0.2, -0.35); break;
    case 'enclumes':
      k.box('bois', w - 0.2, 0.1, 0.8, x, y + 0.86, 0.6).box('bois', w - 0.2, 0.1, 0.7, x, y + 1.86, 0.5); for (const s of [-1, 1]) k.box('rondins', 0.14, 2, 0.14, x + s * (h - 0.2), y + 1, 0.9);
      for (let i = 0; i < 2; i++) { k.add('fer', anvilGeo(0.95, 0.3), place(x + (i - 0.5) * 1.25, y + 0.91, 0.62, i ? 2.9 : 0.2)); if (i || w > 3.3) k.add('fer_bleu', anvilGeo(0.9, 0.28), place(x + (i - 0.45) * 1.2, y + 1.91, 0.5, i ? -0.2 : 3.3)); } break;
    case 'outils':
      k.beam('rondins', [x - h + 0.1, y + 2.35, 0.5], [x + h - 0.1, y + 2.35, 0.5], 0.13, 0.13, true);
      for (let i = 0; i < 6; i++) { const X = x - h + 0.45 + i * ((w - 0.9) / 5), l = 1.25 + (i % 3) * 0.24; k.beam('fer', [X, y + 2.32, 0.6], [X + 0.03, y + 2.32 - l, 0.62], 0.045, 0.045, true); if (i % 3 === 0) k.add('fer', cylGeo(0.13, 0.17, 0.2, 10), place(X + 0.03, y + 2.24 - l, 0.72)); else k.box('fer', i % 3 === 1 ? 0.26 : 0.09, 0.09, 0.09, X + 0.03, y + 2.3 - l, 0.62); }
      k.box('bois', w - 0.3, 0.1, 0.6, x, y + 0.6, 0.5); k.add('fer', anvilGeo(0.8, 0.26), place(x + 0.3, y + 0.65, 0.5, 0.3)); break;
    case 'charbon': for (let i = 0; i < 9; i++) boulder(k, 'noir', x + Math.sin(i * 2.4) * (h - 0.55), y + 0.3 + (i % 3) * 0.22, 0.5 + Math.cos(i * 2.4) * 0.22, 0.42 + (i % 4) * 0.07, i * 1.7); break;
    case 'poutres': for (let i = 0; i < 7; i++) k.beam(i % 3 ? 'rondins' : 'fer', [x - h + 0.2 + (i % 4) * 0.1, y + 0.14 + i * 0.17, 0.45 + (i % 2) * 0.3], [x + h - 0.15, y + 0.2 + i * 0.2, 0.5 + ((i + 1) % 2) * 0.3], 0.2, 0.18); break;
    case 'four':
      k.box('braise', w - 0.7, 1.7, 0.06, x, y + 1.75, 0.35).box('moellons', w, 0.9, 1.1, x, y + 0.45, 0.85, 0, 0.04).box('fer', w - 0.3, 0.12, 0.7, x, y + 0.95, 1.2);
      for (let i = 0; i < 7; i++) k.box('fer', 0.08, 1.9, 0.08, x - (w - 0.9) / 2 + i * (w - 0.9) / 6, y + 1.8, 0.62); for (const v of [1.35, 2.15]) k.box('fer', w - 0.6, 0.1, 0.1, x, y + v, 0.62); break;
    case 'porte':
      // D'ici sortent les Sourds : un couloir noir, son cadre de fer, sa herse relevée.
      k.box('nuit', w - 0.05, a.spring + h, 0.05, x, y + (a.spring + h) / 2 - y / 2, 0.06); for (const s of [-1, 1]) k.box('rondins', 0.22, a.spring - y + 0.1, 0.26, x + s * (h - 0.12), y + (a.spring - y) / 2, 1.1); k.box('rondins', w, 0.26, 0.3, x, a.spring + 0.05, 1.1);
      for (let i = 0; i < 6; i++) k.box('fer', 0.07, 0.75, 0.07, x - h + 0.35 + i * ((w - 0.7) / 5), a.spring - 0.3, 0.75); break;
  }
}
/** Arcades par mur, dans le repère de chacun. */
const NORD = [arch(-7.6, 3.2, 2.3, 'enclumes'), arch(7.6, 3.2, 2.3, 'moules'), arch(MOUTHS[0], 4.4, 2.3, 'four'), arch(MOUTHS[1], 4.4, 2.3, 'four'), arch(-19.4, 3.2, 2.3, 'moules'), arch(19.4, 3.2, 2.3, 'outils'), arch(-25.4, 3.4, 2.3, 'charbon'), arch(25.6, 3.4, 2.3, 'poutres')];
const SUD = [arch(-8, 3.4, 2.3, 'moules'), arch(8, 3.4, 2.3, 'enclumes'), arch(-13.8, 3.4, 2.3, 'outils'), arch(13.8, 3.4, 2.3, 'moules'), arch(-19.6, 3.4, 2.3, 'charbon'), arch(19.6, 3.4, 2.3, 'enclumes'), arch(-25.6, 3.4, 2.3, 'enclumes'), arch(25.6, 3.4, 2.3, 'poutres')];
const OUEST = [arch(-9.4, 3.2, 2.3, 'enclumes'), arch(6.6, 3.2, 2.3, 'outils'), arch(11.4, 3.2, 2.3, 'moules'), arch(16.4, 3.4, 2.3, 'enclumes')];
const EST = [arch(-9, 3.4, 3.2, 'porte'), arch(-3.4, 3.4, 3.2, 'porte'), arch(3.2, 3.2, 3.1, 'moules'), arch(8.6, 3.2, 3.1, 'enclumes'), arch(-17.4, 3.2, 2.3, 'moules'), arch(18, 3.4, 2.3, 'charbon')];
/** Milieu des arcades où l'on travaillait : une veilleuse y brûle, leur contenu se voit. */
export const NICHES = ([[NORTH, NORD], [SOUTH, SUD], [WEST, OUEST], [EAST, EST]] as const).flatMap(([m, l]) => l.filter((a) => a.bay !== 'porte' && a.bay !== 'four').map((a) => new THREE.Vector3(a.x, 0, 0.9).applyMatrix4(m)));
/** Un mur à arcades, sa crête ruinée, son fond. `x0`, `x1` : le long du mur, dans son repère. */
function front(k: Kit, frame: THREE.Matrix4, x0: number, x1: number, high: number, holes: readonly (Hole | Arch)[], floor: (x: number) => number, seed: number): void {
  k.from(frame).add('mur', archWall(x0, x1, high, THICK, holes));
  for (const o of holes) {
    k.voussoirs('moellons', o, 0.34, o.w > 5 ? 0.62 : 0.42, place(0, 0, THICK - 0.05)); if (!('bay' in o)) continue;
    bay(k, o, floor(o.x)); k.box('mur', o.w + 1.2, high - 0.2, 0.5, o.x, high / 2 - 0.1, -0.25);
  }
  // Bandeau, contreforts, puis des pierres qui manquent en haut.
  k.box('dalles', x1 - x0, 0.26, 0.3, (x0 + x1) / 2, high - 1.1, THICK + 0.02);
  for (let x = x0 + 0.8, i = 0; x < x1 - 0.6; x += 1.55, i++) { const h = Math.max(0, fbm3(x * 0.22 + seed, 1, seed, 3) - 0.36) * 4.2; if (h > 0.18) k.box('mur', 1.62, h, THICK - 0.1, x, high + h / 2 - 0.05, THICK / 2, 0, 0.09); }
  k.from(null);
}
export function* buildWalls(k: Kit): Generator<void> {
  const zero = (): number => 0, deck = (x: number): number => heightAt(28, x);
  k.area('nord'); front(k, NORTH, -31.7, 31.7, 7.6, [{ x: 0, w: 6.8, spring: 2.6 }, ...NORD], zero, 3); yield;
  k.area('sud'); front(k, SOUTH, -31.7, 31.7, 7, [{ x: 0, w: 6, spring: 2.6 }, ...SUD], zero, 11); yield;
  k.area('ouest'); front(k, WEST, -24.6, 21.6, 7.4, [{ x: -16, w: 6, spring: 2.2 }, ...OUEST], zero, 23); yield;
  k.area('est'); front(k, EAST, -21.6, 24.6, 7.2, EST, deck, 37); yield;
  passages(k); yield;
}
function passages(k: Kit): void {
  const frame = (a: readonly [number, number], b: readonly [number, number], y: number, over = 0.35): void => {
    const dx = Math.sign(b[0] - a[0]), dz = Math.sign(b[1] - a[1]);
    for (const [x, z, s] of [[...a, 1], [...b, -1]] as const) k.beam('rondins', [x + dx * s * 0.14, 0, z + dz * s * 0.14], [x + dx * s * 0.2, y, z + dz * s * 0.2], 0.28, 0.28, true).beam('rondins', [x + dx * s * 0.16, y - 0.9, z + dz * s * 0.16], [x + dx * s * 0.95, y, z + dz * s * 0.95], 0.17);
    k.beam('rondins', [a[0] - dx * over, y + 0.12, a[1] - dz * over], [b[0] + dx * over, y + 0.12, b[1] + dz * over], 0.3, 0.3, true);
  };
  // La voie : une tranchée, ses rails, un tunnel au bout.
  k.area('nord'); for (const s of [-1, 1]) k.add('roche', boxGeo(4, 7.4, 13.4, 0.12, 0.9), place(s * 5.42, 3, -28.2));
  for (const z of [-23.4, -26.6, -29.8]) frame([-3.4, z], [3.4, z], 3.5);
  k.add('roche', archWall(-7, 7, 7, 1.6, [{ x: 0, w: 5.6, spring: 1.9 }]), place(0, 0, -34.7)).voussoirs('moellons', { x: 0, w: 5.6, spring: 1.9 }, 0.5, 0.5, place(0, 0, -33.05));
  k.add('roche', vaultGeo(2.8, 4, 0.14, 4), place(0, 1.9, -38.6)).box('nuit', 7, 6, 0.1, 0, 3, -37.6); for (const s of [-1, 1]) k.box('roche', 0.5, 2.2, 4, s * 3.02, 1, -36.6);
  // Les rails finissent sous la grue : c'est par là que venait le minerai.
  for (const s of [-0.5, 0.5]) k.box('fer', 0.075, 0.07, 24.4, s, 0.03, -25.2); for (let z = -37; z < -20.4; z += 0.86) k.box('bois', 1.7, 0.06, 0.24, Math.sin(z * 3) * 0.04, 0.005, z, Math.sin(z * 7) * 0.03);
  k.box('fer', 1.5, 0.08, 0.16, 0, 0.035, -13);
  // La porte des charrois : deux vantaux fermés, l'allée couverte.
  k.area('ouest'); for (const s of [-1, 1]) k.box('mur', 8, 5.4, 1.4, -35.4, 2.7, 16 + s * 3.7); k.box('mur', 1.4, 5.4, 8, -39.2, 2.7, 16).box('bois', 7.6, 0.14, 7.4, -35, 5.1, 16);
  for (const x of [-32.6, -35.2, -37.6]) frame([x, 13], [x, 19], 3.9);
  for (const s of [-1, 1]) { k.box('bois', 0.14, 3.6, 2.5, -38.42, 1.82, 16 + s * 1.28); for (const y of [0.6, 1.9, 3.1]) k.box('fer', 0.06, 0.14, 2.4, -38.32, y, 16 + s * 1.28); k.add('fer', new THREE.TorusGeometry(0.16, 0.03, 6, 14), place(-38.28, 1.35, 16 + s * 0.3, Math.PI / 2)); }
  for (const s of [-1, 1]) k.box('rondins', 0.3, 3.9, 0.3, -38.3, 1.95, 16 + s * 2.72); k.box('rondins', 0.34, 0.34, 6, -38.3, 3.8, 16);
  // L'entrée : une gorge étroite entre la galerie et la cour.
  k.area('entree'); for (const s of [-1, 1]) k.add('roche', boxGeo(4, 7.6, 12.2, 0.12, 0.9), place(s * 5.02, 3.2, 30.4)); k.add('roche', boxGeo(5, 7.4, 2.4, 0.08), place(4.55, 3, 37.25)).add('roche', boxGeo(4, 7.4, 2.4, 0.08), place(-4.9, 6.6, 37.4)).add('roche', boxGeo(6.6, 3, 1.2, 0.12), place(0, 5.4, 36.9));
  for (const z of [26, 29.4, 32.8]) frame([-3, z], [3, z], 3.6);
}
/** Piliers, bas-côtés couverts, fermes rompues. Le ciel entre par la nef. */
export function* buildRoof(k: Kit): Generator<void> {
  k.area('nef');
  for (const [x, z] of PILLARS) {
    const e = -Math.sign(x);
    k.box('moellons', 1.4, 3.5, 1.4, x, 1.75, z, 0, 0.05).box('dalles', 1.62, 0.34, 1.62, x, 0.17, z, 0, 0.03).box('dalles', 1.58, 0.26, 1.58, x, 3.55, z, 0, 0.03);
    k.add('fer', cylGeo(0.42, 0.34, 5.2, 14), place(x, 6.25, z)); for (const y of [3.85, 6.2, 8.5]) k.add('fer', cylGeo(0.5, 0.5, 0.16, 14), place(x, y, z)); k.box('fer', 1.2, 0.22, 1.2, x, 8.92, z);
    for (const s of [-1, 1]) k.beam('fer', [x, 7.1, z + s * 0.3], [x, 9.05, z + s * 2.3], 0.16, 0.2); k.beam('fer', [x + e * 0.3, 7.1, z], [x + e * 2.4, 9.05, z], 0.16, 0.2);
  }
  yield; k.area('nef');
  for (const x of [-18.6, 18.6]) k.beam('fer', [x, 9.2, -21], [x, 9.2, 24], 0.34, 0.42);
  // Bas-côté ouest : chevrons, voliges, quelques trous.
  const eave = 7.5, ridge = 9.7, rx0 = -31.8, rx1 = -17.4, slope = Math.atan2(ridge - eave, rx1 - rx0), len = Math.hypot(ridge - eave, rx1 - rx0);
  for (let i = 0; i < 17; i++) { const z = -21 + i * 2.8; k.beam('rondins', [rx0, eave, z], [rx1, ridge, z], 0.2, 0.26); }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
    if (Math.sin(i * 7.3 + j * 3.1) > 0.93 || (j === 3 && Math.sin(i * 2.3) > 0.55)) continue; const t = (j + 0.5) / 4, sag = Math.sin(i * 5.1 + j * 2.7) * 0.035;
    k.add('toiture', boxGeo(len / 4 + 0.14, 0.08, 2.84), place(rx0 + (rx1 - rx0) * t, eave + (ridge - eave) * t + 0.2 + j * 0.015, -19.6 + i * 2.8, 0, sag, slope + sag * 0.5));
  }
  yield; k.area('nef');
  // Bas-côté est : la charpente tient, la couverture est tombée, sauf au-dessus des portes.
  for (let i = 0; i < 17; i++) { const z = -21 + i * 2.8, cut = i === 9 || i === 12 ? 0.55 : 1; k.beam('rondins', [31.8, eave, z], [31.8 - (31.8 - 17.4) * cut, eave + (ridge - eave) * cut - (cut < 1 ? 0.5 : 0), z], 0.2, 0.26); }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) {
    if (!(i > 2 && i < 8 && j < 2) && Math.sin(i * 4.7 + j * 1.9) < 0.72) continue; const t = (j + 0.5) / 4, sag = Math.sin(i * 3.1 + j * 2.7) * 0.06;
    k.add('toiture', boxGeo(len / 4 + 0.14, 0.08, 2.84), place(31.8 - 14.4 * t, eave + (ridge - eave) * t + 0.2, -19.6 + i * 2.8, 0, sag, -slope + sag * 0.5));
  }
  // Fermes de la nef : l'une entière, l'autre rompue, ses deux moitiés pendantes, bien au-dessus des têtes.
  const truss = (z: number, x0: number, y0: number, x1: number, y1: number): void => {
    const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 2.4)), at = (t: number, up: number): [number, number, number] => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + up, z];
    k.beam('fer', at(0, 0), at(1, 0), 0.2, 0.24).beam('fer', at(0, 1.05), at(1, 1.05), 0.16, 0.2); for (let i = 0; i < n; i++) k.beam('fer', at(i / n, i & 1 ? 1.05 : 0), at((i + 1) / n, i & 1 ? 0 : 1.05), 0.1);
  };
  k.area('nef'); truss(17, -18.6, 9.3, 18.6, 9.3); truss(-14.5, -18.6, 9.3, -6.4, 7.5); truss(-14.5, 18.6, 9.3, 8.8, 8.3);
  for (const x of [-12.4, -6.2, 6.2, 12.4]) k.beam('rondins', [x, 10.45, 17], [x + Math.sin(x) * 0.3, 10.45, x > 0 ? 24 : 9 + Math.sin(x) * 2], 0.2, 0.24);
  for (const [x, z, y] of [[-9.2, -14.5, 5.2], [11.4, -14.5, 5.6], [-10.4, 17, 5.4], [5.4, 17, 6]] as const) { k.chain('fer', x, z < 0 ? 8.1 : 9.2, y, z, 0.17); k.add('fer', new THREE.TorusGeometry(0.2, 0.045, 6, 12, 4.4), place(x, y - 0.18, z, 1, 0, 2.2)); }
  for (const l of LAMPS) lamp(k, ...l);
}
/** La passerelle : un quai de pierre, sa tôle à nervures, un garde-corps plein. */
export function buildDeck(k: Kit): void {
  k.area('est'); const steps = 13;
  for (let i = 0; i < steps * 2; i++) { const z = -steps + i + 0.5; k.box('moellons', 0.5, DECK + 0.1, 1.01, 23.25, (DECK + 0.1) / 2 - 0.05, z, 0, 0.02); }
  k.box('dalles', 0.62, 0.1, 26.1, 23.25, DECK + 0.04, 0, 0, 0.012);
  for (let z = -12.9; z <= 13; z += 2.15) k.box('fer', 0.12, 0.78, 0.12, 23.25, DECK + 0.42, z);
  k.box('fer_bleu', 0.05, 0.62, 25.8, 23.25, DECK + 0.4, 0).box('fer', 0.16, 0.07, 26, 23.25, DECK + 0.79, 0); for (let z = -12.4; z < 13; z += 0.43) k.box('fer', 0.07, 0.05, 0.05, 23.25, DECK + 0.66, z);
  for (let z = -12.6; z < 13; z += 0.9) k.box('fer', 6.5, 0.024, 0.05, 26.76, heightAt(27, z) + 0.008, z, 0, 0, z < -9 ? -Math.atan(DECK / 4) : z > 9 ? Math.atan(DECK / 4) : 0);
}
/** Ce qui dépasse derrière les murs : deux hauts fourneaux, l'un étêté. */
export const STACKS = [{ x: -13.6, z: -25.4, top: 17 }, { x: 13.6, z: -25.4, top: 11.5 }] as const;
export function buildStacks(k: Kit): void {
  k.area('nord');
  for (const { x, z, top } of STACKS) {
    k.add('mur', cylGeo(3.4, 2.5, 8, 18, 0.1), place(x, 4, z)).add('mur', cylGeo(2.3, 1.4, top - 8, 18, 0.08), place(x, 8 + (top - 8) / 2, z));
    for (const y of [8, 10.2, top - 0.2]) k.add('fer', cylGeo(1.4 + (top - y) * 0.09 + 0.12, 1.4 + (top - y) * 0.09 + 0.1, 0.24, 18), place(x, y, z)); k.add('braise', new THREE.CircleGeometry(1.2, 16), place(x, top + 0.02, z, 0, -Math.PI / 2));
    if (top < 14) for (let i = 0; i < 7; i++) k.box('mur', 0.7, 0.5 + (i % 3) * 0.5, 0.5, x + Math.cos(i * 0.9) * 1.25, top + 0.2, z + Math.sin(i * 0.9) * 1.25, -i * 0.9, 0.08);
  }
}
/** Le feu de veille : un rond de pierres au bout de la rigole, des bûches croisées sur leur braise. */
export function buildHearth(k: Kit): void {
  k.area('coeur'); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.box('moellons', 0.42, 0.36 + (i % 3) * 0.06, 0.27, FIRE.x + Math.sin(a) * 0.6, 0.17, FIRE.z + Math.cos(a) * 0.6, a, 0.03); }
  k.add('braise', new THREE.CircleGeometry(0.5, 18), place(FIRE.x, 0.2, FIRE.z, 0, -Math.PI / 2));
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; k.beam('noir', [FIRE.x + Math.cos(a) * 0.46, 0.16, FIRE.z + Math.sin(a) * 0.46], [FIRE.x - Math.cos(a) * 0.1, 0.76, FIRE.z - Math.sin(a) * 0.1], 0.13, 0.13, true); }
}
