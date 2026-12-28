/** Le puits et son chevalement : cuvelage, guides, quatre jambes, deux molettes, la cage remontée et le joug vide de la grande cloche. */
import * as THREE from 'three';
import { cylGeo, type Kit, place } from '../build/kit';
import { polar } from '../build/round';
import { curtain, facing } from './masonry';
import { LEGS, SHAFT } from './plan';

type P3 = [number, number, number];
/** Hauteur du plancher des molettes, demi-côté du chevalement là-haut. */
const DECK = 9.6, TOP = 1.95, WHEEL = 1.45;
/** Salle du treuil, d'où partent les câbles : angle et rayon. */
const WINCH = 226;
/** Bois et fer éclairés d'en dessous quand le puits rougeoie. */
const WOOD = 'bois_puits', IRON = 'fer_puits', STONE = 'cuvelage';

/** Une jambe à la hauteur `y`. */
const leg = (i: number, y: number): P3 => { const [x, z] = LEGS[i]!, k = Math.min(1, y / DECK), e = (v: number): number => v + (Math.sign(v) * TOP - v) * k; return [e(x), y, e(z)]; };
export function* buildHeadframe(k: Kit): Generator<void> {
  k.area('puits').add(STONE, curtain(SHAFT.r - 1.02, 0, 360, -12, SHAFT.top - 0.1, 1.1, 0.05));
  // Cadres de cuvelage, guides de la cage, échelle : le regard descend.
  for (const y of [-1.6, -4.4, -7.2]) for (let i = 0; i < 12; i++) { const a = i * 30, b = a + 30, [x0, z0] = polar(a, 6), [x1, z1] = polar(b, 6); k.beam(WOOD, [x0, y, z0], [x1, y, z1], 0.26, 0.26, true); }
  for (const x of [-1.5, 1.5]) for (const z of [-1.3, 1.3]) k.beam(WOOD, [x, -12, z], [x, 7.1, z], 0.16);
  for (const y of [-1.9, -6]) for (const z of [-1.3, 1.3]) k.beam(WOOD, [-6, y, z], [6, y, z], 0.24, 0.24);
  k.from(facing(20, 5.95)); for (const x of [-0.24, 0.24]) k.beam(WOOD, [x, -11, 0.12], [x, 1.35, 0.12], 0.07, 0.07, true); for (let y = -10.6; y < 1.1; y += 0.42) k.beam(WOOD, [-0.24, y, 0.12], [0.24, y, 0.12], 0.045, 0.045, true); k.from(null); yield;
  k.area('chevalement');
  for (let i = 0; i < 4; i++) {
    const [x, z] = LEGS[i]!, j = (i + 1) % 4; k.add('moellons', cylGeo(0.7, 0.62, 0.75, 8, 0.02), place(x, 0.37, z)).add(IRON, cylGeo(0.5, 0.46, 0.16, 8), place(x, 0.8, z));
    k.beam(WOOD, leg(i, 0.6), leg(i, DECK + 0.1), 0.56, 0.56); for (const y of [1.3, 3.5, 6.6]) { const p = leg(i, y), q = leg(i, y + 0.16); k.beam(IRON, p, q, 0.64, 0.64); }
    for (const y of [3.6, 6.7]) k.beam(WOOD, leg(i, y), leg(j, y), 0.36, 0.36);
    // Croix de Saint-André, au-dessus des têtes : la vue passe dessous.
    for (const [y0, y1] of [[3.8, 6.5], [6.9, 9.4]] as const) k.beam(WOOD, leg(i, y0), leg(j, y1), 0.2, 0.24).beam(WOOD, leg(j, y0), leg(i, y1), 0.2, 0.24);
  }
  yield;
  for (const s of [-1, 1]) { k.beam(WOOD, [-2.7, DECK, s * TOP], [2.7, DECK, s * TOP], 0.4, 0.44).beam(WOOD, [s * TOP, DECK + 0.05, -2.7], [s * TOP, DECK + 0.05, 2.7], 0.36, 0.36); }
  for (let i = 0; i < 9; i++) if (i < 3 || i > 5) k.box(WOOD, 0.5, 0.08, 5.2, -2.24 + i * 0.56, DECK + 0.27, 0, 0, 0, 0, 0.01 * Math.sin(i * 3));
  // Garde-corps, à moitié parti.
  for (const [x, z] of [[-2.5, -2.5], [-2.5, 0], [-2.5, 2.5], [0, 2.5], [2.5, 2.5], [0, -2.5]] as const) k.beam(WOOD, [x, DECK + 0.2, z], [x, DECK + 1.3, z], 0.1); k.beam(WOOD, [-2.5, DECK + 1.2, -2.5], [-2.5, DECK + 1.2, 2.5], 0.09).beam(WOOD, [-2.5, DECK + 1.2, 2.5], [2.5, DECK + 1.2, 2.5], 0.09);
  // Molettes : tournées vers la salle du treuil, d'où viennent les câbles.
  const ry = (WINCH * Math.PI) / 180, [hx, hz] = polar(WINCH, 30.6), axle = DECK + 1.75;
  for (const s of [-1, 1]) {
    const cx = Math.cos(ry) * s * 0.75, cz = -Math.sin(ry) * s * 0.75; k.from(place(cx, axle, cz, ry - Math.PI / 2));
    k.add(IRON, new THREE.TorusGeometry(WHEEL, 0.1, 6, 30)).add(IRON, new THREE.TorusGeometry(WHEEL - 0.1, 0.05, 5, 30), place(0, 0, 0.1)).add(IRON, new THREE.TorusGeometry(WHEEL - 0.1, 0.05, 5, 30), place(0, 0, -0.1)).add(IRON, cylGeo(0.2, 0.2, 0.42, 12), place(0, 0, 0, 0, Math.PI / 2));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + s * 0.2; k.beam(IRON, [Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0], [Math.cos(a) * (WHEEL - 0.05), Math.sin(a) * (WHEEL - 0.05), 0], 0.07, 0.09); }
    k.from(null);
    // Câble : de la gorge vers le treuil ; l'autre brin tombe droit.
    const out: P3 = [cx + Math.sin(ry) * 0.6, axle + 1.34, cz + Math.cos(ry) * 0.6], down: P3 = [cx - Math.sin(ry) * WHEEL, axle, cz - Math.cos(ry) * WHEEL]; k.beam(IRON, out, [hx + Math.cos(ry) * s * 0.5, 6.1, hz - Math.sin(ry) * s * 0.5], 0.05, 0.05, true).beam(IRON, down, [down[0] * 0.35, s > 0 ? 6.35 : -12, down[2] * 0.35], 0.05, 0.05, true);
  }
  for (const s of [-1, 1]) { const x = Math.cos(ry) * s * 1.35, z = -Math.sin(ry) * s * 1.35; for (const e of [-1, 1]) k.beam(WOOD, [x + Math.sin(ry) * e * 1.5, DECK + 0.2, z + Math.cos(ry) * e * 1.5], [x, axle + 0.05, z], 0.26, 0.26); k.box(IRON, 0.34, 0.26, 0.34, x, axle, z, ry); }
  k.beam(IRON, [Math.cos(ry) * 1.5, axle, -Math.sin(ry) * 1.5], [-Math.cos(ry) * 1.5, axle, Math.sin(ry) * 1.5], 0.14, 0.14, true);
  yield; cage(k); yoke(k); yield; winch(k);
}
/** Cage d'extraction, arrêtée au-dessus du jour depuis la dernière relève. */
function cage(k: Kit): void {
  const y = 3.3, h = 2.3, w = 1.25, d = 1.05;
  k.box(WOOD, w * 2, 0.1, d * 2, 0, y, 0).box(IRON, w * 2 + 0.1, 0.12, d * 2 + 0.1, 0, y - 0.08, 0).box(IRON, w * 2 + 0.16, 0.1, d * 2 + 0.16, 0, y + h, 0);
  for (const x of [-w, w]) for (const z of [-d, d]) k.box(IRON, 0.09, h, 0.09, x, y + h / 2, z);
  for (const z of [-d, d]) { for (const t of [0.55, 1.05]) k.box(IRON, w * 2, 0.05, 0.04, 0, y + t, z); }
  for (const x of [-w, w]) for (let i = 0; i < 6; i++) k.box(IRON, 0.03, h, 0.05, x, y + h / 2, -d + 0.18 + i * 0.35);
  for (const x of [-1, 1]) for (const z of [-0.8, 0.8]) k.beam(IRON, [x, y + h, z], [0, y + h + 0.75, 0], 0.045, 0.045, true);
  k.box(IRON, 0.24, 0.3, 0.24, 0, y + h + 0.8, 0);
}
/** Le joug de la grande cloche : vide. Les brides ont été arrachées, une chaîne pend encore. */
function yoke(k: Kit): void {
  const y = 6.7, z = leg(0, 6.7)[2] + 0.05;
  k.beam(WOOD, [-1.5, y - 0.05, z + 0.32], [1.5, y - 0.05, z + 0.32], 0.4, 0.46); for (const x of [-1.25, 1.25]) k.box(IRON, 0.16, 0.62, 0.6, x, y - 0.02, z + 0.3);
  for (const [x, l, t] of [[-0.45, 0.85, 0.25], [0.45, 0.5, -0.5]] as const) k.beam(IRON, [x, y - 0.2, z + 0.5], [x + t * 0.3, y - 0.2 - l, z + 0.52 + t * 0.2], 0.1, 0.03).beam(IRON, [x, y - 0.2, z + 0.12], [x - t * 0.2, y - 0.2 - l * 0.7, z + 0.1], 0.1, 0.03);
  k.chain(IRON, 0.05, y - 0.25, y - 1.9, z + 0.32, 0.17);
}
/** Salle du treuil, à cheval sur le mur : une fenêtre encore tiède. */
function winch(k: Kit): void {
  k.area('mur_o').from(facing(WINCH, 31.4, 3.5));
  k.box('moellons', 5.6, 1.3, 3.4, 0, 0.6, 0, 0, 0.07);
  for (let i = 0; i < 14; i++) { const x = -2.6 + i * 0.4; if (Math.abs(x) < 0.75) { k.box('bois', 0.38, 0.8, 0.1, x, 1.6, 1.62).box('bois', 0.38, 0.5, 0.1, x, 3.35, 1.62); } else k.box('bois', 0.38, 2.4, 0.1, x, 2.4, 1.62 + 0.012 * Math.sin(i * 5)); }
  for (const s of [-1, 1]) k.box('bois', 0.12, 2.5, 3.3, s * 2.72, 2.4, 0).box('rondins', 0.24, 2.6, 0.24, s * 2.72, 2.45, 1.62);
  k.box('noir', 1.7, 1.2, 0.05, 0, 2.55, 1.4); for (const x of [-1.9, 1.9]) { k.box('lampe', 0.5, 0.42, 0.04, x, 2.6, 1.68); for (const e of [-0.27, 0, 0.27]) k.box('bois', 0.05, 0.52, 0.06, x + e, 2.6, 1.71); for (const e of [-0.23, 0.23]) k.box('bois', 0.6, 0.06, 0.06, x, 2.6 + e, 1.71); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box('bois', 6.3, 0.07, 0.62, 0, 4.72 - i * 0.29, s * (0.26 + i * 0.5), 0, 0, s * 0.53); k.box('bois', 6.4, 0.12, 0.3, 0, 4.92, 0);
  k.from(null);
}
